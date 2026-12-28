"""Fresh juice against glass: pulp, bubbles, and the line of foam on top.

    blender -b -P juice.py                    both images
    blender -b -P juice.py -- foam 48         one of them, with fewer samples

`juice-tile` is 2.25 units wide and repeats both ways. `foam-cutout` is 4.5 wide
and repeats sideways. Its image runs from FOAM_TOP above the surface to
FOAM_BOTTOM below it, and is clear above the bubbles.
"""

import sys
from pathlib import Path

import bpy
import numpy as np

sys.path[:0] = [str(Path(__file__).parents[1] / "lib")]
import studio  # noqa: E402

TILE, TILE_PX = 2.25, 1024
FOAM, FOAM_PX = 4.5, 2048
FOAM_TOP, FOAM_BOTTOM = 0.10, -0.20
MARGIN = 0.12  # rendered past the edges, so light bounces the same on both sides


class Relief:
    """Height, pulp and foam masks on a grid that wraps around."""

    def __init__(self, width, height, px, wrap_y, bottom=0.0):
        self.step = width / px
        self.width, self.height, self.wrap_y, self.bottom = width, height, wrap_y, bottom
        self.shape = (round(height / self.step), px)
        self.y = bottom + (np.arange(self.shape[0]) + 0.5) * self.step
        self.x = (np.arange(px) + 0.5) * self.step
        self.h = np.zeros(self.shape)
        self.pulp = np.zeros(self.shape)
        self.air = np.zeros(self.shape)
        self.film = np.ones(self.shape)

    def around(self, x, y, reach):
        """Wrapped indices near a point, and offsets from it."""
        n = int(np.ceil(reach / self.step)) + 1
        i, j = round((y - self.bottom) / self.step), round(x / self.step)
        rows, cols = np.arange(i - n, i + n + 1), np.arange(j - n, j + n + 1)
        if not self.wrap_y:
            rows = rows[(rows >= 0) & (rows < self.shape[0])]
        dy = self.bottom + (rows + 0.5) * self.step - y
        dx = (cols + 0.5) * self.step - x
        at = np.ix_(rows % self.shape[0], cols % self.shape[1])
        return at, dx[None], dy[:, None]

    def bubble(self, x, y, r):
        at, dx, dy = self.around(x, y, r * 1.4)
        d = np.sqrt(dx**2 + dy**2)
        h = self.h[at]
        pit = -np.sqrt(np.maximum(r * r - d * d, 0)) * 0.8
        # A lip of juice stands up a little around every bubble
        lip = 0.14 * r * np.exp(-(((d - r) / (0.13 * r)) ** 2))
        self.h[at] = np.where(d < r, np.minimum(h, pit), np.where(h < 0, h, np.maximum(h, lip)))
        inside = np.clip((r * 1.05 - d) / self.step + 0.5, 0, 1)
        self.air[at] = np.maximum(self.air[at], inside)
        # The film is thin in the middle and thick where it meets its neighbours
        thin = 0.28 + 0.5 * np.exp(-r / 0.007)  # fine froth is many films deep
        wall = thin + (1 - thin) * np.clip(d / r, 0, 1) ** 5
        self.film[at] = np.where(d < r, np.minimum(self.film[at], wall), self.film[at])

    def fleck(self, x, y, angle, length, width, bend, sunk, rough):
        """A torn juice sac or shred of skin, mostly sunk into the juice."""
        at, dx, dy = self.around(x, y, length * 0.75)
        dx, dy = dx + rough[0][at] * width, dy + rough[1][at] * width
        u = (dx * np.cos(angle) + dy * np.sin(angle)) / length + 0.5
        v = -dx * np.sin(angle) + dy * np.cos(angle) - bend * length * (u - 0.5) ** 2
        w = width * np.maximum(np.sin(np.clip(u, 0, 1) ** 0.62 * np.pi), 0) ** 0.8
        rise = np.sqrt(np.maximum(w * w - v * v, 0)) - np.maximum(np.abs(v) - w, 0) - sunk * width
        rise = np.where((u > 0) & (u < 1), rise, -1)
        self.h[at] = np.maximum(self.h[at], np.maximum(rise, 0) * 0.55)
        soft = np.clip((rise + 0.5 * width) / (1.3 * width), 0, 1)
        self.pulp[at] = np.maximum(self.pulp[at], soft * (1 - 0.45 * sunk))


def noise(shape, cells, rng):
    """Smooth noise that repeats, built from a few waves."""
    f = np.zeros((shape[0], shape[1] // 2 + 1), complex)
    ky = np.fft.fftfreq(shape[0], 1 / shape[0])[:, None]
    kx = np.fft.rfftfreq(shape[1], 1 / shape[1])[None]
    k = np.hypot(ky * shape[1] / shape[0], kx)
    f = np.exp(-(((np.log(np.maximum(k, 1e-3)) - np.log(cells)) / 0.55) ** 2)) * np.exp(
        2j * np.pi * rng.random(f.shape)
    ) / np.maximum(k, 1)
    n = np.fft.irfft2(f, shape)
    return n / n.std()


def body(rng):
    r = Relief(TILE, TILE, TILE_PX, wrap_y=True)
    rough = [noise(r.shape, 60, rng) * 0.5 + noise(r.shape, 24, rng) * 0.5 for _ in "xy"]
    for _ in range(34):  # sacs and shreds drift in loose clumps
        cx, cy = rng.random(2) * TILE
        for _ in range(rng.integers(3, 13)):
            x, y = np.array([cx, cy]) + rng.normal(0, 0.11, 2)
            length = 0.035 + 0.15 * rng.random() ** 2.2
            r.fleck(x % TILE, y % TILE, rng.normal(0.5, 1.0), length, length * rng.uniform(0.07, 0.19),
                    rng.normal(0, 0.7), rng.uniform(0.35, 1.25), rough)
    for _ in range(700):  # the finest bits
        length = 0.008 + 0.02 * rng.random() ** 2
        r.fleck(*rng.random(2) * TILE, rng.random() * 6.3, length, length * 0.3, 0, rng.uniform(0.2, 1), rough)
    for _ in range(300):
        r.bubble(*rng.random(2) * TILE, 0.004 + 0.012 * rng.random() ** 6)
        r.mottle = noise(r.shape, 4, rng) * 0.5
    r.alpha = np.ones(r.shape)
    return r


def foam(rng):
    r = Relief(FOAM, FOAM_TOP - FOAM_BOTTOM, FOAM_PX, wrap_y=False, bottom=FOAM_BOTTOM)
    # Froth lies along the whole line, thin here and heaped up there. The big
    # bubbles need depth to sit in, the finest fill whatever is left.
    drift = noise((1, FOAM_PX), 7, rng)[0] * 0.8 + noise((1, FOAM_PX), 26, rng)[0] * 0.6
    depth = 0.007 + 0.034 * np.clip(drift + 0.1, 0, 1.6) ** 1.6
    sizes = 0.0026 + 0.03 * rng.random(30000) ** 8
    placed = np.zeros((0, 3))
    for size in np.sort(sizes)[::-1]:
        x = rng.random() * FOAM
        deep = depth[int(x / r.step) % FOAM_PX]
        y = rng.uniform(-0.45, 1) * deep
        if size > 0.42 * deep or y + size > FOAM_TOP - 0.008:
            continue
        dx = np.abs(placed[:, 0] - x)
        gap = np.hypot(np.minimum(dx, FOAM - dx), placed[:, 1] - y) - placed[:, 2] - size
        if np.any(gap < -0.3 * size):
            continue
        placed = np.vstack([placed, [x, y, size]])
        r.bubble(x, y, size)
    for _ in range(260):
        r.bubble(rng.random() * FOAM, FOAM_BOTTOM * rng.random() ** 1.8, 0.003 + 0.008 * rng.random() ** 5)
    below = np.minimum(r.y[:, None], 0)
    line = noise((1, FOAM_PX), 9, rng) * 0.0035
    liquid = np.clip((line - r.y[:, None]) / r.step + 0.5, 0, 1)
    fade = np.clip((r.y[:, None] - FOAM_BOTTOM) / 0.11, 0, 1)
    # Just under the surface the juice is full of the finest bubbles, so it is paler
    r.pulp = np.maximum(r.pulp, 0.5 * np.exp(below / 0.05) * np.ones(r.shape))
    r.mottle = noise(r.shape, 30, rng)
    r.alpha = np.maximum(liquid, r.air * r.film) * fade * fade * (3 - 2 * fade)
    r.h += noise(r.shape, 60, rng) * 0.0006
    return r


def surface(r, name):
    """The relief as a mesh, repeated a little past its edges."""
    pad = round(MARGIN / r.step)
    rows = np.arange(-pad, r.shape[0] + pad) if r.wrap_y else np.arange(r.shape[0])
    cols = np.arange(-pad, r.shape[1] + pad)
    at = np.ix_(rows % r.shape[0], cols % r.shape[1])
    x, y = np.meshgrid((cols + 0.5) * r.step, r.bottom + (rows + 0.5) * r.step)
    verts = np.stack([x, y, r.h[at]], -1).reshape(-1, 3)
    i = np.arange(len(verts)).reshape(x.shape)
    quads = np.stack([i[:-1, :-1], i[:-1, 1:], i[1:, 1:], i[1:, :-1]], -1).reshape(-1, 4)
    obj = studio.mesh(name, verts, quads)
    paint = obj.data.color_attributes.new("Paint", "FLOAT_COLOR", "POINT")
    data = np.stack([r.pulp[at], r.air[at], r.mottle[at] * 0.1 + 0.5, r.alpha[at]], -1)
    paint.data.foreach_set("color", data.astype(np.float32).ravel())
    return obj


def material():
    m = bpy.data.materials.new("Juice")
    nt = m.node_tree
    bsdf = nt.nodes["Principled BSDF"]
    paint = nt.nodes.new("ShaderNodeAttribute")
    paint.attribute_name = "Paint"
    split = nt.nodes.new("ShaderNodeSeparateColor")
    nt.links.new(paint.outputs["Color"], split.inputs[0])

    def blend(a, b, factor):
        node = nt.nodes.new("ShaderNodeMix")
        node.data_type = "RGBA"
        for socket, value in (("A", a), ("B", b)):
            target = next(s for s in node.inputs if s.name == socket and s.type == "RGBA")
            if isinstance(value, tuple):
                target.default_value = (*value, 1)
            else:
                nt.links.new(value, target)
        nt.links.new(factor, node.inputs[0])
        return next(s for s in node.outputs if s.type == "RGBA")

    juice = blend((0.95, 0.27, 0.012), (0.98, 0.40, 0.03), split.outputs["Blue"])
    colour = blend(juice, (1.0, 0.62, 0.17), split.outputs["Red"])
    colour = blend(colour, (1.0, 0.55, 0.12), split.outputs["Green"])
    nt.links.new(colour, bsdf.inputs["Base Color"])
    nt.links.new(paint.outputs["Alpha"], bsdf.inputs["Alpha"])
    bsdf.inputs["Subsurface Weight"].default_value = 1
    bsdf.inputs["Subsurface Radius"].default_value = (1.0, 0.45, 0.12)
    bsdf.inputs["Subsurface Scale"].default_value = 0.018
    bsdf.inputs["Roughness"].default_value = 0.16
    bsdf.inputs["IOR"].default_value = 1.35
    return m


def light():
    """Even light from the front, more of it from above, like a window over a tank."""
    world = bpy.data.worlds.new("Around")
    bpy.context.scene.world = world
    world.node_tree.nodes["Background"].inputs["Color"].default_value = (1, 0.97, 0.93, 1)
    world.node_tree.nodes["Background"].inputs["Strength"].default_value = 0.52
    sun = bpy.data.lights.new("Window", "SUN")
    sun.energy, sun.angle = 2.1, 0.5
    obj = bpy.data.objects.new("Window", sun)
    obj.rotation_euler = (-0.95, 0.28, 0)
    bpy.context.collection.objects.link(obj)


def photograph(relief, path, samples):
    studio.reset(samples=samples, size=(relief.shape[1], relief.shape[0]))
    surface(relief, path.stem).data.materials.append(material())
    light()
    data = bpy.data.cameras.new("Camera")
    data.type = "ORTHO"
    data.sensor_fit = "HORIZONTAL"
    data.ortho_scale = relief.width
    cam = bpy.data.objects.new("Camera", data)
    cam.location = (relief.width / 2, relief.bottom + relief.height / 2, 3)
    bpy.context.collection.objects.link(cam)
    bpy.context.scene.camera = cam
    studio.render(path)


def main():
    asked = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
    only, samples = (asked + ["", "128"][len(asked) :])[:2]
    out = studio.out_dir()
    for name, build, seed in (("juice-tile", body, 4), ("foam-cutout", foam, 11)):
        if only in name:
            photograph(build(np.random.default_rng(seed)), out / f"{name}.png", int(samples))


if __name__ == "__main__":
    main()
