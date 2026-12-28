/**
 * Turns what Blender and the texture scripts wrote into the small files the
 * website loads: AVIF images in two sizes, and compressed GLB models.
 * Run from the project root:
 *
 *   node blender/pack.mjs [build dir] [only names containing this]
 */
import { mkdir, readdir, readFile, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import { packGlb } from "./lib/pack-glb.mjs";

const [, , source = "blender/build", filter = ""] = process.argv;
const target = path.resolve("public/models");

/**
 * How each kind of image is stored, by the end of its name. `scale` is the
 * desktop size next to the source. Phones get half of that. `data` images hold
 * numbers, not colours, so their channels are never blurred together.
 */
const kinds = [
  { end: /-color-[pn][xyz]$/, quality: 60 },
  { end: /-relief-[pn][xyz]$/, quality: 62, data: true },
  { end: /-light$/, quality: 62 },
  { end: /-packed$/, quality: 60, scale: 0.5 },
  { end: /-dir$/, quality: 60, scale: 0.5, data: true },
  { end: /-normal$/, quality: 62, data: true },
  { end: /-pose$/, quality: 80, data: true, small: 1 },
  { end: /-cutout$/, quality: 58, alpha: true },
  { end: /-depth$/, quality: 70, scale: 0.5, data: true },
  { end: /-tile$/, quality: 55 },
];

for (const tier of ["lg", "sm"])
  await mkdir(path.join(target, tier), { recursive: true });
const total = { lg: 0, sm: 0, glb: 0 };
const lines = [];

const files = (await readdir(source)).filter((f) => f.includes(filter));
const jobs = files.flatMap((file) => {
  const { name, ext } = path.parse(file);
  if (ext === ".glb")
    return [
      async () => {
        const input = await readFile(path.join(source, file));
        const { data, report } = await packGlb(input);
        await writeFile(path.join(target, file), data);
        total.glb += data.byteLength;
        lines.push(
          `${file} ${(data.byteLength / 1024).toFixed(0)} KB (${report.join(", ")})`,
        );
      },
    ];
  if (ext === ".png" && name.endsWith("-photo"))
    return [
      async () => {
        // Shown where WebGL or AVIF is missing, so it is a WebP, in one size
        const out = path.join(target, `${name}.webp`);
        await sharp(path.join(source, file))
          .resize({ width: 900 })
          .webp({ quality: 80, alphaQuality: 90, effort: 6 })
          .toFile(out);
        const bytes = (await stat(out)).size;
        total.lg += bytes;
        lines.push(`${name} ${(bytes / 1024).toFixed(0)} KB`);
      },
    ];
  const kind = ext === ".png" && kinds.find((k) => k.end.test(name));
  if (!kind) return [];
  return ["lg", "sm"].map((tier) => async () => {
    let image = sharp(path.join(source, file));
    const { width } = await image.metadata();
    const scale = (kind.scale ?? 1) * (tier === "lg" ? 1 : (kind.small ?? 0.5));
    // Cube faces lose a few pixels of border when painted. Give them back.
    const size = 2 ** Math.round(Math.log2(width * scale));
    const exact = Math.round(width * scale);
    if (!kind.alpha) image = image.removeAlpha();
    const out = path.join(target, tier, `${name}.avif`);
    await image
      .resize({ width: /-[pn][xyz]$/.test(name) ? size : exact, kernel: "lanczos3" })
      .avif({
        quality: kind.quality,
        effort: 4,
        chromaSubsampling: kind.data ? "4:4:4" : "4:2:0",
      })
      .toFile(out);
    const bytes = (await stat(out)).size;
    total[tier] += bytes;
    if (tier === "lg") lines.push(`${name} ${(bytes / 1024).toFixed(0)} KB`);
  });
});

const queue = [...jobs];
await Promise.all(
  Array.from({ length: 4 }, async () => {
    while (queue.length) await queue.shift()();
  }),
);
console.log(lines.sort().join("\n"));
const kb = (n) => `${(n / 1024).toFixed(0)} KB`;
console.log(`models ${kb(total.glb)}, images ${kb(total.lg)}, on phones ${kb(total.sm)}`);
