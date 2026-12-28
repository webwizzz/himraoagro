"""Writes low-poly meshes as plain GLB. blender/pack.mjs compresses them."""

from pathlib import Path

import bpy
import numpy as np


def attribute(obj, name, values):
    """Per-vertex data for the shaders. Names must start with an underscore."""
    values = np.asarray(values, np.float32)
    kind = {
        1: ("FLOAT", "value"), 2: ("FLOAT2", "vector"),
        3: ("FLOAT_VECTOR", "vector"), 4: ("QUATERNION", "value"),
    }
    kind, field = kind[1 if values.ndim == 1 else values.shape[1]]
    layer = obj.data.attributes.new(name, kind, "POINT")
    layer.data.foreach_set(field, values.ravel())


def join(objects, name):
    bpy.ops.object.select_all(action="DESELECT")
    for obj in objects:
        obj.select_set(True)
    bpy.context.view_layer.objects.active = objects[0]
    if len(objects) > 1:
        bpy.ops.object.join()
    obj = bpy.context.view_layer.objects.active
    obj.name = obj.data.name = name
    for layer in list(obj.data.uv_layers)[1:]:
        obj.data.uv_layers.remove(layer)
    obj.data.materials.clear()
    return obj


def glb(path, objects, normals=False, attributes=False, animated=False):
    """Vertex normals are left out unless asked for, because baked assets take
    theirs from the object-space normal map.

    `animated` also writes armatures, skin weights and their clips.
    """
    bpy.ops.object.select_all(action="DESELECT")
    meshes = [obj for obj in objects if obj.type == "MESH"]
    for obj in objects:
        obj.select_set(True)
    bpy.context.view_layer.objects.active = objects[0]
    bpy.ops.export_scene.gltf(
        filepath=str(path),
        export_format="GLB",
        use_selection=True,
        export_yup=True,
        export_apply=True,
        export_normals=normals,
        export_attributes=attributes,
        export_materials="NONE",
        export_vertex_color="NONE",
        export_animations=animated,
        export_skins=animated,
        export_animation_mode="ACTIONS",
        export_force_sampling=True,
        export_optimize_animation_size=True,
        export_optimize_animation_keep_anim_armature=False,
        export_rest_position_armature=True,
        export_morph=False,
    )
    tris = sum(len(p.vertices) - 2 for o in meshes for p in o.data.polygons)
    print("EXPORTED", Path(path).name, tris, "triangles", round(Path(path).stat().st_size / 1024), "KB")
