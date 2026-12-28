"""Grows a kinnow tree: branches, leafy shoots and hanging fruit.

    blender -b -P tree.py -- look [tree]     render one tree in fog

One unit is about 1.25 m here, so a tree is 2.7 units tall and a fruit 0.06 wide.
The trunk stands on the origin. Points are Y-up until a mesh is made of them.
"""

import sys
from pathlib import Path

import bpy
import numpy as np
from mathutils import Matrix, Vector
from mathutils.kdtree import KDTree

sys.path[:0] = [str(Path(__file__).parents[1] / "lib"), str(Path(__file__).parent)]
import studio  # noqa: E402
from fields import fbm, smoothstep, srgb  # noqa: E402
from leaf_shape import HALF, blade  # noqa: E402
from rind_material import rind_material  # noqa: E402
from shape import cube_sphere, fruit_normal, fruit_point  # noqa: E402

UP = np.array([0.0, 1.0, 0.0])
FRUIT = 0.031
LEADERS = 60

# Height and half width of the crown, its number of heads, shoots and fruit clusters
TREES = {
    "a": dict(seed=11, tall=2.50, wide=1.02, heads=4, shoots=5400, clusters=470),
    "b": dict(seed=24, tall=2.58, wide=0.98, heads=5, shoots=5400, clusters=430),
    "c": dict(seed=37, tall=2.40, wide=1.06, heads=5, shoots=5400, clusters=500),
    "d": dict(seed=53, tall=2.62, wide=0.94, heads=4, shoots=5200, clusters=390),
}


def unit(v):
    return v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-9)


def kdtree(points):
    tree = KDTree(len(points))
    for i, p in enumerate(points):
        tree.insert(p, i)
    tree.balance()
    return tree


# Crown -----------------------------------------------------------------------


def lobes(tree, rng):
    """The crown is a few overlapping masses of leaves, one round each limb."""
    tall, wide = tree["tall"], tree["wide"]
    centres = [(0, 0.44 * tall, 0), (0.1 * wide * rng.normal(), 0.68 * tall, 0.1 * wide * rng.normal())]
    sizes = [(0.82 * wide, 0.41 * tall, 0.82 * wide), (0.60 * wide, 0.30 * tall, 0.60 * wide)]

    def around(count, out, height, across, high):
        turn = rng.uniform(0, 6.28)
        for k in range(count):
            a = turn + (k + rng.uniform(-0.3, 0.3)) * 2 * np.pi / count
            r, w = rng.uniform(*out) * wide, rng.uniform(*across) * wide
            centres.append((r * np.cos(a), rng.uniform(*height) * tall, r * np.sin(a)))
            sizes.append((w, rng.uniform(*high) * tall, w))

    around(tree["heads"], (0.32, 0.50), (0.56, 0.74), (0.36, 0.50), (0.17, 0.25))
    around(7, (0.46, 0.60), (0.17, 0.52), (0.36, 0.46), (0.15, 0.22))
    return np.array(centres), np.array(sizes)


def fill(p, masses, seed):
    """How far out a point sits: 0 at the heart of a mass, 1 on the outline."""
    centres, sizes = masses
    r = np.linalg.norm((p[:, None] - centres) / sizes, axis=-1).min(1)
    return r / (1 + 0.45 * fbm(p, 1.5, 2, seed=seed) + 0.35 * fbm(p, 3.8, 2, seed=seed + 1))


def outward(p, masses, seed):
    """Direction straight out of the crown at each point."""
    e = 0.04
    slope = [fill(p + e * axis, masses, seed) - fill(p - e * axis, masses, seed) for axis in np.eye(3)]
    return unit(np.stack(slope, -1))


def crown(tree, masses, rng):
    """Points where shoots grow, packed into lumps with dark gaps between them."""
    want, seed = tree["shoots"], tree["seed"]
    box = np.array([1.4 * tree["wide"], 0.55 * tree["tall"], 1.4 * tree["wide"]])
    p = rng.uniform(-1, 1, (want * 40, 3)) * box + [0, 0.55 * tree["tall"], 0]
    p = p[p[:, 1] > 0.08]
    q = fill(p, masses, seed)
    hollow = smoothstep(-0.20, -0.02, fbm(p, 2.1, 3, seed=seed + 5))
    keep = np.where(q < 0.62, 0.22, hollow) * (q < 1)
    p = p[rng.random(len(p)) < keep]

    # Leaders break out of the outline, up at the top and drooping at the skirt
    rim = p[fill(p, masses, seed) > 0.9]
    starts = rim[rng.choice(len(rim), LEADERS, replace=False)]
    way = outward(starts, masses, seed) + UP * np.interp(starts[:, 1:2], [0.4, 1.4], [-0.5, 0.7])
    way = unit(way + rng.normal(0, 0.2, way.shape))
    along = np.arange(1, 6) * 0.047
    reach = rng.uniform(0.4, 1.3, (LEADERS, 1, 1))
    lead = starts[:, None] + way[:, None] * along[:, None] * reach + rng.normal(0, 0.02, (LEADERS, 5, 3))
    p = np.concatenate([lead.reshape(-1, 3), p])
    p = p[p[:, 1] > 0.06]

    # Drop points that sit on top of each other
    cells, chosen = set(), []
    for i, c in enumerate(map(tuple, np.floor(p / 0.05).astype(int))):
        if c not in cells:
            cells.add(c)
            chosen.append(i)
        if len(chosen) == want:
            break
    return p[chosen]


def branches(tree, targets, rng):
    """Space colonisation: limbs grow towards the shoots until each is reached.

    Returns node positions, the parent of each node and its radius.
    """
    step, reach, near = 0.05, 0.75, 0.13
    nodes, parent = [np.array([0.0, 0.0, 0.0])], [-1]

    def grow(start, direction, length, bend):
        at = start
        for _ in range(int(length / step)):
            direction = unit(direction + rng.normal(0, 0.10, 3) + bend)
            nodes.append(nodes[at] + direction * step)
            parent.append(at)
            at = len(nodes) - 1
        return at

    top = grow(0, unit(UP + rng.normal(0, 0.08, 3)), 0.38, UP * 0.05)
    turn = rng.uniform(0, 6.28)
    for k in range(5):
        a = turn + k * 2 * np.pi / 5 + rng.normal(0, 0.2)
        out = np.array([np.cos(a), 0, np.sin(a)])
        lean = rng.uniform(0.55, 1.1)
        grow(top - int(rng.integers(0, 3)), unit(out * lean + UP), rng.uniform(0.6, 0.9), UP * 0.06)

    alive = np.ones(len(targets), bool)
    for _ in range(90):
        index = kdtree(nodes)
        pull = {}
        for i in np.flatnonzero(alive):
            _, n, dist = index.find(targets[i])
            if dist < near:
                alive[i] = False
            elif dist < reach:
                pull.setdefault(n, []).append(unit(targets[i] - nodes[n]))
        if not pull:
            break
        for n, ways in pull.items():
            way = unit(np.sum(ways, 0) / len(ways) + rng.normal(0, 0.12, 3) + UP * 0.06)
            nodes.append(nodes[n] + way * step)
            parent.append(n)
    nodes, parent = np.array(nodes), np.array(parent)
    # Leonardo's rule: cross sections add up towards the trunk
    area = np.zeros(len(nodes))
    has_child = np.zeros(len(nodes), bool)
    has_child[parent[1:]] = True
    area[~has_child] = 0.0028**2.1
    for i in range(len(nodes) - 1, 0, -1):
        area[parent[i]] += area[i]
    return nodes, parent, area ** (1 / 2.1)


# Meshes ----------------------------------------------------------------------


def tubes(starts, ends, r0, r1, sides=6):
    """Many straight tapering tubes in one go. Returns vertices and quads."""
    t = unit(ends - starts)
    helper = np.where(np.abs(t[:, 1:2]) > 0.9, [1.0, 0, 0], [0, 1.0, 0])
    a = unit(np.cross(t, helper))
    b = np.cross(t, a)
    ang = np.arange(sides) / sides * 2 * np.pi
    ring = a[:, None] * np.cos(ang)[None, :, None] + b[:, None] * np.sin(ang)[None, :, None]
    low = starts[:, None] + ring * r0[:, None, None]
    high = ends[:, None] + ring * r1[:, None, None]
    verts = np.concatenate([low, high], 1).reshape(-1, 3)
    i = np.arange(sides)
    j = (i + 1) % sides
    quad = np.stack([i, i + sides, j + sides, j], -1)
    quads = (quad[None] + np.arange(len(starts))[:, None, None] * sides * 2).reshape(-1, 4)
    return verts, quads


def shoot(rng, rise, young=False):
    """A shoot along +X with leaves spiralling round it.

    `rise` is the slope it climbs at. Leaves turn their glossy side to the sky.
    """
    count = int(rng.integers(13, 18)) if young else int(rng.integers(9, 15))
    length = rng.uniform(0.24, 0.36) if young else rng.uniform(0.11, 0.17)
    s = np.linspace(0, 1, 9)
    droop = rng.uniform(0.1, 0.5) if rise < 0.6 else rng.uniform(-0.3, 0.2)
    way = unit(np.stack([np.ones(9), rise - droop * s**1.5, rng.normal(0, 0.12) + rng.normal(0, 0.25) * s], -1))
    axis = np.concatenate([[[0, 0, 0]], np.cumsum(way[1:] * length / 8, 0)])
    at = lambda u, a: np.stack([np.interp(u, s, a[:, k]) for k in range(3)], -1)

    verts, faces, uvs, tones = [], [], [], []
    total = 0
    turn = rng.uniform(0, 6.28)
    for i in range(count):
        u = (i + 0.7) / count
        base, t = at(u, axis), unit(at(u, way))
        side = unit(np.cross(t, UP))
        high = np.cross(side, t)
        turn += 2.4 + rng.normal(0, 0.3)
        ring = side * np.cos(turn) + high * np.sin(turn)
        open_ = np.radians(rng.normal(np.interp(u, [0, 1], [70, 30]), 9))
        d = unit(t * np.cos(open_) + ring * np.sin(open_) + UP * 0.22)
        size = rng.uniform(0.050, 0.075) * np.interp(u, [0, 0.2, 0.75, 1], [0.8, 1, 1, 0.55])
        size *= 1.12 if young else 1
        sag = rng.uniform(0.1, 0.6) if young else rng.uniform(0.3, 1.4)
        spine = [base + d * 0.008]
        for k in range(1, 5):
            spine.append(spine[-1] + unit(d - UP * sag * (k / 4) ** 1.4) * size / 4)
        up = unit(UP + t * 0.45 + rng.normal(0, 0.33, 3))
        p, flat, quads = blade(
            spine, up, fold=rng.uniform(0.18, 0.5), cup=rng.uniform(0.2, 0.6), wave=0.03,
            twist=rng.uniform(-0.7, 0.7), seed=int(rng.integers(1e6)), nu=12, nv=9,
        )
        middle = p[:, 4:5]
        p = middle + (p - middle) * rng.uniform(0.70, 0.88)
        f = flat.reshape(-1, 2)
        verts.append(p.reshape(-1, 3))
        faces.append(quads + total)
        uvs.append(np.stack([f[:, 0], f[:, 1] / HALF * 0.5 + 0.5], -1)[quads.ravel()])
        tones.append(np.full(len(f), rng.random()))
        total += len(f)
    leaves = np.concatenate(verts), np.concatenate(faces), np.concatenate(uvs), np.concatenate(tones)
    stems = tubes(axis[:-1], axis[1:], np.linspace(0.0025, 0.0013, 8), np.linspace(0.0023, 0.0011, 8), 5)
    return leaves, stems


def leaf_material():
    """Both sides of a blade in one sheet: glossy above, pale and matt below."""
    out = studio.out_dir()
    m = bpy.data.materials.new("Tree leaf")
    nt = m.node_tree
    link = nt.links.new
    bsdf = nt.nodes["Principled BSDF"]

    def tex(name, data=False):
        node = nt.nodes.new("ShaderNodeTexImage")
        node.image = studio.image(out / name, data=data)
        return node

    def blend(kind, factor, a, b):
        node = nt.nodes.new("ShaderNodeMix")
        node.data_type = "RGBA"
        node.blend_type = kind
        for socket, value in (("Factor", factor), ("A", a), ("B", b)):
            if isinstance(value, bpy.types.NodeSocket):
                link(value, node.inputs[socket])
            else:
                node.inputs[socket].default_value = value
        return node.outputs["Result"]

    def ramp(value, stops):
        node = nt.nodes.new("ShaderNodeValToRGB")
        while len(node.color_ramp.elements) < len(stops):
            node.color_ramp.elements.new(0.5)
        for e, (at, c) in zip(node.color_ramp.elements, stops):
            e.position, e.color = at, (*c, 1)
        link(value, node.inputs[0])
        return node.outputs["Color"]

    side = nt.nodes.new("ShaderNodeNewGeometry").outputs["Backfacing"]
    # A shoot's object colour says how young it is (red) and picks its tint (blue)
    shoot = nt.nodes.new("ShaderNodeSeparateColor")
    link(nt.nodes.new("ShaderNodeObjectInfo").outputs["Color"], shoot.inputs[0])
    tone = nt.nodes.new("ShaderNodeAttribute")
    tone.attribute_name = "tone"
    mixed = nt.nodes.new("ShaderNodeMath")
    mixed.operation = "FRACT"
    add = nt.nodes.new("ShaderNodeMath")
    link(tone.outputs["Fac"], add.inputs[0])
    link(shoot.outputs["Blue"], add.inputs[1])
    link(add.outputs[0], mixed.inputs[0])

    # Mature leaves differ, and a few are going yellow
    tint = ramp(mixed.outputs[0], [
        (0.0, (0.75, 0.78, 1.3)), (0.45, (1.15, 1.0, 1.5)), (0.8, (1.7, 1.25, 1.5)), (0.965, (2.3, 1.5, 1.3)),
        (0.985, (4.2, 2.3, 1.3)),
    ])
    tint = blend("MIX", shoot.outputs["Red"], tint, (2.4, 1.8, 1.3, 1))
    colour = blend("MIX", side, tex("leaf-top.png").outputs[0], tex("leaf-under.png").outputs[0])
    colour = blend("MULTIPLY", 1.0, colour, tint)
    link(colour, bsdf.inputs["Base Color"])
    rough = nt.nodes.new("ShaderNodeMapRange")
    rough.inputs["To Min"].default_value, rough.inputs["To Max"].default_value = 0.30, 0.6
    link(side, rough.inputs["Value"])
    link(rough.outputs[0], bsdf.inputs["Roughness"])
    bsdf.inputs["IOR"].default_value = 1.45
    glow = nt.nodes.new("ShaderNodeBsdfTranslucent")
    through = blend("MULTIPLY", 1.0, tex("leaf-through.png", True).outputs[0], (*srgb("#a9c832"), 1))
    link(blend("MULTIPLY", 0.6, through, tint), glow.inputs["Color"])
    both = nt.nodes.new("ShaderNodeMixShader")
    both.inputs[0].default_value = 0.24
    link(bsdf.outputs[0], both.inputs[1])
    link(glow.outputs[0], both.inputs[2])
    link(both.outputs[0], nt.nodes["Material Output"].inputs["Surface"])
    return m


def fruit_material():
    """The finished rind at tree scale, a little different on every fruit."""
    m = rind_material()
    nt = m.node_tree
    bsdf = nt.nodes["Principled BSDF"]
    bump = next(n for n in nt.nodes if n.type == "BUMP")
    bump.inputs["Distance"].default_value = FRUIT * 0.5
    bsdf.inputs["Subsurface Weight"].default_value = 0
    info = nt.nodes.new("ShaderNodeObjectInfo")
    hue = nt.nodes.new("ShaderNodeValToRGB")
    stops = [(0.0, (0.72, 1.35, 1.6)), (0.08, (0.95, 1.4, 1.2)), (0.4, (1.08, 1.12, 1.0)), (1.0, (1.1, 0.8, 0.8))]
    while len(hue.color_ramp.elements) < len(stops):
        hue.color_ramp.elements.new(0.5)
    for e, (at, c) in zip(hue.color_ramp.elements, stops):
        e.position, e.color = at, (*c, 1)
    tint = nt.nodes.new("ShaderNodeMix")
    tint.data_type, tint.blend_type = "RGBA", "MULTIPLY"
    tint.inputs["Factor"].default_value = 1
    colour = bsdf.inputs["Base Color"].links[0].from_socket
    nt.links.new(info.outputs["Random"], hue.inputs[0])
    nt.links.new(colour, tint.inputs["A"])
    nt.links.new(hue.outputs["Color"], tint.inputs["B"])
    nt.links.new(tint.outputs["Result"], bsdf.inputs["Base Color"])
    return m


def plain(name, colour, roughness=0.8):
    m = bpy.data.materials.new(name)
    bsdf = m.node_tree.nodes["Principled BSDF"]
    bsdf.inputs["Base Color"].default_value = (*srgb(colour), 1)
    bsdf.inputs["Roughness"].default_value = roughness
    return m


def place(name, data, position, turn, scale, collection, colour=(0, 0, 0, 1)):
    """An instance. `turn` is a Y-up rotation matrix, meshes are already Z-up."""
    obj = bpy.data.objects.new(name, data)
    swap = np.array([[1, 0, 0], [0, 0, -1], [0, 1, 0]], float)
    m = np.eye(4)
    m[:3, :3] = swap @ turn @ swap.T * scale
    m[:3, 3] = swap @ position
    obj.matrix_world = Matrix(m)
    obj.color = colour
    collection.objects.link(obj)
    return obj


def about_y(a):
    c, s = np.cos(a), np.sin(a)
    return np.array([[c, 0, s], [0, 1, 0], [-s, 0, c]])


class Kit:
    """Meshes and materials that every tree shares."""

    RISES = (3.0, 1.2, 0.45, 0.0, -0.6)
    EACH = 6

    def __init__(self):
        rng = np.random.default_rng(5)
        self.leaf = leaf_material()
        self.green = plain("Green twig", "#5f7a35", 0.5)
        self.bark = plain("Bark", "#6b5b48", 0.9)
        self.shoots = {rise: [self.shoot(rng, rise) for _ in range(self.EACH)] for rise in self.RISES}
        self.young = [self.shoot(rng, 4.0, True) for _ in range(5)]
        self.fruit = self.kinnow()

    def shoot(self, rng, rise, young=False):
        (v, q, uv, tone), (sv, sq) = shoot(rng, rise, young)
        verts, faces = np.concatenate([v, sv]), np.concatenate([q, sq + len(v)])
        corners = np.concatenate([uv, np.full((sq.size, 2), 0.5)])
        obj = studio.mesh("Shoot", studio.to_blender(verts), faces, corners)
        mesh = obj.data
        layer = mesh.attributes.new("tone", "FLOAT", "POINT")
        layer.data.foreach_set("value", np.concatenate([tone, np.zeros(len(sv))]).astype(np.float32))
        mesh.materials.append(self.leaf)
        mesh.materials.append(self.green)
        mesh.polygons.foreach_set("material_index", (np.arange(len(faces)) >= len(q)).astype(np.int32))
        bpy.data.objects.remove(obj)
        return mesh

    def kinnow(self):
        d, q, uv = cube_sphere(18)
        obj = studio.mesh("Kinnow", studio.to_blender(fruit_point(d)), q, uv, studio.to_blender(fruit_normal(d)))
        mesh = obj.data
        mesh.materials.append(fruit_material())
        bpy.data.objects.remove(obj)
        return mesh


def build(kit, tree, collection):
    """Plants one tree into `collection`."""
    rng = np.random.default_rng(tree["seed"])
    masses = lobes(tree, rng)
    targets = crown(tree, masses, rng)
    nodes, parent, radius = branches(tree, targets, rng)
    has = np.arange(1, len(nodes))
    v, q = tubes(nodes[parent[has]], nodes[has], radius[parent[has]] * 0.96, radius[has], 7)
    wood = studio.mesh("Branches", studio.to_blender(v), q, collection=collection)
    wood.data.materials.append(kit.bark)

    index = kdtree(nodes)
    out = outward(targets, masses, tree["seed"])
    height = targets[:, 1] / tree["tall"]
    shell = fill(targets, masses, tree["seed"])
    # Fruit hangs in bunches, most of it low and outside
    weight = smoothstep(0.62, 0.9, shell) * np.interp(height, [0, 0.12, 0.5, 0.9, 1], [0.3, 1, 1, 0.3, 0.05])
    heads = rng.choice(len(targets), tree["clusters"], replace=False, p=weight / weight.sum())
    lift = np.interp(height, [0, 0.35, 1], [-0.45, 0.15, 0.75])
    lift[heads] -= 0.7
    twigs = []
    for i, p in enumerate(targets):
        n = index.find(p)[1]
        way = unit(0.45 * unit(p - nodes[n]) + 0.6 * out[i] + rng.normal(0, 0.28, 3) + UP * lift[i])
        rise = way[1] / max(np.hypot(way[0], way[2]), 1e-3)
        kind = min(kit.RISES, key=lambda r: abs(np.arctan(r) - np.arctan(rise)))
        turn = about_y(np.arctan2(-way[2], way[0]) + rng.normal(0, 0.1))
        at = p - way * 0.055
        mesh = kit.shoots[kind][rng.integers(kit.EACH)]
        place("Shoot", mesh, at, turn, rng.uniform(0.88, 1.14), collection, (0, 0, rng.random(), 1))
        twigs.append((nodes[n], at))
    a, b = np.array(twigs).transpose(1, 0, 2)
    v, q = tubes(a, b, np.full(len(a), 0.0034), np.full(len(a), 0.0028), 5)
    twig = studio.mesh("Twigs", studio.to_blender(v), q, collection=collection)
    twig.data.materials.append(kit.green)

    # Water shoots: long, light and straight up out of the top
    tops = np.flatnonzero((height > 0.62) & (shell > 0.72))
    for i in rng.choice(tops, min(len(tops), 34), replace=False):
        turn = about_y(rng.uniform(0, 6.28))
        mesh = kit.young[rng.integers(len(kit.young))]
        fresh = rng.uniform(0.45, 1.0)
        place("Young", mesh, targets[i], turn, rng.uniform(0.7, 1.15), collection, (fresh, 0, rng.random(), 1))

    balls, held = [], []
    for i in heads:
        middle = targets[i] + out[i] * [1, 0, 1] * rng.uniform(-0.03, 0.05) - UP * 0.05
        for _ in range(rng.choice([1, 2, 3, 4, 5], p=[0.14, 0.28, 0.32, 0.18, 0.08])):
            balls.append(middle + rng.normal(0, 0.021, 3))
            held.append(targets[i])
    balls, held = np.array(balls), np.array(held)
    sizes = rng.normal(1, 0.09, len(balls)).clip(0.76, 1.18) * FRUIT
    for _ in range(40):  # push apart until none overlap
        index = kdtree(balls)
        for i in range(len(balls)):
            for _, j, dist in index.find_range(balls[i], 0.08):
                need = (sizes[i] + sizes[j]) * 0.96
                if j != i and dist < need:
                    away = unit(balls[i] - balls[j] + rng.normal(0, 1e-4, 3))
                    balls[i] = balls[i] + away * (need - dist) * 0.5
    stalk = unit(held + UP * 0.05 + rng.normal(0, 0.02, held.shape) - balls)
    for p, size, way in zip(balls, sizes, stalk):
        turn = np.array(Vector(UP).rotation_difference(Vector(way)).to_matrix()) @ about_y(rng.uniform(0, 6.28))
        place("Fruit", kit.fruit, p, turn, size, collection)
    tops = balls + stalk * sizes[:, None] * 0.78
    v, q = tubes(tops, held + UP * 0.02, np.full(len(tops), 0.0027), np.full(len(tops), 0.0022), 5)
    stalks = studio.mesh("Stalks", studio.to_blender(v), q, collection=collection)
    stalks.data.materials.append(kit.green)
    print("TREE", len(targets), "shoots", len(nodes), "nodes", len(balls), "fruit")


# Light -----------------------------------------------------------------------


def fog_light(height=256):
    """Radiance inside thick fog, row 0 at the top: even, brighter overhead."""
    v = (np.arange(height) + 0.5) / height
    y = np.cos(v * np.pi)[:, None]
    low, high = np.array([0.55, 0.60, 0.58]), np.array([2.5, 2.7, 2.8])
    row = low + (high - low) * smoothstep(-0.05, 0.9, y)
    return np.repeat(row[:, None], height * 2, 1)


def fog_world():
    world = bpy.data.worlds.new("Fog")
    bpy.context.scene.world = world
    nt = world.node_tree
    nt.nodes.clear()
    texture = nt.nodes.new("ShaderNodeTexEnvironment")
    texture.image = studio.image(fog_light(), "fog", data=True)
    background = nt.nodes.new("ShaderNodeBackground")
    output = nt.nodes.new("ShaderNodeOutputWorld")
    nt.links.new(texture.outputs["Color"], background.inputs["Color"])
    nt.links.new(background.outputs[0], output.inputs["Surface"])


def low_sun(turn=0.0, strength=5.0):
    """The sun behind the fog is a wide soft patch ahead of the camera, `turn` to its right."""
    data = bpy.data.lights.new("Sun", "SUN")
    data.angle = np.radians(34)
    data.energy = strength
    data.color = (1.0, 0.86, 0.64)
    obj = bpy.data.objects.new("Sun", data)
    bpy.context.collection.objects.link(obj)
    way = np.array([np.sin(turn), np.tan(np.radians(16)), -np.cos(turn)])
    obj.location = studio.to_blender(way * 10)
    studio.aim(obj, (0, 0, 0))
    return obj


def main():
    args = sys.argv[sys.argv.index("--") + 1 :]
    name = args[1] if len(args) > 1 else "a"
    out = studio.out_dir().parent / "renders"
    studio.reset(samples=64, size=(840, 900))
    kit = Kit()
    build(kit, TREES[name], bpy.context.scene.collection)
    fog_world()
    low_sun()
    ground = studio.mesh("Ground", [[-20, -20, 0], [20, -20, 0], [20, 20, 0], [-20, 20, 0]], [[0, 1, 2, 3]])
    ground.data.materials.append(plain("Ground", "#6d6247"))
    ground.visible_camera = False
    camera = studio.camera((0, -8.5, 1.9), (0, 0, 1.9), fov=2 * np.degrees(np.arctan(1.5 / 8.5)))
    camera.data.shift_y = -0.45 / 3
    studio.render(out / f"orchard-tree-{name}.png")


if __name__ == "__main__":
    main()
