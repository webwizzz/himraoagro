"""Noise and sphere helpers shared by the texture generators and Blender scenes.

Uses numba when it is installed (texture generation) and plain numpy when it is
not (inside Blender). Both give the same values, so a displaced mesh and the
texture painted on it always agree.

Directions use the web convention: Y is up, matching three.js.
"""

import numpy as np

try:
    import numba as nb
except ImportError:
    nb = None

FACES = ("px", "nx", "py", "ny", "pz", "nz")
_GRADS = np.array(
    [[1, 1, 0], [-1, 1, 0], [1, -1, 0], [-1, -1, 0], [1, 0, 1], [-1, 0, 1],
     [1, 0, -1], [-1, 0, -1], [0, 1, 1], [0, -1, 1], [0, 1, -1], [0, -1, -1]],
    np.float32,
)


def _perlin_np(p, seed):
    cell = np.floor(p)
    i = cell.astype(np.int64)
    f = (p - cell).astype(np.float64)
    u = f * f * f * (f * (f * 6 - 15) + 10)
    total = np.zeros(len(p))
    with np.errstate(over="ignore"):
        for dx in (0, 1):
            for dy in (0, 1):
                for dz in (0, 1):
                    h = (i[:, 0] + dx).astype(np.uint32) * np.uint32(374761393)
                    h += (i[:, 1] + dy).astype(np.uint32) * np.uint32(668265263)
                    h += (i[:, 2] + dz).astype(np.uint32) * np.uint32(2246822519)
                    h += np.uint32(seed) * np.uint32(3266489917)
                    h = (h ^ (h >> np.uint32(13))) * np.uint32(1274126177)
                    h ^= h >> np.uint32(16)
                    g = _GRADS[h % np.uint32(12)]
                    dot = (g * (f - (dx, dy, dz))).sum(1)
                    w = np.where(dx, u[:, 0], 1 - u[:, 0])
                    w = w * np.where(dy, u[:, 1], 1 - u[:, 1])
                    w = w * np.where(dz, u[:, 2], 1 - u[:, 2])
                    total += dot * w
    return total


if nb:

    @nb.njit(inline="always", fastmath=True)
    def _perlin(x, y, z, seed, grads):
        fx, fy, fz = np.floor(x), np.floor(y), np.floor(z)
        ix, iy, iz = np.int64(fx), np.int64(fy), np.int64(fz)
        x -= fx
        y -= fy
        z -= fz
        u = x * x * x * (x * (x * 6 - 15) + 10)
        v = y * y * y * (y * (y * 6 - 15) + 10)
        w = z * z * z * (z * (z * 6 - 15) + 10)
        total = 0.0
        for dx in range(2):
            wx = u if dx else 1 - u
            for dy in range(2):
                wy = v if dy else 1 - v
                for dz in range(2):
                    wz = w if dz else 1 - w
                    h = np.uint32(ix + dx) * np.uint32(374761393)
                    h = np.uint32(h + np.uint32(iy + dy) * np.uint32(668265263))
                    h = np.uint32(h + np.uint32(iz + dz) * np.uint32(2246822519))
                    h = np.uint32(h + np.uint32(seed) * np.uint32(3266489917))
                    h = np.uint32((h ^ (h >> np.uint32(13))) * np.uint32(1274126177))
                    h = np.uint32(h ^ (h >> np.uint32(16)))
                    g = grads[h % np.uint32(12)]
                    total += (
                        (g[0] * (x - dx) + g[1] * (y - dy) + g[2] * (z - dz))
                        * wx * wy * wz
                    )
        return total

    @nb.njit(parallel=True, fastmath=True)
    def _fbm(p, freq, octaves, gain, seed, ridged, grads):
        out = np.empty(p.shape[0], np.float32)
        for i in nb.prange(p.shape[0]):
            f, a, total, norm = freq, 1.0, 0.0, 0.0
            for o in range(octaves):
                n = _perlin(p[i, 0] * f, p[i, 1] * f, p[i, 2] * f, seed + o * 17, grads)
                if ridged:
                    n = 1.0 - 2.0 * abs(n)
                total += n * a
                norm += a
                f *= 2.03
                a *= gain
            out[i] = total / norm
        return out


def fbm(p, freq=1.0, octaves=4, gain=0.5, seed=0, ridged=False):
    """Fractal noise in about -1..1 at points p with shape (..., 3)."""
    p = np.asarray(p)
    flat = np.ascontiguousarray(p.reshape(-1, 3), dtype=np.float64)
    if nb:
        out = _fbm(flat, freq, octaves, gain, seed, ridged, _GRADS)
        return out.reshape(p.shape[:-1])
    total, norm, f, a = np.zeros(len(flat)), 0.0, freq, 1.0
    for o in range(octaves):
        n = _perlin_np(flat * f, seed + o * 17)
        total += (1 - 2 * np.abs(n) if ridged else n) * a
        norm += a
        f *= 2.03
        a *= gain
    return (total / norm).reshape(p.shape[:-1])


def smoothstep(a, b, x):
    t = np.clip((np.asarray(x) - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def mix(a, b, t):
    """Blend colours (..., 3) by a mask (...)."""
    t = np.asarray(t)[..., None]
    return np.asarray(a) * (1 - t) + np.asarray(b) * t


def to_srgb(c):
    c = np.clip(c, 0, 1)
    return np.where(c <= 0.0031308, c * 12.92, 1.055 * c ** (1 / 2.4) - 0.055)


def srgb(hex_colour):
    """'#ff8800' to linear RGB."""
    c = np.array([int(hex_colour[i : i + 2], 16) for i in (1, 3, 5)]) / 255
    return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)


def face_directions(face, size, border=0):
    """Unit directions for every texel of a WebGL cube-map face, row 0 first."""
    i = (np.arange(-border, size + border) + 0.5) / size * 2 - 1
    s, t = np.meshgrid(i, i)
    one = np.ones_like(s)
    d = {
        "px": (one, -t, -s),
        "nx": (-one, -t, s),
        "py": (s, one, t),
        "ny": (s, -one, -t),
        "pz": (s, -t, one),
        "nz": (-s, -t, -one),
    }[face]
    d = np.stack(d, -1).astype(np.float64)
    return d / np.linalg.norm(d, axis=-1, keepdims=True)


def tangent_frame(d):
    """Two unit tangents at each direction, continuous except at the poles."""
    t1 = np.stack([d[..., 2], np.zeros(d.shape[:-1]), -d[..., 0]], -1)
    t1 /= np.maximum(np.linalg.norm(t1, axis=-1, keepdims=True), 1e-9)
    return t1, np.cross(d, t1)


def surface_slopes(height, d):
    """Slopes of a height field along the tangent frame. Eats one border texel."""
    dhs = (height[1:-1, 2:] - height[1:-1, :-2]) / 2
    dht = (height[2:, 1:-1] - height[:-2, 1:-1]) / 2
    ds = (d[1:-1, 2:] - d[1:-1, :-2]) / 2
    dt = (d[2:, 1:-1] - d[:-2, 1:-1]) / 2
    e, f, g = (ds * ds).sum(-1), (ds * dt).sum(-1), (dt * dt).sum(-1)
    det = e * g - f * f
    a = (g * dhs - f * dht) / det
    b = (e * dht - f * dhs) / det
    grad = a[..., None] * ds + b[..., None] * dt
    t1, t2 = tangent_frame(d[1:-1, 1:-1])
    return (grad * t1).sum(-1), (grad * t2).sum(-1)


def blue_noise_sphere(count, seed, relax=6):
    """Evenly spread but irregular points on the unit sphere. Needs scipy."""
    from scipy.spatial import cKDTree

    rng = np.random.default_rng(seed)
    p = rng.normal(size=(count, 3))
    p /= np.linalg.norm(p, axis=1, keepdims=True)
    spacing = np.sqrt(4 * np.pi / count)
    for _ in range(relax):
        dist, idx = cKDTree(p).query(p, k=8, workers=-1)
        away = p[:, None] - p[idx[:, 1:]]
        push = np.maximum(0, 1.25 * spacing - dist[:, 1:])[..., None]
        p += (away / np.maximum(dist[:, 1:, None], 1e-9) * push).sum(1) * 0.32
        p /= np.linalg.norm(p, axis=1, keepdims=True)
    return p
