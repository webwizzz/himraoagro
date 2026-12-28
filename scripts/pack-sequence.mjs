/**
 * Turns the rendered kinnow frames (transparent PNGs) into the two web sizes.
 *
 *   node scripts/pack-sequence.mjs <folder with 000.png, 001.png, ...>
 */
import { mkdir, readdir } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

const [source] = process.argv.slice(2);
if (!source) throw new Error("Pass the folder that holds the rendered frames.");

const SIZES = { lg: 900, sm: 520 };
const frames = (await readdir(source)).filter((name) => name.endsWith(".png")).sort();

for (const [name, size] of Object.entries(SIZES)) {
  const out = path.join("public/sequence", name);
  await mkdir(out, { recursive: true });
  const written = await Promise.all(
    frames.map((frame) =>
      sharp(path.join(source, frame))
        .resize(size)
        // A touch deeper than the render, to match real winter kinnow.
        .modulate({ saturation: 1.14 })
        .linear([1, 0.96, 0.8, 1], [0, 0, 0, 0])
        .webp({ quality: 74, alphaQuality: 80, effort: 5 })
        .toFile(path.join(out, frame.replace(".png", ".webp"))),
    ),
  );
  const total = written.reduce((sum, file) => sum + file.size, 0);
  console.log(name, written.length, "frames", Math.round(total / 1024), "KB");
}
