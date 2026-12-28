"""The skin material, driven by the maps from textures/rind.py."""

import bpy
import numpy as np

from studio import image, out_dir


def rind_material():
    out = out_dir()
    m = bpy.data.materials.new("Kinnow rind")
    nt = m.node_tree
    bsdf = nt.nodes["Principled BSDF"]
    colour = nt.nodes.new("ShaderNodeTexImage")
    colour.image = image(out / "rind-atlas-color.png")
    height = nt.nodes.new("ShaderNodeTexImage")
    height.image = image(np.load(out / "rind-atlas-height.npy"), "rind height", data=True)
    height.interpolation = "Cubic"
    bump = nt.nodes.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = 1
    bump.inputs["Distance"].default_value = 1
    link = nt.links.new
    link(colour.outputs["Color"], bsdf.inputs["Base Color"])
    link(height.outputs["Color"], bump.inputs["Height"])
    link(bump.outputs["Normal"], bsdf.inputs["Normal"])
    bsdf.inputs["Roughness"].default_value = 0.36
    bsdf.inputs["IOR"].default_value = 1.46
    bsdf.inputs["Subsurface Weight"].default_value = 0.35
    bsdf.inputs["Subsurface Radius"].default_value = (1.0, 0.32, 0.08)
    bsdf.inputs["Subsurface Scale"].default_value = 0.035
    bsdf.inputs["Coat Weight"].default_value = 0.35
    bsdf.inputs["Coat Roughness"].default_value = 0.16
    link(bump.outputs["Normal"], bsdf.inputs["Coat Normal"])
    return m
