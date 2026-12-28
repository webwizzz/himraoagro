"""Paints the five petals of a kinnow flower, flat: colour and relief of both sides.

    python petal.py <out dir>

The image covers a rectangle of the flat petal, base at the left, tip at the
right. scenes/blossom.py cuts the same outline and bends it into shape, so the
outline and what makes each petal its own live here.
"""

import sys
from pathlib import Path

import numpy as np

sys.path.append(str(Path(__file__).parents[1] / "lib"))
from fields import fbm, mix, smoothstep, srgb, to_srgb  # noqa: E402

HALF = 0.27  # the image covers y from -HALF to HALF, in petal lengths
W, H = 1536, 830

# width: half the widest part. widest: where that is. shoulder and point: how
# full and how blunt the tip is. bruises: (along, across, size, strength).
# nicks: (along, side, depth, length). All in petal lengths.
PETALS = [
    dict(seed=3, width=0.222, widest=0.55, claw=0.40, shoulder=2.7, point=0.72,
         bruises=[(0.86, 0.96, 0.030, 0.9)], nicks=[(0.83, 1, 0.009, 0.020)]),
    dict(seed=14, width=0.236, widest=0.60, claw=0.38, shoulder=2.3, point=0.66,
         bruises=[], nicks=[(0.66, -1, 0.008, 0.030)]),
    dict(seed=27, width=0.208, widest=0.50, claw=0.42, shoulder=2.5, point=0.80,
         bruises=[(0.47, -1.0, 0.022, 0.8), (0.99, 0.0, 0.022, 0.9)], nicks=[]),
    dict(seed=38, width=0.230, widest=0.57, claw=0.37, shoulder=2.9, point=0.74,
         bruises=[(0.72, 1.0, 0.020, 0.7)], nicks=[(0.42, 1, 0.007, 0.022), (0.91, -1, 0.009, 0.014)]),
    dict(seed=51, width=0.214, widest=0.54, claw=0.41, shoulder=2.4, point=0.70,
         bruises=[(0.95, -0.9, 0.026, 0.85)], nicks=[(0.77, -1, 0.006, 0.040)]),
]


def half_width(petal, s, side):
    """Width of the left (side -1) or right (+1) half of a petal at s, 0 to 1."""
    s = np.clip(np.asarray(s, float), 0, 1)
    body = petal["claw"] + (1 - petal["claw"]) * np.sin(np.clip(s / petal["widest"], 0, 1) * np.pi / 2) ** 1.15
    far = np.clip((s - petal["widest"]) / (1 - petal["widest"]), 0, 1)
    tip = (1 - far ** petal["shoulder"]) ** petal["point"]
    where = np.stack([s, np.full_like(s, 0.37 * side), np.zeros_like(s)], -1)
    wobble = 1 + fbm(where, 3.1, 2, seed=petal["seed"]) * 0.10 + fbm(where, 15, 2, seed=petal["seed"] + 1) * 0.011
    nick = sum(
        (d * np.exp(-(((s - at) / length) ** 2)) for at, k, d, length in petal["nicks"] if k == side),
        np.zeros_like(s),
    )
    return np.maximum(petal["width"] * body * tip * wobble - nick * tip, 0)


def veins(petal):
    """Long veins that follow the outline, fork now and then and meet at the tip.

    Returns four sets of (points in flat coordinates, strength at each point).
    Neighbours are in different sets, so their grooves can overlap.
    """
    rng = np.random.default_rng(petal["seed"])
    sets = [[], [], [], []]

    def add(group, s, q, strength):
        width = np.where(q < 0, half_width(petal, s, -1), half_width(petal, s, 1))
        sets[group].append((np.stack([s, q * width], -1), strength))

    mains = np.linspace(-0.80, 0.80, 11) + rng.normal(0, 0.022, 11)
    for k, q0 in enumerate(mains):
        end = rng.uniform(0.90, 0.975) - 0.10 * abs(q0) ** 3
        s = np.linspace(-0.02, end, 900)
        spread = 0.80 + 0.20 * smoothstep(0.0, 0.42, s) - 0.25 * smoothstep(0.75, 1.0, s)
        sway = 0.016 * np.sin(s * rng.uniform(7, 11) + k * 2.3) + 0.008 * np.sin(s * 23 + k)
        q = q0 * spread + sway
        strength = (1 if k == 5 else 0.62) * (1 - 0.85 * smoothstep(0.5, end, s))
        add(k % 2, s, q, strength)
        for fork in range(rng.integers(2, 4)):
            a = rng.uniform(0.12, 0.66)
            b = min(a + rng.uniform(0.18, 0.40), 0.95)
            t = np.linspace(0, 1, 360)
            lean = (np.sign(q0) if rng.random() < 0.75 else -np.sign(q0)) * rng.uniform(0.05, 0.13)
            s2 = a + (b - a) * t
            q2 = np.interp(s2, s, q) + lean * smoothstep(0, 1, t) ** 0.8 + 0.006 * np.sin(t * 9) * t
            # A fork leaves as strong as its vein and dies out
            fading = np.interp(s2, s, strength) * (1 - smoothstep(0, 1, t))
            add(2 + (k + fork) % 2, s2, np.clip(q2, -0.95, 0.95), fading)
    return [tuple(map(np.concatenate, zip(*lines))) for lines in sets]


def scattered(rng, count, spacing):
    """Random points over the image that keep their distance from each other."""
    from scipy.spatial import cKDTree

    p = rng.uniform([0, -HALF], [1, HALF], (count, 2))
    keep = np.ones(count, bool)
    for i, j in cKDTree(p).query_pairs(spacing):
        keep[max(i, j)] = False
    return p[keep]


def paint(petal):
    """Colour and height of the inside (front) and the outside (back)."""
    from scipy.spatial import cKDTree

    seed = petal["seed"]
    rng = np.random.default_rng(seed + 100)
    x = (np.arange(W) + 0.5) / W
    y = (1 - (np.arange(H) + 0.5) / H * 2) * HALF
    x, y = np.meshgrid(x, y)
    p3 = np.stack([x, y, np.zeros_like(x)], -1)
    noise = lambda freq, octaves, k, stretch=1.0: fbm(p3 * [1 / stretch, 1, 1], freq, octaves, seed=seed + k)

    edge = np.where(y < 0, half_width(petal, x, -1), half_width(petal, x, 1))
    q = np.abs(y) / np.maximum(edge, 1e-3)
    inside = edge - np.abs(y)

    flat = np.stack([x, y], -1).reshape(-1, 2)
    warp = np.stack([noise(24, 2, 1), noise(24, 2, 2)], -1).reshape(-1, 2) * 0.0022
    vein, trough = np.zeros_like(x), np.zeros_like(x)
    for points, strength in veins(petal):
        dist, near = cKDTree(points).query(flat + warp, k=1, workers=-1)
        dist, own = dist.reshape(x.shape), strength[near].reshape(x.shape)
        vein = np.maximum(vein, np.exp(-((dist / 0.0019) ** 2)) * own)
        trough = np.maximum(trough, np.exp(-((dist / 0.0075) ** 2)) * own)

    glands = scattered(rng, 1500, 0.026)
    size = rng.uniform(0.0036, 0.0064, len(glands))
    gd, gi = cKDTree(glands).query(flat + warp * 0.6, k=1, workers=-1)
    gd = (gd / size[gi]).reshape(x.shape)
    shown = rng.uniform(0.25, 1, len(glands))[gi].reshape(x.shape)
    gland = np.exp(-(gd**2)) * shown
    halo = np.exp(-(((gd - 1.55) / 0.55) ** 2)) * shown

    broad = noise(2.6, 3, 11, 1.6)
    cloud = noise(8, 3, 12, 1.8)
    streak = noise(70, 3, 13, 7.0)
    grain = noise(150, 2, 14, 2.2)

    # Creases from lying folded in the bud, mostly down the middle and near the tip
    folds = noise(17, 3, 15, 3.4)
    crease = np.clip(1 - np.abs(folds) * 5.5, 0, 1) ** 2
    crease *= smoothstep(0.0, 0.34, noise(3.0, 2, 16)) * smoothstep(0.10, 0.30, x) * smoothstep(0.0, 0.03, inside)

    bruise = np.zeros_like(x)
    for at, across, radius, amount in petal["bruises"]:
        cy = across * float(half_width(petal, at, 1 if across > 0 else -1))
        d = np.hypot((x - at) * 0.45, y - cy) / radius
        ragged = d + noise(13, 4, 17) * 1.1
        bruise = np.maximum(bruise, amount * (1 - smoothstep(0.0, 1.15, ragged)))
    # Dry brown rim, only here and there
    dry = smoothstep(0.24, 0.46, noise(9, 2, 19)) * np.exp(-((np.maximum(inside, 0) / 0.0042) ** 2))
    specks = np.clip(noise(95, 2, 20) * 4.2 - 2.25, 0, 1)

    base = np.clip(1 - x / 0.20 + streak * 0.55 + broad * 0.35, 0, 1) ** 1.4
    tip = np.exp(-(((1 - x) / 0.055) ** 2)) * np.exp(-((q / 0.9) ** 2))

    def colour(cream, ivory, green, vein_colour, amounts):
        c = mix(srgb(cream), srgb(ivory), np.clip(0.42 + broad * 0.75 + cloud * 0.45, 0, 1))
        c = mix(c, srgb("#f8f2da"), smoothstep(0.72, 1.0, q) * 0.4)
        c = mix(c, srgb(vein_colour), np.clip(vein * amounts["vein"] + trough * amounts["vein"] * 0.35, 0, 1))
        c = mix(c, srgb(vein_colour), np.clip(streak * 0.25, 0, 0.25))
        c = mix(c, srgb(green), base * amounts["base"])
        c = mix(c, srgb("#d3d59a"), tip * 0.5)
        c = mix(c, srgb("#a9b577"), gland * amounts["gland"])
        c = mix(c, srgb("#e3dbb6"), crease * 0.12)
        c = mix(c, srgb("#dccb98"), np.clip(bruise * 1.1, 0, 0.8))
        c = mix(c, srgb("#b38c56"), smoothstep(0.35, 1.0, bruise + (1 - smoothstep(0, 0.012, inside)) * 0.35) * bruise)
        c = mix(c, srgb("#bf9a62"), dry * 0.4)
        return mix(c, srgb("#c9a566"), specks * 0.55)

    front = colour("#fdfbf3", "#f9f5e7", "#d9e09f", "#e8e8c6", dict(vein=0.20, base=0.55, gland=0.20))
    back = colour("#fcf9ee", "#f7f2df", "#c4d27d", "#e2e4bb", dict(vein=0.20, base=0.70, gland=0.55))

    common = grain * 0.00016 + streak * 0.00020 + crease * -0.0006 - bruise * 0.0010 * (1 + noise(60, 3, 21))
    front_height = common - trough * 0.0010 - vein * 0.0003 + cloud * 0.0016 - gland * 0.0007 + halo * 0.0002
    back_height = common + trough * 0.0006 + cloud * 0.0014 - gland * 0.0016 + halo * 0.0005
    return front, back, front_height, back_height


def main():
    from PIL import Image

    out = Path(sys.argv[1])
    out.mkdir(parents=True, exist_ok=True)
    for i, petal in enumerate(PETALS):
        front, back, front_height, back_height = paint(petal)
        for side, colour, height in (("front", front, front_height), ("back", back, back_height)):
            Image.fromarray((to_srgb(colour) * 255 + 0.5).astype(np.uint8)).save(out / f"petal-{i}-{side}.png")
            np.save(out / f"petal-{i}-{side}.npy", height.astype(np.float32))
    print("petals painted")


if __name__ == "__main__":
    main()
