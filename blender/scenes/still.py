"""One finished photograph of the kinnow, for places without live 3D.

    blender -b -P still.py -- 256

It stands in while the site loads its models, and is on the share card.
The pose and lens match the top of the home page.
"""

import math
import sys
from pathlib import Path

import bpy
from mathutils import Matrix

sys.path[:0] = [str(Path(__file__).parents[1] / "lib"), str(Path(__file__).parent)]
import studio  # noqa: E402
import twig  # noqa: E402

FRAME = 3.6  # height of the picture in fruit radii
DISTANCE = 16  # from a fruit of the size it has at the top of the page


def main():
    samples = int(sys.argv[sys.argv.index("--") + 1])
    studio.reset(samples=samples, size=(1200, 1200))
    root = bpy.data.objects.new("Kinnow", None)
    bpy.context.collection.objects.link(root)
    parts = twig.build(high=True)
    for name, obj in parts.items():
        obj.hide_render = name.endswith("under")
    for obj in [twig.fruit(), *parts.values()]:
        obj.parent = root
    root.matrix_world = Matrix.Rotation(0.32, 4, "X") @ Matrix.Rotation(0.14, 4, "Y")
    studio.camera((0, -DISTANCE, 0), fov=math.degrees(2 * math.atan(FRAME / 2 / DISTANCE)))
    studio.environment("fog")
    studio.render(studio.out_dir() / "kinnow-photo.png")


if __name__ == "__main__":
    main()
