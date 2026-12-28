"""Grows the ten segments: their shape, juice sacs, skin and strands of pith.

    python segments.py <out dir> [segment numbers]

Writes segment-<n>.npz and segment-core.npz for scenes/segments.py, and the
normal map of the whole atlas.

Every segment is a closed grid. Rows run from the upper tip to the lower tip.
Columns run around it: from the inner edge over side A, the back and side B to
the inner edge again. The same grid is its place in the atlas, so the only seam
runs along the inner edge.
"""

import sys
from pathlib import Path

import numpy as np

sys.path.append(str(Path(__file__).parents[1] / "lib"))
from fields import fbm, mix, smoothstep, srgb  # noqa: E402
from shape import FLESH, fruit_normal, fruit_point  # noqa: E402

WIDTHS = np.radians([38, 31, 44, 35, 29, 41, 33, 42, 36, 31])
TURN = -0.17  # where the first segment starts
GAP = 0.005  # between neighbours
PIVOT = np.array([0.5, 0, 0])  # a segment turns about its middle

ATLAS = (2560, 2048)
CORE_SPOT = (1280, 1360, 280, 680)
PAD = 6


def segment_spot(i):
    """Atlas region as x, y, width, height in pixels from the top left."""
    return i % 4 * 640, i // 4 * 680, 640, 680


def thread_spot(i, k):
    return 1580 + i * 34, 1360 + k * 226, 34, 226


def place(spot, u, v):
    """Grid coordinates to atlas UVs, inset so nothing bleeds."""
    x, y, w, h = spot
    px, py = x + PAD + np.asarray(u) * (w - 2 * PAD), y + PAD + np.asarray(v) * (h - 2 * PAD)
    return np.stack([px / ATLAS[0], 1 - py / ATLAS[1]], -1)


def smax(k, *values):
    """Smooth maximum: rounds the edge where surfaces meet."""
    top = np.maximum.reduce(values)
    return top + k * np.log(sum(np.exp((v - top) / k) for v in values))


class Ball:
    """The outside of the packed segments, as a distance for any point."""

    def __init__(self):
        rows, cols = 700, 361
        theta = np.linspace(1e-4, np.pi - 1e-4, rows)
        phi = np.linspace(0, 2 * np.pi, cols)
        t, f = np.meshgrid(theta, phi, indexing="ij")
        d = np.stack([np.sin(t) * np.cos(f), np.cos(t), np.sin(t) * np.sin(f)], -1)
        p = fruit_point(d, FLESH)
        reach = np.linalg.norm(p, axis=-1)
        lean = (p * fruit_normal(d)).sum(-1) / reach
        polar = np.arccos(np.clip(p[..., 1] / reach, -1, 1))
        self.reach, self.lean = np.empty_like(reach), np.empty_like(reach)
        for c in range(cols):
            order = np.argsort(polar[:, c])
            self.reach[:, c] = np.interp(theta, polar[order, c], reach[order, c])
            self.lean[:, c] = np.interp(theta, polar[order, c], lean[order, c])

    def outside(self, p):
        from scipy.ndimage import map_coordinates

        length = np.linalg.norm(p, axis=-1)
        polar = np.arccos(np.clip(p[..., 1] / np.maximum(length, 1e-9), -1, 1))
        phi = np.arctan2(p[..., 2], p[..., 0]) % (2 * np.pi)
        at = [polar / np.pi * (self.reach.shape[0] - 1), phi / (2 * np.pi) * (self.reach.shape[1] - 1)]
        look = lambda table: map_coordinates(table, at, order=1, mode="nearest")
        return (length - look(self.reach)) * look(self.lean)


BALL = Ball()


def wall(j, y, r):
    """Azimuth of the wall between segments j - 1 and j. Both follow it."""
    rng = np.random.default_rng(700 + j % len(WIDTHS))
    a1, a2 = rng.uniform(0.02, 0.055), rng.uniform(0.008, 0.02)
    p1, p2, p3 = rng.uniform(0, 2 * np.pi, 3)
    bow = rng.uniform(0.012, 0.034) * rng.choice([-1, 1])
    swing = a1 * np.sin(2.1 * y + p1) + a2 * np.sin(5.3 * y + p2)
    arch = bow * np.sin(np.pi * np.clip((r - 0.1) / 0.8, 0, 1)) * np.cos(1.5 * y + p3)
    return TURN + WIDTHS[:j].sum() + swing + arch / np.maximum(r, 0.3)


class Body:
    """The smooth shape of one segment, in its own frame: x points outward
    through the middle of the back, y up, z sideways."""

    def __init__(self, i, rows=241, around=720):
        self.i = i
        self.azimuth = TURN + WIDTHS[:i].sum() + WIDTHS[i] / 2
        self.rng = np.random.default_rng(100 + i)
        self.hollow = self.rng.uniform(-0.015, 0.015)
        self.build(rows, around)

    def to_fruit(self, p):
        c, s = np.cos(self.azimuth), np.sin(self.azimuth)
        return np.stack([p[..., 0] * c - p[..., 2] * s, p[..., 1], p[..., 0] * s + p[..., 2] * c], -1)

    def limits(self, p):
        """Signed distances to what bounds the segment: core, side A, back, side B."""
        q = self.to_fruit(p)
        r, y = np.hypot(p[..., 0], p[..., 2]), p[..., 1]
        off = np.arctan2(p[..., 2], p[..., 0])
        inner = 0.10 + self.hollow + 0.03 * (1 - (y / 0.7) ** 2) + 0.085 * smoothstep(0.42, 0.76, np.abs(y))
        high = wall(self.i + 1, y, r) - self.azimuth
        low = wall(self.i, y, r) - self.azimuth
        back = BALL.outside(q) + 0.02 * np.abs(off / (WIDTHS[self.i] / 2)) ** 3
        side = lambda a: r * np.sin(np.clip(a, -1.5, 1.5)) + GAP / 2
        return inner - r, side(off - high), back, side(low - off)

    def outside(self, p):
        core, a, back, b = self.limits(p)
        return smax(0.02, smax(0.052, core, back), a, b)

    def _march(self, origin, step, reach=1.1):
        """Distance from inside points to the surface along unit steps."""
        lo, hi = np.zeros(step.shape[:-1]), np.full(step.shape[:-1], reach)
        for _ in range(24):
            mid = (lo + hi) / 2
            inside = self.outside(origin + step * mid[..., None]) < 0
            lo, hi = np.where(inside, mid, lo), np.where(inside, hi, mid)
        return lo

    def build(self, rows, around):
        # Outline through the middle, as a closed curve in the x-y plane
        a = np.linspace(0, 2 * np.pi, 1440, endpoint=False)
        ray = np.stack([np.cos(a), np.sin(a), 0 * a], -1)
        middle = np.array([0.5, -0.01, 0])
        outline = middle + ray * self._march(middle, ray)[:, None]
        top = np.argmax(-0.75 * outline[:, 0] + outline[:, 1])
        low = np.argmax(-0.75 * outline[:, 0] - outline[:, 1])
        ring = np.concatenate([outline[top:], outline[: top + 1]])
        cut = (low - top) % len(outline)
        self.v = np.linspace(0, 1, rows)
        inner, self.inner_length = _even(ring[: cut + 1], self.v)
        outer, self.outer_length = _even(ring[cut:][::-1], self.v)

        # One slice per row, traced from a point well inside
        e1 = outer - inner
        width = np.linalg.norm(e1, axis=1, keepdims=True)
        e1 = e1 / np.maximum(width, 1e-9)
        a = np.linspace(0, 2 * np.pi, around + 1)[None, :, None]
        step = -np.cos(a) * e1[:, None] + np.sin(a) * np.array([0, 0, 1.0])
        origin = (inner + (outer - inner) * 0.62)[:, None]
        body = slice(1, -1)
        dense = np.repeat(origin, around + 1, 1)
        dense[body] += step[body] * self._march(origin[body], step[body])[..., None]
        self._spread(dense)

    def _spread(self, dense):
        """Even columns, with the corners between sides and back on fixed ones."""
        from scipy.interpolate import PchipInterpolator
        from scipy.ndimage import gaussian_filter1d

        rows, around = dense.shape[0], dense.shape[1] - 1
        arc = np.linalg.norm(np.diff(dense, axis=1), axis=-1).cumsum(1)
        arc = np.concatenate([np.zeros((rows, 1)), arc], 1)
        self.girth = arc[:, -1]
        part = arc / np.maximum(arc[:, -1:], 1e-9)
        _, a, back, b = self.limits(dense)
        half = around // 2
        first = np.argmax((back > a)[:, : half + 1], 1)
        last = around - np.argmax((back > b)[:, ::-1][:, : half + 1], 1)
        good = slice(int(rows * 0.12), int(rows * 0.88))
        knots = []
        for index in (first, last):
            k = part[np.arange(rows), index]
            k = np.interp(np.arange(rows), np.arange(rows)[good], k[good])
            knots.append(gaussian_filter1d(k, rows * 0.03, mode="nearest"))
        centre = slice(int(rows * 0.3), int(rows * 0.7))
        self.corner = [float(k[centre].mean()) for k in knots]
        self.cols = np.linspace(0, 1, 641)
        self.grid = np.empty((rows, len(self.cols), 3))
        for k in range(rows):
            ease = PchipInterpolator([0, *self.corner, 1], [0, knots[0][k], knots[1][k], 1])
            want = ease(self.cols)
            for c in range(3):
                self.grid[k, :, c] = np.interp(want, part[k], dense[k, :, c]) if self.girth[k] > 1e-6 else dense[k, :, c][0]
        self.grid[:, :-1] = gaussian_filter1d(self.grid[:, :-1], 3, axis=1, mode="wrap")
        self.grid[:, -1] = self.grid[:, 0]

    def at(self, v, u):
        """Points of the smooth surface at grid coordinates 0..1."""
        from scipy.ndimage import map_coordinates

        if not hasattr(self, "_padded"):
            self._padded = np.concatenate([self.grid[:, -9:-1], self.grid, self.grid[:, 1:9]], 1)
        shape = np.broadcast(v, u).shape
        where = np.broadcast_arrays(np.asarray(v) * (len(self.v) - 1), np.asarray(u) * (len(self.cols) - 1) + 8)
        where = [w.ravel() for w in where]
        return np.stack(
            [map_coordinates(self._padded[..., c], where, order=3, mode="nearest").reshape(shape) for c in range(3)], -1
        )


def _even(line, v):
    """Points at even steps along a line, and its length."""
    s = np.concatenate([[0], np.linalg.norm(np.diff(line, axis=0), axis=1).cumsum()])
    return np.stack([np.interp(v * s[-1], s, line[:, c]) for c in range(3)], -1), s[-1]


def sac_space(p):
    """Bends space so that long sacs fanning out from the core become round.

    The fan's focus lies behind the core. Sacs are seven times longer than wide,
    slimmer near the core and wider at the back.
    """
    x, y = p[..., 0] + 0.25, p[..., 1]
    far = np.hypot(x, y)
    spread = 0.42 + 0.35 * far
    return np.stack([far / 7, np.arctan2(y, x) * spread, p[..., 2] * spread / far], -1)


def plant(body, rng, spacing=0.058, depth=0.03):
    """Sac centres just under the skin. Sides first, so the sacs at the corners
    lie along the side and show their round ends on the back."""
    a, b = body.corner
    found = np.empty((0, 3))
    for low, high, tries in ((0.03, a, 5000), (b, 0.97, 5000), (a, b, 9000)):
        v, u = rng.uniform(0.01, 0.99, tries), rng.uniform(low, high, tries)
        keep = rng.random(tries) < np.interp(v, body.v, body.girth / body.girth.max())
        v, u = v[keep], u[keep]
        n = np.cross(body.at(v + 2e-3, u) - body.at(v - 2e-3, u), body.at(v, u + 2e-3) - body.at(v, u - 2e-3))
        n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12)
        for q in sac_space(body.at(v, u) - n * depth):
            if len(found) == 0 or ((found - q) ** 2).sum(1).min() > (spacing * rng.uniform(0.86, 1.12)) ** 2:
                found = np.concatenate([found, q[None]])
    return found


def sacs(p, centres, rng, values=()):
    """Looks up the sac at every point. Returns the distance to its edge, once
    crisp and once rounded, how white the wall to its neighbour is, and `values`
    (one per sac) blended softly from sac to sac."""
    from scipy.spatial import cKDTree

    size = rng.uniform(0, 0.0013, len(centres))
    shape = p.shape[:-1]
    dist, index = cKDTree(centres).query(sac_space(p).reshape(-1, 3), k=10, workers=-1)
    power = dist**2 - size[index]
    order = np.argsort(power, 1)
    index, power = np.take_along_axis(index, order, 1), np.take_along_axis(power, order, 1)
    apart = np.linalg.norm(centres[index[:, 1:]] - centres[index[:, :1]], axis=-1)
    edges = (power[:, 1:] - power[:, :1]) / (2 * np.maximum(apart, 1e-6))
    crisp, rounded = (
        np.maximum(-soft * np.log(np.exp(-edges / soft).sum(1)), 0).reshape(shape) for soft in (0.004, 0.011)
    )
    other = np.take_along_axis(index[:, 1:], edges.argmin(1)[:, None], 1)[:, 0]
    pair = np.sin((index[:, 0] + other) * 12.9898 + index[:, 0] * other * 0.137) * 43758.5453
    share = np.exp(-(power - power[:, :1]) / 0.0005)
    share /= share.sum(1, keepdims=True)
    blended = [(np.asarray(v)[index] * share).sum(1).reshape(shape) for v in values]
    return crisp, rounded, (pair % 1).reshape(shape), blended


class Strands:
    """Threads of white pith lying on the skin. Each is a row of points that
    know their half width, height, how solid they are, and which way they run."""

    def __init__(self, body, rng):
        self.body, self.rng = body, rng
        self.a, self.b = body.corner
        self.rows = []
        self.rims()
        self.net()
        self.twigs()
        join = [np.concatenate(c) for c in zip(*self.rows)]
        self.points, self.along, self.half, self.high, self.solid, self.run = join

    def add(self, line, half, high, solid=1.0):
        """One thread through 3D points. Its values may vary from end to end."""
        s = np.concatenate([[0], np.linalg.norm(np.diff(line, axis=0), axis=1).cumsum()])
        if s[-1] < 0.02:
            return
        even = np.linspace(0, s[-1], int(s[-1] / 0.0022))
        pick = lambda x: np.interp(even, s, np.broadcast_to(x, len(s)))
        points = np.stack([pick(line[:, c]) for c in range(3)], -1)
        along = np.gradient(points, axis=0)
        along /= np.maximum(np.linalg.norm(along, axis=1, keepdims=True), 1e-9)
        seed = int(self.rng.integers(1000))
        noise = lambda f, k: fbm(np.stack([even * f, 0 * even + seed, 0 * even], -1), 1, 3, seed=k)
        self.rows.append((
            points, along, pick(half) * np.clip(1 + 1.5 * noise(7, 1), 0.25, 2.6),
            pick(high) * np.clip(1 + noise(9, 2), 0.3, 1.8),
            np.clip(pick(solid) * (1 + 0.9 * noise(5, 3)), 0.05, 1), even + seed,
        ))

    def on_grid(self, v, u):
        return self.body.at(np.clip(v, 0.004, 0.996), np.asarray(u) % 1)

    def wander(self, t, size, freq=3.0):
        return fbm(np.stack([t * freq, 0 * t + self.rng.uniform(0, 500), 0 * t], -1), 1, 3, 0.45) * size

    def rims(self):
        """The white lines where back and side meet: a loose bundle of fibres
        that braid, split, thin out and stop."""
        rng = self.rng
        whole = np.linspace(0, 1, 500)
        for edge in (self.a, self.b):
            bundle = self.wander(whole, 0.040, 3.5)
            worn = np.clip(0.62 + self.wander(whole, 1.5, 3), 0.08, 1)
            for k in range(rng.integers(6, 11)):
                low, high = (0.005, 0.995) if k < 3 else np.sort(rng.uniform(0, 1, 2)) + [-0.05, 0.05]
                t = np.linspace(max(low, 0.005), min(high, 0.995), 500)
                u = edge + np.interp(t, whole, bundle) + self.wander(t, 0.046, 6)
                fade = np.clip(np.minimum(t - t[0], t[-1] - t) * 9, 0, 1) if k > 2 else 1
                left = np.interp(t, whole, worn) * np.clip(0.7 + self.wander(t, 1.4, 9), 0.1, 1.2)
                half = rng.uniform(0.0035, 0.0085) * (0.3 + 0.7 * fade * left)
                self.add(self.on_grid(t, u), half, 0.0026 * left, rng.uniform(0.45, 1) * fade * left)

    def net(self):
        """An irregular mesh across the back, drawn out along the segment. It
        hangs like a net under tension, so no thread keeps a sharp corner."""
        from scipy.spatial import Voronoi

        body, rng = self.body, self.rng
        length, girth = body.outer_length, body.girth.max()
        width = (self.b - self.a) * girth
        seeds = rng.uniform([-0.1, -width], [length + 0.1, width], (int((length + 0.2) * 2 * width / 0.036), 2))
        for _ in range(2):  # spread them a little
            gap = seeds[:, None] - seeds[None]
            far = np.linalg.norm(gap, axis=-1) + np.eye(len(seeds))
            seeds += (gap / far[..., None] * np.maximum(0, 0.17 - far)[..., None]).sum(1) * 0.35
        cells = Voronoi(seeds * [0.72, 1])
        corners = np.clip(cells.vertices, [-0.2, -2 * width], [length, 2 * width]) / [0.72, 1]
        edges = np.array([e for e in cells.ridge_vertices if -1 not in e and rng.random() > 0.1])
        steps = 24
        t = np.linspace(0, 1, steps + 1)[:, None]
        points = [corners]
        chains = []
        for a, b in edges:
            chains.append(np.r_[a, sum(map(len, points)) + np.arange(steps - 1), b])
            sway = np.stack([self.wander(t[:, 0], 0.035, 2.2), self.wander(t[:, 0], 0.035, 2.2)], -1)
            points.append((corners[a] * (1 - t) + corners[b] * t + sway * np.sin(np.pi * t))[1:-1])
        points, chains = np.concatenate(points), np.array(chains)
        near, far = chains[:, :-1].ravel(), chains[:, 1:].ravel()
        links = np.maximum(np.bincount(np.r_[near, far], minlength=len(points)), 1)[:, None]
        for _ in range(60):
            pull = np.zeros_like(points)
            np.add.at(pull, near, points[far] - points[near])
            np.add.at(pull, far, points[near] - points[far])
            points += 0.5 * pull / links

        power = rng.random(len(corners))
        for (a, b), chain in zip(edges, chains):
            line = np.stack([np.interp(np.linspace(0, steps, 60), range(steps + 1), points[chain, c]) for c in (0, 1)], -1)
            v = line[:, 0] / length
            keep = (v > 0.02) & (v < 0.98) & (np.abs(line[:, 1]) < width * 0.55)
            if keep.sum() < 8:
                continue
            u = (self.a + self.b) / 2 + line[:, 1] / np.interp(v, body.v, body.girth + 0.05)
            t = np.linspace(0, 1, 60)
            force = (power[a] * (1 - t) + power[b] * t) * (1 - 1.4 * t * (1 - t)) * rng.uniform(0.5, 1)
            self.add(self.on_grid(v, u)[keep], (0.003 + 0.010 * force)[keep], (0.0006 + 0.0026 * force)[keep], (0.12 + 0.75 * force)[keep])

    def twigs(self):
        """Tapering threads on the sides, along the sacs, from rim and core."""
        from scipy.ndimage import gaussian_filter1d
        from scipy.spatial import cKDTree

        rng, body = self.rng, self.body
        for side in (0, 1):
            cols = body.cols < self.a if side == 0 else body.cols > self.b
            flat = body.grid[4:-4, cols].reshape(-1, 3)
            tree = cKDTree(flat[:, :2])
            for k in range(46):
                rim = k < 22
                edge = self.on_grid(rng.uniform(0.05, 0.95), (self.a if side == 0 else self.b) if rim else 0.0)
                far, angle = np.hypot(edge[0] + 0.25, edge[1]), np.arctan2(edge[1], edge[0] + 0.25)
                length = rng.uniform(0.04, 0.22) * (1 + 1.4 * (rng.random() < 0.15))
                t = np.linspace(0, 1, 60)
                reach = far + length * t * (-1 if rim else 1)
                angle = angle + self.wander(t, 0.05, 1.5) * t
                spot = np.stack([reach * np.cos(angle) - 0.25, reach * np.sin(angle)], -1)
                line = gaussian_filter1d(flat[tree.query(spot)[1]], 4, axis=0, mode="nearest")
                taper = (1 - t) ** 0.8
                self.add(line, rng.uniform(0.003, 0.008) * taper + 0.0008, 0.0015 * taper, rng.uniform(0.2, 0.7) * (0.25 + 0.75 * taper))

    def cover(self, p, n):
        """At points p: how white the pith is, and its height."""
        from scipy.spatial import cKDTree

        flat = p.reshape(-1, 3)
        dist, index = cKDTree(self.points).query(flat, k=8, workers=-1, distance_upper_bound=0.07)
        off = np.isinf(dist)
        index = np.where(off, 0, index)
        ratio = np.where(off, 9, dist / self.half[index])
        best = np.take_along_axis(index, ratio.argmin(1)[:, None], 1)[:, 0]
        # Pith is made of fibres that run along the thread
        across = ((flat - self.points[best]) * np.cross(n.reshape(-1, 3), self.along[best])).sum(1)
        fibre = fbm(np.stack([self.run[best] * 11, across * 210, 0 * across], -1), 1, 3, 0.6, seed=5)[:, None]
        inside = np.clip(1 - ratio, 0, 1)
        white = smoothstep(0.02, 0.62, inside + fibre * 0.55 * (inside > 0)) * self.solid[index]
        shape = p.shape[:-1]
        height = (smoothstep(0, 0.8, inside) * self.high[index] * (1 + 0.5 * fibre)).max(1)
        return white.max(1).reshape(shape), height.reshape(shape)


SEEDS = {3: (1, 0.36, 0.10, 0.10), 6: (-1, 0.33, -0.16, -0.25), 8: (1, 0.41, -0.05, 0.3)}


def seeds(i, p):
    """The shadow of a seed under the skin: side, place and tilt. 0..1."""
    if i not in SEEDS:
        return np.zeros(p.shape[:-1])
    side, x, y, tilt = SEEDS[i]
    dx, dy = p[..., 0] - x, p[..., 1] - y
    along, across = dx * np.cos(tilt) + dy * np.sin(tilt), dy * np.cos(tilt) - dx * np.sin(tilt)
    # A drop with its point towards the core
    wide = 0.046 * np.sqrt(np.clip(1 - (along / 0.085) ** 2, 0, 1)) * (1 + 5 * np.clip(along, -0.08, 0.05))
    return smoothstep(-0.012, 0.022, wide - np.abs(across) + fbm(p, 14, 2, seed=41) * 0.006) * (side * p[..., 2] > 0)


def grow(i, rows=681, cols=641):
    """Everything about segment i, as arrays over its grid."""
    from scipy.ndimage import gaussian_filter

    body = Body(i)
    rng = np.random.default_rng(300 + i)
    v, u = np.meshgrid(np.linspace(0, 1, rows), np.linspace(0, 1, cols), indexing="ij")
    p = body.at(v, u)
    n = _normals(p)
    here = p + [0, 0, 7.0 * i]  # so that noise differs from segment to segment
    fan = sac_space(p) + 0.37 * i
    girth = np.interp(v, body.v, body.girth)
    from_core = np.minimum(u, 1 - u) * girth
    from_tip = np.minimum(np.linalg.norm(p - p[0, 0], axis=-1), np.linalg.norm(p - p[-1, 0], axis=-1))
    on_back = smoothstep(-0.05, 0.05, (u - body.corner[0]) * girth) * smoothstep(-0.05, 0.05, (body.corner[1] - u) * girth)

    # Juice sacs, and a blurred second layer that shows through the first
    warped = p + np.stack([fbm(here, 5, 2, seed=k) for k in (1, 2, 3)], -1) * 0.02
    centres, under = plant(body, rng), plant(body, rng, spacing=0.075, depth=0.06)
    count = len(centres)
    traits = rng.random(count), rng.normal(0, 1, count), rng.random(count) < 0.05
    edge, soft_edge, wall_white, (tone, light, dry) = sacs(warped, centres, rng, traits)
    _, deep_edge, _, _ = sacs(warped + 0.013, under, rng)
    dome = 1 - (1 - np.clip(soft_edge / 0.022, 0, 1)) ** 2

    streak = fbm(sac_space(warped) * [16, 190, 190], 1, 3, seed=11)
    flesh = mix(srgb("#ff9a20"), srgb("#ff6c0a"), np.clip(0.6 * tone + 0.35 + streak * 0.45, 0, 1))
    flesh = flesh * np.clip(1 + 0.07 * light + 0.10 * fbm(here, 3.5, 2, seed=12), 0.6, 1.3)[..., None]
    flesh = mix(flesh, srgb("#ffcf80"), dry * 0.45)
    flesh = mix(flesh, srgb("#f45404"), 0.45 * (1 - np.clip(deep_edge / 0.03, 0, 1)) * dome)
    rim = np.minimum(np.abs(u - body.corner[0]), np.abs(u - body.corner[1])) * girth
    uneven = np.clip(0.6 + 1.5 * fbm(here, 9, 2, seed=13), 0.1, 1.3)
    crease = np.exp(-((edge / (0.0022 + 0.0030 * uneven + 0.004 * on_back)) ** 2))
    line = crease * (0.2 + 0.8 * wall_white) * uneven
    line = line * (0.40 + 0.6 * np.exp(-from_core / 0.22) + 0.35 * np.exp(-rim / 0.07)) * (1 - 0.72 * on_back)
    # Red crosses the flesh almost freely. Any loss of it turns the ball brown.
    flesh[..., 0] = 1 - (1 - np.clip(flesh[..., 0], 0, 1)) * 0.25
    # It escapes where the flesh is thin though, which would leave that olive
    flesh = flesh * (1 - np.exp(-np.abs(p[..., 2:3]) / 0.07) * [0, 0.15, 0.15] * (1 - on_back[..., None]))
    flesh = mix(flesh, srgb("#ffdda2"), np.clip(line, 0, 1) * 0.85)
    seed = seeds(i, p)
    flesh = flesh * (1 - seed[..., None] * [0.30, 0.52, 0.45])

    ragged = fbm(here * [1, 1.6, 1], 22, 4, 0.6, seed=21)
    # Pith: threads, the torn ridge along the core, and gathered fibres at the tips
    threads, lift = Strands(body, rng).cover(p, n)
    # Around every thread the skin is milky, and it webs over where threads meet
    halo = gaussian_filter(threads, 3.5) + gaussian_filter(threads, 11)
    web = smoothstep(0.30, 0.75, gaussian_filter(threads, 5) * 1.5 + 0.35 * ragged)
    fibres = fbm(here * [0.4, 1, 1.4], 42, 3, 0.6, seed=22)
    ridge = smoothstep(0.052, 0.012, from_core + ragged * 0.045)
    tips = smoothstep(0.15, 0.03, from_tip + fibres * 0.13)
    pith = np.clip(np.maximum.reduce([threads, web * 0.6, ridge * 0.92, tips * 0.95]), 0, 1)

    # The clear skin: milky where it folds and near pith, clearest over full sacs
    patch = np.clip(fbm(fan * [9, 11, 11], 1, 4, 0.6, seed=31) * 1.6 + 0.12, 0, 1)
    veil = 0.035 + 0.04 * (1 - dome) + 0.13 * patch
    rays = smoothstep(0.0, 0.7, fbm(fan * [5, 70, 70], 1, 3, 0.6, seed=32, ridged=True)) * np.exp(-from_core / 0.26)
    veil = veil + 0.55 * halo * (0.75 + ragged) + 0.18 * np.exp(-from_core / 0.09) + 0.16 * np.exp(-from_tip / 0.10)
    veil = veil + 0.34 * rays
    veil = np.clip(veil + 0.24 * line, 0, 0.8)

    # Folds run with the sacs on the sides and every way on the back
    along = fbm(fan * [22, 58, 58], 1, 3, 0.55, seed=33, ridged=True)
    folds = fbm(here, 21, 3, 0.55, seed=36, ridged=True)
    relief = fbm(here, 5, 2, seed=34) * 0.008 + fbm(here, 13, 2, seed=35) * 0.0026 + seed * 0.006
    height = dome * (0.0022 + 0.0042 * on_back) + relief + along * 0.0016 * (1 - on_back) + folds * 0.0010
    height = height + lift + (ridge * 0.010 + tips * 0.006) * (0.7 + ragged)
    closed = smoothstep(0, 0.03, np.minimum(v, 1 - v))
    base = dome * (0.0022 + 0.0042 * on_back) + relief
    sink = 0.004 + crease * (0.010 + 0.010 * on_back) + 0.004 * (1 - dome)
    skin = p + n * (height * closed)[..., None]
    part = dict(
        azimuth=body.azimuth, skin=skin - PIVOT, inside=p + n * ((base - sink) * closed - 0.003)[..., None] - PIVOT,
        flesh=np.clip(flesh, 0, 1), veil=veil, pith=pith, uv=place(segment_spot(i), u, v),
        spots=[segment_spot(i), *(thread_spot(i, k) for k in range(THREADS))],
    )
    part.update(_low(part["skin"], body, segment_spot(i)))
    for name, rows, around in (("thread", 64, 12), ("low_thread", 11, 4)):
        tubes = [tube(line, thick, rows, around) for line, thick in loose_threads(body)]
        v, u = np.meshgrid(np.linspace(0, 1, rows), np.linspace(0, 1, around + 1), indexing="ij")
        part[name] = np.stack(tubes) - PIVOT
        part[name + "_uv"] = np.stack([place(thread_spot(i, k), u, v) for k in range(THREADS)])
    return part


THREADS = 3


def loose_threads(body):
    """Pith fibres that came off the skin and curl into the air. They start on
    the sides, so the neighbours hide them while the ball is closed."""
    from scipy.ndimage import gaussian_filter1d

    rng = np.random.default_rng(900 + body.i)
    for k in range(THREADS):
        side = rng.integers(2)
        near_tip = rng.choice([rng.uniform(0.03, 0.14), rng.uniform(0.86, 0.97)])
        v = near_tip if k < 2 else rng.uniform(0.2, 0.8)
        u = (0.03, 0.97)[side] if k == 1 else body.corner[side] + (-0.012, 0.012)[side]
        start = body.at(v, u)
        ahead = body.at(min(v + 0.01, 0.999), u) - body.at(max(v - 0.01, 0.001), u)
        out = np.cross(ahead, body.at(v, u + 0.004) - body.at(v, u - 0.004))
        ahead, out = ahead / np.linalg.norm(ahead), out / np.linalg.norm(out)
        ahead = ahead * rng.choice([-1, 1])
        t = np.linspace(0, 1, 80)
        lift = 1.5 * smoothstep(0.05, 0.9, t) * rng.uniform(0.5, 1.2) + fbm(np.stack([t * 3, 0 * t + k, 0 * t + body.i], -1), 1, 2) * 1.3
        swing = fbm(np.stack([t * 2.5, 0 * t + k + 9, 0 * t + body.i], -1), 1, 2) * 2.4 * t
        across = np.cross(out, ahead)
        step = ahead * np.cos(lift)[:, None] + out * np.sin(lift)[:, None]
        step = step * np.cos(swing)[:, None] + across * np.sin(swing)[:, None]
        length = rng.uniform(0.10, 0.26)
        line = start - out * 0.003 + gaussian_filter1d(step, 3, axis=0, mode="nearest").cumsum(0) * length / len(t)
        yield line, rng.uniform(0.0032, 0.0052) * (1 - 0.72 * t**1.5) * (t < 0.999)


def tube(line, radius, rows, around):
    """A round thread along a line, as a grid."""
    pick = np.linspace(0, len(line) - 1, rows)
    line = np.stack([np.interp(pick, np.arange(len(line)), line[:, c]) for c in range(3)], -1)
    radius = np.interp(pick, np.arange(len(radius)), radius)
    ahead = np.gradient(line, axis=0)
    ahead /= np.linalg.norm(ahead, axis=1, keepdims=True)
    side = np.empty_like(line)
    side[0] = np.cross(ahead[0], [0.3, 0.5, 0.8])
    for k in range(1, rows):  # carry the frame along, so the tube never twists
        side[k] = side[k - 1]
        side[k] -= ahead[k] * (side[k] @ ahead[k])
    side /= np.linalg.norm(side, axis=1, keepdims=True)
    a = np.linspace(0, 2 * np.pi, around + 1)[None, :, None]
    ring = side[:, None] * np.cos(a) - np.cross(ahead, side)[:, None] * np.sin(a)
    return line[:, None] + ring * radius[:, None, None]


def _spacing(count, *dense):
    """Grid lines 0..1 that crowd around the given places (at, reach, weight)."""
    x = np.linspace(0, 1, 2001)
    want = 1 + sum(w * np.exp(-(((x - at) / reach) ** 2)) for at, reach, w in dense)
    total = np.concatenate([[0], ((want[1:] + want[:-1]) / 2).cumsum()])
    return np.interp(np.linspace(0, total[-1], count), total, x)


def _low(skin, body, spot, rows=43, cols=33):
    """The mesh for the website: fewer lines, crowded where the shape turns."""
    from scipy.ndimage import gaussian_filter1d, map_coordinates

    a, b = body.corner
    v = _spacing(rows, (0, 0.06, 1.2), (1, 0.06, 1.2))
    u = _spacing(cols, (a, 0.035, 2.4), (b, 0.035, 2.4), ((a + b) / 2, 0.1, 0.5), (0, 0.02, 1.6), (1, 0.02, 1.6))
    calm = gaussian_filter1d(skin[:, :-1], 5, axis=1, mode="wrap")
    calm = np.concatenate([calm, calm[:, :1]], 1)
    calm = gaussian_filter1d(calm, 5, axis=0, mode="nearest")
    calm[0], calm[-1] = skin[0], skin[-1]
    v, u = np.meshgrid(v, u, indexing="ij")
    at = [v * (skin.shape[0] - 1), u * (skin.shape[1] - 1)]
    low = np.stack([map_coordinates(calm[..., c], at, order=1) for c in range(3)], -1)
    return dict(low=low, low_uv=place(spot, u, v))


def core(rows=560, cols=361):
    """The white strand in the middle: a loose column with a ridge between every
    two segments, frayed and wide at both ends. In the fruit's own frame."""
    t = np.linspace(0, 1, rows)
    y = 0.715 - 1.455 * t
    a = np.linspace(0, 2 * np.pi, cols)
    yy, aa = np.meshgrid(y, a, indexing="ij")
    circle = np.stack([np.cos(aa), yy * 1.0, np.sin(aa)], -1)
    ridges = np.zeros_like(yy)
    for j in range(len(WIDTHS)):
        turn = (aa - wall(j, yy, 0.12) + np.pi) % (2 * np.pi) - np.pi
        ridges = np.maximum(ridges, np.exp(-((turn / 0.15) ** 2)) * (0.6 + 0.5 * np.sin(j * 2.4 + yy * 3)))
    flare = smoothstep(0.36, 0.70, np.abs(yy + 0.012))
    radius = 0.050 + 0.030 * ridges + flare * (0.070 + 0.045 * ridges)
    radius = radius * (1 + 0.22 * fbm(circle * [1, 1.4, 1], 2.2, 3, seed=81))
    fibre = fbm(circle * [1, 0.16, 1], 11, 4, 0.62, seed=82)
    crumbs = fbm(circle * [0.4, 1, 0.4], 26, 4, 0.6, seed=83)
    radius = radius + fibre * 0.010 + crumbs * 0.006 * flare
    end = np.minimum(yy - y[-1], y[0] - yy)
    radius = radius * np.sqrt(np.clip(1 - (1 - np.clip(end / 0.045, 0, 1)) ** 2, 0, 1))
    # The end faces sink towards the middle like the rest of the dimple
    bend = np.stack([0.012 * np.sin(2.6 * yy), 0 * yy, 0.012 * np.cos(3.1 * yy)], -1)
    p = np.stack([np.cos(aa) * radius, yy, np.sin(aa) * radius], -1) + bend
    v, u = np.meshgrid(t, np.linspace(0, 1, cols), indexing="ij")
    low = np.ix_(np.unique(np.linspace(0, rows - 1, 25).astype(int)), np.linspace(0, cols - 1, 21).astype(int))
    uv = place(CORE_SPOT, u, v)
    return dict(skin=p, uv=uv, low=p[low], low_uv=uv[low], spots=[CORE_SPOT])


def _normals(p):
    """Outward unit normals of a grid that closes on itself sideways."""
    across = np.empty_like(p)
    across[:, 1:-1] = p[:, 2:] - p[:, :-2]
    across[:, 0] = across[:, -1] = p[:, 1] - p[:, -2]
    along = np.gradient(p, axis=0)
    n = np.cross(along, across)
    n[0], n[-1] = n[3].mean(0), n[-4].mean(0)
    return n / np.maximum(np.linalg.norm(n, axis=-1, keepdims=True), 1e-12)


def imprint(sheet, spot, grid):
    """Draws the normals of a grid into its atlas region, as 0..1 colours."""
    from scipy.ndimage import map_coordinates

    n = _normals(np.asarray(grid, np.float64))
    x, y, w, h = spot
    row = np.clip((np.arange(h) + 0.5 - PAD) / (h - 2 * PAD), 0, 1) * (n.shape[0] - 1)
    col = np.clip((np.arange(w) + 0.5 - PAD) / (w - 2 * PAD), 0, 1) * (n.shape[1] - 1)
    at = np.meshgrid(row, col, indexing="ij")
    n = np.stack([map_coordinates(n[..., c], at, order=1) for c in range(3)], -1)
    n /= np.maximum(np.linalg.norm(n, axis=-1, keepdims=True), 1e-9)
    sheet[y : y + h, x : x + w] = n * 0.5 + 0.5


def main():
    from PIL import Image

    out = Path(sys.argv[1])
    out.mkdir(parents=True, exist_ok=True)
    save = lambda name, data: np.savez(out / name, **{k: np.asarray(v, np.float32) for k, v in data.items()})
    for i in [int(a) for a in sys.argv[2:]] or range(len(WIDTHS)):
        save(f"segment-{i}.npz", grow(i))
        print("grown", i)
    save("segment-core.npz", core())

    sheet = np.full((ATLAS[1], ATLAS[0], 3), 0.5)
    for name in [*range(len(WIDTHS)), "core"]:
        part = np.load(out / f"segment-{name}.npz")
        for spot, grid in zip(part["spots"].astype(int), [part["skin"], *part.get("thread", [])]):
            imprint(sheet, spot, grid)
    Image.fromarray((sheet * 255 + 0.5).astype(np.uint8)).save(out / "segments-normal.png")


if __name__ == "__main__":
    main()
