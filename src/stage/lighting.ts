import * as THREE from "three";
import rig from "./light-rig.json";

type Mood = "fog" | "night";
type Vec3 = [number, number, number];

const WIDTH = 256;
const HEIGHT = 128;

const step = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** Light arriving from a direction. The same formula as blender/lib/light.py. */
function createRadiance(mood: Mood) {
  const { zenith, horizon, ground, boxes } = rig[mood];
  const panels = boxes.map((box) => {
    const c = new THREE.Vector3(...(box.dir as Vec3)).normalize();
    const right = new THREE.Vector3(0, 1, 0).cross(c).normalize();
    return { ...box, c, right, up: c.clone().cross(right) };
  });
  return (d: THREE.Vector3, out: Vec3) => {
    const high = step(0.02, 0.62, d.y);
    const low = step(-0.22, 0.05, d.y);
    for (let i = 0; i < 3; i++) {
      const sky = horizon[i] + (zenith[i] - horizon[i]) * high;
      out[i] = ground[i] + (sky - ground[i]) * low;
    }
    for (const { c, right, up, half, soft, color } of panels) {
      const along = d.dot(c);
      if (along <= 0) continue;
      const u = Math.abs(d.dot(right)) / along;
      const v = Math.abs(d.dot(up)) / along;
      const inside =
        (1 - step(half[0] - soft, half[0] + soft, u)) *
        (1 - step(half[1] - soft, half[1] + soft, v));
      for (let i = 0; i < 3; i++) out[i] += color[i] * inside;
    }
  };
}

/** Paints one mood as an equirectangular image and measures its harmonics. */
function paint(mood: Mood) {
  const radiance = createRadiance(mood);
  const data = new Float32Array(WIDTH * HEIGHT * 4);
  const sh = Array.from({ length: 9 }, () => new THREE.Vector3());
  const d = new THREE.Vector3();
  const rgb: Vec3 = [0, 0, 0];
  for (let j = 0; j < HEIGHT; j++) {
    const lat = ((j + 0.5) / HEIGHT - 0.5) * Math.PI;
    const area = Math.cos(lat) * (Math.PI / HEIGHT) * ((2 * Math.PI) / WIDTH);
    for (let i = 0; i < WIDTH; i++) {
      const lon = ((i + 0.5) / WIDTH - 0.5) * 2 * Math.PI;
      d.set(Math.cos(lat) * Math.cos(lon), Math.sin(lat), Math.cos(lat) * Math.sin(lon));
      radiance(d, rgb);
      data.set([rgb[0], rgb[1], rgb[2], 1], (j * WIDTH + i) * 4);
      const { x, y, z } = d;
      const basis = [
        0.282095,
        0.488603 * y,
        0.488603 * z,
        0.488603 * x,
        1.092548 * x * y,
        1.092548 * y * z,
        0.315392 * (3 * z * z - 1),
        1.092548 * x * z,
        0.546274 * (x * x - y * y),
      ];
      basis.forEach((b, k) => {
        sh[k].x += rgb[0] * b * area;
        sh[k].y += rgb[1] * b * area;
        sh[k].z += rgb[2] * b * area;
      });
    }
  }
  const texture = new THREE.DataTexture(
    data,
    WIDTH,
    HEIGHT,
    THREE.RGBAFormat,
    THREE.FloatType,
  );
  texture.mapping = THREE.EquirectangularReflectionMapping;
  texture.wrapS = THREE.RepeatWrapping;
  texture.needsUpdate = true;
  return { texture, sh };
}

export type LightUniforms = {
  uEnvFog: { value: THREE.Texture };
  uEnvNight: { value: THREE.Texture };
  uEnvMaxLod: { value: number };
  uNight: { value: number };
  uSh: { value: THREE.Vector3[] };
  /** The brightest box on its own, for shadows: direction and light per mood */
  uKeyDir: { value: THREE.Vector3 };
  uKeyFog: { value: THREE.Color };
  uKeyNight: { value: THREE.Color };
};

/** What a surface facing the key box gets from it, over pi. */
function keyLight(mood: Mood) {
  const { color, half } = rig[mood].boxes[0];
  const size = (4 * half[0] * half[1]) / Math.PI;
  return new THREE.Color().fromArray(color).multiplyScalar(size);
}

/** The shared light rig: reflections and soft light for every fruit material. */
export class Lighting {
  readonly uniforms: LightUniforms;
  private targets: THREE.WebGLRenderTarget[];
  private fog: THREE.Vector3[];
  private night: THREE.Vector3[];

  constructor(renderer: THREE.WebGLRenderer) {
    const pmrem = new THREE.PMREMGenerator(renderer);
    const moods = [paint("fog"), paint("night")];
    // 32-bit float textures need this to be filtered while they are blurred
    renderer.extensions.has("OES_texture_float_linear");
    this.targets = moods.map(({ texture }) => {
      const target = pmrem.fromEquirectangular(texture);
      texture.dispose();
      return target;
    });
    pmrem.dispose();
    this.fog = moods[0].sh;
    this.night = moods[1].sh;
    this.uniforms = {
      uEnvFog: { value: this.targets[0].texture },
      uEnvNight: { value: this.targets[1].texture },
      uEnvMaxLod: { value: (this.targets[0].texture.mipmaps?.length ?? 1) - 1 },
      uNight: { value: 0 },
      uSh: { value: this.fog.map((v) => v.clone()) },
      uKeyDir: {
        value: new THREE.Vector3(...(rig.fog.boxes[0].dir as Vec3)).normalize(),
      },
      uKeyFog: { value: keyLight("fog") },
      uKeyNight: { value: keyLight("night") },
    };
    this.setMood(0);
  }

  /** 0 is winter fog, 1 is the dark set. */
  setMood(night: number) {
    this.uniforms.uNight.value = night;
    this.uniforms.uSh.value.forEach((v, i) =>
      v.lerpVectors(this.fog[i], this.night[i], night),
    );
  }

  dispose() {
    for (const target of this.targets) target.dispose();
  }
}
