"""Bakes how a surface gathers light, so the browser can relight it.

For every texel Cycles answers four questions: how bright and what colour is
this point under plain white light from everywhere, and how much of that comes
along each axis? Scattering inside the flesh, light through leaves, contact
shadows and colour bouncing between parts are all inside those answers.

Each asset gets three images, all in the web's Y-up axes:

  <name>-light   colour under even white light
  <name>-dir     where that light arrives from, xyz as 0..1. Its length is 1 for
                 a hard open surface and shrinks where light scatters or leaks.
  <name>-normal  fine surface normal in object space, for highlights
"""

import time

import bpy
import numpy as np

from fields import to_srgb

AXES = {"all": None, "x": (1, 0, 0), "y": (0, 1, 0), "z": (0, 0, 1)}


def _probe(axis):
    """White world, or one that fades from black to white along `axis`."""
    world = bpy.data.worlds.new("Probe")
    nt = world.node_tree
    nt.nodes.clear()
    background = nt.nodes.new("ShaderNodeBackground")
    output = nt.nodes.new("ShaderNodeOutputWorld")
    nt.links.new(background.outputs[0], output.inputs["Surface"])
    if axis is None:
        background.inputs["Color"].default_value = (1, 1, 1, 1)
        return world
    coord = nt.nodes.new("ShaderNodeTexCoord")
    dot = nt.nodes.new("ShaderNodeVectorMath")
    dot.operation = "DOT_PRODUCT"
    dot.inputs[1].default_value = axis
    half = nt.nodes.new("ShaderNodeMath")
    half.operation = "MULTIPLY_ADD"
    half.inputs[1].default_value = half.inputs[2].default_value = 0.5
    nt.links.new(coord.outputs["Generated"], dot.inputs[0])
    nt.links.new(dot.outputs["Value"], half.inputs[0])
    nt.links.new(half.outputs[0], background.inputs["Color"])
    return world


def _only(obj):
    bpy.ops.object.select_all(action="DESELECT")
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj


def _bake(obj, size, **options):
    """Run one bake and return it as (h, w, 3) with row 0 at the top."""
    img = bpy.data.images.new("Bake", size[0], size[1], float_buffer=True, alpha=True)
    img.colorspace_settings.name = "Non-Color"
    nodes = []
    for slot in obj.material_slots:
        nt = slot.material.node_tree
        node = nt.nodes.new("ShaderNodeTexImage")
        node.image = img
        for other in nt.nodes:
            other.select = False
        node.select = True
        nt.nodes.active = node
        nodes.append((nt, node))
    _only(obj)
    bpy.ops.object.bake(margin=12, margin_type="EXTEND", use_clear=True, **options)
    px = np.empty(size[0] * size[1] * 4, np.float32)
    img.pixels.foreach_get(px)
    for nt, node in nodes:
        nt.nodes.remove(node)
    bpy.data.images.remove(img)
    return px.reshape(size[1], size[0], 4)[::-1].copy()


def _merged(objects):
    """One temporary copy of several objects, so a whole atlas bakes in one go."""
    copies = []
    for obj in objects:
        copy = obj.copy()
        copy.data = obj.data.copy()
        copy.hide_render = False
        bpy.context.collection.objects.link(copy)
        copies.append(copy)
    bpy.ops.object.select_all(action="DESELECT")
    for copy in copies:
        copy.select_set(True)
        copy.data.uv_layers.active_index = 0
        copy.data.uv_layers[0].active_render = True
    bpy.context.view_layer.objects.active = copies[0]
    if len(copies) > 1:
        bpy.ops.object.join()
    return bpy.context.view_layer.objects.active


def fill(a, mask):
    """Grow good texels over the empty ones, so filtering never finds a seam."""
    levels = [(a * mask[..., None], mask.astype(np.float32))]
    while min(levels[-1][1].shape) > 2:
        c, w = levels[-1]
        h, k = c.shape[0] // 2 * 2, c.shape[1] // 2 * 2
        c = c[:h, :k].reshape(h // 2, 2, k // 2, 2, -1).sum((1, 3))
        w = w[:h, :k].reshape(h // 2, 2, k // 2, 2).sum((1, 3))
        scale = np.minimum(1, 1 / np.maximum(w, 1e-6))
        levels.append((c * scale[..., None], w * scale))
    c, w = levels[-1]
    good = c / np.maximum(w, 1e-6)[..., None]
    for c, w in levels[-2::-1]:
        big = good.repeat(2, 0).repeat(2, 1)
        big = np.pad(big, ((0, c.shape[0] - big.shape[0]), (0, c.shape[1] - big.shape[1]), (0, 0)), "edge")
        good = c + big * (1 - np.minimum(w, 1))[..., None]
    return good


def _soften(a, radius):
    """Direction data is smooth, its noise is not."""
    if radius <= 0:
        return a
    k = np.exp(-0.5 * (np.arange(-3 * radius, 3 * radius + 1) / radius) ** 2)
    k /= k.sum()
    for axis in (0, 1):
        a = sum(np.roll(a, i - 3 * radius, axis) * v for i, v in enumerate(k))
    return a


def to_web_axes(a):
    return np.stack([a[..., 0], a[..., 2], -a[..., 1]], -1)


def _transfer(light):
    """Four bakes in, colour under white light and the light vector out."""
    total = light["all"]
    weights = np.array([0.35, 0.5, 0.15])
    lum = np.maximum(total @ weights, 1e-4)
    dirs = [(2 * light[k] - total) @ weights / lum for k in "xyz"]
    return total, np.stack(dirs, -1) * 1.5


def bake_vertices(obj, samples=512):
    """The same measurement per vertex, for smooth shading without a texture.

    Returns (light, dir) as (n, 3) arrays. `dir` is in the web's axes.
    """
    scene = bpy.context.scene
    start = time.time()
    old = scene.world, scene.cycles.samples, scene.cycles.use_adaptive_sampling
    scene.cycles.samples = samples
    scene.cycles.use_adaptive_sampling = False
    layer = obj.data.color_attributes.new("bake", "FLOAT_COLOR", "POINT")
    obj.data.color_attributes.active_color = layer
    _only(obj)
    light = {}
    for key, axis in AXES.items():
        scene.world = _probe(axis)
        bpy.ops.object.bake(
            type="COMBINED", target="VERTEX_COLORS",
            pass_filter={"DIRECT", "INDIRECT", "DIFFUSE", "TRANSMISSION", "EMIT"},
        )
        px = np.empty(len(obj.data.vertices) * 4, np.float32)
        obj.data.color_attributes["bake"].data.foreach_get("color", px)
        light[key] = px.reshape(-1, 4)[:, :3].copy()
    obj.data.color_attributes.remove(obj.data.color_attributes["bake"])
    scene.world, scene.cycles.samples, scene.cycles.use_adaptive_sampling = old
    total, dirs = _transfer(light)
    print("BAKED", obj.name, len(total), "vertices", round(time.time() - start, 1), "s")
    return total, to_web_axes(dirs)


def bake_transfer(objects, size=(1024, 1024), samples=192, soften=1, normal=True):
    """Bake one or more objects that share an atlas. Returns float images.

    Everything else that is visible in the scene shades and tints them. The
    first UV map of each object must be its place in the atlas.
    """
    sources = list(objects) if isinstance(objects, (list, tuple)) else [objects]
    hidden = [obj.hide_render for obj in sources]
    obj = _merged(sources)
    for source in sources:
        source.hide_render = True
    scene = bpy.context.scene
    start = time.time()
    old = scene.world, scene.cycles.samples, scene.cycles.use_adaptive_sampling
    scene.cycles.samples = samples
    scene.cycles.use_adaptive_sampling = False
    scene.cycles.sample_clamp_indirect = 0
    light = {}
    for key, axis in AXES.items():
        scene.world = _probe(axis)
        light[key] = _bake(
            obj, size, type="COMBINED",
            pass_filter={"DIRECT", "INDIRECT", "DIFFUSE", "TRANSMISSION", "EMIT"},
        )
    total, dirs = _transfer({k: v[..., :3] for k, v in light.items()})
    # Near black means buried inside another part, which is never seen
    good = (light["all"][..., 3] > 0) & (total.max(-1) > 0.006)
    out = {
        "light": np.clip(fill(total, good), 0, 1),
        "dir": to_web_axes(_soften(fill(dirs, good), soften)),
    }
    if normal:
        scene.cycles.samples = 8
        n = _bake(obj, size, type="NORMAL", normal_space="OBJECT")
        n = fill(n[..., :3] * 2 - 1, n[..., 3] > 0)
        n /= np.maximum(np.linalg.norm(n, axis=-1, keepdims=True), 1e-6)
        out["normal"] = to_web_axes(n)
    scene.world, scene.cycles.samples, scene.cycles.use_adaptive_sampling = old
    bpy.data.objects.remove(obj)
    for source, was in zip(sources, hidden):
        source.hide_render = was
    print("BAKED", len(sources), "objects at", size, round(time.time() - start, 1), "s")
    return out


def save(path, array, colour=False):
    """Write a float image (row 0 on top) as an 8-bit PNG with its exact values."""
    a = to_srgb(array) if colour else np.clip(array, 0, 1)
    a = np.concatenate([a, np.ones((*a.shape[:2], 1))], -1)[::-1]
    img = bpy.data.images.new("Out", a.shape[1], a.shape[0], alpha=False)
    img.colorspace_settings.name = "Non-Color"
    img.pixels.foreach_set(a.astype(np.float32).ravel())
    img.filepath_raw = str(path)
    img.file_format = "PNG"
    img.save()
    bpy.data.images.remove(img)


def save_transfer(folder, name, baked):
    save(folder / f"{name}-light.png", baked["light"], colour=True)
    save(folder / f"{name}-dir.png", baked["dir"] * 0.5 + 0.5)
    if "normal" in baked:
        save(folder / f"{name}-normal.png", baked["normal"] * 0.5 + 0.5)
