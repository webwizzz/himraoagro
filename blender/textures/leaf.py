"""Paints one citrus leaf, flat: colour above and below, relief and thickness.

    python leaf.py <out dir>

The image covers a rectangle of the flat leaf, stem at the left, tip at the
right. scenes/twig.py cuts the outline and bends it into shape.
"""

import sys
from pathlib import Path

import numpy as np
from PIL import Image
from scipy.spatial import cKDTree

sys.path.append(str(Path(__file__).parents[1] / "lib"))
from fields import fbm, mix, smoothstep, srgb, to_srgb  # noqa: E402
from leaf_shape import HALF, half_width  # noqa: E402

W, H = 1792, 768


def veins(seed):
    """Midrib, side veins that loop into each other, and a fine net."""
    rng = np.random.default_rng(seed)
    pts, width, order = [], [], []

    def add(line, w0, w1, rank):
        for k, p in enumerate(line):
            pts.append(p)
            width.append(w0 + (w1 - w0) * k / (len(line) - 1))
            order.append(rank)

    x = np.linspace(-0.02, 0.992, 700)
    add(np.stack([x, 0.0022 * np.sin(x * 9)], -1), 0.0062, 0.0012, 0)
    for side in (-1, 1):
        starts = np.linspace(0.05, 0.9, 11) + rng.normal(0, 0.012, 11)
        ends = []
        for k, x0 in enumerate(starts):
            reach = rng.uniform(0.80, 0.88)
            lean = np.interp(x0, [0, 1], [0.62, 0.95]) * rng.uniform(0.9, 1.1)
            t = np.linspace(0, 1, 160)
            y = half_width(min(x0 + 0.09, 0.97)) * reach * t
            xs = x0 + y * lean * (0.72 + 0.55 * t**2)
            wave = 0.0016 * np.sin(t * 17 + k * 2.1) * t
            line = np.stack([xs, side * (y + wave)], -1)
            add(line, 0.0026, 0.0011, 1)
            ends.append(line[-1])
        for a, b in zip(ends[:-1], ends[1:]):
            t = np.linspace(0, 1, 90)[:, None]
            mid = (a + b) / 2
            mid[1] = side * half_width(np.clip(mid[0], 0.01, 0.99)) * 0.93
            add((1 - t) ** 2 * a + 2 * t * (1 - t) * mid + t**2 * b, 0.0011, 0.0010, 2)
        for a, b in zip(starts[:-1], starts[1:]):  # weaker veins between the main ones
            x0 = (a + b) / 2 + rng.normal(0, 0.006)
            t = np.linspace(0, 1, 90)
            y = half_width(min(x0 + 0.05, 0.97)) * rng.uniform(0.4, 0.62) * t
            add(np.stack([x0 + y * 0.8, side * y], -1), 0.0013, 0.0006, 2)
    return np.array(pts), np.array(width), np.array(order)


def main():
    out = Path(sys.argv[1])
    out.mkdir(parents=True, exist_ok=True)
    x = (np.arange(W) + 0.5) / W
    y = (1 - (np.arange(H) + 0.5) / H * 2) * HALF
    x, y = np.meshgrid(x, y)
    flat = np.stack([x, y], -1).reshape(-1, 2)
    p3 = np.stack([x, y, np.zeros_like(x)], -1)

    warp = np.stack([fbm(p3, 16, 2, seed=1), fbm(p3, 16, 2, seed=2)], -1) * 0.0035
    pts, width, order = veins(7)
    ranks, dist = [], np.inf
    for r in range(3):
        own = order == r
        d, i = cKDTree(pts[own]).query(flat + warp.reshape(-1, 2), k=1, workers=-1)
        d = d.reshape(x.shape)
        dist = np.minimum(dist, d)
        ranks.append(np.exp(-((d / width[own][i].reshape(x.shape)) ** 2)))
    layer = lambda *amount: np.max([v * a for v, a in zip(ranks, amount)], axis=0)

    rng = np.random.default_rng(3)
    cells = rng.uniform([-0.02, -HALF], [1.02, HALF], (3400, 2)) * [1, 1]
    d2, _ = cKDTree(cells).query(flat + warp.reshape(-1, 2) * 0.7, k=2, workers=-1)
    net = np.exp(-(((d2[:, 1] - d2[:, 0]) / 0.0016) ** 2)).reshape(x.shape)
    glands = rng.uniform([0, -HALF], [1, HALF], (9000, 2))
    gd, _ = cKDTree(glands).query(flat, k=1, workers=-1)
    gland = np.exp(-((gd / 0.0011) ** 2)).reshape(x.shape)

    edge = half_width(x) - np.abs(y)
    margin = np.exp(-((edge / 0.0045) ** 2)) * (edge > -0.004)
    broad = fbm(p3, 3.2, 3, seed=11)
    fine = fbm(p3, 26, 3, seed=13)
    pillow = smoothstep(0, 0.022, dist)

    top = mix(srgb("#2f5a1c"), srgb("#1f4714"), np.clip(0.5 + broad * 1.1 + fine * 0.25, 0, 1))
    top = mix(top, srgb("#3f7024"), np.clip(1 - pillow, 0, 1) * 0.35)
    top = mix(top, srgb("#8aa24a"), np.clip(layer(0.78, 0.41, 0.13), 0, 1))
    top = mix(top, srgb("#4d7a2c"), net * 0.13)
    top = mix(top, srgb("#5f8a35"), gland * 0.16)
    top = mix(top, srgb("#8b9b45"), margin * 0.5)
    spots = np.clip(fbm(p3, 34, 2, seed=17) * 3 - 1.55, 0, 1)
    top = mix(top, srgb("#8d8a3c"), spots * 0.35)

    under = mix(srgb("#7d9a55"), srgb("#6b8a48"), np.clip(0.5 + broad + fine * 0.2, 0, 1))
    under = mix(under, srgb("#b7c486"), np.clip(layer(0.8, 0.66, 0.4), 0, 1))
    under = mix(under, srgb("#92ab66"), net * 0.3)
    under = mix(under, srgb("#5f7f3f"), gland * 0.22)

    # How much light gets through: thin blade glows, veins and rib block it
    through = 1 - np.clip(layer(0.9, 0.41, 0.13), 0, 1)
    through *= 0.9 + 0.2 * fine
    through += gland * 0.25 - net * 0.10

    height = -layer(0.0042, 0.0011, 0.0002)
    height += pillow * 0.0011 + fine * 0.00022 + net * -0.00012
    height += fbm(p3, 9, 2, seed=19) * 0.0016

    save = lambda name, a: Image.fromarray((np.clip(a, 0, 1) * 255 + 0.5).astype(np.uint8)).save(out / name)
    save("leaf-top.png", to_srgb(top))
    save("leaf-under.png", to_srgb(under))
    save("leaf-through.png", np.clip(through, 0, 1))
    np.save(out / "leaf-height.npy", height.astype(np.float32))
    print("leaf painted")


if __name__ == "__main__":
    main()
