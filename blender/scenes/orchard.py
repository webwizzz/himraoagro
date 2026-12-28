"""Photographs everything the orchard on the About page is made of.

    blender -b -P orchard.py -- tree a 1    render tree a, part 1 (also b, c, d)
    blender -b -P orchard.py -- ground 1    render the path between two rows, part 1
    blender -b -P orchard.py -- develop     average the parts and write the images

Every part is the same picture with other noise, so more parts are cleaner.

A tree is seen from REACH units away at eye height, with the low sun behind it.
Its sheet holds colour with transparency, and beside it an image of numbers:
red is depth, blue how much sun shines through.

The ground is one alley from trunk line to trunk line, LONG units of it, seen
from as low as the visitor sees it. That way grass still stands up when the
picture lies flat, and the walk is too short to ever show it twice.
"""

import sys
from pathlib import Path

import bpy
import numpy as np
import OpenImageIO as oiio
from mathutils import Matrix

sys.path[:0] = [str(Path(__file__).parents[1] / "lib"), str(Path(__file__).parent)]
import studio  # noqa: E402
import tree as trees  # noqa: E402
from bake import fill  # noqa: E402
from fields import fbm, mix, smoothstep, srgb, to_srgb  # noqa: E402
from leaf_shape import blade  # noqa: E402

EYE = 1.9  # camera height above the ground
REACH = 8.5  # camera distance from the trunk
DEEP = 2.8  # depth from the front of a crown to its back
FRAME = (-1.353, -0.25, 1.353, 3.0)  # what a cut-out shows, in units at the trunk
# Place of each tree in the sheet: x, y, width, height. The first two stand nearest the camera.
SHEET = (2880, 3114)
CELLS = {
    "a": (0, 0, 1440, 1730), "b": (1440, 0, 1440, 1730),
    "c": (0, 1730, 1152, 1384), "d": (1152, 1730, 1152, 1384),
}
SUN_TURN = np.radians(-11)  # the sun is straight down the row, trees stand beside it
ALLEY, LONG, GAP = 3.4, 20.0, 2.5  # row to row, ground strip, tree to tree
STAGGER = 0.9  # every other row stands this much further back
SLOPE = np.radians(7)


def depth_pass():
    """Have every material report its distance, multiplied by coverage like the colour."""
    layer = bpy.context.view_layer
    layer.cycles.use_denoising = False
    aov = layer.aovs.add()
    aov.name, aov.type = "depth", "VALUE"
    for m in bpy.data.materials:
        nt = m.node_tree
        node = nt.nodes.new("ShaderNodeOutputAOV")
        node.aov_name = "depth"
        nt.links.new(nt.nodes.new("ShaderNodeCameraData").outputs["View Z Depth"], node.inputs["Value"])


def split_light(sun):
    """Sky and sun are kept apart, so their balance can be set later."""
    layer = bpy.context.view_layer
    for name, thing in (("sky", bpy.context.scene.world), ("sun", sun)):
        layer.lightgroups.add(name=name)
        thing.lightgroup = name


def surroundings():
    """Ground and the next trees in the row. They only shade, nobody sees them."""
    ground = studio.mesh("Ground", [[-20, -20, 0], [20, -20, 0], [20, 20, 0], [-20, 20, 0]], [[0, 1, 2, 3]])
    ground.data.materials.append(trees.plain("Ground", "#6d6247"))
    dark = trees.plain("Neighbour", "#2c3a1c", 1)
    things = [ground]
    for away in (-2.5, 2.5):
        at = np.array([-np.sin(SUN_TURN) * -away, 1.2, away * np.cos(SUN_TURN)])
        bpy.ops.mesh.primitive_uv_sphere_add(segments=24, ring_count=16, location=studio.to_blender(at))
        ball = bpy.context.object
        ball.scale = (0.95, 0.95, 1.2)
        ball.data.materials.append(dark)
        things.append(ball)
    for thing in things:
        thing.visible_camera = False


def frame_camera():
    """Level camera at eye height whose lens is shifted on to the tree."""
    x0, y0, x1, y1 = FRAME
    tall = y1 - y0
    camera = studio.camera((0, -REACH, EYE), (0, 0, EYE), fov=2 * np.degrees(np.arctan(tall / 2 / REACH)))
    camera.data.shift_x = (x0 + x1) / 2 / tall
    camera.data.shift_y = ((y0 + y1) / 2 - EYE) / tall


def exr(path):
    scene = bpy.context.scene
    settings = scene.render.image_settings
    settings.media_type = "MULTI_LAYER_IMAGE"
    settings.file_format = "OPEN_EXR_MULTILAYER"
    settings.color_depth = "16"
    studio.render(path)


def read(path):
    """A multilayer EXR as {pass name: (h, w, channels)}, row 0 at the top."""
    image = oiio.ImageInput.open(str(path))
    out, part = {}, 0
    while image.seek_subimage(part, 0):
        spec = image.spec()
        out[spec.channelnames[0].split(".")[-2]] = image.read_image(part, 0, 0, spec.nchannels, "float")
        part += 1
    image.close()
    return out


def average(name):
    """All parts of a picture as one."""
    shots = [read(path) for path in sorted(studio.out_dir().glob(f"orchard-{name}-[0-9]*.exr"))]
    return {key: np.mean([shot[key] for shot in shots], 0) for key in shots[0]}


def write(path, image):
    """PNG with exact values. Transparent pixels keep their colour."""
    a = (np.clip(image, 0, 1) * 255 + 0.5).astype(np.uint8)
    spec = oiio.ImageSpec(a.shape[1], a.shape[0], a.shape[2], "uint8")
    spec.attribute("oiio:UnassociatedAlpha", 1)
    out = oiio.ImageOutput.create(str(path))
    out.open(str(path), spec)
    out.write_image(a)
    out.close()


def shoot_tree(name, part, samples):
    scene = studio.reset(samples=samples, size=CELLS[name][2:])
    scene.cycles.seed = part
    trees.build(trees.Kit(), trees.TREES[name], scene.collection)
    trees.fog_world()
    surroundings()
    split_light(trees.low_sun(SUN_TURN))
    depth_pass()
    frame_camera()
    exr(studio.out_dir() / f"orchard-tree-{name}-{part}.exr")


def soften(a, weight, radius):
    """Blur that ignores empty pixels."""
    k = np.exp(-0.5 * (np.arange(-3 * radius, 3 * radius + 1) / radius) ** 2)
    both = np.stack([a * weight, weight], -1).astype(np.float32)
    for axis in (0, 1):
        both = sum(np.roll(both, i - 3 * radius, axis) * v for i, v in enumerate(k))
    return both[..., 0] / np.maximum(both[..., 1], 1e-3)


def print_tone(light, exposure=1.08, contrast=1.16):
    """Light to picture: a little contrast, and highlights that roll off."""
    c = 0.18 * (np.maximum(light, 0) * exposure / 0.18) ** contrast
    return to_srgb(np.where(c > 0.7, 1 - 0.3 * np.exp((0.7 - c) / 0.3), c))


def cut_out(shot, sun=0.6):
    """A tree as colour with coverage, and as depth and sun. The relief is smooth, so nothing stretches."""
    alpha = shot["Combined"][..., 3]
    solid, seen = np.maximum(alpha, 1e-4), alpha > 0.35
    spread = lambda a: fill(a * seen[..., None], seen)
    light = shot["Combined_sky"][..., :3] + shot["Combined_sun"][..., :3] * sun
    colour = print_tone(spread(light / solid[..., None]))
    depth = (REACH + DEEP / 2 - shot["depth"][..., 0] / solid) / DEEP
    depth = soften(spread(depth[..., None])[..., 0], 0.02 + alpha, round(0.064 * alpha.shape[0] / 3.25))
    glow = spread(np.sqrt(shot["Combined_sun"][..., :3].max(-1, keepdims=True) / solid[..., None] * 0.8))[..., 0]
    return np.concatenate([colour, alpha[..., None]], -1), np.stack([depth, np.zeros_like(depth), glow], -1)


# Ground ----------------------------------------------------------------------


def looped(x, z):
    """Points for noise that repeats every LONG units along z."""
    r = LONG / (2 * np.pi)
    return np.stack([x, r * np.cos(z / r), r * np.sin(z / r)], -1)


def soil():
    """Trodden path in the middle, cloddy and damp under the trees."""
    x, z = np.meshgrid(np.linspace(-1.75, 1.75, 380), np.linspace(-LONG - 1.5, 1.5, 1700), indexing="ij")
    p = looped(x, z)
    wander = 0.16 * fbm(p * [0, 1, 1], 0.35, 2, seed=4) * 2
    trodden = 1 - smoothstep(0.16, 0.62, np.abs(x - wander) + 0.25 * fbm(p, 1.6, 2, seed=5))
    clods = fbm(p, 9, 4, 0.7, seed=6)
    y = 0.03 * fbm(p, 0.8, 2, seed=7) + 0.045 * clods * (1 - 0.45 * trodden) - 0.022 * trodden
    y += 0.05 * smoothstep(1.0, 1.7, np.abs(x))
    i = np.arange(x.size).reshape(x.shape)
    quads = np.stack([i[:-1, :-1], i[1:, :-1], i[1:, 1:], i[:-1, 1:]], -1).reshape(-1, 4)
    obj = studio.mesh("Soil", studio.to_blender(np.stack([x, y, z], -1).reshape(-1, 3)), quads[:, ::-1])
    damp = np.clip(0.6 + 1.3 * fbm(p, 1.1, 3, seed=8) + 0.5 * smoothstep(0.5, 1.4, np.abs(x)) - 0.3 * trodden, 0, 1)
    c = mix(srgb("#8a765c"), srgb("#3a2e21"), damp)
    c = mix(c, srgb("#55562c"), np.clip(1.6 * fbm(p, 2.2, 3, seed=9), 0, 0.6) * (1 - 0.7 * trodden))
    c = c * (1 + 1.2 * clods)[..., None]
    layer = obj.data.color_attributes.new("paint", "FLOAT_COLOR", "POINT")
    layer.data.foreach_set("color", np.concatenate([c, np.ones((*x.shape, 1))], -1).astype(np.float32).ravel())
    m = trees.plain("Soil", "#ffffff", 0.85)
    paint = m.node_tree.nodes.new("ShaderNodeVertexColor")
    paint.layer_name = "paint"
    m.node_tree.links.new(paint.outputs["Color"], m.node_tree.nodes["Principled BSDF"].inputs["Base Color"])
    obj.data.materials.append(m)
    return lambda px, pz: 0.03 * fbm(looped(px, pz), 0.8, 2, seed=7) + 0.05 * smoothstep(1.0, 1.7, np.abs(px))


def tuft(rng, blades, height, spread):
    """A tuft of grass: thin blades that lean out and hang over."""
    s = np.linspace(0, 1, 5)
    verts = []
    for _ in range(blades):
        a, lean = rng.uniform(0, 6.28), rng.uniform(0.1, 0.9)
        out, tall = np.array([np.cos(a), 0, np.sin(a)]), height * rng.uniform(0.5, 1.1)
        root = np.array([rng.normal(0, spread), 0, rng.normal(0, spread)])
        line = root + (out * (lean * s**1.7)[:, None] + trees.UP * (s - 0.35 * lean * s**2)[:, None]) * tall
        b = rng.uniform(0, 6.28)
        side = np.array([np.cos(b), 0, np.sin(b)]) * rng.uniform(0.0012, 0.0024)
        verts.append(np.stack([line - side * (1 - s**2)[:, None], line + side * (1 - s**2)[:, None]], 1))
    i = np.arange(8).reshape(4, 2)
    quad = np.stack([i[:, 0], i[:, 1], i[:, 1] + 2, i[:, 0] + 2], -1)
    quads = (quad[None] + np.arange(blades)[:, None, None] * 10).reshape(-1, 4)
    obj = studio.mesh("Tuft", studio.to_blender(np.array(verts).reshape(-1, 3)), quads)
    mesh = obj.data
    bpy.data.objects.remove(obj)
    return mesh


def tinted(name, stops, roughness, through=0.0):
    """Material whose colour is picked from `stops` at random for each object."""
    m = trees.plain(name, "#ffffff", roughness)
    nt = m.node_tree
    bsdf = nt.nodes["Principled BSDF"]
    ramp = nt.nodes.new("ShaderNodeValToRGB")
    while len(ramp.color_ramp.elements) < len(stops):
        ramp.color_ramp.elements.new(0.5)
    for i, (e, colour) in enumerate(zip(ramp.color_ramp.elements, stops)):
        e.position, e.color = i / (len(stops) - 1), (*srgb(colour), 1)
    nt.links.new(nt.nodes.new("ShaderNodeObjectInfo").outputs["Random"], ramp.inputs[0])
    nt.links.new(ramp.outputs[0], bsdf.inputs["Base Color"])
    if through:
        glow, both = nt.nodes.new("ShaderNodeBsdfTranslucent"), nt.nodes.new("ShaderNodeMixShader")
        both.inputs[0].default_value = through
        nt.links.new(ramp.outputs[0], glow.inputs["Color"])
        nt.links.new(bsdf.outputs[0], both.inputs[1])
        nt.links.new(glow.outputs[0], both.inputs[2])
        nt.links.new(both.outputs[0], nt.nodes["Material Output"].inputs["Surface"])
    return m


def litter(rng):
    """Fallen leaves. Drying curls each one its own way, and half of them lie face down."""
    dry = tinted("Dry leaf", ["#6b4a26", "#9a7434", "#b8964a", "#7d5a30", "#c2a852", "#5a3f24"], 0.7, 0.15)
    meshes = []
    for i in range(14):
        size, face = rng.uniform(0.045, 0.072), rng.choice([-1, 1])
        rise, bow = rng.uniform(-0.25, 0.35), rng.uniform(-0.2, 0.2)
        spine = [(size * u, size * rise * np.sin(u * 3.1), size * bow * u**2) for u in np.linspace(0, 1, 5)]
        p, _, quads = blade(spine, (0, face, 0), fold=rng.uniform(0.1, 0.9), cup=rng.uniform(0, 1.4),
                            wave=0.12, twist=rng.uniform(-1.2, 1.2), seed=i, nu=12, nv=9)
        p[..., 1] += 0.004 - np.quantile(p[..., 1], 0.15)
        obj = studio.mesh("Dry leaf", studio.to_blender(p.reshape(-1, 3)), quads)
        obj.data.materials.append(dry)
        meshes.append(obj.data)
        bpy.data.objects.remove(obj)
    return meshes


def crumbs(rng):
    """Small clods of earth that lie loose on the path."""
    earth = tinted("Crumb", ["#6c5b46", "#8a765c", "#594a38", "#94806a"], 0.9)
    meshes = []
    for i in range(6):
        bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=3, radius=1)
        obj = bpy.context.object
        p = np.array([v.co for v in obj.data.vertices])
        p *= (1 + 1.1 * fbm(p + i * 7.3, 1.1, 3, seed=31))[:, None] * [1, 1, 0.4]
        obj.data.vertices.foreach_set("co", p.astype(np.float32).ravel())
        obj.data.materials.append(earth)
        meshes.append(obj.data)
        bpy.data.objects.remove(obj)
    return meshes


def strew(rng, count, density, height, meshes, size, collection, tilt=0.0):
    """Scatter meshes where `density(x, z)` allows, and once more past both ends so the strip repeats."""
    x, z = rng.uniform(-1.75, 1.75, count * 6), rng.uniform(-LONG, 0, count * 6)
    keep = np.flatnonzero(rng.random(len(x)) < density(x, z))[:count]
    x, z = x[keep], z[keep]
    y = height(x, z)
    for i in range(len(x)):
        turn = trees.about_y(rng.uniform(0, 6.28))
        if tilt:
            turn = np.array(Matrix.Rotation(rng.normal(0, tilt), 3, "X")) @ turn
        mesh, scale = meshes[rng.integers(len(meshes))], rng.uniform(*size)
        for shift in (-LONG, 0, LONG):
            if -LONG - 1.5 < z[i] + shift < 1.5:
                trees.place("Strewn", mesh, np.array([x[i], y[i], z[i] + shift]), turn, scale, collection)


def shoot_ground(part, samples):
    scene = studio.reset(samples=samples, size=(1024, round(1024 * LONG * np.sin(SLOPE) / ALLEY)))
    scene.cycles.seed = part
    rng = np.random.default_rng(9)
    kit = trees.Kit()
    here = scene.collection
    height = soil()
    patchy = lambda x, z, f, seed: fbm(looped(x, z), f, 3, seed=seed)
    verge = lambda x: smoothstep(0.12, 0.55, np.abs(x)) * (1 - 0.75 * smoothstep(1.0, 1.5, np.abs(x)))
    grass = [tuft(rng, int(rng.integers(14, 30)), rng.uniform(0.045, 0.085), 0.018) for _ in range(12)]
    green = tinted("Grass", ["#5e7a34", "#7c8a45", "#8f8d52", "#55702c", "#a89a62", "#6d8038"], 0.45, 0.3)
    for mesh in grass:
        mesh.materials.append(green)
    strew(rng, 9000, lambda x, z: (0.06 + verge(x)) * smoothstep(-0.2, 0.25, patchy(x, z, 1.3, 21)), height,
          grass, (0.6, 1.3), here)
    strew(rng, 700, lambda x, z: verge(x) * smoothstep(0.0, 0.3, patchy(x, z, 0.9, 22)), height,
          kit.shoots[3.0] + kit.shoots[1.2], (0.35, 0.65), here)
    strew(rng, 5200, lambda x, z: 0.10 + smoothstep(0.5, 1.3, np.abs(x)), height, litter(rng), (0.8, 1.15), here, 0.2)
    strew(rng, 6000, lambda x, z: 0.15 + np.clip(patchy(x, z, 1.7, 23) * 2, 0, 1), height, crumbs(rng), (0.002, 0.012), here, 0.3)
    strew(rng, 34, lambda x, z: smoothstep(0.35, 0.95, np.abs(x)) * 0.5, lambda x, z: height(x, z) + 0.022,
          [kit.fruit], (0.026, 0.032), here, 1.4)
    crown = trees.plain("Crown", "#2c3a1c", 1)
    for k in range(-1, 10):
        for side in (-1, 1):
            at = np.array([side * ALLEY / 2, 1.3, 1.5 - k * GAP - STAGGER * (side > 0)])
            bpy.ops.mesh.primitive_uv_sphere_add(segments=24, ring_count=16, location=studio.to_blender(at))
            ball = bpy.context.object
            ball.scale = (0.98, 0.98, 1.16)
            ball.data.materials.append(crown)
            ball.visible_camera = False
    trees.fog_world()
    trees.low_sun(0.07, 2.0)
    aim = np.array([0, 0, -LONG / 2])
    eye = aim + np.array([0, np.sin(SLOPE), np.cos(SLOPE)]) * 30
    camera = studio.camera(studio.to_blender(eye), studio.to_blender(aim))
    camera.data.type, camera.data.sensor_fit, camera.data.ortho_scale = "ORTHO", "HORIZONTAL", ALLEY
    scene.cycles.use_denoising = False
    exr(studio.out_dir() / f"orchard-ground-{part}.exr")


def develop():
    out = studio.out_dir()
    width, height = SHEET
    colour, data = np.zeros((height, width, 4), np.float32), np.zeros((height, width, 3), np.float32)
    for name, (x, y, w, h) in CELLS.items():
        colour[y : y + h, x : x + w], data[y : y + h, x : x + w] = cut_out(average(f"tree-{name}"))
    write(out / "orchard-trees-cutout.png", colour)
    write(out / "orchard-trees-depth.png", data)
    write(out / "orchard-ground-tile.png", print_tone(average("ground")["Combined"][..., :3]))


def main():
    args = sys.argv[sys.argv.index("--") + 1 :]
    if args[0] == "tree":
        shoot_tree(args[1], int(args[2]), 100)
    if args[0] == "ground":
        shoot_ground(int(args[1]), 100)
    if args[0] == "develop":
        develop()


if __name__ == "__main__":
    main()
