"""Paints the skin of the fruit onto a cube map: oil glands, colour, relief.

    python rind.py <out dir> [face size]

Writes, per cube face, a colour image, a relief image whose red and green are
surface slopes and whose blue marks the oil glands, and a small image of how the
skin turns from green to orange. Also writes 3x2 atlases of colour and height
for the Blender scenes.
"""

import sys
import time
from pathlib import Path

import numpy as np
from PIL import Image
from scipy.spatial import cKDTree

sys.path.append(str(Path(__file__).parents[1] / "lib"))
from shape import ATLAS_PAD  # noqa: E402
from fields import (  # noqa: E402
    FACES, blue_noise_sphere, face_directions, fbm, mix, smoothstep, srgb,
    surface_slopes, to_srgb,
)

SLOPE_RANGE = 0.5  # slopes of +-0.5 map to 0..1

RIPE = dict(
    ground=srgb("#f58c12"), warm=srgb("#ef6f08"), gland=srgb("#d64e04"),
    blush=srgb("#e65a08"), yellow=srgb("#f7a01f"), green=srgb("#9c9a2a"),
)


def glands():
    """Two sizes of oil gland. The small ones fill gaps between the large."""
    rng = np.random.default_rng(4)
    big = blue_noise_sphere(5200, 11, relax=3)
    many = blue_noise_sphere(16000, 12, relax=3)
    gap, _ = cKDTree(big).query(many)
    small = many[gap > 0.027]
    small = small[rng.random(len(small)) < 0.62]
    centre = np.concatenate([big, small])
    radius = np.concatenate(
        [rng.normal(0.0158, 0.0032, len(big)), rng.normal(0.0092, 0.0022, len(small))]
    ).clip(0.005, 0.022)
    depth = np.concatenate(
        [rng.normal(1.0, 0.24, len(big)), rng.normal(0.45, 0.14, len(small))]
    ).clip(0.1, 1.7)
    # Glands crowd and flatten on the shoulder, and stand prouder underneath.
    depth *= 0.75 + 0.35 * smoothstep(0.6, -0.8, centre[:, 1])
    dark = rng.normal(1.0, 0.22, len(centre)).clip(0.3, 1.5)
    return centre, radius, depth, dark


def marks():
    """Small natural blemishes: specks, and corky scratches by the stem."""
    rng = np.random.default_rng(31)
    pts, size, strength = [], [], []
    for p in blue_noise_sphere(150, 77, relax=1):
        pts.append(p)
        size.append(rng.uniform(0.0025, 0.0075))
        strength.append(rng.uniform(0.15, 0.6))
    for _ in range(46):
        theta, phi = rng.uniform(0.13, 0.42), rng.uniform(0, 2 * np.pi)
        turn, length = rng.uniform(-0.6, 0.6), rng.uniform(0.02, 0.07)
        for k in np.linspace(0, 1, 9):
            th = theta + np.cos(turn) * k * length
            ph = phi + np.sin(turn) * k * length / np.sin(theta) + rng.normal(0, 0.006)
            pts.append([np.sin(th) * np.cos(ph), np.cos(th), np.sin(th) * np.sin(ph)])
            size.append(rng.uniform(0.0022, 0.0045))
            strength.append(rng.uniform(0.2, 0.75))
    return np.array(pts), np.array(size), np.array(strength)


def evaluate(d, gland, tree, mark, mark_tree):
    centre, radius, depth, dark = gland
    dist, idx = tree.query(d.reshape(-1, 3), k=6, workers=-1)
    dist = dist.reshape(*d.shape[:-1], 6)
    idx = idx.reshape(*d.shape[:-1], 6)
    wobble = 1 + 0.42 * fbm(d, 58, 2, seed=3)[..., None]
    q = dist * wobble / radius[idx]
    pit = (np.exp(-(q**2) * 1.15) * depth[idx]).sum(-1)
    dot = (np.exp(-(q**2) * 1.9) * dark[idx]).max(-1)

    theta = np.arccos(np.clip(d[..., 1], -1, 1))
    shoulder = 1 - smoothstep(0.1, 0.5, theta)

    height = -pit * 0.0052
    height += fbm(d, 6.5, 2, seed=41) * 0.0075
    height += fbm(d, 17, 2, seed=43) * 0.0026
    height += fbm(d, 46, 2, seed=47) * 0.0011
    height += fbm(d, 210, 2, seed=53) * 0.00016
    height += fbm(d, 30, 2, seed=59, ridged=True) * 0.0022 * shoulder

    broad = fbm(d, 1.5, 3, seed=61)
    patch = fbm(d, 4.2, 3, seed=67)
    c = mix(RIPE["ground"], RIPE["warm"], np.clip(0.42 + broad * 0.9 + patch * 0.35, 0, 1))
    c = mix(c, RIPE["yellow"], np.clip(patch * 1.1 - broad * 0.5 - 0.12, 0, 0.55))
    c = mix(c, RIPE["blush"], np.clip(broad * 1.5 - 0.35, 0, 0.5))
    c = mix(c, RIPE["gland"], np.clip(dot * 0.5, 0, 0.7))
    # Pale skin between glands, where oil is thinnest
    c = mix(c, RIPE["yellow"], np.clip(0.2 - dot, 0, 0.2) * 1.1)
    collar = np.exp(-((theta / 0.16) ** 2))
    c = mix(c, RIPE["green"], np.clip(collar * (0.75 + patch), 0, 0.7))
    c = c * (1 + 0.05 * fbm(d, 90, 2, seed=71))[..., None]

    m_pts, m_size, m_strength = mark
    md, mi = mark_tree.query(d.reshape(-1, 3), k=2, workers=-1)
    md, mi = md.reshape(*d.shape[:-1], 2), mi.reshape(*d.shape[:-1], 2)
    ragged = 1 + 0.5 * fbm(d, 260, 2, seed=73)[..., None]
    scar = (np.exp(-((md * ragged / m_size[mi]) ** 2)) * m_strength[mi]).max(-1)
    c = mix(c, srgb("#a8794a"), np.clip(scar, 0, 0.8))
    height += scar * 0.0007
    return height, np.clip(c, 0, 1), np.clip(dot, 0, 1)


def turning(d):
    """How the colour breaks: red is when a spot turns (0 first, 1 last), green
    is how pale the unripe skin is there, blue a fine mottle at the frontier.

    Colour starts underneath and reaches the shoulder around the stem last.
    """
    up = smoothstep(-1.1, 1.0, d[..., 1])
    patch = fbm(d, 1.15, 4, seed=81) * 0.62 + fbm(d, 3.4, 3, seed=83) * 0.24
    when = 0.08 + 0.62 * up + patch + 0.12 * smoothstep(0.75, 1.0, d[..., 1])
    pale = 0.45 + fbm(d, 2.1, 4, seed=87) * 0.95 - 0.22 * d[..., 1]
    mottle = 0.5 + fbm(d, 24, 3, seed=89) * 0.9
    return np.clip(np.stack([when, pale, mottle], -1), 0, 1)


def main():
    out = Path(sys.argv[1])
    size = int(sys.argv[2]) if len(sys.argv) > 2 else 1024
    out.mkdir(parents=True, exist_ok=True)
    start = time.time()
    gland = glands()
    tree = cKDTree(gland[0])
    mark = marks()
    mark_tree = cKDTree(mark[0])
    print("glands", len(gland[0]))

    colours, heights, steep = [], [], []
    pad = round(size * ATLAS_PAD)
    keep = slice(pad, -pad)
    for face in FACES:
        d = face_directions(face, size, border=pad + 1)
        height, colour, dot = evaluate(d, gland, tree, mark, mark_tree)
        sx, sy = surface_slopes(height, d)
        steep.append(np.hypot(sx, sy))
        relief = np.stack(
            [sx / SLOPE_RANGE * 0.5 + 0.5, sy / SLOPE_RANGE * 0.5 + 0.5, dot[1:-1, 1:-1]], -1
        )
        colour = to_srgb(colour[1:-1, 1:-1])
        colours.append(colour)
        heights.append(height[1:-1, 1:-1])
        for name, image in (("color", colour), ("relief", relief)):
            image = image[keep, keep]
            Image.fromarray((np.clip(image, 0, 1) * 255 + 0.5).astype(np.uint8)).save(
                out / f"rind-{name}-{face}.png"
            )
        slow = turning(face_directions(face, size // 4))
        Image.fromarray((slow * 255 + 0.5).astype(np.uint8)).save(out / f"turn-relief-{face}.png")
        print(face, round(time.time() - start, 1), "s")

    steep = np.concatenate([s.ravel() for s in steep])
    print("slope p50 p95 p99.9", np.percentile(steep, [50, 95, 99.9]).round(3))
    atlas = lambda f: np.concatenate([np.concatenate(f[:3], 1), np.concatenate(f[3:], 1)], 0)
    Image.fromarray((atlas(colours) * 255 + 0.5).astype(np.uint8)).save(out / "rind-atlas-color.png")
    height = atlas(heights).astype(np.float32)
    np.save(out / "rind-atlas-height.npy", height)
    print("height range", height.min(), height.max())


if __name__ == "__main__":
    main()
