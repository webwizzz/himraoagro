"""Shared Blender set-up: a clean scene, the GPU, lights, camera and renders.

Scenes use Blender's Z-up axes. `to_blender` turns the web's Y-up points into
them, which is the exact inverse of what the glTF exporter does on the way out.
"""

import math
import os
import sys
import time
from pathlib import Path

import bpy
import numpy as np

sys.path.append(str(Path(__file__).parent))


def to_blender(p):
    p = np.asarray(p)
    return np.stack([p[..., 0], -p[..., 2], p[..., 1]], -1)


def to_web(p):
    p = np.asarray(p)
    return np.stack([p[..., 0], p[..., 2], -p[..., 1]], -1)


def reset(samples=128, size=(1000, 1000), transform="Khronos PBR Neutral"):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    prefs = bpy.context.preferences.addons["cycles"].preferences
    prefs.compute_device_type = "METAL"
    prefs.get_devices()
    for device in prefs.devices:
        device.use = device.type == "METAL"
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.device = "GPU"
    scene.cycles.samples = samples
    scene.cycles.use_adaptive_sampling = True
    scene.cycles.adaptive_threshold = 0.02
    scene.cycles.use_denoising = True
    scene.cycles.max_bounces = 10
    scene.cycles.transparent_max_bounces = 24
    scene.render.resolution_x, scene.render.resolution_y = size
    scene.render.film_transparent = True
    scene.view_settings.view_transform = transform
    scene.render.image_settings.file_format = "PNG"
    scene.render.image_settings.color_mode = "RGBA"
    return scene


def camera(position, target=(0, 0, 0), fov=28, fstop=None, focus=None):
    data = bpy.data.cameras.new("Camera")
    data.sensor_fit = "VERTICAL"
    data.angle_y = math.radians(fov)
    obj = bpy.data.objects.new("Camera", data)
    bpy.context.collection.objects.link(obj)
    obj.location = position
    aim(obj, target)
    if fstop:
        data.dof.use_dof = True
        data.dof.aperture_fstop = fstop
        data.dof.focus_distance = focus or (
            np.linalg.norm(np.subtract(position, target))
        )
    bpy.context.scene.camera = obj
    return obj


def aim(obj, target):
    from mathutils import Vector

    direction = Vector(target) - Vector(obj.location)
    obj.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()


def area(position, size, power, colour=(1, 1, 1), target=(0, 0, 0), name="Softbox"):
    data = bpy.data.lights.new(name, "AREA")
    data.shape = "RECTANGLE"
    data.size, data.size_y = size
    data.energy = power
    data.color = colour
    obj = bpy.data.objects.new(name, data)
    bpy.context.collection.objects.link(obj)
    obj.location = position
    aim(obj, target)
    return obj


def environment(mood="fog", strength=1.0):
    """Light the scene with the shared rig, as an environment image."""
    from light import equirect

    world = bpy.data.worlds.new(f"Light rig: {mood}")
    bpy.context.scene.world = world
    nt = world.node_tree
    nt.nodes.clear()
    texture = nt.nodes.new("ShaderNodeTexEnvironment")
    texture.image = image(equirect(mood), f"env-{mood}", data=True)
    background = nt.nodes.new("ShaderNodeBackground")
    background.inputs["Strength"].default_value = strength
    output = nt.nodes.new("ShaderNodeOutputWorld")
    nt.links.new(texture.outputs["Color"], background.inputs["Color"])
    nt.links.new(background.outputs[0], output.inputs["Surface"])
    world.cycles.sampling_method = "MANUAL"
    world.cycles.sample_map_resolution = 1024
    return world


def mesh(name, verts, faces, uvs=None, normals=None, smooth=True, collection=None):
    """Mesh object from arrays. `uvs` are per corner, `normals` per vertex."""
    data = bpy.data.meshes.new(name)
    faces = np.asarray(faces)
    n = faces.shape[1]
    data.vertices.add(len(verts))
    data.vertices.foreach_set("co", np.asarray(verts, np.float32).ravel())
    data.loops.add(faces.size)
    data.loops.foreach_set("vertex_index", faces.astype(np.int32).ravel())
    data.polygons.add(len(faces))
    data.polygons.foreach_set("loop_start", np.arange(0, faces.size, n, dtype=np.int32))
    if smooth:
        data.polygons.foreach_set("use_smooth", np.ones(len(faces), bool))
    if uvs is not None:
        layer = data.uv_layers.new(name="UVMap")
        layer.data.foreach_set("uv", np.asarray(uvs, np.float32).ravel())
    data.update(calc_edges=True)
    data.validate()
    if normals is not None:
        data.normals_split_custom_set_from_vertices(np.asarray(normals, np.float32))
    obj = bpy.data.objects.new(name, data)
    (collection or bpy.context.collection).objects.link(obj)
    return obj


def image(path_or_array, name=None, data=False):
    """Load a file, or wrap a float array whose row 0 is the top."""
    if isinstance(path_or_array, (str, Path)):
        img = bpy.data.images.load(str(path_or_array))
    else:
        a = np.asarray(path_or_array, np.float32)
        if a.ndim == 2:
            a = np.repeat(a[..., None], 3, -1)
        if a.shape[-1] == 3:
            a = np.concatenate([a, np.ones((*a.shape[:2], 1), np.float32)], -1)
        img = bpy.data.images.new(name or "Image", a.shape[1], a.shape[0], float_buffer=True)
        img.pixels.foreach_set(a[::-1].ravel())
        img.update()
        img.pack()
    img.colorspace_settings.name = "Non-Color" if data else "sRGB"
    return img


def render(path, size=None, samples=None):
    scene = bpy.context.scene
    if size:
        scene.render.resolution_x, scene.render.resolution_y = size
    if samples:
        scene.cycles.samples = samples
    scene.render.filepath = str(path)
    start = time.time()
    bpy.ops.render.render(write_still=True)
    print("RENDERED", Path(path).name, round(time.time() - start, 1), "s")


def out_dir():
    """Where generated textures and heavy intermediates live."""
    return Path(os.environ.get("KINNOW_OUT", Path(__file__).parents[1] / "build"))
