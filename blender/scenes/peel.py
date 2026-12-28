"""The rind, torn open from the stem end and folded out into an irregular flower.

    blender -b -P peel.py -- look <mood> <name> <t,tilt,spin,distance> ...   render some moments
    blender -b -P peel.py -- mesh    export peel.glb
    blender -b -P peel.py -- bake [samples]    measure its light at a few moments, peel-pose.png

The light changes as the peel opens, so it is measured in several poses. Every
vertex has a place in a small image per pose. See `light_image`.
"""

import sys
from pathlib import Path

import bpy
import numpy as np
from mathutils import Vector, geometry

sys.path[:0] = [str(Path(__file__).parents[1] / "lib"), str(Path(__file__).parent)]
import rig  # noqa: E402
import studio  # noqa: E402
from bake import bake_vertices, fill, save  # noqa: E402
from export import attribute, glb  # noqa: E402
from fields import fbm, smoothstep, srgb  # noqa: E402
from shape import ATLAS_PAD, FLESH, PEEL, cube_sphere, fruit_normal, fruit_point  # noqa: E402

STEP = 0.0185  # distance between points along a tear

# Tears as (angle up from the base, azimuth in degrees), from where one stops
# up to where it runs into another. "around" goes round the stem and leaves the
# button on one long piece.
AROUND = [
    (0.45, 318), (0.90, 326), (1.35, 317), (1.62, 322), (1.74, 331), (2.10, 326), (2.45, 336), (2.68, 322), (2.84, 296),
    (2.72, 258), (2.86, 215), (2.70, 172), (2.83, 122), (2.70, 78), (2.62, 42), (2.30, 25), (2.02, 34), (1.88, 27),
    (1.50, 42), (0.95, 36), (0.55, 43),
]
BRANCHES = {
    "bc": ("around", [(0.42, 88), (0.85, 81), (1.25, 90), (1.55, 80), (1.95, 84), (2.4, 64), (2.8, 52)]),
    "cg": ("around", [(1.52, 126), (1.80, 119), (2.05, 130), (2.4, 122), (2.8, 122)]),
    "gd": ("around", [(0.66, 170), (1.05, 177), (1.40, 167), (1.75, 176), (2.1, 186), (2.45, 174), (2.8, 172)]),
    "ef": ("around", [(0.70, 278), (1.10, 270), (1.45, 280), (1.72, 272), (2.1, 284), (2.45, 290), (2.8, 294)]),
    "de": ("gd", [(0.50, 213), (0.95, 206), (1.35, 215), (1.70, 206), (1.95, 192), (2.16, 185)]),
    "bh": ("around", [(1.96, 63), (2.12, 57), (2.32, 63), (2.60, 60)]),
    "ei": ("ef", [(1.30, 255), (1.48, 262), (1.66, 261), (1.86, 270), (1.98, 281)]),
}
# Every piece as the tears around it, anticlockwise seen from outside
OUTLINES = {
    "A": [("around", "start", "end")],
    "B": [("around", "end", "bh"), ("bh", "end", "start")],
    "H": [("bh", "start", "end"), ("around", "bh", "bc"), ("bc", "end", "start")],
    "C": [("bc", "start", "end"), ("around", "bc", "cg"), ("cg", "end", "start")],
    "G": [("cg", "start", "end"), ("around", "cg", "gd"), ("gd", "end", "start")],
    "D": [("gd", "start", "de"), ("de", "end", "start")],
    "E": [("de", "start", "end"), ("gd", "de", "end"), ("around", "gd", "ef"), ("ef", "end", "ei"), ("ei", "end", "start")],
    "I": [("ei", "start", "end"), ("ef", "ei", "start")],
    "F": [("ef", "start", "end"), ("around", "ef", "start")],
}
ORDER = "ABHCGDEIF"  # neighbours, by rising azimuth. H and I are flaps on the sides of B and E.
CENTRE = dict(A=0, B=62, H=62, C=121, G=135, D=193, E=243, I=246, F=298)  # azimuth each piece folds towards
REACH = dict(A=3.46, B=2.72, H=2.72, C=2.78, G=2.76, D=2.10, E=2.78, I=1.99, F=2.76)  # angle from base to tip
FOLD_FROM = 0.22
BONES = {name: 12 if name == "A" else 9 for name in ORDER}
ROWS = np.array([0, 0.14, 0.36, 0.68, 1.0])  # depths across a torn wall, skin to pith
WALL = 0.75  # where the wall ends and the inside begins, in the "depth" the shader sees
POSES = [0, 0.14, 0.28, 0.42, 0.60, 0.80, 1]  # moments at which the light is measured
TEXEL = 0.05  # angle that one texel of the pose image covers
BUTTON = 10.5  # the stem's surroundings stay stiff, at this place along piece A, in bones

# How each piece ends up: (angle from the base, slope of the piece there), where
# 0 lies flat, 1.5 stands upright and the closed fruit has slope = angle
LIE = dict(
    A=[(0.9, 0.34), (1.7, 0.16), (2.5, 0.22), (3.46, 0.80)],
    B=[(0.9, 0.52), (1.6, 0.70), (2.0, 0.66), (2.4, 0.86), (2.72, 1.10)],
    H=[(0.9, 0.52), (1.6, 0.70), (2.0, 0.50), (2.4, 0.12), (2.72, -0.35)],
    C=[(0.9, 0.22), (1.6, 0.06), (2.2, 0.10), (2.78, 0.55)],
    G=[(0.9, 0.30), (1.6, 0.26), (2.2, 0.02), (2.76, -0.25)],
    D=[(0.9, 0.62), (1.5, 0.98), (2.1, 1.25)],
    E=[(0.9, 0.24), (1.3, 0.18), (1.6, 0.14), (2.2, 0.42), (2.78, 1.05)],
    I=[(0.9, 0.24), (1.3, 0.22), (1.6, 0.62), (1.99, 1.15)],
    F=[(0.9, 0.42), (1.6, 0.46), (2.2, 0.30), (2.76, 0.42)],
)
TWIST = dict(A=0.25, B=-0.20, H=-0.20, C=-0.12, G=0.30, D=0.15, E=0.10, I=0.10, F=-0.22)  # over its whole length
WHEN = dict(  # the part of the clip in which it opens
    A=(0.00, 0.82), B=(0.10, 0.90), H=(0.10, 0.92), C=(0.16, 0.94), G=(0.19, 1.00), D=(0.30, 0.97), E=(0.13, 0.95),
    I=(0.13, 0.98), F=(0.06, 0.88),
)


def unit(v):
    return v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-12)


def spot(s, az):
    """Direction at angle s from the base and azimuth az."""
    return np.stack([np.sin(s) * np.cos(az), -np.cos(s), np.sin(s) * np.sin(az)], -1)


def angles(d):
    return np.arccos(np.clip(-d[..., 1], -1, 1)), np.arctan2(d[..., 2], d[..., 0])


def blur(a, radius):
    k = np.exp(-0.5 * (np.arange(-3 * radius, 3 * radius + 1) / radius) ** 2)
    pad = np.pad(a, [(3 * radius,) * 2] + [(0, 0)] * (a.ndim - 1), "edge")
    return np.stack([np.convolve(c, k / k.sum(), "valid") for c in pad.reshape(len(pad), -1).T], -1).reshape(a.shape)


# --- Tears -------------------------------------------------------------------


def arc(points):
    """Smooth curve over the sphere, evenly spaced, and the length along it."""
    p = np.concatenate([[2 * points[0] - points[1]], points, [2 * points[-1] - points[-2]]])
    t = np.linspace(0, 1, 80, endpoint=False)[:, None]
    line = [
        0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - e) * t**2 + (3 * b - a - 3 * c + e) * t**3)
        for a, b, c, e in zip(p[:-3], p[1:-2], p[2:-1], p[3:])
    ]
    line = unit(np.concatenate(line + [points[-1:]]))
    length = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(line, axis=0), axis=1))])
    at = np.linspace(0, length[-1], int(round(length[-1] / STEP)) + 1)
    return unit(np.stack([np.interp(at, length, line[:, k]) for k in range(3)], -1)), at


def zigzag(length, spacing, rng):
    """The way a tear wanders: straight runs, sudden turns, drifting back to its middle."""
    x, y, xs, ys = -spacing, 0.0, [], []
    while x < length[-1] + 2 * spacing:
        xs.append(x)
        ys.append(y)
        x += spacing * (rng.uniform(0.12, 0.35) if rng.random() < 0.38 else rng.uniform(0.6, 1.8))
        y = -0.5 * y + rng.normal(0, 0.8)
    return np.interp(length, xs, ys)


def flat(d, centre):
    """Stereographic map around `centre`, which keeps triangles in shape."""
    a = unit(np.cross([0.3, 0.2, 0.9], centre))
    b = np.cross(centre, a)
    return np.stack([d @ a, d @ b], -1) / (1 + d @ centre)[:, None]


def untangle(line):
    """Pull straight the little loops where a ragged line runs over itself."""
    line = line.copy()
    centre = unit(line.mean(0))
    cross = lambda u, v: u[:, 0] * v[:, 1] - u[:, 1] * v[:, 0]
    for _ in range(3):
        for gap in range(2, 16):
            p = flat(line, centre)
            r, s, q = p[1:-gap] - p[: -gap - 1], p[gap + 1 :] - p[gap:-1], p[gap:-1] - p[: -gap - 1]
            with np.errstate(divide="ignore", invalid="ignore"):
                t, u = cross(q, s) / cross(r, s), cross(q, r) / cross(r, s)
            for i in np.flatnonzero((t > 0) & (t < 1) & (u > 0) & (u < 1)):
                part = np.linspace(0, 1, gap + 2)[1:-1, None]
                line[i + 1 : i + gap + 1] = unit(line[i] * (1 - part) + line[i + gap + 1] * part)
    return line


def torn(points, seed):
    """A ragged line through (angle, azimuth) points. Its two ends stay put."""
    d, at = arc(points)
    rng = np.random.default_rng(seed)
    t = unit(np.gradient(d, axis=0))
    side = np.cross(d, t)
    hold = smoothstep(0, 0.12, at) * smoothstep(0, 0.10, at[-1] - at)
    across_ = zigzag(at, 0.40, rng) * 0.022 + zigzag(at, 0.13, rng) * 0.013 + zigzag(at, 0.045, rng) * 0.0105
    along_ = zigzag(at, 0.12, rng) * 0.008 + zigzag(at, 0.045, rng) * 0.005
    return untangle(unit(d + (side * across_[:, None] + t * along_[:, None]) * hold[:, None]))


def tear_lines():
    """All tears by name, and where on its host each one ends."""
    rad = lambda points: spot(*(np.array(points, float) * [1, np.pi / 180]).T)
    lines, joints = {"around": torn(rad(AROUND), 12)}, {}
    for seed, (name, (host, points)) in enumerate(BRANCHES.items()):
        points = rad(points)
        joints[host, name] = at = int(np.argmin(np.linalg.norm(lines[host] - points[-1], axis=1)))
        points[-1] = lines[host][at]
        lines[name] = torn(points, 40 + 7 * seed)
    return lines, joints


def outline(name, lines, joints):
    """Torn edge of a piece, from the end of one tear over the tip to the end of the next."""
    parts = []
    for line, a, b in OUTLINES[name]:
        index = {"start": 0, "end": len(lines[line]) - 1}
        a, b = (index[k] if k in index else joints[line, k] for k in (a, b))
        parts.append(lines[line][a : b + 1] if a < b else lines[line][b : a + 1][::-1])
    return np.concatenate([parts[0]] + [p[1:] for p in parts[1:]])


# --- Surfaces ----------------------------------------------------------------


def pith_depth(d):
    """How far below the skin the inside of the peel lies. It is pressed thin
    where the ten segments sat and stands up a little between them."""
    s, az = angles(d)
    depth = 0.93 * PEEL + fbm(d, 1.7, 2, seed=31) * 0.016 + fbm(d, 5.0, 2, seed=33) * 0.007
    depth -= 0.004 * np.cos(az * 10 + 0.6) * np.sin(s) ** 2
    return np.clip(depth, 0.05, 0.09)


def pith_edge(rim, seed):
    """The pith tears along its own line: now a little inside the skin's edge,
    now hanging over it, and here and there far back, which bares a lip of skin.
    Gives the line and the directions into the piece."""
    rng = np.random.default_rng(seed)
    at = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(rim, axis=0), axis=1))])
    hold = smoothstep(0, 0.10, at) * smoothstep(0, 0.10, at[-1] - at)
    slow, fast = zigzag(at, 0.26, rng), zigzag(at, 0.06, rng)
    back = 0.004 + 0.008 * slow + 0.010 * fast + 0.045 * np.maximum(slow - 0.75, 0)
    back = np.clip(back, -0.016, 0.070) * hold
    p = rim
    for _ in range(8):  # small steps, so the line stays in order round sharp corners
        inward = np.cross(p, unit(blur(np.gradient(p, axis=0), 2)))
        p = unit(blur(unit(p + inward * back[:, None] / 8), 1))
    p[0], p[-1] = rim[0], rim[-1]
    inward = np.cross(p, unit(blur(np.gradient(p, axis=0), 2)))
    return untangle(unit(p + inward * (0.0085 * zigzag(at, 0.04, rng) * hold)[:, None])), inward


def thread(d, forward, side, length, start, end, radius, rng):
    """A fibre that leaves the pith at d, as points round a tapering tube, the
    directions they lie in, and its faces. `start` and `end` are depths."""
    t = np.linspace(0, 1, 5 if length < 0.1 else 10)
    bend = rng.normal(0, 0.45) * t**2 + rng.normal(0, 0.12) * np.sin(t * rng.uniform(5, 9))
    way = unit(d + (forward * t[:, None] + side * bend[:, None]) * length)
    line = fruit_point(way, start + (end - start) * t**1.5)
    ahead = unit(np.gradient(line, axis=0))
    a = unit(np.cross(ahead, way))
    b = np.cross(ahead, a)
    turn = np.arange(3) * 2 * np.pi / 3
    thick = radius * (1 - 0.8 * t**2)
    ring = (a[:, None] * np.cos(turn)[None, :, None] + b[:, None] * np.sin(turn)[None, :, None]) * thick[:, None, None]
    i = np.arange(len(t) * 3).reshape(-1, 3)
    j = np.roll(i, -1, 1)
    quads = np.stack([i[:-1], j[:-1], j[1:], i[1:]], -1).reshape(-1, 4)
    return (line[:, None] + ring).reshape(-1, 3), way.repeat(3, 0), np.concatenate([quads[:, :3], quads[:, [0, 2, 3]]])


def inside(p, loop):
    a, b = loop, np.roll(loop, -1, 0)
    hit = np.zeros(len(p), bool)
    for (ax, ay), (bx, by) in zip(a, b):
        if ay != by:
            hit ^= ((ay > p[:, 1]) != (by > p[:, 1])) & (p[:, 0] < (bx - ax) * (p[:, 1] - ay) / (by - ay) + ax)
    return hit


def spread(loop, near, far, rng):
    """Random points in a closed outline, evenly spaced but denser towards its edge."""
    n = 90000
    i = np.arange(n) + 0.5
    s, az = np.arccos(1 - 2 * i / n), np.pi * (1 + 5**0.5) * i
    d = rng.permutation(spot(s, az))
    centre = unit(loop.mean(0))
    d = d[d @ centre > (loop @ centre).min() - 0.01]
    d = d[inside(flat(d, centre), flat(loop, centre))]
    gap = np.concatenate([np.linalg.norm(c[:, None] - loop[None], axis=-1).min(1) for c in np.array_split(d, 24)])
    need = near + (far - near) * smoothstep(0, 0.16, gap)
    d, need = d[gap > need * 0.7], need[gap > need * 0.7]
    kept, sizes = np.empty((0, 3)), np.empty(0)
    for c, r in zip(np.array_split(d, len(d) // 48 + 1), np.array_split(need, len(d) // 48 + 1)):
        far_off = (np.linalg.norm(c[:, None] - kept[None], axis=-1) > np.minimum(r[:, None], sizes[None])).all(1)
        c, r = c[far_off], r[far_off]
        between = np.linalg.norm(c[:, None] - c[None], axis=-1) + np.tri(len(c)).T * 9
        ok = (between > r[:, None]).all(1)
        kept, sizes = np.concatenate([kept, c[ok]]), np.concatenate([sizes, r[ok]])
    return kept


def sheet(loop, near, far, rng):
    """Fill an outline with triangles. The outline's own points come first."""
    d = np.concatenate([loop, spread(loop, near, far, rng)])
    centre = unit(loop.mean(0))
    p = [Vector(q) for q in flat(d, centre)]
    verts, _, faces, source, _, _ = geometry.delaunay_2d_cdt(p, [], [list(range(len(loop)))], 1, 1e-9)
    assert len(verts) == len(d), "The outline crosses itself"
    back = np.array([s[0] for s in source])
    tris = back[np.array(faces)]
    a, b, c = d[tris[:, 0]], d[tris[:, 1]], d[tris[:, 2]]
    wrong = (np.cross(b - a, c - a) * a).sum(1) < 0
    tris[wrong] = tris[wrong][:, ::-1]
    return d, tris


class Part:
    """Vertices of one material: where they are, what they show, how they move."""

    def __init__(self):
        self.dirs, self.look, self.points, self.depth, self.piece, self.joined, self.place, self.faces = (
            [] for _ in range(8))
        self.count = 0

    def add(self, d, points, depth, piece, joined, place, faces, look=None):
        """`joined` marks points on the line where two pieces still hold together,
        `place` is where the pose image keeps their light, in texels, and `look`
        the direction that finds their colour, if not their own."""
        self.dirs.append(d)
        self.place.append(place)
        self.look.append(d if look is None else look)
        self.points.append(points)
        self.depth.append(np.broadcast_to(depth, len(d)))
        self.piece.append(np.full(len(d), ORDER.index(piece)))
        self.joined.append(joined)
        self.faces.append(np.asarray(faces) + self.count)
        self.count += len(d)

    def weld(self):
        """Merge double points. The two sides of a tear touch, but stay apart."""
        d, look, p, q, piece, joined, place, f = map(np.concatenate, (
            self.dirs, self.look, self.points, self.depth, self.piece, self.joined, self.place, self.faces))
        key = np.column_stack([np.round(p * 1e6).astype(np.int64), np.where(joined, -1, piece)])
        _, first, new = np.unique(key, axis=0, return_index=True, return_inverse=True)
        f = new.ravel()[f]
        f = f[(f[:, 0] != f[:, 1]) & (f[:, 1] != f[:, 2]) & (f[:, 2] != f[:, 0])]
        self.dirs, self.look, self.points, self.depth = d[first], look[first], p[first], q[first]
        self.piece, self.place, self.faces = piece[first], place[first], f
        return self

    def normals(self):
        """The same as three.js computes, so the pith's need not be downloaded."""
        a, b, c = (self.points[self.faces[:, k]] for k in range(3))
        n = np.zeros_like(self.points)
        for k in range(3):
            np.add.at(n, self.faces[:, k], np.cross(b - a, c - a))
        return unit(n)


def grid_faces(columns, rows):
    i = np.arange(columns * rows).reshape(columns, rows)
    q = np.stack([i[:-1, :-1], i[:-1, 1:], i[1:, 1:], i[1:, :-1]], -1).reshape(-1, 4)
    return np.concatenate([q[:, [0, 1, 2]], q[:, [0, 2, 3]]])


def across(d, name):
    """Angle up a piece's middle line, and angle sideways from it."""
    out = heading(name)
    a = np.arctan2(d @ out, -d[:, 1])
    return np.where(a < -np.pi / 2, a + 2 * np.pi, a), np.arcsin(np.clip(d @ np.cross([0, 1, 0], out), -1, 1))


def layout(rims):
    """Places in the pose image: flat charts of the pieces next to each other,
    first their skin, then their pith, then the torn walls as strips."""
    left, x = {}, 1
    for name in ORDER:
        side = across(rims[name], name)[1]
        left[name] = x - side.min() / TEXEL
        x += int(np.ceil(np.ptp(side) / TEXEL)) + 4
    tall = int(np.ceil(max(REACH.values()) / TEXEL)) + 6

    def sheet_place(d, name, row):
        a, side = across(d, name)
        return np.stack([left[name] + side / TEXEL, 2 + row * tall + a / TEXEL], -1)

    def wall_place(name, count):
        k, j = np.meshgrid(np.linspace(0, x - 1, count), np.arange(len(ROWS)), indexing="ij")
        return np.stack([k, 2 * tall + ORDER.index(name) * (len(ROWS) + 2) + j], -1).reshape(-1, 2)

    return sheet_place, wall_place, (x, 2 * tall + len(ORDER) * (len(ROWS) + 2))


def build():
    """Skin (the outside) and pith (torn walls and inside) of all pieces, their
    outlines, and the size of the image that holds their light in one pose."""
    lines, joints = tear_lines()
    rims = {name: outline(name, lines, joints) for name in ORDER}
    sheet_place, wall_place, size = layout(rims)
    skin, pith = Part(), Part()
    rng = np.random.default_rng(5)
    for seed, name in enumerate(ORDER):
        rim = rims[name]
        edge, inward = pith_edge(rim, 70 + seed)
        # Below the tears neighbours are still joined, along a line down to the base
        seams = []
        for end in (rim[0], rim[-1]):
            s, az = angles(end)
            seams.append(spot(np.linspace(0, s, int(s / 0.05) + 2), az))
        close = lambda r: np.concatenate([seams[0][:-1], r, seams[1][-2:0:-1]])
        on_seam = lambda n: (np.arange(n) < len(seams[0])) | (
            (np.arange(n) >= len(seams[0]) + len(rim) - 2) & (np.arange(n) < len(close(rim))))
        d, tris = sheet(close(rim), 0.022, 0.058, rng)
        skin.add(d, fruit_point(d), 0, name, on_seam(len(d)), sheet_place(d, name, 0), tris)

        d, tris = sheet(close(edge), 0.020, 0.050, rng)
        gap = np.concatenate([np.linalg.norm(c[:, None] - edge[None], axis=-1).min(1) for c in np.array_split(d, 24)])
        lip = 1 - 0.30 * np.exp(-((gap / 0.028) ** 2))
        pith.add(d, fruit_point(d, pith_depth(d) * lip), WALL + (1 - WALL) * smoothstep(0, 0.14, gap), name,
                 on_seam(len(d)), sheet_place(d, name, 1), tris[:, ::-1])

        # A torn wall: a thin lip of skin, then a crumbling slope of pith
        reach = np.interp(ROWS, [0, 0.14, 0.36, 1], [0, 0.20, 0.46, 1])
        wall = rim[:, None] + (edge - rim)[:, None] * reach[None, :, None]
        rough = np.stack([fbm(wall + 7 * k, 30, 2, seed=60 + k) for k in range(3)], -1) * 0.020
        ends = np.minimum(*[np.linalg.norm(rim - e, axis=1) for e in (rim[0], rim[-1])])
        middle = np.sin(ROWS * np.pi)[None, :, None] * smoothstep(0, 0.05, ends)[:, None, None]
        wall = unit(wall + rough * middle)
        wall[:, -1] = edge
        deep = pith_depth(wall) * 0.70 * ROWS[None]
        # The pattern runs on over the edge instead of stretching down the wall
        look = unit(edge[:, None] - inward[:, None] * (0.7 * PEEL * (1 - ROWS))[None, :, None])
        shape = wall.reshape(-1, 3)
        tip = np.repeat(np.isin(np.arange(len(rim)), [0, len(rim) - 1]), len(ROWS))
        pith.add(shape, fruit_point(shape, deep.ravel()), np.tile(ROWS * WALL, len(rim)), name, tip,
                 wall_place(name, len(rim)), grid_faces(*wall.shape[:2]), look.reshape(-1, 3))

        # Frayed fibres along the edge, and a few long strands that come loose
        # inside. Each moves stiffly with its root, so it lifts as the peel unrolls.
        roots = [(i, True) for i in np.flatnonzero((rng.random(len(rim)) < 0.075) & (ends > 0.08))]
        middles = d[len(close(edge)):]
        roots += [(i, False) for i in rng.choice(len(middles), max(1, len(middles) // 110), replace=False)]
        for i, torn_off in roots:
            root, angle = (edge[i], rng.normal(0, 0.8)) if torn_off else (middles[i], rng.uniform(0, 2 * np.pi))
            out = -inward[i] if torn_off else unit(np.cross(root, [0.3, 0.1, 0.9]))
            aside = np.cross(root, out)
            forward, side = out * np.cos(angle) + aside * np.sin(angle), aside * np.cos(angle) - out * np.sin(angle)
            depth = pith_depth(root)
            if torn_off:
                size_ = rng.uniform(0.022, 0.075), depth * rng.uniform(0.3, 0.68)
                points, ways, faces = thread(root, forward, side, *size_, size_[1] + rng.uniform(-0.01, 0.012),
                                             rng.uniform(0.0020, 0.0036), rng)
            else:
                points, ways, faces = thread(root, forward, side, rng.uniform(0.12, 0.34), depth - 0.003,
                                             depth + rng.uniform(0.003, 0.009), rng.uniform(0.0022, 0.0034), rng)
            count = len(points)
            pith.add(np.tile(root, (count, 1)), points, 0.97, name, np.zeros(count, bool),
                     np.tile(sheet_place(root[None], name, 1), (count, 1)), faces, ways)
    return skin.weld(), pith.weld(), rims, size


# --- Bones -------------------------------------------------------------------


def heading(name):
    az = np.radians(CENTRE[name])
    return np.array([np.cos(az), 0, np.sin(az)])


def along(d, name):
    """How far up its piece a point sits, in bones. A wavy scale warps the piece
    as it folds, and makes its edges trail behind the middle."""
    a, side = across(d, name)
    a = a + (0.20 * fbm(d + ORDER.index(name) * 5, 1.5, 2, seed=77) - 0.35 * side**2) * smoothstep(0.35, 0.9, a)
    k = (a - FOLD_FROM) / (REACH[name] - FOLD_FROM) * BONES[name]
    if name == "A":
        k = k + (BUTTON - k) * (1 - smoothstep(0.17, 0.36, np.arccos(np.clip(d[:, 1], -1, 1))))
    return k


def weights(part, rims):
    """Bones and weights per vertex. A piece follows its own chain. Around the
    end of a tear it shares its neighbour's, the way soft material opens."""
    n = len(part.dirs)
    names, shares = [], []
    for i, name in enumerate(ORDER):
        own = np.flatnonzero(part.piece == i)
        d = part.dirs[own]
        best, mate = np.full(len(own), 9.0), np.zeros(len(own), int)
        for step, end in ((-1, rims[name][0]), (1, rims[name][-1])):
            (s, az), (s0, az0) = angles(d), angles(end)
            x = np.sin(s) * ((az - az0 + np.pi) % (2 * np.pi) - np.pi) * -step
            y = s - s0
            turn = np.arctan2(x, -y)
            turn = np.where(turn < -np.pi / 2, turn + 2 * np.pi, turn)
            apart = np.sqrt(np.hypot(x, y) / 0.13) * np.sin(turn / 2)
            best, mate = np.where(apart < best, apart, best), np.where(apart < best, (i + step) % len(ORDER), mate)
        share = 0.5 + 0.5 * np.clip(best, 0, 1)
        names.append((own, name, share))
        for j in np.unique(mate):
            pick = mate == j
            shares.append((own[pick], ORDER[j], 1 - share[pick]))
    table = {}
    for own, name, share in names + shares:
        at = np.clip(along(part.dirs[own], name) - 0.5, 0, BONES[name] - 1)
        low = np.minimum(np.floor(at).astype(int), BONES[name] - 2)
        for bone, weight in ((low, share * (1 - at + low)), (low + 1, share * (at - low))):
            for b in np.unique(bone):
                table.setdefault(f"{name}.{b:02d}", np.zeros(n))[own[bone == b]] += weight[bone == b]
    return table


def bind(obj, armature, table):
    # The web keeps weights in steps of 1/255. They have to add up to exactly 1
    # there too, or the closed peel would not quite be the closed fruit.
    exact = np.array(list(table.values())) * 255
    steps = np.floor(exact)
    order = np.argsort(np.argsort(steps - exact, axis=0), axis=0)
    steps += order < np.round(255 - steps.sum(0))
    for name, weight in zip(table, steps):
        group = obj.vertex_groups.new(name=name)
        for index in np.flatnonzero(weight):
            group.add([int(index)], weight[index] / 255, "REPLACE")
    obj.parent = armature
    obj.modifiers.new("Armature", "ARMATURE").object = armature


def skeleton():
    chains = {}
    for name in ORDER:
        a = np.linspace(FOLD_FROM, REACH[name], BONES[name] + 1)
        d = np.sin(a)[:, None] * heading(name) + np.cos(a)[:, None] * [0, -1, 0]
        chains[name] = fruit_point(d, np.full(len(a), PEEL / 2))
    return rig.skeleton("PeelRig", chains)


def opening(bone, t):
    """How far a bone has turned by time t. The bend travels from tip to base."""
    name, k = bone.split(".")
    k, n = int(k), BONES[name]
    if k == 0:
        return rig.turn([1, 0, 0], 0)
    a = np.linspace(FOLD_FROM, REACH[name], n + 1)[k - 1 : k + 1]
    turned = a - np.interp(a, *zip((FOLD_FROM, FOLD_FROM), *LIE[name]))
    start, end = WHEN[name]
    late = 0.16 * (1 - k / (n - 1))
    x = np.clip((t - start - late) / (end - start - 0.16), 0, 1)
    x = x * x * x * (x * (6 * x - 15) + 10)
    out = heading(name)
    forward = np.cos(a[0]) * out + np.sin(a[0]) * np.array([0, 1, 0])
    return rig.turn([out[2], 0, -out[0]], x * (turned[1] - turned[0])) @ rig.turn(forward, x * TWIST[name] / n)


# --- Scene -------------------------------------------------------------------

SKIN, PITH = np.array([0.80, 0.24, 0.02]), np.array([0.80, 0.75, 0.64])  # average colours, for bounced light


def shell(skin, pith):
    """Both parts as one closed mesh, so light can travel through the peel."""
    obj = studio.mesh("Peel", studio.to_blender(np.concatenate([skin.points, pith.points])),
                      np.concatenate([skin.faces, pith.faces + len(skin.points)]))
    obj.data.polygons.foreach_set("material_index", np.repeat([0, 1], [len(skin.faces), len(pith.faces)]).astype(np.int32))
    return obj


def around(atlas):
    """A 3x2 cube atlas from textures/*.py as an all-round image, which Blender
    can look up by direction on any mesh."""
    h = 1536
    phi = np.pi - (np.arange(2 * h, dtype=np.float32) + 0.5) / h * np.pi
    theta = ((np.arange(h, dtype=np.float32) + 0.5) / h * np.pi)[:, None]
    x, y, z = np.cos(phi) * np.sin(theta), np.cos(theta) + 0 * phi, -np.sin(phi) * np.sin(theta)
    ax, ay, az = np.abs(x), np.abs(y), np.abs(z)
    side = [(ax >= ay) & (ax >= az), (ay > ax) & (ay >= az)]
    m = np.select(side, [ax, ay], az)
    s = np.select(side, [-z * np.sign(x), x], x * np.sign(z)) / m
    t = np.select(side, [-y, z * np.sign(y)], -y) / m
    face = np.select(side, [np.where(x > 0, 0, 1), np.where(y > 0, 2, 3)], np.where(z > 0, 4, 5))
    cell = atlas.shape[0] // 2
    size = cell / (1 + 2 * ATLAS_PAD)
    u = (s + 1) / 2 * size + size * ATLAS_PAD - 0.5 + face % 3 * cell
    v = (t + 1) / 2 * size + size * ATLAS_PAD - 0.5 + face // 3 * cell
    i, j = v.astype(np.int32), u.astype(np.int32)
    fv, fu = ((v - i), (u - j)) if atlas.ndim == 2 else ((v - i)[..., None], (u - j)[..., None])
    top = atlas[i, j] * (1 - fu) + atlas[i, j + 1] * fu
    return top * (1 - fv) + (atlas[i + 1, j] * (1 - fu) + atlas[i + 1, j + 1] * fu) * fv


def textured(name, maps):
    """Material that looks its colour and relief up by rest direction."""
    out = studio.out_dir()
    m = bpy.data.materials.new(name)
    nt = m.node_tree
    link = nt.links.new
    bsdf = nt.nodes["Principled BSDF"]
    look = nt.nodes.new("ShaderNodeAttribute")
    look.attribute_name = "look"

    def tex(picture):
        node = nt.nodes.new("ShaderNodeTexEnvironment")
        node.image = picture
        node.interpolation = "Cubic"
        link(look.outputs["Vector"], node.inputs["Vector"])
        return node

    atlas = studio.image(out / f"{maps}-atlas-color.png")
    w, h = atlas.size
    pixels = np.empty(w * h * 4, np.float32)
    atlas.pixels.foreach_get(pixels)
    bpy.data.images.remove(atlas)
    pixels = around(pixels.reshape(h, w, 4)[::-1])
    paint = bpy.data.images.new(f"{maps} colour", pixels.shape[1], pixels.shape[0])  # bytes, to save memory
    paint.pixels.foreach_set(pixels[::-1].astype(np.float32).ravel())
    paint.pack()
    colour = tex(paint)
    height = tex(studio.image(around(np.load(out / f"{maps}-atlas-height.npy")), f"{maps} height", data=True))
    bump = nt.nodes.new("ShaderNodeBump")
    bump.inputs["Distance"].default_value = 1
    link(height.outputs["Color"], bump.inputs["Height"])
    link(colour.outputs["Color"], bsdf.inputs["Base Color"])
    link(bump.outputs["Normal"], bsdf.inputs["Normal"])
    return m, bsdf, colour, bump


def skin_material():
    m, bsdf, _, bump = textured("Skin", "rind")
    for key, value in {
        "Roughness": 0.36, "IOR": 1.46, "Subsurface Weight": 0.35, "Subsurface Radius": (1.0, 0.32, 0.08),
        "Subsurface Scale": 0.035, "Coat Weight": 0.35, "Coat Roughness": 0.16,
    }.items():
        bsdf.inputs[key].default_value = value
    m.node_tree.links.new(bump.outputs["Normal"], bsdf.inputs["Coat Normal"])
    return m


def pith_material():
    """White sponge inside, a thin orange line of skin along the torn edge."""
    m, bsdf, colour, bump = textured("Pith", "pith")
    nt = m.node_tree
    for key, value in {
        "Roughness": 0.92, "IOR": 1.35, "Subsurface Weight": 1.0, "Subsurface Radius": (1.0, 0.72, 0.42),
        "Subsurface Scale": 0.016, "Sheen Weight": 0.25, "Sheen Roughness": 0.6,
    }.items():
        bsdf.inputs[key].default_value = value
    depth = nt.nodes.new("ShaderNodeAttribute")
    depth.attribute_name = "depth"
    ramp = nt.nodes.new("ShaderNodeValToRGB")
    for at, c in ((0.0, "#ee6f08"), (0.10, "#f08a14"), (0.22, "#f2b548"), (0.42, "#f3dda6")):
        stop = ramp.color_ramp.elements.new(at)
        stop.color = (*srgb(c), 1)
    ramp.color_ramp.elements.remove(ramp.color_ramp.elements[0])
    ramp.color_ramp.elements[-1].color = (1, 1, 1, 1)
    ramp.color_ramp.elements[-1].position = 0.62
    tint = nt.nodes.new("ShaderNodeMix")
    tint.data_type, tint.blend_type = "RGBA", "MULTIPLY"
    tint.inputs["Factor"].default_value = 1
    nt.links.new(depth.outputs["Fac"], ramp.inputs["Fac"])
    nt.links.new(ramp.outputs["Color"], tint.inputs["B"])
    nt.links.new(colour.outputs["Color"], tint.inputs["A"])
    nt.links.new(tint.outputs["Result"], bsdf.inputs["Base Color"])
    return m


def plain(name, colour, scatter=0.0, radius=(1, 1, 1), scale=0.05, roughness=0.6):
    m = bpy.data.materials.new(name)
    bsdf = m.node_tree.nodes["Principled BSDF"]
    bsdf.inputs["Base Color"].default_value = (*colour, 1)
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Subsurface Weight"].default_value = scatter
    bsdf.inputs["Subsurface Radius"].default_value = radius
    bsdf.inputs["Subsurface Scale"].default_value = scale
    return m


def ball():
    """Stand-in for the segments: they shade the peel and tint it amber."""
    d, quads, _ = cube_sphere(64)
    s, az = angles(d)
    groove = np.abs(np.cos((az * 10 + 0.6) / 2)) ** 0.35
    p = fruit_point(d, FLESH + 0.035 * (1 - groove) * np.sin(s) ** 0.5)
    obj = studio.mesh("Segments", studio.to_blender(p), quads)
    obj.data.materials.append(plain("Amber", (0.86, 0.33, 0.035), 1, (1, 0.45, 0.12), roughness=0.35))
    return obj


def light_image(shell_, skin, pith, size, samples):
    """How every part of the peel gathers light, pose by pose, side by side.

    The baked light vector is split into the part that follows the surface's
    normal and a shift towards where the light comes from. Both change slowly
    even where a torn edge is rough, so a very small image can hold them.

    Upper half: the shift, as xyz * 0.5 + 0.5 in the rest pose. Lower half: the
    part along the normal, the square root of brightness, and warmth.
    """
    n = np.concatenate([fruit_normal(skin.dirs), pith.normals()])
    place = np.concatenate([skin.place, pith.place])
    outside = np.arange(len(n)) < len(skin.dirs)
    sheets = []
    for t in POSES:
        rig.pose(t)
        still = rig.frozen(shell_)
        shell_.hide_render = True
        light, sun = bake_vertices(still, samples)
        bpy.data.objects.remove(still)
        light = light / np.where(outside[:, None], SKIN, PITH)
        sun = np.einsum("nji,nj->ni", rig.posed(shell_)[1], sun)
        follow = np.clip((sun * n).sum(1), 0, 1)
        bright = light[:, :2].mean(1)
        warm = np.where(outside, 0, 1 - light[:, 2] / np.maximum(bright, 1e-3))
        values = np.column_stack([
            (sun - n * follow[:, None]) * 0.5 + 0.5, follow, np.sqrt(np.clip(bright, 0, 1.5) / 1.5), np.clip(warm, 0, 1)])
        # Spread each vertex over the four texels around it, then fill the gaps
        total, weight = np.zeros((size[1] + 1, size[0] + 1, 6)), np.zeros((size[1] + 1, size[0] + 1))
        i, j = np.floor(place[:, 1]).astype(int), np.floor(place[:, 0]).astype(int)
        v, u = place[:, 1] - i, place[:, 0] - j
        trust = 0.02 + bright
        for di, dj, w in ((0, 0, (1 - v) * (1 - u)), (0, 1, (1 - v) * u), (1, 0, v * (1 - u)), (1, 1, v * u)):
            np.add.at(total, (i + di, j + dj), values * (w * trust)[:, None])
            np.add.at(weight, (i + di, j + dj), w * trust)
        sheet_ = fill(total / np.maximum(weight, 1e-6)[..., None], weight > 1e-4)[:-1, :-1]
        sheets.append(np.concatenate([sheet_[..., :3], sheet_[..., 3:]]))
    return np.concatenate(sheets, 1)


def export(path, armature, skin, pith, rims, size):
    objects = []
    for name, part in (("Skin", skin), ("Pith", pith)):
        uv = (part.place + 0.5) / size * [1, -1] + [0, 1]
        obj = studio.mesh(name, studio.to_blender(part.points), part.faces, uv[part.faces.ravel()])
        # Custom attributes are not converted by the exporter, so they stay Y-up
        attribute(obj, "_DIR", part.look)
        if name == "Pith":
            attribute(obj, "_DEPTH", part.depth)
        else:
            attribute(obj, "_NRM", fruit_normal(part.dirs))
        bind(obj, armature, weights(part, rims))
        objects.append(obj)
    glb(path, [armature, *objects], attributes=True, animated=True)


def main():
    mode, *args = sys.argv[sys.argv.index("--") + 1 :]
    out = studio.out_dir()
    studio.reset(samples=48, size=(900, 700))
    skin, pith, rims, size = build()
    armature = skeleton()
    rig.animate(armature, "Open", 40, opening)
    if mode == "mesh":
        export(out / "peel.glb", armature, skin, pith, rims, size)
        return

    whole = shell(skin, pith)
    groups = [weights(part, rims) for part in (skin, pith)]
    blank = [np.zeros(len(part.dirs)) for part in (skin, pith)]
    bind(whole, armature, {
        bone: np.concatenate([g.get(bone, b) for g, b in zip(groups, blank)]) for bone in {**groups[0], **groups[1]}})
    segments = ball()
    if mode == "bake":
        whole.data.materials.append(plain("Orange", SKIN, roughness=1))
        whole.data.materials.append(plain("White", PITH, 1, (1, 0.72, 0.42), 0.016, roughness=1))
        save(out / "peel-pose.png", light_image(whole, skin, pith, size, int(args[0]) if args else 256))
        return

    attribute(whole, "look", studio.to_blender(np.concatenate([skin.look, pith.look])))
    attribute(whole, "depth", np.concatenate([skin.depth, pith.depth]))
    whole.data.materials.append(skin_material())
    whole.data.materials.append(pith_material())
    # Turned like the fruit on the site: spun round its stem, then tilted
    tilt, spin = (bpy.data.objects.new(name, None) for name in ("Tilt", "Spin"))
    for empty in (tilt, spin):
        bpy.context.collection.objects.link(empty)
    spin.parent = tilt
    armature.parent = segments.parent = spin
    studio.environment(args[0])
    camera = studio.camera((0, -10, 0.12), (0, 0, 0.12))
    for i, moment in enumerate(args[2:]):
        t, x, z, distance, *aim = map(float, moment.split(","))
        rig.pose(t)
        tilt.rotation_euler.x, spin.rotation_euler.z = x, z
        camera.location = (aim[0] if aim else 0, -distance, aim[1] if aim else 0.12)
        studio.render(out.parent / "renders" / f"{args[1]}{i}.png")


if __name__ == "__main__":
    main()
