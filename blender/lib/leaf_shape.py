"""Outline and bending of a citrus leaf. The flat leaf runs from x = 0 to 1."""

import numpy as np

HALF = 0.25  # the painted image covers y from -HALF to HALF


def half_width(x):
    """Half the blade's width at x: narrow base, full middle, blunt point."""
    x = np.clip(x, 0, 1)
    shape = x**0.78 * (1 - x) ** 0.72
    teeth = 0.0022 * np.abs(np.sin(x * 74)) * np.clip((x - 0.2) * 4, 0, 1) * (1 - x)
    return shape / 0.348 * 0.215 + teeth


def _frames(line, up):
    """Tangent, side and normal along a polyline, with the normal near `up`."""
    t = np.gradient(line, axis=0)
    t /= np.linalg.norm(t, axis=1, keepdims=True)
    n = up - (up * t).sum(1, keepdims=True) * t
    n /= np.linalg.norm(n, axis=1, keepdims=True)
    return t, np.cross(n, t), n


def curve(points, count):
    """Smooth Catmull-Rom curve through points, evenly spaced along its length."""
    p = np.asarray(points, float)
    p = np.concatenate([[2 * p[0] - p[1]], p, [2 * p[-1] - p[-2]]])
    out = []
    for i in range(1, len(p) - 2):
        t = np.linspace(0, 1, 60, endpoint=False)[:, None]
        a, b, c, d = p[i - 1 : i + 3]
        out.append(0.5 * ((2 * b) + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t**2
                          + (3 * b - a - 3 * c + d) * t**3))
    out = np.concatenate(out + [p[-2][None]])
    s = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(out, axis=0), axis=1))])
    u = np.linspace(0, s[-1], count)
    return np.stack([np.interp(u, s, out[:, k]) for k in range(3)], -1), s[-1]


def blade(spine, up, fold=0.32, cup=0.5, wave=0.035, twist=0.0, seed=0, nu=96, nv=33):
    """Bend the flat blade along `spine`.

    `fold` is the V along the midrib, `cup` curls the edges down again, `wave`
    ruffles the margin. Returns vertices (nu, nv, 3), flat coordinates and quads.
    """
    line, length = curve(spine, nu)
    up = np.broadcast_to(np.asarray(up, float), line.shape)
    t, side, n = _frames(line, up)
    x = np.linspace(0, 1, nu) ** 0.96
    v = np.linspace(-1, 1, nv)
    w = half_width(x)[:, None] * v[None]
    a = np.abs(w)
    rng = np.random.default_rng(seed)
    ph = rng.uniform(0, 6.28, 4)
    lift = a * fold - a**2 * cup / 0.2
    ripple = np.sin(x[:, None] * 13 + ph[0] + (v > 0) * ph[1]) + 0.6 * np.sin(x[:, None] * 23 + ph[2])
    lift = lift + ripple * wave * (a / 0.2) ** 2 * 0.2
    roll = twist * (x[:, None] - 0.2)
    ws, wn = w * np.cos(roll) - lift * np.sin(roll), w * np.sin(roll) + lift * np.cos(roll)
    p = line[:, None] + (side[:, None] * ws[..., None] + n[:, None] * wn[..., None]) * length
    flat = np.stack([np.broadcast_to(x[:, None], w.shape), w], -1)
    i = np.arange(nu * nv).reshape(nu, nv)
    quads = np.stack([i[:-1, :-1], i[1:, :-1], i[1:, 1:], i[:-1, 1:]], -1).reshape(-1, 4)
    return p, flat, quads
