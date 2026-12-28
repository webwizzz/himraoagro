"""Paints the white inside of the rind onto a cube map.

    python pith.py <out dir> [face size]

Pith is a torn sponge: soft pillows with creases between them, a felt of fine
fibres, a net of strings that runs from stem to base, low ridges between the
beds of the ten segments, and thin spots where the oil glands of the skin show
through. Writes the same files as rind.py. The relief is half the size of the
colour, which carries the finest fibres, and leaves its blue channel empty.
"""

import sys
import time
from pathlib import Path

import numba as nb
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter
from scipy.spatial import cKDTree

sys.path[:0] = [str(Path(__file__).parents[1] / "lib"), str(Path(__file__).parent)]
from fields import (  # noqa: E402
    FACES, blue_noise_sphere, face_directions, fbm, mix, smoothstep, srgb, surface_slopes, to_srgb,
)
from rind import glands  # noqa: E402
from shape import ATLAS_PAD  # noqa: E402

TONES = dict(
    white=srgb("#fcf9f2"), cream=srgb("#f4ead2"), string=srgb("#fffdf8"), crack=srgb("#b88d52"),
    thin=srgb("#f2dca0"), gland=srgb("#e8ab4c"),
)
SLOPE_RANGE = 1.6  # slopes of +-1.6 are stored as 0..1. src/stage/fruit/peel.ts undoes it
WIDE = np.array([1.0, 1.25, 1.0])  # folding back opens creases across the pieces


def unit(v):
    return v / np.linalg.norm(v, axis=-1, keepdims=True)


def spot(s, az):
    return np.stack([np.sin(s) * np.cos(az), -np.cos(s), np.sin(s) * np.sin(az)], -1)


# --- Fibres, drawn as lines of dots ------------------------------------------


@nb.njit(fastmath=True)
def _draw(image, x, y, width, top):
    """Lay round threads over each other. Each one hides what lies below it."""
    h, w = image.shape
    for k in range(len(x)):
        r = width[k]
        reach = int(np.ceil(r * 1.6)) + 1
        cx, cy = int(np.floor(x[k])), int(np.floor(y[k]))
        for i in range(max(cy - reach, 0), min(cy + reach + 1, h)):
            for j in range(max(cx - reach, 0), min(cx + reach + 1, w)):
                q = ((j - x[k]) ** 2 + (i - y[k]) ** 2) / (r * r)
                v = top[k] * np.exp(-q)
                if v > image[i, j]:
                    image[i, j] = v


def draw(face, size, border, points, width, top):
    """Height of a bundle of threads on one cube face, 0..1."""
    axis = "xyz".index(face[1])
    sign = 1 if face[0] == "p" else -1
    ahead = points[:, axis] * sign > 0.35
    p = points[ahead] / (points[ahead, axis] * sign)[:, None]
    s, t = {
        "px": (-p[:, 2], -p[:, 1]), "nx": (p[:, 2], -p[:, 1]), "py": (p[:, 0], p[:, 2]),
        "ny": (p[:, 0], -p[:, 2]), "pz": (p[:, 0], -p[:, 1]), "nz": (-p[:, 0], -p[:, 1]),
    }[face]
    image = np.zeros((size + 2 * border,) * 2)
    x, y = ((c + 1) / 2 * size - 0.5 + border for c in (s, t))
    near = (np.abs(s) < 1.25) & (np.abs(t) < 1.25)
    spread = size / 2 / (1 + s * s + t * t) ** 0.5  # texels per unit of angle, a little less in the corners
    _draw(image, x[near], y[near], (width[ahead] * spread)[near], top[ahead][near])
    return image


def threads(count, seed, length, width, lean, wave):
    """Many short curved fibres. `lean` is how far they stray from stem-to-base."""
    rng = np.random.default_rng(seed)
    p = unit(rng.normal(size=(count, 3)))[:, None]
    up = unit(np.array([0, 1, 0]) - p * p[..., 1:2])
    side = np.cross(p, up)
    size = rng.uniform(*length, (count, 1))
    t = np.linspace(-0.5, 0.5, 34)[None] * size
    a = rng.normal(0, lean, (count, 1)) + rng.normal(0, wave, (count, 1)) * t + rng.normal(0, wave * 14, (count, 1)) * t * t
    line = unit(p + (up * np.cos(a)[..., None] + side * np.sin(a)[..., None]) * t[..., None])
    ends = 1 - np.abs(t / size * 2) ** 4
    thick = rng.uniform(*width, (count, 1)) * (0.45 + 0.55 * ends)
    top = rng.uniform(0.25, 1, (count, 1)) * (0.4 + 0.6 * ends)
    return line.reshape(-1, 3), thick.ravel(), top.ravel()


def strings():
    """The net: ten bundles between the segments, finer ones beside them, links across."""
    rng = np.random.default_rng(8)
    lines = []

    def add(s, az, width, wander):
        """One string, twisted from several threads that part and meet again."""
        path = np.stack([s, np.full_like(s, rng.uniform(0, 90)), np.zeros_like(s)], -1)
        middle = fbm(path, 2.4, 3, seed=5) * wander + fbm(path, 13, 2, seed=6) * wander * 0.18
        i = np.arange(len(s))
        ends = np.minimum(1, np.minimum(i, i[::-1]) / 60)
        for k in range(int(width / 0.0016)):
            stray = (fbm(path + [0, 3 + k, 0], 7, 3, seed=7) * 2.6 + fbm(path + [0, 3 + k, 0], 31, 2, seed=9)) * width
            line = spot(s + stray * 0.4, az + (middle + stray) / np.maximum(np.sin(s), 0.12))
            whole = np.clip(0.75 + 1.5 * fbm(line + k, 4.5, 3, seed=11), 0, 1) * ends
            lines.append((line, rng.uniform(0.0016, 0.0032) * (0.5 + 0.5 * whole), whole * rng.uniform(0.6, 1)))

    for az in (2 * np.pi * np.arange(10) + np.pi - 0.6) / 10:
        add(np.linspace(0.05, 3.09, 3000), az, rng.uniform(0.009, 0.013), 0.17)
        for _ in range(4):
            a = rng.uniform(0.2, 2.3)
            add(np.linspace(a, a + rng.uniform(0.3, 0.8), 800), az + rng.normal(0, 0.10), rng.uniform(0.004, 0.008), 0.25)
    for _ in range(60):
        a = rng.uniform(0.2, 2.4)
        add(np.linspace(a, min(a + rng.uniform(0.2, 0.9), 3.0), 900), rng.uniform(0, 6.28), rng.uniform(0.003, 0.007), 0.35)
    for _ in range(150):  # links slant from one bundle to the next
        s, reach = rng.uniform(0.35, 2.8), rng.uniform(0.12, 0.4)
        t = np.linspace(0, 1, 420)
        add(s + rng.uniform(-0.7, 0.7) * reach * t + 0.04 * np.sin(t * 3.1),
            rng.uniform(0, 6.28) + reach * t / np.sin(s), rng.uniform(0.0025, 0.005), 0.10)
    return tuple(np.concatenate(c) for c in zip(*lines))


# --- Pillows and creases -----------------------------------------------------


def pillows(d, tree, seed):
    """Soft lumps that touch. Gives how far a point is from the next lump, and
    a number from 0 to 1 for how clearly the two have parted there."""
    dist, cell = tree.query(d.reshape(-1, 3), k=2, workers=-1)
    dist, cell = dist.reshape(*d.shape[:-1], 2), cell.reshape(*d.shape[:-1], 2)
    pair = np.sort(cell, -1)
    luck = np.sin(pair[..., 0] * 12.9898 + pair[..., 1] * 78.233 + seed) * 43758.5453 % 1
    return dist[..., 1] - dist[..., 0], np.clip(0.4 + 0.18 * luck + 1.15 * fbm(d, 5.5, 3, seed=seed), 0, 1)


def evaluate(d, face, size, border, kit):
    warp = np.stack([fbm(d, 6, 3, 0.5, seed=101 + k) for k in range(3)], -1)
    s, az = np.arccos(np.clip(-d[..., 1], -1, 1)), np.arctan2(d[..., 2], d[..., 0])
    big, big_open = pillows((d + warp * 0.12) * WIDE, kit["plates"], 1)
    small, small_open = pillows((d + warp * 0.08) * WIDE, kit["crumbs"], 2)

    mat = draw(face, size, border, *kit["mat"])
    string = draw(face, size, border, *kit["strings"])
    bed = np.cos(az * 10 + 0.6) * np.sin(s) ** 2  # +1 in the middle of a segment's bed
    patch = fbm(d, 2.4, 4, seed=131)
    lumps = fbm(d, 7, 3, 0.6, seed=161)
    knots = fbm(d, 32, 3, 0.55, seed=141)
    grain = fbm(d, 110, 3, 0.6, seed=151)
    # Cotton: round puffs that meet in folds, fluffy in places and flat in others
    fluffy = smoothstep(-0.25, 0.45, fbm(d, 3.5, 3, seed=191))
    puffs = np.sqrt(fbm(d + warp * 0.03, 15, 2, 0.45, seed=201) ** 2 + 0.004)

    height = lumps * 0.0200 + knots * 0.0050 * (0.5 + fluffy) + grain * 0.0013
    height += puffs * 0.0230 * (0.35 + 0.9 * fluffy)
    height -= 0.0120 * np.exp(-((big / 0.034) ** 2)) * smoothstep(0.25, 0.9, big_open)
    height -= 0.0040 * np.exp(-((small / 0.013) ** 2)) * smoothstep(0.3, 0.9, small_open)
    # Where lumps have parted for good, a thin crease opens at the bottom
    ragged = np.clip(1 + 2.6 * fbm(d, 16, 3, seed=11), 0.15, 2.6)
    crease = np.exp(-((big / (0.0036 * ragged)) ** 2)) * smoothstep(0.62, 0.86, big_open)
    fine = np.exp(-((small / (0.0024 * ragged)) ** 2)) * smoothstep(0.74, 0.92, small_open)
    crease = np.maximum(crease, fine * 0.7)
    height -= crease * 0.0050
    height += mat * 0.0014 * (1 - 0.6 * string) + string * 0.0036

    thin = np.clip(0.30 + patch * 1.3 + bed * 0.10 - lumps * 0.6 - string * 0.5, 0, 1)
    return height, dict(crease=crease, string=string, thin=thin, patch=patch, lumps=lumps)


def paint(d, height, look, kit, scale):
    near, index = kit["glands"].query(d.reshape(-1, 3), k=4, workers=-1)
    gland = np.exp(-((near / (kit["gland size"][index] * 1.05)) ** 2)).max(-1).reshape(d.shape[:-1])
    tone = fbm(d, 1.8, 3, seed=171)
    c = mix(TONES["white"], TONES["cream"], np.clip(0.30 + tone * 0.8 + look["patch"] * 0.5 - look["lumps"] * 0.6, 0, 1))
    thin = smoothstep(0.50, 1.0, look["thin"])
    c = mix(c, TONES["thin"], thin * 0.60)
    c = mix(c, TONES["gland"], np.clip(gland * thin * 0.55, 0, 1))
    c = mix(c, TONES["string"], np.clip(look["string"] * 0.6, 0, 1))
    c = mix(c, TONES["crack"], np.clip(look["crease"] * 0.80, 0, 0.8))
    # Hollows see less light than humps. Measured at three sizes.
    shade = sum(
        np.clip((gaussian_filter(height, r * scale) - height) / (r * 0.0009), -0.5, 2.0) * w
        for r, w in ((2, 0.08), (6, 0.15), (18, 0.17))
    )
    return np.clip(c * np.exp(-shade[..., None] * [0.80, 0.98, 1.25]), 0, 1)


def tools():
    """Everything that is scattered over the whole sphere before it is painted."""
    centre, radius, *_ = glands()
    return {
        "plates": cKDTree(blue_noise_sphere(520, 3, relax=1) * WIDE),
        "crumbs": cKDTree(blue_noise_sphere(3800, 4, relax=1) * WIDE),
        "mat": threads(52000, 21, (0.03, 0.11), (0.0016, 0.0036), 0.9, 9),
        "strings": strings(),
        "glands": cKDTree(centre), "gland size": radius,
    }


def main():
    out = Path(sys.argv[1])
    size = int(sys.argv[2]) if len(sys.argv) > 2 else 1024
    out.mkdir(parents=True, exist_ok=True)
    start = time.time()
    kit = tools()
    colours, heights = [], []
    pad, border = round(size * ATLAS_PAD), round(size * 0.07)
    trim = slice(border - pad, pad - border)
    ring = slice(border - pad - 1, pad + 1 - border)
    keep = slice(pad, -pad)
    for face in FACES:
        d = face_directions(face, size, border=border)
        height, look = evaluate(d, face, size, border, kit)
        colour = to_srgb(paint(d, height, look, kit, size / 1024))[trim, trim]
        sx, sy = surface_slopes(height[ring, ring], d[ring, ring])
        slopes = np.stack([sx, sy, 0 * sx], -1)[keep, keep].reshape(size // 2, 2, size // 2, 2, 3).mean((1, 3))
        colours.append(colour)
        heights.append(height[trim, trim])
        for name, image in (("color", colour[keep, keep]), ("relief", slopes / SLOPE_RANGE * 0.5 + 0.5)):
            image = (np.clip(image, 0, 1) * 255 + 0.5).astype(np.uint8)
            Image.fromarray(image).save(out / f"pith-{name}-{face}.png")
        print(face, round(time.time() - start, 1), "s, slope p50 p95", np.percentile(np.hypot(sx, sy), [50, 95]).round(3))

    atlas = lambda f: np.concatenate([np.concatenate(f[:3], 1), np.concatenate(f[3:], 1)], 0)
    Image.fromarray((np.clip(atlas(colours), 0, 1) * 255 + 0.5).astype(np.uint8)).save(out / "pith-atlas-color.png")
    np.save(out / "pith-atlas-height.npy", atlas(heights).astype(np.float32))


if __name__ == "__main__":
    main()
