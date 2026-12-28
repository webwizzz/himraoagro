"""Chains of bones for soft things that bend: strips of peel, petals.

A chain follows a list of points. Every bone is parented to the one before, so
an animation only turns bones and lengths can never stretch. All points and
axes are in the web's Y-up axes, like everything outside of Blender itself.
"""

import bpy
import numpy as np
from mathutils import Matrix, Quaternion, Vector

from studio import to_blender


def skeleton(name, chains):
    """Armature with one chain per entry of {prefix: (n + 1, 3) points}.

    Bones are called <prefix>.00, <prefix>.01 and so on.
    """
    data = bpy.data.armatures.new(name)
    obj = bpy.data.objects.new(name, data)
    bpy.context.collection.objects.link(obj)
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.mode_set(mode="EDIT")
    for prefix, points in chains.items():
        parent = None
        points = to_blender(np.asarray(points, float))
        for i, (head, tail) in enumerate(zip(points[:-1], points[1:])):
            bone = data.edit_bones.new(f"{prefix}.{i:02d}")
            bone.head, bone.tail = Vector(head), Vector(tail)
            bone.parent = parent
            bone.use_connect = parent is not None
            parent = bone
    bpy.ops.object.mode_set(mode="OBJECT")
    return obj


def bind(obj, armature, prefixes, along):
    """Skin a mesh. `prefixes` names the chain of every vertex, and `along` says
    how far along it the vertex sits, in bones (0 is the first bone's head).

    Neighbouring bones share the skin between their middles, so bends are round.
    """
    prefixes, along = np.asarray(prefixes), np.asarray(along, float)
    for prefix in np.unique(prefixes):
        own = np.flatnonzero(prefixes == prefix)
        count = sum(b.name.startswith(f"{prefix}.") for b in armature.data.bones)
        at = np.clip(along[own] - 0.5, 0, count - 1)
        low = np.minimum(np.floor(at).astype(int), count - 1)
        part = at - low
        # Weights in steps of 1/255 survive export exactly and compress well
        part = np.round(part * 255) / 255
        groups = [obj.vertex_groups.new(name=f"{prefix}.{i:02d}") for i in range(count)]
        for bone in range(count):
            for index, weight in ((low, 1 - part), (low + 1, part)):
                hit = (index == bone) & (weight > 0)
                for w in np.unique(weight[hit]):
                    which = own[hit & (weight == w)]
                    groups[bone].add(which.tolist(), float(w), "REPLACE")
    obj.parent = armature
    modifier = obj.modifiers.new("Armature", "ARMATURE")
    modifier.object = armature


def turn(axis, angle):
    """Rotation about a web-space axis, as a Blender-space quaternion."""
    return Quaternion(Vector(to_blender(np.asarray(axis, float))).normalized(), float(angle))


def animate(armature, clip, frames, rotations):
    """Key a clip. `rotations(bone_name, t)` returns how far the bone has turned
    from its rest pose, relative to its parent, as a Blender-space quaternion.

    t runs from 0 to 1 over `frames` frames. The website plays the clip by
    scroll position, so its length in seconds does not matter.
    """
    scene = bpy.context.scene
    scene.render.fps = 30
    scene.frame_start, scene.frame_end = 0, frames
    armature.animation_data_create()
    armature.animation_data.action = bpy.data.actions.new(clip)
    for bone in armature.pose.bones:
        bone.rotation_mode = "QUATERNION"
        rest = bone.bone.matrix_local.to_quaternion()
        last = None
        for frame in range(frames + 1):
            world = rotations(bone.name, frame / frames)
            q = rest.inverted() @ world @ rest
            if last is not None:
                q.make_compatible(last)
            bone.rotation_quaternion = last = q
            bone.keyframe_insert("rotation_quaternion", frame=frame)


def pose(t):
    """Show the scene at clip time t, 0 to 1."""
    scene = bpy.context.scene
    whole = scene.frame_start + t * (scene.frame_end - scene.frame_start)
    scene.frame_set(int(whole), subframe=whole % 1)


def posed(obj):
    """Vertices of a skinned mesh as it stands now, and the rotation that took
    each one there from the rest pose. Both in web axes."""
    depsgraph = bpy.context.evaluated_depsgraph_get()
    done = obj.evaluated_get(depsgraph)
    count = len(obj.data.vertices)
    co = np.empty(count * 3)
    done.data.vertices.foreach_get("co", co)
    armature = obj.parent
    names = [g.name for g in obj.vertex_groups]
    bones = np.array(
        [
            np.array((armature.pose.bones[n].matrix @ armature.data.bones[n].matrix_local.inverted()).to_3x3())
            for n in names
        ]
    )
    mix = np.zeros((count, 3, 3))
    for v in obj.data.vertices:
        for g in v.groups:
            mix[v.index] += bones[g.group] * g.weight
    # Blender's Z-up rotation, expressed in Y-up axes
    swap = np.array([[1.0, 0, 0], [0, 0, 1], [0, -1, 0]])
    mix = swap @ mix @ swap.T
    u, _, vt = np.linalg.svd(mix)
    from studio import to_web

    return to_web(co.reshape(-1, 3)), u @ vt


def frozen(obj, name="Frozen"):
    """A plain mesh copy of a skinned object in its current pose, for baking."""
    depsgraph = bpy.context.evaluated_depsgraph_get()
    data = bpy.data.meshes.new_from_object(obj.evaluated_get(depsgraph), depsgraph=depsgraph)
    copy = bpy.data.objects.new(name, data)
    bpy.context.collection.objects.link(copy)
    return copy
