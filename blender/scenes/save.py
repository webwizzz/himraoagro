"""Saves the models as Blender files, to open, look around in and edit by hand.

    blender -b -P save.py -- kinnow     also: peeled, blossom, tree

The files land in blender/models. Each holds the full quality model with its
materials, textures, lights and camera, so F12 renders it like the site shows it.
"""

import re
import sys
import tempfile
from pathlib import Path

import bpy
import numpy as np

ROOT = Path(__file__).parents[1]
sys.path[:0] = [str(ROOT / "lib"), str(Path(__file__).parent)]
import studio  # noqa: E402


class Saved(Exception):
    pass


def slim(folder):
    """Packs every image once, and generated maps in half the precision."""
    first = {}
    for image in list(bpy.data.images):
        twin = first.setdefault(re.sub(r"\.\d{3}$", "", image.name), image)
        if twin is not image and tuple(twin.size) == tuple(image.size):
            image.user_remap(twin)
            bpy.data.images.remove(image)
    settings = bpy.context.scene.render.image_settings
    keep = settings.file_format, settings.color_mode, settings.color_depth
    for image in list(bpy.data.images):
        if image.is_float and image.source == "GENERATED" or image.is_float and image.packed_file:
            pixels = np.empty(len(image.pixels), np.float32)
            image.pixels.foreach_get(pixels)
            grey = np.array_equal(pixels[0::4], pixels[1::4]) and np.array_equal(pixels[0::4], pixels[2::4])
            settings.file_format = "OPEN_EXR"
            settings.color_mode, settings.color_depth = "BW" if grey else "RGB", "16"
            path = Path(folder) / f"{re.sub(r'[^A-Za-z0-9]+', '-', image.name)}.exr"
            image.save_render(str(path))
            small = bpy.data.images.load(str(path))
            small.colorspace_settings.name = image.colorspace_settings.name
            image.user_remap(small)
            bpy.data.images.remove(image)
            image = small
        if image.source == "FILE" and not image.packed_file:
            image.pack()
    settings.file_format, settings.color_mode, settings.color_depth = keep


def save_as(name):
    """Stands in for `studio.render`: keeps the finished scene instead of a picture."""

    def save(*_, **__):
        with tempfile.TemporaryDirectory() as folder:
            slim(folder)
        for screen in bpy.data.screens:
            for area in (a for a in screen.areas if a.type == "VIEW_3D"):
                area.spaces[0].shading.type = "MATERIAL"
                area.spaces[0].region_3d.view_perspective = "CAMERA"
        scene = bpy.context.scene
        scene.render.filepath = f"//{name}.png"
        scene.cycles.samples = 256
        path = ROOT / "models" / f"{name}.blend"
        path.parent.mkdir(exist_ok=True)
        bpy.ops.wm.save_as_mainfile(filepath=str(path), compress=True)
        print("SAVED", path.name, round(path.stat().st_size / 2**20, 1), "MB")
        raise Saved

    return save


def run(module, *args):
    sys.argv = [*sys.argv[: sys.argv.index("--") + 1], *args]
    module.main()


def kinnow():
    import twig

    run(twig, "look")


def main():
    name = sys.argv[sys.argv.index("--") + 1]
    studio.render = save_as(name)
    try:
        globals()[name]()
    except Saved:
        pass


if __name__ == "__main__":
    main()
