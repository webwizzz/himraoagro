# 3D models

Every fruit, leaf, flower and tree on the site is modelled here in Blender and
drawn live by three.js. Nothing is a video, so motion follows the scroll exactly.

## How a model gets to the site

1. `textures/*.py` paint colour and relief maps (plain Python with numpy, scipy, Pillow, numba).
2. `scenes/*.py` build the geometry in Blender, bake its light with Cycles and export it.
3. `pack.mjs` compresses everything into `public/models/`.

Steps 1 and 2 write to `blender/build/` (or `$KINNOW_OUT`). That folder is large,
can always be rebuilt, and is not committed.

```bash
python3 blender/textures/rind.py blender/build
```

```bash
/Applications/Blender.app/Contents/MacOS/Blender -b -P blender/scenes/twig.py -- bake
```

```bash
node blender/pack.mjs
```

Each scene file lists its own modes at the top. `look` renders a still, `mesh`
exports the geometry and `bake` measures the light.

## How the light works

A baked texture usually freezes one lighting setup into the model. These bakes
don't. For every point Cycles measures how it _gathers_ light:

| Map       | What it holds                                                                                                                                                                  |
| --------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `-light`  | The point's colour under even white light. Scattering inside the flesh, light through a leaf, contact shadow and colour bouncing between parts are all in it.                  |
| `-dir`    | The light vector: which way that light comes from, stored as `xyz * 0.5 + 0.5`. Its length is 1 for a hard open surface and shorter where light scatters, leaks or is cut off. |
| `-normal` | Fine normal in object space, for highlights.                                                                                                                                   |

The browser multiplies `light` by the scene's soft light in direction `dir`, and
adds reflections. So a model can turn, move and change from fog to night, and
still look path traced. The code is in `src/stage/materials/relight.ts`.

`src/stage/light-rig.json` is the one set of lights. Cycles and the browser both
read it, so a `look` render and the site should match closely.

## Conventions

- One unit is the radius of the fruit, about 36 mm. The fruit's centre is the
  origin, the stem end is up.
- Code uses the web's axes: Y up, camera on +Z. `studio.to_blender` converts to
  Blender's Z-up axes. The glTF exporter converts back.
- Images are stored with row 0 at the top and used with `flipY = false`.
- `lib/shape.py` is the only definition of the fruit's shape. Skin, peel, flesh
  and button are all built from `fruit_point` and `fruit_normal`.
- Skin and pith are cube maps, looked up by the direction from the fruit's
  centre in its rest shape (`_DIR`). That way they have no seams, and a point
  keeps its colour however far the peel bends.
- `relief` cube maps hold surface slopes in red and green (plus or minus 0.5)
  along `fields.tangent_frame`, and a mask in blue.
- Extra vertex data starts with an underscore, and arrives in the shader in
  lower case: `_DIR` becomes `attribute vec3 _dir`.
- Things that bend have a bone rig and one clip (`lib/rig.py`). The site plays
  the clip by scroll position.

## Library

| File                | Use                                                                           |
| ------------------- | ----------------------------------------------------------------------------- |
| `lib/fields.py`     | Noise, colour conversion, cube map directions, relief from height             |
| `lib/shape.py`      | The fruit's surface, and a welded sphere mesh to put on it                    |
| `lib/leaf_shape.py` | Citrus leaf outline, and bending a blade along a curve                        |
| `lib/light.py`      | The light rig as an environment image                                         |
| `lib/studio.py`     | Clean scene, camera, lights, meshes from arrays, images, renders              |
| `lib/rig.py`        | Bone chains, skinning, clips, and reading a mesh back in a pose               |
| `lib/bake.py`       | `bake_transfer` for textures, `bake_vertices` for smooth light per vertex     |
| `lib/export.py`     | Vertex attributes and GLB export                                              |
| `pack.mjs`          | Images to AVIF in two sizes, models to compressed GLB. File names decide how. |

## File names that `pack.mjs` understands

`<name>-color-px.png` … `-nz` and `<name>-relief-px.png` … `-nz` (cube maps),
`<name>-light`, `<name>-packed` (a second `light` for parts pressed together,
half size), `<name>-dir` (half size), `<name>-normal`, `<name>-pose` (light per
pose), `<name>-cutout` (with transparency), `<name>-depth` (half size) and
`<name>-tile`.
