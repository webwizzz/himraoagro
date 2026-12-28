"""Exports the closed fruit, shaded by its own stem and leaves.

    blender -b -P fruit.py

Every vertex carries its rest direction (_DIR, which looks up the skin cube
maps), its smooth normal (_NRM), and how the stem and leaves change the light
that reaches it (_SHADE is a colour multiplier, _SUN the light vector).
"""

import sys
from pathlib import Path

import bpy
import numpy as np

sys.path[:0] = [str(Path(__file__).parents[1] / "lib"), str(Path(__file__).parent)]
import studio  # noqa: E402
import twig  # noqa: E402
from bake import bake_vertices  # noqa: E402
from export import attribute, glb  # noqa: E402
from shape import cube_sphere, fruit_normal, fruit_point  # noqa: E402

ORANGE = np.array([0.80, 0.24, 0.02])


def body(name, size):
    d, quads, _ = cube_sphere(size)
    obj = studio.mesh(name, studio.to_blender(fruit_point(d)), quads)
    # Custom attributes are not converted by the exporter, so they stay Y-up
    attribute(obj, "_DIR", d)
    attribute(obj, "_NRM", fruit_normal(d))
    return obj


def main():
    out = studio.out_dir()
    studio.reset()
    parts = twig.build(high=True)
    for name, obj in parts.items():
        obj.hide_render = name.endswith("under")
    fruit = body("Fruit", 32)
    plain = bpy.data.materials.new("Plain orange")
    bsdf = plain.node_tree.nodes["Principled BSDF"]
    bsdf.inputs["Base Color"].default_value = (*ORANGE, 1)
    bsdf.inputs["Roughness"].default_value = 1
    bsdf.inputs["Specular IOR Level"].default_value = 0
    fruit.data.materials.append(plain)
    light, sun = bake_vertices(fruit)
    shade = np.clip(light @ [0.6, 0.4, 0] / (ORANGE @ [0.6, 0.4, 0]), 0, 1.2)
    attribute(fruit, "_SHADE", shade)
    attribute(fruit, "_SUN", sun)
    fruit.data.materials.clear()
    glb(out / "fruit.glb", [fruit, body("FruitSmall", 14)], attributes=True)


if __name__ == "__main__":
    main()
