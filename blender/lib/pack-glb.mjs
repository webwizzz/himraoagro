/**
 * Shrinks a plain GLB from Blender: orders vertices for the GPU, stores each
 * attribute in as few bits as it needs, and compresses it with meshopt.
 *
 * What an attribute needs is read off its values. Data within 0..1 or -1..1
 * becomes bytes. _DIR looks up textures, so it keeps more precision.
 */
import { MeshoptEncoder } from "meshoptimizer/encoder";

const FLOAT = 5126;
const TYPES = {
  5120: Int8Array,
  5121: Uint8Array,
  5122: Int16Array,
  5123: Uint16Array,
  5125: Uint32Array,
  5126: Float32Array,
};
const SIZES = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };

function read(json, bin, index) {
  const a = json.accessors[index];
  const n = SIZES[a.type];
  const Type = TYPES[a.componentType];
  const view = json.bufferViews[a.bufferView];
  const start = (view.byteOffset ?? 0) + (a.byteOffset ?? 0);
  const stride = view.byteStride ?? n * Type.BYTES_PER_ELEMENT;
  const out = new Type(a.count * n);
  const data = new DataView(bin.buffer, bin.byteOffset + start);
  const get = {
    5120: "getInt8",
    5121: "getUint8",
    5122: "getInt16",
    5123: "getUint16",
    5125: "getUint32",
    5126: "getFloat32",
  }[a.componentType];
  for (let i = 0; i < a.count; i++)
    for (let c = 0; c < n; c++)
      out[i * n + c] = data[get](i * stride + c * Type.BYTES_PER_ELEMENT, true);
  return { values: out, n, count: a.count };
}

const range = (v) => {
  let lo = Infinity;
  let hi = -Infinity;
  for (const x of v) {
    if (x < lo) lo = x;
    if (x > hi) hi = x;
  }
  return [lo, hi];
};

const bytes = (a) => new Uint8Array(a.buffer, a.byteOffset, a.byteLength);

/** Pads each element out to `stride` components. */
function pad(values, n, stride, Type, scale) {
  const out = new Type((values.length / n) * stride);
  for (let i = 0, o = 0; i < values.length; i += n, o += stride)
    for (let c = 0; c < n; c++) out[o + c] = Math.round(values[i + c] * scale);
  return out;
}

function encodeAttribute(name, { values, n, count }) {
  const exponent = (bits, mode) => ({
    componentType: FLOAT,
    stride: n * 4,
    filter: "EXPONENTIAL",
    data: MeshoptEncoder.encodeFilterExp(
      Float32Array.from(values),
      count,
      n * 4,
      bits,
      mode,
    ),
  });
  const packed = (componentType, scale) => {
    const Type = TYPES[componentType];
    const step = 4 / Type.BYTES_PER_ELEMENT;
    const width = Math.ceil(n / step) * step;
    return {
      componentType,
      normalized: scale !== 1,
      stride: width * Type.BYTES_PER_ELEMENT,
      data: bytes(pad(values, n, width, Type, scale)),
    };
  };
  if (name === "POSITION") return exponent(15, "SharedComponent");
  if (name === "_DIR") return exponent(13, "Separate");
  if (name.startsWith("JOINTS")) return packed(5121, 1);
  if (name.startsWith("TEXCOORD")) return packed(5123, 65535);
  const [lo, hi] = range(values);
  if (lo >= 0 && hi <= 1.002) return packed(5121, 255);
  if (name === "_NRM" || name === "NORMAL") return packed(5122, 32767);
  if (lo >= -1.002 && hi <= 1.002) return packed(5120, 127);
  return exponent(12, "Separate");
}

export async function packGlb(file) {
  await MeshoptEncoder.ready;
  const jsonLength = file.readUInt32LE(12);
  const json = JSON.parse(file.subarray(20, 20 + jsonLength).toString());
  const bin = file.subarray(28 + jsonLength);

  const chunks = [];
  const views = [];
  let packedSize = 0;
  let plainSize = 0;
  const append = (data) => {
    const at = packedSize;
    chunks.push(Buffer.from(data));
    packedSize += data.byteLength;
    const extra = (4 - (packedSize % 4)) % 4;
    if (extra) chunks.push(Buffer.alloc(extra));
    packedSize += extra;
    return at;
  };
  const addCompressed = (data, count, stride, mode, filter) => {
    const small = MeshoptEncoder.encodeGltfBuffer(bytes(data), count, stride, mode);
    const compression = {
      buffer: 0,
      byteOffset: append(small),
      byteLength: small.byteLength,
      byteStride: stride,
      count,
      mode,
    };
    if (filter) compression.filter = filter;
    const view = {
      buffer: 1,
      byteOffset: plainSize,
      byteLength: count * stride,
      extensions: { EXT_meshopt_compression: compression },
    };
    if (mode === "ATTRIBUTES") view.byteStride = stride;
    plainSize += Math.ceil((count * stride) / 4) * 4;
    return views.push(view) - 1;
  };

  const accessors = json.accessors.map((a) => ({ ...a }));
  const done = new Set();
  const report = [];
  for (const mesh of json.meshes ?? []) {
    for (const primitive of mesh.primitives) {
      const indices = Uint32Array.from(read(json, bin, primitive.indices).values);
      const [remap, unique] = MeshoptEncoder.reorderMesh(indices, true, true);
      for (const [name, index] of Object.entries(primitive.attributes)) {
        const source = read(json, bin, index);
        const values = new Float32Array(unique * source.n);
        for (let i = 0; i < source.count; i++) {
          if (remap[i] === 0xffffffff) continue;
          for (let c = 0; c < source.n; c++)
            values[remap[i] * source.n + c] = source.values[i * source.n + c];
        }
        const e = encodeAttribute(name, { values, n: source.n, count: unique });
        const before = packedSize;
        const a = accessors[index];
        a.bufferView = addCompressed(e.data, unique, e.stride, "ATTRIBUTES", e.filter);
        a.componentType = e.componentType;
        a.count = unique;
        delete a.byteOffset;
        if (e.normalized) a.normalized = true;
        else delete a.normalized;
        if (name !== "POSITION") {
          delete a.min;
          delete a.max;
        }
        done.add(index);
        report.push(`${name} ${((packedSize - before) / 1024).toFixed(0)}`);
      }
      const wide = unique > 65535;
      const out = wide ? indices : Uint16Array.from(indices);
      const a = accessors[primitive.indices];
      a.bufferView = addCompressed(out, out.length, wide ? 4 : 2, "TRIANGLES");
      a.componentType = wide ? 5125 : 5123;
      a.count = out.length;
      delete a.byteOffset;
      done.add(primitive.indices);
    }
  }
  // Animation curves and bind matrices stay as they are
  accessors.forEach((a, index) => {
    if (done.has(index) || a.bufferView === undefined) return;
    const { values } = read(json, bin, index);
    const at = append(bytes(values));
    a.bufferView =
      views.push({ buffer: 0, byteOffset: at, byteLength: values.byteLength }) - 1;
    delete a.byteOffset;
  });

  const used = new Set(json.extensionsUsed ?? []);
  used.add("EXT_meshopt_compression").add("KHR_mesh_quantization");
  json.extensionsUsed = json.extensionsRequired = [...used];
  json.accessors = accessors;
  json.bufferViews = views;
  json.buffers = [
    { byteLength: packedSize },
    {
      byteLength: plainSize,
      extensions: { EXT_meshopt_compression: { fallback: true } },
    },
  ];

  let text = JSON.stringify(json);
  text += " ".repeat((4 - (Buffer.byteLength(text) % 4)) % 4);
  const head = Buffer.alloc(20);
  head.writeUInt32LE(0x46546c67, 0);
  head.writeUInt32LE(2, 4);
  head.writeUInt32LE(28 + Buffer.byteLength(text) + packedSize, 8);
  head.writeUInt32LE(Buffer.byteLength(text), 12);
  head.write("JSON", 16);
  const mid = Buffer.alloc(8);
  mid.writeUInt32LE(packedSize, 0);
  mid.write("BIN\0", 4);
  return { data: Buffer.concat([head, Buffer.from(text), mid, ...chunks]), report };
}
