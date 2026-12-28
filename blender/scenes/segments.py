"""The ball of segments inside the peel, and the white core between them.

    python textures/segments.py <build dir>          grow them first
    blender -b -P segments.py -- look                render them packed and apart
    blender -b -P segments.py -- mesh                export segments.glb
    blender -b -P segments.py -- bake apart 0 1 2    light of these segments, each on its own
    blender -b -P segments.py -- bake packed 0 1 2   and inside the ball
    blender -b -P segments.py -- sheet               put the parts together

The core is number 10. Baking in parts keeps every run short.
"""

import sys
from pathlib import Path

import bpy
import numpy as np

sys.path[:0] = [str(Path(__file__).parents[1] / "lib"), str(Path(__file__).parent)]
import studio  # noqa: E402
from export import attribute, glb, join  # noqa: E402
from studio import to_blender  # noqa: E402

CORE = 10
ATLAS = (2560, 2048)
PIVOT = np.array([0.5, 0, 0])


def load(i):
    return np.load(studio.out_dir() / f"segment-{'core' if i == CORE else i}.npz")


def quads(rows, cols):
    i = np.arange(rows * cols).reshape(rows, cols)
    return np.stack([i[:-1, :-1], i[1:, :-1], i[1:, 1:], i[:-1, 1:]], -1).reshape(-1, 4)


def sheet(name, points, uv):
    """Mesh from a grid of points."""
    q = quads(*points.shape[:2])
    obj = studio.mesh(name, to_blender(points.reshape(-1, 3)), q, uv.reshape(-1, 2)[q.ravel()])
    return obj


def seat(obj, part):
    """Puts a segment, modelled around its pivot, in its place in the ball."""
    if "azimuth" in part:
        turn = float(part["azimuth"])
        obj.location = to_blender(np.array([np.cos(turn), 0, np.sin(turn)]) * PIVOT[0])
        obj.rotation_euler = (0, 0, -turn)


def measure(obj, name, values):
    layer = obj.data.attributes.new(name, "FLOAT", "POINT")
    layer.data.foreach_set("value", np.asarray(values, np.float32).ravel())


def node(nt, kind, inputs=None, **settings):
    made = nt.nodes.new(kind)
    for key, value in settings.items():
        setattr(made, key, value)
    for key, value in (inputs or {}).items():
        made.inputs[key].default_value = value
    return made


def flesh_material():
    """Juice. Light scatters a long way in it and loses blue, then green."""
    m = bpy.data.materials.new("Flesh")
    nt = m.node_tree
    bsdf = nt.nodes["Principled BSDF"]
    colour = node(nt, "ShaderNodeVertexColor", layer_name="flesh")
    nt.links.new(colour.outputs["Color"], bsdf.inputs["Base Color"])
    bsdf.inputs["Subsurface Weight"].default_value = 1
    bsdf.inputs["Subsurface Radius"].default_value = (1.0, 0.85, 0.5)
    bsdf.inputs["Subsurface Scale"].default_value = 0.10
    bsdf.inputs["Roughness"].default_value = 0.3
    bsdf.inputs["Specular IOR Level"].default_value = 0.15
    return m


def skin_material():
    """A clear wet film, milky by "veil", with opaque white fibres by "pith"."""
    m = bpy.data.materials.new("Segment skin")
    nt = m.node_tree
    link = nt.links.new
    milk = {"Color": (0.86, 0.78, 0.62, 1)}
    veil = node(nt, "ShaderNodeAttribute", attribute_name="veil")
    pith = node(nt, "ShaderNodeAttribute", attribute_name="pith")
    film = node(nt, "ShaderNodeMixShader", {0: 0.45})
    link(node(nt, "ShaderNodeBsdfDiffuse", milk).outputs[0], film.inputs[1])
    link(node(nt, "ShaderNodeBsdfTranslucent", milk).outputs[0], film.inputs[2])
    # Baking never looks through a transparent surface. Glass that does not bend
    # light looks the same, but casts shadows, so it is only there for the eye.
    clear = node(nt, "ShaderNodeMixShader")
    link(node(nt, "ShaderNodeLightPath").outputs["Is Camera Ray"], clear.inputs[0])
    link(node(nt, "ShaderNodeBsdfTransparent").outputs[0], clear.inputs[1])
    link(node(nt, "ShaderNodeBsdfRefraction", {"IOR": 1.0, "Roughness": 0.0}).outputs[0], clear.inputs[2])
    body = node(nt, "ShaderNodeMixShader")
    link(veil.outputs["Fac"], body.inputs[0])
    link(clear.outputs[0], body.inputs[1])
    link(film.outputs[0], body.inputs[2])
    wet = node(nt, "ShaderNodeMixShader")
    link(node(nt, "ShaderNodeFresnel", {"IOR": 1.4}).outputs[0], wet.inputs[0])
    link(body.outputs[0], wet.inputs[1])
    link(node(nt, "ShaderNodeBsdfGlossy", {"Roughness": 0.17}).outputs[0], wet.inputs[2])
    white = nt.nodes["Principled BSDF"]
    white.inputs["Base Color"].default_value = (0.88, 0.81, 0.68, 1)
    white.inputs["Roughness"].default_value = 0.55
    white.inputs["Subsurface Weight"].default_value = 0.6
    white.inputs["Subsurface Radius"].default_value = (1.0, 0.8, 0.6)
    white.inputs["Subsurface Scale"].default_value = 0.02
    both = node(nt, "ShaderNodeMixShader")
    link(pith.outputs["Fac"], both.inputs[0])
    link(wet.outputs[0], both.inputs[1])
    link(white.outputs[0], both.inputs[2])
    link(both.outputs[0], nt.nodes["Material Output"].inputs["Surface"])
    return m


class Ball:
    """All segments and the core, in full detail or thinned out by `step`."""

    def __init__(self):
        self.flesh, self.skin = flesh_material(), skin_material()

    def add(self, i, step=1):
        """Returns the skin objects, which are the ones to bake, and the flesh."""
        part = load(i)
        thin = lambda a: a[::step, ::step]
        outer = sheet(f"Skin {i}", thin(part["skin"]), thin(part["uv"]))
        measure(outer, "pith", thin(part["pith"]) if i != CORE else np.ones(thin(part["uv"]).shape[:2]))
        measure(outer, "veil", thin(part["veil"]) if i != CORE else np.zeros(thin(part["uv"]).shape[:2]))
        skins, inner = [outer], None
        if i != CORE:
            for k, (points, uv) in enumerate(zip(part["thread"], part["thread_uv"])):
                skins.append(sheet(f"Thread {i}.{k}", points, uv))
                measure(skins[-1], "pith", np.ones(uv.shape[:2]))
            inner = sheet(f"Flesh {i}", thin(part["inside"]), thin(part["uv"]))
            layer = inner.data.color_attributes.new("flesh", "FLOAT_COLOR", "POINT")
            flesh = thin(part["flesh"]).reshape(-1, 3)
            layer.data.foreach_set("color", np.c_[flesh, np.ones(len(flesh))].astype(np.float32).ravel())
            inner.data.materials.append(self.flesh)
        for obj in skins:
            obj.data.materials.append(self.skin)
        for obj in [*skins, inner] if inner else skins:
            seat(obj, part)
        return skins, inner


def low():
    """The meshes for the website, each standing in its place in the ball."""
    made = []
    for i in range(CORE + 1):
        part = load(i)
        pieces = [sheet(f"Segment.{i}", part["low"], part["low_uv"])]
        if i != CORE:
            pieces += [sheet("Thread", p, uv) for p, uv in zip(part["low_thread"], part["low_thread_uv"])]
        obj = join(pieces, "Core" if i == CORE else f"Segment{i}")
        seat(obj, part)
        attribute(obj, "_INSIDE", np.ones((len(obj.data.vertices), 4)))
        made.append(obj)
    return made


def bake(state, numbers):
    from bake import bake_transfer

    ball = Ball()
    out = studio.out_dir()
    if state == "packed":
        everything = {i: ball.add(i, step=4) for i in range(CORE + 1)}
    for i in numbers:
        if state == "packed":
            skins, inner = everything[i]
            for obj in filter(None, [*skins, inner]):
                obj.hide_render = True
        skins, inner = ball.add(i)
        baked = bake_transfer(skins, ATLAS, samples=64, normal=False)
        np.savez(
            out / f"segment-{i}-{state}.npz",
            **{f"{key}{k}": baked[key][y : y + h, x : x + w].astype(np.float16)
               for key in ("light", "dir") for k, (x, y, w, h) in enumerate(load(i)["spots"].astype(int))},
        )
        for obj in filter(None, [*skins, inner]):
            bpy.data.objects.remove(obj)
        if state == "packed":
            skins, inner = everything[i]
            for obj in filter(None, [*skins, inner]):
                obj.hide_render = False


def assemble():
    """Joins the baked regions. Directions turn into each segment's own frame."""
    from bake import save

    out = studio.out_dir()
    images = {(state, key): np.zeros((ATLAS[1], ATLAS[0], 3)) for state in ("apart", "packed") for key in ("light", "dir")}
    for i in range(CORE + 1):
        part = load(i)
        c, s = (np.cos(part["azimuth"]), np.sin(part["azimuth"])) if "azimuth" in part else (1, 0)
        for state in ("apart", "packed"):
            baked = np.load(out / f"segment-{i}-{state}.npz")
            for k, (x, y, w, h) in enumerate(part["spots"].astype(int)):
                d = baked[f"dir{k}"]
                d = np.stack([d[..., 0] * c + d[..., 2] * s, d[..., 1], d[..., 2] * c - d[..., 0] * s], -1)
                images[state, "light"][y : y + h, x : x + w] = baked[f"light{k}"]
                images[state, "dir"][y : y + h, x : x + w] = d
    save(out / "segments-light.png", images["apart", "light"], colour=True)
    save(out / "segments-packed.png", images["packed", "light"], colour=True)
    save(out / "segments-dir.png", images["apart", "dir"] * 0.5 + 0.5)


def look():
    ball = Ball()
    root = bpy.data.objects.new("Root", None)
    bpy.context.collection.objects.link(root)
    for i in range(CORE + 1):
        skins, inner = ball.add(i, step=3)
        for obj in filter(None, [*skins, inner]):
            obj.parent = root
    studio.camera((0, -6.6, 0.12), (0, 0, 0.12))
    folder = studio.out_dir().parent / "renders"
    root.rotation_euler = (0.62, 0, 1.2)
    for mood in ("fog", "night"):
        studio.environment(mood)
        studio.render(folder / f"segments-packed-{mood}.png")


def main():
    mode, *rest = sys.argv[sys.argv.index("--") + 1 :]
    scene = studio.reset(samples=64, size=(900, 900))
    # Light crosses many skins before it leaves the ball. Fewer turns it brown.
    scene.cycles.max_bounces = scene.cycles.diffuse_bounces = 32
    if mode == "look":
        look()
    elif mode == "mesh":
        glb(studio.out_dir() / "segments.glb", low(), attributes=True)
    elif mode == "bake":
        bake(rest[0], [int(a) for a in rest[1:]] or range(CORE + 1))
    else:
        assemble()


if __name__ == "__main__":
    main()
