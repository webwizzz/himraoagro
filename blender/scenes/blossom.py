"""A kinnow flower and the buds beside it, hanging from the end of the twig.

    blender -b -P blossom.py -- look     render it with the twig, open and closed
    blender -b -P blossom.py -- mesh     export blossom.glb with the clip "Bloom"
    blender -b -P blossom.py -- bake     bake the light of the open flower and of the bud

`bake` can be split: `bake petals`, `bake crown`, `bake rest`, `bake closed`, then `bake join`.
Paint the petals first with textures/petal.py.
"""

import sys
from pathlib import Path

import bpy
import numpy as np

HERE = Path(__file__).parents[1]
sys.path[:0] = [str(HERE / "lib"), str(HERE / "textures"), str(Path(__file__).parent)]
import studio  # noqa: E402
from fields import fbm, mix, smoothstep, srgb  # noqa: E402
from leaf_shape import curve  # noqa: E402
from petal import HALF, PETALS, half_width  # noqa: E402

DOWN = np.array([0.0, -1.0, 0.0])
SEAT = np.array([0.0, 0.215, 0.0])  # where petals and stamens join, just above the ovary
BASE = 0.115  # how far from the axis the petals start
OVARY = (np.array([0.0, 0.10, 0.0]), 0.13)

ATLAS = (2048, 2048)
# Atlas cells as x, y, width, height in pixels from the top left
CELLS = {
    **{f"petal-{i}-front": (1024 * (i % 2), 400 * (i // 2), 1024, 400) for i in range(5)},
    **{f"petal-{i}-back": (683 * (i % 3), 1200 + 300 * (i // 3), 682, 300) for i in range(5)},
    **{f"filament-{i}": (204 * (i % 10), 1800 + 70 * (i // 10), 204, 70) for i in range(20)},
    **{f"anther-{i}": (102 * i, 1942, 102, 106) for i in range(20)},
    "bud-0": (1024, 800, 600, 272), "bud-1": (1624, 800, 424, 200), "bud-2": (1624, 1000, 260, 126),
    "bud-cup-0": (1024, 1072, 300, 128), "bud-cup-1": (1324, 1072, 300, 128), "bud-cup-2": (1624, 1126, 260, 74),
    "bud-stalk-0": (1884, 1000, 164, 66), "bud-stalk-1": (1884, 1066, 164, 66), "bud-stalk-2": (1884, 1132, 164, 66),
    "cup": (1366, 1500, 682, 180), "stigma": (1366, 1680, 300, 120),
    "style": (1666, 1680, 382, 60), "stalk": (1666, 1740, 382, 60),
}

# Dense grid of a petal. The web mesh keeps some of its rows and columns.
ROWS, COLS = 281, 121
S = 1 - (1 - np.linspace(0, 1, ROWS)) ** 1.25
Q = np.sin(np.linspace(-1, 1, COLS) * np.pi / 2)

# Lean of a petal from the flower's axis, in degrees, against the distance along it
CLOSED = [(0, 44), (0.1, 35), (0.25, 19), (0.42, 5), (0.55, -4), (0.68, -18), (0.80, -43), (0.90, -69), (1, -90)]
OPEN = [(0, 56), (0.1, 74), (0.25, 83), (0.45, 86), (0.7, 91), (0.9, 98), (1, 104)]
CUP = [(0, 1.05), (0.15, 0.80), (0.4, 0.56), (0.7, 0.56), (0.9, 0.85), (1, 1.05)]

# at: azimuth. lean, tip: extra degrees all along and at the tip. bend: sideways.
# cup: how boat-shaped, left and right. roll: edges turned in (+) or back (-).
# over: does the left and the right edge lie over its neighbour in the bud.
# start: when it begins to open. The outer petals have to go first.
POSES = [
    dict(at=101, length=1.13, lean=-5, tip=6, bend=4, twist=0.10, cup=(1.05, 0.80), roll=(0.10, -0.55), over=(1, 1), start=0.0),
    dict(at=177, length=1.09, lean=5, tip=14, bend=-6, twist=-0.16, cup=(0.75, 1.10), roll=(-0.45, 0.25), over=(0, 0), start=0.15),
    dict(at=246, length=1.16, lean=-2, tip=-12, bend=3, twist=0.58, cup=(0.90, 1.00), roll=(0.20, -0.20), over=(1, 1), start=0.05),
    dict(at=321, length=1.10, lean=1, tip=6, bend=-3, twist=0.05, cup=(1.20, 0.95), roll=(-0.30, 0.45), over=(0, 0), start=0.20),
    dict(at=30, length=1.14, lean=-9, tip=20, bend=7, twist=-0.24, cup=(0.80, 0.95), roll=(0.35, -0.40), over=(1, 0), start=0.10),
]
SPAN = 0.80  # share of the clip that each petal takes

BUNDLES = [3, 4, 2, 4, 3, 4]  # filaments that stay joined for longer
STAMENS = sum(BUNDLES)

STALK = [(0.0, 0.805, 0.0), (0.0, 0.76, 0.0), (0.012, 0.66, 0.010), (0.010, 0.52, 0.014), (0.001, 0.40, 0.004), (0, 0.31, 0)]

# Closed buds: where each stalk runs, which way the bud points, its size and how green it still is
BUDS = [
    dict(path=[(0.0, 0.70, 0.0), (-0.16, 0.655, -0.07), (-0.36, 0.60, -0.22), (-0.50, 0.50, -0.37)],
         aim=(-0.62, -0.60, -0.50), size=0.60, seed=2, young=0.0),
    dict(path=[(0.005, 0.68, 0.0), (0.05, 0.635, -0.14), (0.10, 0.60, -0.34), (0.16, 0.52, -0.52)],
         aim=(0.22, -0.62, -0.76), size=0.43, seed=4, young=0.25),
    dict(path=[(0.0, 0.73, 0.0), (-0.09, 0.70, 0.08), (-0.20, 0.67, 0.22), (-0.27, 0.60, 0.36)],
         aim=(-0.42, -0.42, 0.80), size=0.26, seed=7, young=1.0),
]


# --- Shapes. Everything is a grid of points in web axes, rows x columns, that faces outwards. ---


def smooth(x, table):
    """Smooth curve through (x, y) points."""
    px, py = np.array(table, float).T
    slope = np.gradient(py, px)
    i = np.clip(np.searchsorted(px, x, side="right") - 1, 0, len(px) - 2)
    h = px[i + 1] - px[i]
    t = np.clip((x - px[i]) / h, 0, 1)
    return (
        py[i] * (1 + 2 * t) * (1 - t) ** 2 + slope[i] * h * t * (1 - t) ** 2
        + py[i + 1] * t * t * (3 - 2 * t) + slope[i + 1] * h * t * t * (t - 1)
    )


def outward(phi):
    phi = np.asarray(phi, float)
    return np.stack([np.cos(phi), np.zeros_like(phi), np.sin(phi)], -1)


def running(values, x):
    """Integral of values over x along the first axis, starting at 0."""
    step = np.diff(np.asarray(x, float)).reshape(-1, *[1] * (values.ndim - 1))
    return np.concatenate([np.zeros_like(values[:1]), np.cumsum((values[1:] + values[:-1]) / 2 * step, 0)])


def spine(start, phi, lean, s, length, bend=0.0, twist=0.0):
    """Curve that leaves the flower's axis at angle `lean`, with its frame:
    direction, side and the normal of the inner face."""
    out, side = outward(phi), outward(phi + np.pi / 2)
    sin, cos = np.sin(lean)[:, None], np.cos(lean)[:, None]
    bend, twist = (np.broadcast_to(a, lean.shape)[:, None] for a in (bend, twist))
    t = np.cos(bend) * (sin * out + cos * DOWN) + np.sin(bend) * side
    n = -cos * out + sin * DOWN
    b = np.cross(n, t)
    line = start + running(t, s) * length
    return line, t, b * np.cos(twist) + n * np.sin(twist), n * np.cos(twist) - b * np.sin(twist)


def petal_spine(i, open_, s=S):
    """Middle line of a petal. `open_` runs from 0 to 1 and may differ along it."""
    pose = POSES[i]
    lean = smooth(s, OPEN) + pose["lean"] * smoothstep(0, 0.3, s) + pose["tip"] * smoothstep(0.55, 1, s)
    lean = np.radians(smooth(s, CLOSED) * (1 - open_) + lean * open_)
    bend = np.radians(pose["bend"]) * np.sin(s * np.pi * 0.9) * 1.6 * open_
    phi = np.radians(pose["at"])
    twist = pose["twist"] * smoothstep(0.05, 1, s) * open_
    return spine(SEAT + outward(phi) * BASE, phi, lean, s, pose["length"], bend, twist)


def layers(over, fold):
    """How far an edge is lifted over its neighbour in the bud, or tucked under it."""
    return np.where(over > 0, 0.012 * smoothstep(10, 50, fold), -0.034 * smoothstep(8, 50, fold))


def petal(i, closed):
    """Front and back of a petal, each (ROWS, COLS, 3), and its flat coordinates."""
    spec, pose = PETALS[i], POSES[i]
    phi, length, seed = np.radians(pose["at"]), pose["length"], spec["seed"]
    s, q = S[:, None], Q[None]
    a = np.abs(q)
    pick = lambda pair: np.where(q < 0, pair[0], pair[1])
    width = pick([half_width(spec, S, side)[:, None] for side in (-1, 1)])

    # Half the thickness: fleshy along the middle, thin at the rim, which is round
    body = 0.0165 - 0.004 * s
    rim = np.minimum(0.0085, width * length * 0.6)
    nose = np.clip(width * length / (1.3 * np.maximum(rim, 1e-5)), 2, 40)
    rounded = np.sqrt(np.clip(1 - a**nose, 0, 1)) * np.sqrt(np.clip(1 - ((s - 0.975) / 0.025).clip(0) ** 2, 0, 1))
    thick = body + (rim - body) * a**1.7
    half = thick * rounded
    flat = np.stack([np.broadcast_to(s, width.shape), q * width + np.sign(q) * 0.007 * (1 - rounded)], -1)

    line, _, b, n = petal_spine(i, 0.0 if closed else 1.0)
    if closed:
        # Lies on the bud: each row runs around the axis at its own height
        lean = np.radians(smooth(S, CLOSED))[:, None, None]
        r = np.maximum((line - SEAT) @ outward(phi), 1e-3)[:, None]
        psi = q * width * length / r
        psi = psi / (1 + (psi / 1.25) ** 4) ** 0.25  # never further round than this, near the tip
        away = outward(phi + psi)
        face = np.sin(lean) * DOWN - np.cos(lean) * away
        mid = r[..., None] * away + line[:, None] * [0, 1, 0]
        lift = layers(pick(pose["over"]), np.degrees(np.abs(psi))) + fbm(mid, 2.4, 2, seed=77) * 0.020
        mid = mid - face * (lift - thick)[..., None]
    else:
        shape = np.broadcast_to(np.float64(0), width.shape)
        along = np.stack([shape + s, shape + np.sign(q) * 0.4, shape + seed * 0.77], -1)
        angle = smooth(S, CUP)[:, None] * pick(pose["cup"]) * (1 + fbm(along, 1.7, 2, seed=4) * 0.55) * a**1.25
        angle = angle + 0.17 * (1 - np.exp(-a / 0.09)) * (1 - s**2)
        angle = angle + pick(pose["roll"]) * smoothstep(0.66, 1, a) * smoothstep(0.08, 0.4, s) * (
            1 + fbm(along, 3, 2, seed=5) * 0.8
        )
        angle = angle * np.sign(q)
        across = lambda f: running((f * width * length).T, Q).T
        y, z = across(np.cos(angle)), across(np.sin(angle))
        y, z = y - y[:, COLS // 2, None], z - z[:, COLS // 2, None]
        face = np.cos(angle)[..., None] * n[:, None] - np.sin(angle)[..., None] * b[:, None]
        where = np.stack([shape + s, q * width, shape + seed * 0.31], -1)
        lump = fbm(where * [0.55, 1, 1], 3.2, 2, seed=6) * 0.024 + fbm(where * [0.4, 1, 1], 11, 2, seed=7) * 0.003
        lump = (lump + a**3 * fbm(along, 5, 2, seed=8) * 0.020) * smoothstep(0.02, 0.25, s)
        mid = line[:, None] + b[:, None] * y[..., None] + n[:, None] * z[..., None] + face * lump[..., None]
    return mid + face * half[..., None], mid - face * half[..., None], flat


def sweep(line, side, normal, wide, thick, ang):
    """Tube with an oval section along a curve."""
    section = lambda axis, size, wave: axis[:, None] * (size[:, None] * wave)[..., None]
    return line[:, None] + section(side, wide, np.cos(ang)) + section(normal, thick, np.sin(ang))


def around(count):
    """Angles that make a tube face outwards."""
    return np.linspace(2 * np.pi, 0, count + 1)


def frames(line):
    """Two sides along any curve that is not level."""
    t = np.gradient(line, axis=0)
    a = np.cross(t, [0.0, 0.0, 1.0])
    a /= np.linalg.norm(a, axis=1, keepdims=True)
    b = np.cross(t, a)
    return a, b / np.linalg.norm(b, axis=1, keepdims=True)


def stamen_spine(i, spread, s):
    """Middle line of a filament. `spread` is 0 in the bud and 1 in the open flower."""
    rng = np.random.default_rng(400 + i)
    first = np.cumsum([0, *BUNDLES])
    bundle = np.searchsorted(first, i, side="right") - 1
    off = i - (first[bundle] + (BUNDLES[bundle] - 1) / 2)
    phi = (i + rng.uniform(-0.22, 0.22)) * 2 * np.pi / STAMENS
    length, splay, sway = rng.uniform(0.44, 0.58), rng.normal(0, 4.5), rng.normal(0, 6)
    lean = smooth(s, [(0, 46), (0.2, 19), (0.45, 8), (0.75, 11), (1, 15)]) + splay * smoothstep(0.45, 1, s)
    lean = np.radians(lean - (1 - spread) * (4 + 13 * s))
    bend = np.radians(-off * 3.6 * smoothstep(0.2, 0.6, s) + sway * smoothstep(0.6, 1, s))
    return spine(SEAT + outward(phi) * (0.094 + 0.0065 * (-1) ** i), phi, lean, s, length, bend)


def stamen(i, spread, rows=64, cols=40):
    """Filament and anther of one stamen."""
    rng = np.random.default_rng(500 + i)
    s, ang = np.linspace(0, 1, rows), around(cols)
    line, t, b, n = stamen_spine(i, spread, s)
    wide = smooth(s, [(0, 0.036), (0.25, 0.034), (0.45, 0.031), (0.62, 0.023), (0.78, 0.014), (0.92, 0.008), (1, 0.006)])
    thick = smooth(s, [(0, 0.012), (0.5, 0.0105), (0.85, 0.007), (1, 0.005)])
    filament = sweep(line, b, n, wide, thick, ang)

    # The anther sits on the filament's tip: two pouches with a seam between them
    size, tilt, roll = rng.uniform(0.150, 0.200), rng.normal(0.02, 0.18), rng.normal(0, 0.45)
    axis = t[-1] * np.cos(tilt) + n[-1] * np.sin(tilt)
    front = np.cross(axis, np.cross(n[-1], axis))
    side = np.cross(front, axis)
    front, side = front * np.cos(roll) + side * np.sin(roll), side * np.cos(roll) - front * np.sin(roll)
    k = np.sin(np.linspace(-1, 1, rows) * np.pi / 2)
    full = np.clip(1 - np.abs(k) ** 2.6, 0, 1) ** 0.55 * (1 - 0.13 * k)
    curl = rng.uniform(-0.02, 0.03) * k**2
    middle = line[-1] + front * (0.010 + curl)[:, None] + axis * ((k + 1) / 2 * size - 0.045)[:, None]
    pouch = 1 - 0.50 * seam(ang, 0.5, 0.34) - 0.30 * seam(ang, 1.5, 0.38)
    anther = sweep(middle, np.tile(side, (rows, 1)), np.tile(front, (rows, 1)), full, full, ang) - middle[:, None]
    anther = (anther @ np.outer(side, side) * 0.0235 + anther @ np.outer(front, front) * 0.020) * pouch[None, :, None]
    return filament, middle[:, None] + anther


def seam(ang, at, width):
    return np.exp(-(((ang - at * np.pi) / width) ** 2))


def pistil(rows=130, cols=130):
    """The green style and the sticky knob at its end, the stigma."""
    line, _ = curve([(0, 0.02, 0), (0.004, -0.08, -0.002), (0.012, -0.19, 0.004), (0.010, -0.30, 0.012)], rows)
    r = smooth(np.linspace(0, 1, rows), [(0, 0.043), (0.2, 0.036), (0.7, 0.033), (0.9, 0.038), (1, 0.052)])
    style = sweep(line, *frames(line), r, r, around(cols))
    polar, phi = np.meshgrid(np.linspace(0, np.pi, rows), around(cols), indexing="ij")
    lobes = 1 + 0.012 * np.cos(phi * 9 + 2 * np.sin(phi * 2)) * np.sin(polar) ** 2
    r = 0.086 * np.sin(polar) ** 0.88 * lobes
    y = 0.070 * np.cos(polar) + 0.008 * np.exp(-(((np.pi - polar) / 0.35) ** 2))
    return style, line[-1] + DOWN * 0.028 + outward(phi) * r[..., None] - DOWN * y[..., None]


def cup(rows=100, cols=260, teeth=0.048):
    """Green cup with five blunt teeth: out along its outside, back along the inside.

    Also returns how close each point is to the rim, and to the middle of a tooth.
    """
    k, phi = np.linspace(0, 1, rows)[:, None], around(cols)[None]
    wobble = fbm(outward(phi), 1.8, 2, seed=31)
    tooth = np.abs(np.cos((phi - np.radians(138)) * 2.5 + wobble * 0.5)) ** 1.35 * (1 + 0.5 * wobble)
    out, back = np.clip(k / 0.52, 0, 1), np.clip((1 - k) / 0.48, 0, 1)
    r = np.where(
        k < 0.52,
        smooth(out, [(0, 0.034), (0.22, 0.074), (0.5, 0.127), (0.78, 0.163), (1, 0.178)]),
        smooth(back, [(0, 0.0), (0.45, 0.100), (0.7, 0.145), (0.9, 0.165), (1, 0.178)]),
    )
    y = np.where(
        k < 0.52,
        smooth(out, [(0, 0.330), (0.22, 0.298), (0.5, 0.262), (0.78, 0.222), (1, 0.186)]),
        smooth(back, [(0, 0.228), (0.45, 0.226), (0.7, 0.216), (0.9, 0.199), (1, 0.186)]),
    )
    rim = np.where(k < 0.52, out, back) * np.ones_like(phi)
    r = (r + tooth * rim**5 * teeth * 0.46) * (1 + wobble * 0.05)
    y = y - tooth * rim**5 * teeth
    return outward(phi) * r[..., None] - DOWN * y[..., None], rim, tooth * np.ones_like(k)


def stalk(path, width, rows, cols):
    line, _ = curve(path, rows)
    r = width(np.linspace(0, 1, rows))
    return sweep(line, *frames(line), r, r, around(cols))


def main_stalk(s):
    """Swollen where it joins the twig, wider again at the cup."""
    r = 0.033 + 0.016 * np.exp(-((s / 0.13) ** 2)) + 0.010 * np.exp(-(((s - 0.10) / 0.045) ** 2))
    return r + 0.010 * smoothstep(0.8, 1, s)


def bud_stalk(bud):
    size = bud["size"]
    return lambda s: 0.012 + 0.018 * size + 0.010 * np.exp(-((s / 0.1) ** 2)) + 0.012 * size * smoothstep(0.8, 1, s)


def beside(points, bud):
    """From the flower's own frame to where a bud beside it hangs."""
    y = -np.array(bud["aim"]) / np.linalg.norm(bud["aim"])
    x = np.cross(y, [0.3, 0.1, 1.0])
    x /= np.linalg.norm(x)
    turn = np.stack([x, y, np.cross(x, y)], -1)
    return np.array(bud["path"][-1]) + ((points - [0, 0.315, 0]) * bud["size"]) @ turn.T


def bud_skin(bud, rows=160, cols=240, painted=None):
    """The outside of a closed bud: five petals lying over each other.

    Returns points and, if the painted petals are given, colour and relief.
    """
    s, phi = np.linspace(0, 1, rows) ** 0.92, around(cols)
    lean = np.radians(smooth(s, CLOSED))
    line, _, _, _ = spine(SEAT, 0.0, lean, s, 1.12)
    r = BASE + line[:, 0]
    r = (r - r[-1] * smoothstep(0.8, 1, s))[:, None]
    top = np.full((rows, cols + 1), -1.0)
    colour, relief = np.zeros((rows, cols + 1, 3)), np.zeros((rows, cols + 1))
    for i, pose in enumerate(POSES):
        which = (i + bud["seed"]) % 5
        turn = (phi - np.radians(pose["at"] + bud["seed"] * 40) + np.pi) % (2 * np.pi) - np.pi
        pick = lambda pair: np.where(turn < 0, pair[0], pair[1])
        width = pick([half_width(PETALS[which], s, side)[:, None] * 1.12 for side in (-1, 1)])
        reach = np.clip(width / np.maximum(r, 1e-3), 0.68, 1.2)
        edge = np.clip(np.abs(turn) / reach, 0, 1)
        layer = layers(pick(pose["over"]), np.degrees(np.abs(turn))) - 0.016 * (1 - np.sqrt(1 - edge**26))
        won = (np.abs(turn) < reach) & (layer > top)
        top = np.where(won, layer, top)
        if painted:
            picture, height = painted[which]
            tall, wide = height.shape
            row = np.clip((0.5 - turn * r / 1.12 / HALF / 2) * tall, 0, tall - 1).astype(int)
            col = np.broadcast_to(np.clip(s[:, None] * wide, 0, wide - 1).astype(int), row.shape)
            colour = np.where(won[..., None], picture[row, col], colour)
            relief = np.where(won, height[row, col], relief)
    away = outward(phi)
    face = np.cos(lean)[:, None, None] * away - np.sin(lean)[:, None, None] * DOWN
    p = r[..., None] * away + line[:, None] * [0, 1, 0]
    return p + face * (top + fbm(p, 2.4, 2, seed=70 + bud["seed"]) * 0.024)[..., None], colour, relief


def shapes(closed=False):
    """Every part as a dense, smooth grid: {name: points}."""
    parts = {}
    for i in range(5):
        parts[f"petal-{i}-front"], back, _ = petal(i, closed)
        parts[f"petal-{i}-back"] = back[:, ::-1]
    for i in range(STAMENS):
        parts[f"filament-{i}"], parts[f"anther-{i}"] = stamen(i, 0 if closed else 1)
    parts["style"], parts["stigma"] = pistil()
    parts["cup"], _, _ = cup()
    parts["stalk"] = stalk(STALK, main_stalk, 200, 60)
    for k, bud in enumerate(BUDS):
        parts[f"bud-{k}"] = beside(bud_skin(bud)[0], bud)
        parts[f"bud-cup-{k}"] = beside(cup(64, 160, 0.06)[0], bud)
        parts[f"bud-stalk-{k}"] = stalk(bud["path"], bud_stalk(bud), 140, 44)
    return parts


def flat_uv(name, grid):
    """Where each point of a part lies in its own cell, 0 to 1."""
    if name.startswith("petal"):
        _, i, side = name.split("-")
        flat = petal(int(i), False)[2]
        uv = np.stack([flat[..., 0], flat[..., 1] / HALF * 0.5 + 0.5], -1)
        return uv if side == "front" else uv[:, ::-1]
    rows, cols = grid.shape[:2]
    v, u = np.meshgrid(np.linspace(1, 0, rows), np.linspace(0, 1, cols), indexing="ij")
    long = "stalk" in name or name.startswith(("filament", "style"))
    return np.stack([1 - v, u] if long else [u, v], -1)


def atlas_uv(name, uv):
    """Cell coordinates to atlas coordinates, inset so nothing bleeds."""
    x, y, w, h = CELLS[name]
    pad = 5
    px = x + pad + np.clip(uv[..., 0], 0, 1) * (w - 2 * pad)
    py = y + pad + (1 - np.clip(uv[..., 1], 0, 1)) * (h - 2 * pad)
    return np.stack([px / ATLAS[0], 1 - py / ATLAS[1]], -1)


def quads(rows, cols):
    i = np.arange(rows * cols).reshape(rows, cols)
    return np.stack([i[:-1, :-1], i[1:, :-1], i[1:, 1:], i[:-1, 1:]], -1).reshape(-1, 4)


# --- Full detail, for Cycles ---


def flesh(material, roughness, scatter, reach, radius=(1.0, 0.96, 0.75)):
    bsdf = material.node_tree.nodes["Principled BSDF"]
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["IOR"].default_value = 1.42
    bsdf.inputs["Subsurface Weight"].default_value = scatter
    bsdf.inputs["Subsurface Radius"].default_value = radius
    bsdf.inputs["Subsurface Scale"].default_value = reach
    return bsdf


GREEN = (0.45, 1.0, 0.18)


def dense(name, grid):
    """Mesh with its place in the atlas as first UV map and its own cell as second."""
    q = quads(*grid.shape[:2])
    own = flat_uv(name, grid)
    obj = studio.mesh(name, studio.to_blender(grid.reshape(-1, 3)), q, atlas_uv(name, own).reshape(-1, 2)[q.ravel()])
    layer = obj.data.uv_layers.new(name="flat")
    layer.data.foreach_set("uv", own.reshape(-1, 2)[q.ravel()].astype(np.float32).ravel())
    obj.data.uv_layers.active_index = 0
    return obj


def pictured(obj, colour, height, relief):
    """Petal skin from painted images, laid out in the part's own cell."""
    m = bpy.data.materials.new(obj.name)
    nt = m.node_tree
    link = nt.links.new
    uv = nt.nodes.new("ShaderNodeUVMap")
    uv.uv_map = "flat"

    def tex(image):
        node = nt.nodes.new("ShaderNodeTexImage")
        node.image = image
        node.interpolation = "Cubic"
        node.extension = "EXTEND"
        link(uv.outputs["UV"], node.inputs["Vector"])
        return node.outputs["Color"]

    # Petals scatter light over about a third of their thickness: two thirds
    # come back and one third goes through, warmer than it went in
    bsdf = flesh(m, 0.42, 1.0, 0.0078)
    bump = nt.nodes.new("ShaderNodeBump")
    bump.inputs["Distance"].default_value = relief
    link(tex(height), bump.inputs["Height"])
    link(tex(colour), bsdf.inputs["Base Color"])
    link(bump.outputs["Normal"], bsdf.inputs["Normal"])
    obj.data.materials.append(m)
    return obj


def painted(obj, colours, *look):
    """Colour a dense mesh per vertex."""
    layer = obj.data.color_attributes.new("paint", "FLOAT_COLOR", "POINT")
    flat = np.asarray(colours).reshape(-1, 3)
    layer.data.foreach_set("color", np.concatenate([flat, np.ones((len(flat), 1))], 1).astype(np.float32).ravel())
    m = bpy.data.materials.new(obj.name)
    node = m.node_tree.nodes.new("ShaderNodeVertexColor")
    node.layer_name = "paint"
    m.node_tree.links.new(node.outputs["Color"], flesh(m, *look).inputs["Base Color"])
    obj.data.materials.append(m)
    return obj


def pushed(grid, height):
    """Raise a dense grid of points along its own normal."""
    n = np.cross(np.gradient(grid, axis=0), np.gradient(grid, axis=1))
    n /= np.maximum(np.linalg.norm(n, axis=-1, keepdims=True), 1e-9)
    return grid + n * height[..., None]


def pixels(path):
    """A colour image as linear (h, w, 3), row 0 on top."""
    picture = bpy.data.images.load(str(path))
    w, h = picture.size
    c = np.empty(w * h * 4, np.float32)
    picture.pixels.foreach_get(c)
    bpy.data.images.remove(picture)
    c = c.reshape(h, w, 4)[::-1, :, :3]
    return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)


def blend(one, other, amount):
    """Mix two hex colours."""
    return mix(srgb(one), srgb(other), np.clip(amount, 0, 1))


def green_cup(name, grid, rim, tooth):
    grid = pushed(grid, fbm(grid, 24, 3, seed=41) * 0.004 + fbm(grid, 75, 2, seed=42) * 0.0012)
    broad = fbm(grid, 8, 2, seed=44)
    c = blend("#93b152", "#b7c878", 0.5 + fbm(grid, 30, 3, seed=43) * 1.2 + broad * 0.6)
    c = mix(c, srgb("#d8dfa4"), smoothstep(0.80, 1.0, rim) * 0.55)
    c = mix(c, srgb("#a58a4e"), smoothstep(0.90, 1.0, rim + broad * 0.2) * tooth * 0.55)
    c = mix(c, srgb("#d9e0a8"), np.clip(fbm(grid, 85, 2, seed=45) * 3.4 - 1.5, 0, 0.7))
    return painted(dense(name, grid), c, 0.45, 0.6, 0.02, GREEN)


def green_stalk(name, grid, size=1.0):
    ang = around(grid.shape[1] - 1)
    ridges = np.cos(ang * 6 + 0.8)[None] * 0.0013
    grid = pushed(grid, (ridges + fbm(grid * [1, 0.4, 1], 40, 3, seed=51) * 0.0034) * size)
    c = blend("#64873a", "#83a04c", 0.5 + fbm(grid * [1, 0.1, 1], 85, 3, seed=52) * 1.2 + fbm(grid, 5, 2, seed=54) * 0.6)
    c = mix(c, srgb("#aebd78"), np.clip(fbm(grid * [1, 0.7, 1], 120, 2, seed=53) * 3.4 - 1.7, 0, 0.5))
    return painted(dense(name, grid), c, 0.45, 0.45, 0.018, GREEN)


def white_filament(name, grid, i):
    along = np.linspace(0, 1, len(grid))[:, None]
    rib = fbm(grid * [1, 0.2, 1], 75, 2, seed=60 + i)
    c = mix(blend("#fbf7ea", "#f3eed6", 0.5 + rib), srgb("#dbe0a4"), (1 - smoothstep(0, 0.35, along)) * 0.55)
    return painted(dense(name, pushed(grid, rib * 0.003)), c, 0.42, 1.0, 0.008)


def powdery_anther(name, grid, i):
    ang = around(grid.shape[1] - 1)[None]
    rough, grains = fbm(grid, 26, 2, seed=61 + i), fbm(grid, 150, 2, seed=62 + i)
    c = blend("#efb544", "#fbdc7e", 0.45 + rough * 0.9 + grains * 1.4)
    c = mix(c, srgb("#dd9630"), (seam(ang, 0.5, 0.30) + 0.6 * seam(ang, 1.5, 0.30)) * 0.5)
    c = mix(c, srgb("#a9692a"), np.clip(fbm(grid, 14, 2, seed=63 + i) * 2.2 - 0.95, 0, 0.5))
    return painted(dense(name, pushed(grid, rough * 0.0018 + grains * 0.0014)), c, 0.85, 0.35, 0.012, (1.0, 0.45, 0.08))


def flower(closed=False):
    """Every part in full detail, {name: object}."""
    out = studio.out_dir()
    backs = [(pixels(out / f"petal-{i}-back.png"), np.load(out / f"petal-{i}-back.npy")) for i in range(5)]
    parts = {}
    for name, grid in shapes(closed).items():
        kind, _, rest = name.partition("-")
        if kind == "petal":
            colour = studio.image(out / f"{name}.png")
            height = studio.image(np.load(out / f"{name}.npy"), f"{name} relief", data=True)
            made = pictured(dense(name, grid), colour, height, POSES[int(rest[0])]["length"])
        elif kind == "filament":
            made = white_filament(name, grid, int(rest))
        elif kind == "anther":
            made = powdery_anther(name, grid, int(rest))
        elif kind == "style":
            c = blend("#d5dc9a", "#e6e6b8", 0.5 + fbm(grid * [1, 0.2, 1], 60, 3, seed=65))
            made = painted(dense(name, grid), c, 0.4, 0.9, 0.02, (0.8, 1.0, 0.35))
        elif kind == "stigma":
            bumps = fbm(grid, 62, 2, seed=66)
            c = blend("#e3b944", "#d2c05a", 0.5 + fbm(grid, 7, 2, seed=67) * 1.2)
            c = mix(c, srgb("#f0d98c"), np.clip(bumps * 0.7, 0, 0.3))
            made = painted(dense(name, pushed(grid, bumps * 0.0022)), c, 0.24, 0.9, 0.03, (1.0, 0.8, 0.25))
        elif name == "cup":
            made = green_cup(name, grid, *cup()[1:])
        elif name == "stalk":
            made = green_stalk(name, grid)
        elif rest.startswith("cup"):
            made = green_cup(name, grid, *cup(64, 160, 0.06)[1:])
        elif rest.startswith("stalk"):
            made = green_stalk(name, grid, 0.7)
        else:
            bud = BUDS[int(rest)]
            _, colour, relief = bud_skin(bud, 512, 1023, backs)
            colour = mix(colour, srgb("#a9c070"), bud["young"] * 0.6)
            images = (studio.image(a, f"{name} {k}", data=True) for k, a in (("colour", colour), ("relief", relief)))
            made = pictured(dense(name, grid), *images, bud["size"])
        parts[name] = made
    return parts


def ovary():
    """The fruit itself, still tiny. The website draws it, here it only shades the flower."""
    from shape import cube_sphere, fruit_point

    d, faces, _ = cube_sphere(24)
    centre, size = OVARY
    return plain("Ovary", centre + fruit_point(d) * size, faces, "#6f9a3a")


def plain(name, points, faces, colour):
    obj = studio.mesh(name, studio.to_blender(points), faces)
    m = bpy.data.materials.new(name)
    m.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = (*srgb(colour), 1)
    obj.data.materials.append(m)
    return obj


# --- The mesh for the web, with its bones ---

BONES = 8  # in every petal
FRAMES = 30
# Rows and columns of each kind of grid that the web mesh keeps
KEEP = {
    "petal": (57, [0, 3, 8, 15, 25, 37, 49, 60, 71, 83, 95, 105, 112, 117, 120]),
    "filament": (11, 8), "anther": (9, 10), "style": (7, 10), "stigma": (15, 20),
    "cup": (22, 50), "stalk": (18, 12), "bud": (17, 28), "bud-cup": (13, 30), "bud-stalk": (10, 8),
}
# How the website shades each kind: roughness, and how white it is
LOOKS = {
    "petal": (0.42, 1.0), "filament": (0.42, 1.0), "anther": (0.85, 0.4),
    "style": (0.40, 0.4), "stigma": (0.24, 0.3), "bud": (0.42, 1.0),
}
GREENS = (0.45, 0.0)
# Parts that open, wither and fall together: petals are 0 to 4
CROWN, SIDE, CUP_END = 5, 6, 7


def kind_of(name):
    return "-".join(word for word in name.split("-") if not word.isdigit() and word not in ("front", "back"))


def slot_of(name):
    if name.startswith("petal"):
        return int(name[6])
    if name.startswith("bud"):
        return SIDE
    return CUP_END if name in ("cup", "stalk") else CROWN


def thin(name, grid):
    """The part of a dense grid that goes to the website."""
    rows, cols = KEEP[kind_of(name)]
    rows = np.linspace(0, grid.shape[0] - 1, rows).round().astype(int)
    cols = cols if isinstance(cols, list) else np.linspace(0, grid.shape[1] - 1, cols + 1).round().astype(int)
    return grid[np.ix_(rows, cols)]


def surface_frames(grid):
    """Rotation of the surface at every grid point: along the rows, across them, and its normal."""
    a, across = np.gradient(grid, axis=0), np.gradient(grid, axis=1)
    n = np.cross(a, across)
    a[-1], n[-1] = a[-4], n[-4]  # the rows meet in one point at the tip
    a /= np.maximum(np.linalg.norm(a, axis=-1, keepdims=True), 1e-9)
    n /= np.maximum(np.linalg.norm(n, axis=-1, keepdims=True), 1e-9)
    return np.stack([a, np.cross(n, a), n], -1)


def opened(i, t, s):
    """How far open each part of petal i is at clip time t. The tip follows the base."""
    own = np.clip((t - POSES[i]["start"]) / SPAN, 0, 1)
    return smoothstep(0, 1, np.clip(own * 1.35 - 0.35 * s, 0, 1))


def spread(t):
    return smoothstep(0.25, 1, t)


def chains():
    """Bone chains in the open flower, and how each bone has turned at every frame."""
    points, turns = {}, {}
    pick = lambda line, at: np.stack([np.interp(at, S, line[:, k]) for k in range(3)], -1)
    frame = lambda parts: np.stack(parts[1:], -1)
    times = np.linspace(0, 1, FRAMES + 1)
    middle = (np.arange(BONES) + 0.5) / BONES
    for i in range(5):
        points[f"Petal{i}"] = pick(petal_spine(i, 1.0)[0], np.linspace(0, 1, BONES + 1))
        rest = frame(petal_spine(i, 1.0, middle))
        turns[f"Petal{i}"] = [
            frame(petal_spine(i, opened(i, t, middle), middle)) @ rest.swapaxes(1, 2) for t in times
        ]
    middle = np.array([0.25, 0.75, 1.0])
    for i in range(STAMENS):
        line, along, _, _ = stamen_spine(i, 1, S)
        points[f"Stamen{i}"] = np.concatenate([pick(line, [0, 0.5, 1]), line[-1:] + along[-1:] * 0.14])
        rest = frame(stamen_spine(i, 1, middle))
        turns[f"Stamen{i}"] = [frame(stamen_spine(i, spread(t), middle)) @ rest.swapaxes(1, 2) for t in times]
    points["Style0"] = np.array([[0, 0.02, 0], [0.008, -0.14, 0], [0.010, -0.36, 0.012]])
    for k, bud in enumerate(BUDS):
        ends, _ = curve(bud["path"], 3)
        points[f"Bud{k}"] = np.concatenate([ends, beside(np.array([[0, -0.6, 0]]), bud)])
    return points, turns


def bone_place(name, uv):
    """The chain a point hangs on, and how far along it, in bones."""
    kind, _, rest = name.partition("-")
    if kind == "petal":
        return f"Petal{rest[0]}", uv[..., 0] * BONES
    if kind == "filament":
        return f"Stamen{rest}", uv[..., 0] * 2
    if kind == "anther":
        return f"Stamen{rest}", np.full(uv.shape[:-1], 2.5)
    if kind == "style":
        return "Style0", uv[..., 0] * 2
    if kind == "stigma":
        return "Style0", np.full(uv.shape[:-1], 1.5)
    return f"Bud{rest[-1]}", uv[..., 0] * 2 if "stalk" in rest else np.full(uv.shape[:-1], 2.5)


def gathered(names, open_, closed=None):
    """One mesh from several thinned grids, with a dict of data per vertex."""
    data = dict(points=[], uv=[], bone=[], along=[], look=[], bud=[], tilt=[])
    faces, count = [], 0
    for name in names:
        grid, own = thin(name, open_[name]), thin(name, flat_uv(name, open_[name]))
        faces.append(quads(*grid.shape[:2]) + count)
        size = grid.shape[0] * grid.shape[1]
        count += size
        data["points"].append(grid.reshape(-1, 3))
        data["uv"].append(atlas_uv(name, own).reshape(-1, 2))
        data["look"].append(np.tile([*LOOKS.get(kind_of(name), GREENS), slot_of(name) / 8], (size, 1)))
        if closed is None:
            continue
        bone, along = bone_place(name, own)
        data["bone"] += [bone] * size
        data["along"].append(along.ravel())
        data["bud"].append(thin(name, closed[name]).reshape(-1, 3))
        turn = surface_frames(closed[name]) @ surface_frames(open_[name]).swapaxes(-1, -2)
        data["tilt"].append(thin(name, turn).reshape(-1, 3, 3))
    return np.concatenate(faces), {k: np.concatenate(v) if len(v) and k != "bone" else v for k, v in data.items()}


def vector(turns):
    """Rotation matrices as axis times angle."""
    angle = np.arccos(np.clip((np.trace(turns, axis1=1, axis2=2) - 1) / 2, -1, 1))
    odd = turns - turns.swapaxes(1, 2)
    axis = np.stack([odd[:, 2, 1], odd[:, 0, 2], odd[:, 1, 0]], -1)
    return axis / np.maximum(np.linalg.norm(axis, axis=1, keepdims=True), 1e-9) * angle[:, None]


def web_mesh():
    import rig
    from export import attribute, glb
    from mathutils import Matrix, Quaternion

    open_, closed = shapes(), shapes(closed=True)
    points, turns = chains()
    armature = rig.skeleton("BlossomRig", points)
    fixed = ["cup", "stalk"]
    faces, data = gathered([name for name in open_ if name not in fixed], open_, closed)
    flower_ = studio.mesh("Flower", studio.to_blender(data["points"]), faces, data["uv"][faces.ravel()])
    rig.bind(flower_, armature, data["bone"], data["along"])

    swap = np.array([[1.0, 0, 0], [0, 0, -1], [0, 1, 0]])  # web axes to Blender's

    def rotations(bone, t):
        chain, _, i = bone.partition(".")
        if chain not in turns:
            return Quaternion()
        now, i = turns[chain][round(t * FRAMES)], int(i)
        turn = now[i] if i == 0 else now[i - 1].T @ now[i]
        return Matrix((swap @ turn @ swap.T).tolist()).to_quaternion()

    rig.animate(armature, "Bloom", FRAMES, rotations)

    # Bones alone cannot curl a petal around the bud. What is missing goes
    # along per vertex: a push and a tilt, both in the open flower's axes.
    rig.pose(0)
    posed, turn = rig.posed(flower_)
    push = np.einsum("nji,nj->ni", turn, data["bud"] - posed)
    tilt = vector(turn.swapaxes(1, 2) @ data["tilt"])
    petals = data["look"][:, 2] < CROWN / 8
    print("bones miss the bud by", np.linalg.norm(push[petals], axis=1).max().round(3), "at most")
    rig.pose(1)
    attribute(flower_, "_PUSH", push * petals[:, None] / 0.12)
    attribute(flower_, "_TILT", tilt * petals[:, None] / np.pi)
    attribute(flower_, "_LOOK", data["look"])

    faces, data = gathered(fixed, open_)
    cup_ = studio.mesh("Cup", studio.to_blender(data["points"]), faces, data["uv"][faces.ravel()])
    attribute(cup_, "_LOOK", data["look"])
    glb(studio.out_dir() / "blossom.glb", [armature, flower_, cup_], attributes=True, animated=True)


# --- Light ---

GROUPS = {
    "petals": lambda name: name.startswith("petal"),
    "crown": lambda name: name.startswith(("filament", "anther", "style", "stigma")),
    "rest": lambda name: name.startswith(("cup", "stalk", "bud")),
}


def bake(group):
    """Bakes one group of parts. All the others are there to shade it."""
    import twig
    from bake import bake_transfer

    studio.reset()
    for name, obj in twig.build(high=False).items():
        obj.hide_render = name in ("calyx", "stub") or name.endswith("under")
        obj.data.materials.append(bpy.data.materials.new(name))
        obj.active_material.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = (*srgb("#5f8038"), 1)
    ovary()
    closed = group == "closed"
    parts = flower(closed)
    own = [obj for name, obj in parts.items() if (not GROUPS["rest"](name) if closed else GROUPS[group](name))]
    size = (ATLAS[0] // 2, ATLAS[1] // 2) if closed else ATLAS
    baked = bake_transfer(own, size, samples=192, normal=not closed)
    np.savez(studio.out_dir() / f"blossom-{group}.npz", **{k: v.astype(np.float16) for k, v in baked.items()})


def bake_join():
    """Puts the groups together into one atlas."""
    from bake import save, save_transfer

    out = studio.out_dir()
    sheets = {}
    for group, mine in GROUPS.items():
        baked = np.load(out / f"blossom-{group}.npz")
        for key in baked.files:
            source = baked[key].astype(np.float32)
            sheet = sheets.setdefault(key, np.full_like(source, 0.5 if key == "light" else 0))
            for name in filter(mine, CELLS):
                x, y, w, h = CELLS[name]
                sheet[y : y + h, x : x + w] = source[y : y + h, x : x + w]
    save_transfer(out, "blossom", sheets)
    packed = np.load(out / "blossom-closed.npz")["light"].astype(np.float32)
    save(out / "blossom-packed.png", packed.repeat(2, 0).repeat(2, 1), colour=True)


def look():
    import twig

    for state in ("open", "closed"):
        scene = studio.reset(samples=64, size=(900, 900))
        scene.view_settings.exposure = 0.9
        stem = [obj for name, obj in twig.build().items() if name != "calyx" and not name.endswith("under")]
        for obj in bpy.data.objects:
            obj.hide_render = obj not in stem
        root = bpy.data.objects.new("Root", None)
        bpy.context.collection.objects.link(root)
        for obj in [*stem, *flower(state == "closed").values(), ovary()]:
            obj.parent = root
        studio.camera((0, -6.6, 0.12), (0, 0, 0.12))
        studio.environment("fog")
        for k, turn in enumerate([(-1.2, 0, 0.3), (-0.4, 0, 0)]):
            root.rotation_euler = turn
            studio.render(studio.out_dir().parent / "renders" / f"blossom-{state}-{k}.png")


def main():
    argv = sys.argv[sys.argv.index("--") + 1 :]
    if argv[0] == "look":
        look()
    elif argv[0] == "mesh":
        studio.reset()
        web_mesh()
    else:
        for step in argv[1:] or [*GROUPS, "closed", "join"]:
            bake_join() if step == "join" else bake(step)


if __name__ == "__main__":
    main()
