"""Stem, button and two leaves that sit on top of the fruit.

    blender -b -P twig.py -- look     render it with the fruit
    blender -b -P twig.py -- mesh     export twig.glb
    blender -b -P twig.py -- bake     bake its light
"""

import sys
from pathlib import Path

import bpy
import numpy as np

sys.path[:0] = [str(Path(__file__).parents[1] / "lib"), str(Path(__file__).parent)]
import studio  # noqa: E402
from export import glb, join  # noqa: E402
from fields import fbm, mix, smoothstep, srgb  # noqa: E402
from leaf_shape import HALF, blade, curve, half_width  # noqa: E402
from shape import cube_sphere, fruit_normal, fruit_point  # noqa: E402

ATLAS = (2048, 1408)
# Atlas regions as x, y, width, height in pixels from the top left
SPOTS = {
    "a-top": (0, 0, 1024, 440), "a-under": (1024, 0, 1024, 440),
    "b-top": (0, 440, 1024, 440), "b-under": (1024, 440, 1024, 440),
    "stem": (0, 896, 1024, 240), "calyx": (1536, 896, 512, 512),
    "petiole-a": (0, 1152, 700, 112), "petiole-b": (0, 1280, 700, 112),
    "cut": (1100, 940, 220, 220),
}
LEAVES = {
    "a": dict(
        petiole=[(0.0, 1.13, 0.01), (0.10, 1.235, 0.07), (0.235, 1.285, 0.145)],
        spine=[(0.235, 1.285, 0.145), (0.62, 1.255, 0.36), (1.02, 0.96, 0.56), (1.27, 0.42, 0.66), (1.30, 0.02, 0.66)],
        up=(0.35, 1.0, 0.45), fold=0.34, cup=0.55, wave=0.05, twist=0.35, seed=3,
    ),
    "b": dict(
        petiole=[(-0.005, 1.17, 0.0), (-0.10, 1.29, -0.02), (-0.225, 1.355, -0.035)],
        spine=[(-0.225, 1.355, -0.035), (-0.58, 1.42, -0.05), (-0.98, 1.31, -0.02), (-1.30, 1.00, 0.06), (-1.44, 0.72, 0.12)],
        up=(-0.2, 1.0, 0.25), fold=0.42, cup=0.4, wave=0.045, twist=-0.5, seed=8,
    ),
}
STEM = [(0.0, 0.772, 0.0), (0.012, 0.90, 0.004), (0.012, 1.02, 0.006), (-0.004, 1.15, 0.0), (-0.035, 1.30, -0.012), (-0.085, 1.45, -0.03)]


def spot_uv(name, u, v):
    """Region coordinates (v up) to atlas UVs, inset so nothing bleeds."""
    x, y, w, h = SPOTS[name]
    pad = 6
    px = x + pad + np.clip(u, 0, 1) * (w - 2 * pad)
    py = y + pad + (1 - np.clip(v, 0, 1)) * (h - 2 * pad)
    return np.stack([px / ATLAS[0], 1 - py / ATLAS[1]], -1)


def tube(points, radius, around, along, seed=0):
    """Round stem along a curve. Returns vertices (along, around + 1, 3) and quads."""
    line, length = curve(points, along)
    t = np.gradient(line, axis=0)
    t /= np.linalg.norm(t, axis=1, keepdims=True)
    helper = np.array([0.0, 0.0, 1.0])
    a = np.cross(t, helper)
    a /= np.linalg.norm(a, axis=1, keepdims=True)
    b = np.cross(t, a)
    ang = np.linspace(0, 2 * np.pi, around + 1)
    ring = a[:, None] * np.cos(ang)[None, :, None] + b[:, None] * np.sin(ang)[None, :, None]
    s = np.linspace(0, 1, along)
    r = radius(s)[:, None] * np.ones_like(ang)[None]
    i = np.arange(along * (around + 1)).reshape(along, around + 1)
    quads = np.stack([i[:-1, :-1], i[:-1, 1:], i[1:, 1:], i[1:, :-1]], -1).reshape(-1, 4)
    return line, ring, r, s, ang, quads


def grid_uv(name, nu, nv, quads):
    u, v = np.meshgrid(np.linspace(0, 1, nu), np.linspace(0, 1, nv), indexing="ij")
    return spot_uv(name, u.ravel(), v.ravel())[quads.ravel()]


def leaf_material(kind):
    out = studio.out_dir()
    m = bpy.data.materials.new(f"Leaf {kind}")
    nt = m.node_tree
    link = nt.links.new
    bsdf = nt.nodes["Principled BSDF"]
    uv = nt.nodes.new("ShaderNodeUVMap")
    uv.uv_map = "flat"

    def tex(name, data):
        node = nt.nodes.new("ShaderNodeTexImage")
        node.image = studio.image(out / name if name.endswith("png") else np.load(out / name), name, data=data)
        node.interpolation = "Cubic"
        link(uv.outputs["UV"], node.inputs["Vector"])
        return node

    skin = tex(f"leaf-{kind}.png", False)
    height = tex("leaf-height.npy", True)
    through = tex("leaf-through.png", True)
    bump = nt.nodes.new("ShaderNodeBump")
    bump.inputs["Distance"].default_value = 1.6
    bump.invert = kind == "under"
    link(height.outputs["Color"], bump.inputs["Height"])
    link(skin.outputs["Color"], bsdf.inputs["Base Color"])
    link(bump.outputs["Normal"], bsdf.inputs["Normal"])
    bsdf.inputs["Roughness"].default_value = 0.30 if kind == "top" else 0.55
    bsdf.inputs["IOR"].default_value = 1.45
    # Light through the blade is yellower than light off it
    glow = nt.nodes.new("ShaderNodeBsdfTranslucent")
    tint = nt.nodes.new("ShaderNodeMix")
    tint.data_type = "RGBA"
    tint.blend_type = "MULTIPLY"
    tint.inputs["Factor"].default_value = 1
    tint.inputs["A"].default_value = (*srgb("#a9c832"), 1)
    link(through.outputs["Color"], tint.inputs["B"])
    link(tint.outputs["Result"], glow.inputs["Color"])
    link(bump.outputs["Normal"], glow.inputs["Normal"])
    both = nt.nodes.new("ShaderNodeMixShader")
    both.inputs[0].default_value = 0.2
    link(bsdf.outputs[0], both.inputs[1])
    link(glow.outputs[0], both.inputs[2])
    link(both.outputs[0], nt.nodes["Material Output"].inputs["Surface"])
    return m


def painted(name, roughness=0.5, scatter=0.25, scale=0.02):
    """Material that reads its colour from the mesh's "paint" attribute."""
    m = bpy.data.materials.new(name)
    nt = m.node_tree
    bsdf = nt.nodes["Principled BSDF"]
    paint = nt.nodes.new("ShaderNodeVertexColor")
    paint.layer_name = "paint"
    nt.links.new(paint.outputs["Color"], bsdf.inputs["Base Color"])
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Subsurface Weight"].default_value = scatter
    bsdf.inputs["Subsurface Radius"].default_value = (0.6, 1.0, 0.2)
    bsdf.inputs["Subsurface Scale"].default_value = scale
    return m


def paint(obj, colours):
    layer = obj.data.color_attributes.new("paint", "FLOAT_COLOR", "POINT")
    rgba = np.concatenate([colours, np.ones((len(colours), 1))], 1)
    layer.data.foreach_set("color", rgba.astype(np.float32).ravel())


def build(high=True):
    """Returns {object name: object}. `high` is for baking, low is for export."""
    parts = {}
    for key, leaf in LEAVES.items():
        nu, nv = (420, 181) if high else (56, 15)
        args = {k: leaf[k] for k in ("spine", "up", "fold", "cup", "wave", "twist", "seed")}
        p, flat, quads = blade(nu=nu, nv=nv, **args)
        f = flat.reshape(-1, 2)
        image_uv = np.stack([f[:, 0], f[:, 1] / HALF * 0.5 + 0.5], -1)
        v = p.reshape(-1, 3)
        for side, q in (("top", quads), ("under", quads[:, ::-1])):
            name = f"{key}-{side}"
            obj = studio.mesh(f"Leaf {name}", studio.to_blender(v), q, spot_uv(name, image_uv[:, 0], image_uv[:, 1])[q.ravel()])
            layer = obj.data.uv_layers.new(name="flat")
            layer.data.foreach_set("uv", image_uv[q.ravel()].astype(np.float32).ravel())
            obj.data.uv_layers.active_index = 0
            if high:
                obj.data.materials.append(leaf_material(side))
            parts[name] = obj

        # The stalk runs on under the blade and thins out into its midrib
        along, around = (150, 40) if high else (18, 8)
        rib, _ = curve(leaf["spine"], 60)
        path = [*leaf["petiole"][:-1], rib[0], rib[5] - [0, 0.011, 0], rib[12] - [0, 0.012, 0]]
        swell = lambda s: (
            0.0195 + 0.014 * np.exp(-((s / 0.09) ** 2)) + 0.0035 * np.exp(-(((s - 0.5) / 0.07) ** 2))
        ) * (1 - 0.86 * smoothstep(0.5, 1.0, s))
        line, ring, r, s, ang, q = tube(path, swell, around, along)
        # A groove along the top, as real citrus petioles have
        p = line[:, None] + ring * r[..., None]
        obj = studio.mesh(f"Petiole {key}", studio.to_blender(p.reshape(-1, 3)), q, grid_uv(f"petiole-{key}", along, around + 1, q))
        if high:
            n = fbm(p, 14, 3, seed=5).ravel()
            paint(obj, mix(srgb("#5d8a35"), srgb("#7fa24a"), np.clip(0.5 + n, 0, 1)))
            obj.data.materials.append(painted("Petiole", 0.42))
        parts[f"petiole-{key}"] = obj

    along, around = (460, 96) if high else (26, 14)
    def girth(s):
        r = 0.0355 - 0.006 * s
        r = r + 0.016 * np.exp(-(((s - 0.555) / 0.045) ** 2)) + 0.010 * np.exp(-(((s - 0.61) / 0.03) ** 2))
        return r + 0.020 * np.exp(-((s / 0.07) ** 2))
    line, ring, r, s, ang, q = tube(STEM, girth, around, along)
    base = line[:, None] + ring * 0.03
    if high:
        ridges = np.cos(ang * 5 + np.sin(s * 5)[:, None])[...] * 0.0016
        r = r + ridges + fbm(base * [1, 0.25, 1], 60, 3, seed=2) * 0.0022 + fbm(base, 22, 2, seed=4) * 0.002
    p = line[:, None] + ring * r[..., None]
    obj = studio.mesh("Stem", studio.to_blender(p.reshape(-1, 3)), q, grid_uv("stem", along, around + 1, q))
    if high:
        streak = fbm(base * [1, 0.12, 1], 75, 3, seed=9)
        dots = np.clip(fbm(base * [1, 0.6, 1], 95, 2, seed=12) * 3.2 - 1.2, 0, 1)
        c = mix(srgb("#55782f"), srgb("#7b9445"), np.clip(0.5 + streak * 1.5, 0, 1))
        c = mix(c, srgb("#b3aa78"), dots * 0.65)
        c = mix(c, srgb("#7d6a3c"), np.clip(0.55 - s * 2.2, 0, 0.45)[:, None] * np.ones_like(streak))
        c = mix(c, srgb("#8b7a4a"), smoothstep(0.985, 1, s)[:, None] * np.ones_like(streak) * 0.8)
        paint(obj, c.reshape(-1, 3))
        obj.data.materials.append(painted("Stem", 0.5))
    parts["stem"] = obj

    # Clean cut across the top of the stem
    rings, around = (40, 96) if high else (3, 14)
    rho = np.linspace(0, 1, rings)
    end, side = line[-1], ring[-1] if high else ring[-1]
    ang2 = np.linspace(0, 2 * np.pi, side.shape[0])
    tip = np.gradient(line, axis=0)[-1]
    tip /= np.linalg.norm(tip)
    disc = end + side[None] * (rho[:, None] * r[-1][None])[..., None]
    disc = disc + tip * (0.006 * (1 - rho[:, None] ** 4))[..., None]
    n = side.shape[0]
    i = np.arange(rings * n).reshape(rings, n)
    q = np.stack([i[:-1, :-1], i[1:, :-1], i[1:, 1:], i[:-1, 1:]], -1).reshape(-1, 4)
    uu = 0.5 + 0.5 * rho[:, None] * np.cos(ang2)
    vv = 0.5 + 0.5 * rho[:, None] * np.sin(ang2)
    obj = studio.mesh("Cut", studio.to_blender(disc.reshape(-1, 3)), q, spot_uv("cut", uu.ravel(), vv.ravel())[q.ravel()])
    if high:
        ringed = fbm(disc, 120, 2, seed=3) * 0.4 + np.cos(rho[:, None] * 26) * 0.18
        c = mix(srgb("#e4dcb0"), srgb("#c4b67c"), np.clip(0.4 + ringed, 0, 1))
        c = mix(c, srgb("#6f8a3e"), smoothstep(0.8, 0.95, rho)[:, None] * np.ones(n))
        paint(obj, c.reshape(-1, 3))
        obj.data.materials.append(painted("Cut wood", 0.7))
    parts["cut"] = obj

    # What stays on the button of a picked fruit: the stem, clipped right off
    if not high:
        rho = np.linspace(0, 1, 3)[:, None]
        ang = np.linspace(0, 2 * np.pi, 13)[None]
        tilt = 0.012 * np.cos(ang + 0.7) * rho
        lift = np.array([0.0, 0.0, -0.05])[:, None]
        rad = np.array([0.0, 0.031, 0.036])[:, None]
        y = fruit_point(np.array([0.0, 1.0, 0.0]))[1] + 0.036 + tilt + lift
        stub = np.stack([rad * np.cos(ang), np.broadcast_to(y, tilt.shape), rad * np.sin(ang)], -1)
        i = np.arange(39).reshape(3, 13)
        q = np.stack([i[:-1, :-1], i[:-1, 1:], i[1:, 1:], i[1:, :-1]], -1).reshape(-1, 4)
        k = np.array([0.0, 0.40, 0.47])[:, None]
        parts["stub"] = studio.mesh(
            "Stub", studio.to_blender(stub.reshape(-1, 3)), q,
            spot_uv("cut", (0.5 + k * np.cos(ang)).ravel(), (0.5 + k * np.sin(ang)).ravel())[q.ravel()],
        )

    # The button: five fleshy sepals pressed on to the skin
    rings, around = (150, 360) if high else (14, 50)
    rho = np.linspace(0, 1, rings)[:, None]
    ang = np.linspace(0, 2 * np.pi, around + 1)[None]
    lobe = np.abs(np.cos(ang * 2.5 + 0.3)) ** 1.1
    circle = np.stack([np.cos(ang), np.sin(ang), np.zeros_like(ang)], -1)
    reach = 0.082 + 0.046 * lobe * (1 + 0.55 * fbm(circle, 1.7, 2, seed=6))
    rad = 0.02 + rho * (reach - 0.02)
    d = np.stack([np.sin(rad) * np.cos(ang), np.cos(rad), np.sin(rad) * np.sin(ang)], -1)
    puff = np.sqrt(np.clip(1 - rho**2.6, 0, 1))
    thick = 0.0135 * puff * (0.8 + 0.2 * lobe) + 0.030 * np.exp(-((rad / 0.056) ** 2)) - 0.003
    if high:
        thick = thick + (fbm(d, 26, 3, seed=8) * 0.0045 + fbm(d, 70, 2, seed=9) * 0.0016) * puff
        thick = thick - 0.0035 * (1 - lobe) * smoothstep(0.55, 0.95, rho) * puff
    p = fruit_point(d) + fruit_normal(d) * thick[..., None]
    n = around + 1
    i = np.arange(rings * n).reshape(rings, n)
    q = np.stack([i[:-1, :-1], i[:-1, 1:], i[1:, 1:], i[1:, :-1]], -1).reshape(-1, 4)
    k = rad / 0.15
    obj = studio.mesh("Calyx", studio.to_blender(p.reshape(-1, 3)), q,
                      spot_uv("calyx", (0.5 + 0.5 * k * np.cos(ang)).ravel(), (0.5 + 0.5 * k * np.sin(ang)).ravel())[q.ravel()])
    if high:
        n1, n2 = fbm(d, 30, 3, seed=14), fbm(d, 9, 2, seed=15)
        c = mix(srgb("#86a04c"), srgb("#a9b868"), np.clip(0.5 + n1 * 1.4, 0, 1))
        c = mix(c, srgb("#8c7443"), np.clip(smoothstep(0.62, 1.0, rho + n2 * 0.25) * 0.85, 0, 1))
        c = mix(c, srgb("#d8cfa2"), np.clip(fbm(d, 48, 2, seed=16) * 3 - 1.35, 0, 0.7))
        c = mix(c, srgb("#6d7a35"), np.exp(-((rad / 0.05) ** 2)) * 0.5 * np.ones_like(n1))
        paint(obj, c.reshape(-1, 3))
        obj.data.materials.append(painted("Button", 0.55))
    parts["calyx"] = obj
    return parts


def fruit(size=160):
    from rind_material import rind_material

    d, q, uv = cube_sphere(size)
    obj = studio.mesh("Kinnow", studio.to_blender(fruit_point(d)), q, uv, studio.to_blender(fruit_normal(d)))
    obj.data.materials.append(rind_material())
    return obj


def main():
    mode = sys.argv[sys.argv.index("--") + 1]
    out = studio.out_dir()
    scene = studio.reset(samples=96, size=(1100, 1100))
    parts = build(high=True)
    body = fruit()
    if mode == "look":
        for name, obj in parts.items():
            obj.hide_render = name.endswith("under")
        root = bpy.data.objects.new("Root", None)
        bpy.context.collection.objects.link(root)
        for obj in [*parts.values(), body]:
            obj.parent = root
        root.rotation_euler = (0.32, 0.10, 0.0)
        studio.camera((0, -6.6, 0.12), (0, 0, 0.12))
        studio.environment("fog")
        studio.render(out.parent / "renders" / "twig-front.png")
        root.rotation_euler = (0.95, 0.0, 0.5)
        studio.render(out.parent / "renders" / "twig-top.png")
        return

    if mode == "mesh":
        for obj in list(bpy.data.objects):
            bpy.data.objects.remove(obj)
        low = build(high=False)
        button, stub = join([low.pop("calyx")], "Calyx"), join([low.pop("stub")], "Stub")
        glb(out / "twig.glb", [join(list(low.values()), "Twig"), button, stub])
        return

    from bake import bake_transfer, save_transfer

    # Each blade is one thin sheet with two sides, so the sides bake in turn
    unders = [name for name in parts if name.endswith("under")]
    tops = [name for name in parts if name.endswith("top")]
    sheets = None
    for names, away in (([n for n in parts if n not in unders], unders), (unders, tops)):
        for name, obj in parts.items():
            obj.hide_render = name in away
        baked = bake_transfer([parts[n] for n in names], ATLAS, samples=160)
        if sheets is None:
            sheets = baked
        for name in names:
            x, y, w, h = SPOTS[name]
            for key in sheets:
                sheets[key][y : y + h, x : x + w] = baked[key][y : y + h, x : x + w]
    save_transfer(out, "twig", sheets)


if __name__ == "__main__":
    main()
