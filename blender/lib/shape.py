"""The one definition of the fruit's shape. Everything else is built on it.

One unit is the fruit's radius at its widest point, about 36 mm.
"""

import numpy as np

from fields import fbm, smoothstep

HEIGHT = 0.86  # a kinnow is clearly wider than it is tall
PEEL = 0.08  # average thickness of the rind with its white pith
FLESH = 0.095  # how deep the outside of the segments sits below the skin


def _profile(cos_t, sin_t):
    """Smooth outline: oblate, flat shoulders, a dimple at each end."""
    theta = np.arctan2(sin_t, cos_t)
    y = HEIGHT * np.sign(cos_t) * np.abs(cos_t) ** 0.94
    y -= 0.062 * np.exp(-((theta / 0.17) ** 2)) + 0.02 * np.exp(-((theta / 0.42) ** 2))
    y += 0.03 * np.exp(-(((np.pi - theta) / 0.2) ** 2))
    r = np.sin(theta) ** 0.95 * (1 - 0.02 * cos_t)
    return r, y


def lumps(d):
    """Broad irregularity, small enough to live in the mesh itself."""
    n = fbm(d, 0.9, 2, 0.5, seed=5) * 0.022
    n += fbm(d, 2.6, 2, 0.5, seed=9) * 0.012
    theta = np.arccos(np.clip(d[..., 1], -1, 1))
    phi = np.arctan2(d[..., 2], d[..., 0])
    # Shallow furrows that run from the stem and die out on the shoulder
    ring = np.stack([np.cos(phi), np.sin(phi), np.zeros_like(phi)], -1)
    wobble = fbm(ring, 1.6, 2, seed=21) * 1.7
    furrow = np.cos(phi * 8 + wobble * 3) * 0.5 + np.cos(phi * 5 - wobble * 2) * 0.35
    window = smoothstep(0.06, 0.2, theta) * (1 - smoothstep(0.3, 0.75, theta))
    n += furrow * window * 0.011
    # The faint pressure of the segments underneath
    n += np.cos(phi * 10 + 0.6) * np.sin(theta) ** 6 * 0.0016
    return n


def fruit_point(d, shrink=0.0):
    """Surface position for unit directions d. `shrink` moves inward."""
    d = np.asarray(d, np.float64)
    cos_t = np.clip(d[..., 1], -1, 1)
    sin_t = np.sqrt(np.maximum(1 - cos_t**2, 0))
    r, y = _profile(cos_t, sin_t)
    safe = np.maximum(sin_t, 1e-9)
    p = np.stack([d[..., 0] / safe * r, y, d[..., 2] / safe * r], -1)
    p = p + d * lumps(d)[..., None]
    if np.any(shrink):
        p = p - fruit_normal(d) * np.asarray(shrink)[..., None]
    return p


def fruit_normal(d, eps=2e-3):
    """Outward normal of the smooth surface."""
    d = np.asarray(d, np.float64)
    helper = np.where(np.abs(d[..., 1:2]) > 0.9, [1.0, 0, 0], [0, 1.0, 0])
    a = np.cross(helper, d)
    a /= np.linalg.norm(a, axis=-1, keepdims=True)
    b = np.cross(d, a)

    def at(v):
        v = v / np.linalg.norm(v, axis=-1, keepdims=True)
        return fruit_point(v)

    pa = at(d + a * eps) - at(d - a * eps)
    pb = at(d + b * eps) - at(d - b * eps)
    n = np.cross(pa, pb)
    return n / np.linalg.norm(n, axis=-1, keepdims=True)


ATLAS_PAD = 1 / 64  # painted border around each atlas cell, in face widths


def cube_sphere(size):
    """Welded cube sphere: directions, quads, and cube-atlas UVs per corner."""
    from fields import FACES

    i = np.linspace(-1, 1, size + 1)
    i = np.tan(i * np.pi / 4)  # even angles, so quads stay close to square
    s, t = np.meshgrid(i, i)
    s, t = s.ravel(), t.ravel()
    one = np.ones_like(s)
    layout = {
        "px": (one, -t, -s), "nx": (-one, -t, s), "py": (s, one, t),
        "ny": (s, -one, -t), "pz": (s, -t, one), "nz": (-s, -t, -one),
    }
    n = size + 1
    idx = np.arange(n * n).reshape(n, n)
    quad = np.stack([idx[:-1, :-1], idx[1:, :-1], idx[1:, 1:], idx[:-1, 1:]], -1)
    quad = quad.reshape(-1, 4)
    dirs, quads, uvs = [], [], []
    for f, face in enumerate(FACES):
        d = np.stack(layout[face], -1)
        dirs.append(d / np.linalg.norm(d, axis=1, keepdims=True))
        quads.append(quad + f * n * n)
        col, row = f % 3, f // 3
        inset = lambda x: (ATLAS_PAD + (x + 1) / 2) / (1 + 2 * ATLAS_PAD)
        u = (col + inset(s)) / 3
        v = 1 - (row + inset(t)) / 2
        uvs.append(np.stack([u, v], -1))
    dirs, quads, uvs = np.concatenate(dirs), np.concatenate(quads), np.concatenate(uvs)
    corner_uv = uvs[quads.ravel()]
    _, first, inverse = np.unique(
        np.round(dirs * 1e6).astype(np.int64), axis=0, return_index=True, return_inverse=True
    )
    return dirs[first], inverse.ravel()[quads], corner_uv
