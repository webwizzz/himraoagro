import * as THREE from "three";
import { clamp, damp, lerp, mulberry32 } from "@/lib/math";
import type { Assets } from "../assets";
import type { LightUniforms } from "../lighting";
import { relightGlsl } from "../materials/relight";

/** The glass is the screen. Juice fills the space from here to the back. */
const FRONT = 3;
const BACK = -4;
const CELL = 0.075;
const ROWS = 30;
const STEP = 1 / 120;
/** How far the foam reaches above and below the surface. See scenes/juice.py */
const FOAM_TOP = 0.1;
const FOAM_BOTTOM = -0.2;
const BALLS = 12;

/** The back wall is round, like the inside of a glass. u runs from -1 to 1. */
const wall = (u: number) => lerp(BACK, 0.6, u * u * 0.6);

/** Juice that rises until it fills the screen. Its surface is a small wave simulation. */
export class Juice {
  readonly group = new THREE.Group();
  private surface: THREE.Mesh;
  private glass: THREE.Mesh;
  private uniforms;
  private columns = 0;
  private height = new Float32Array(0);
  private speed = new Float32Array(0);
  private random = mulberry32(5);
  private level = 0;
  private stir = 0;
  private drift = 0;
  private carry = 0;
  private frontHalf = 1;

  static async load(assets: Assets, lights: LightUniforms) {
    const [tile, foam] = await Promise.all([
      assets.texture("juice-tile", true),
      assets.texture("foam-cutout", true),
    ]);
    tile.wrapS = tile.wrapT = foam.wrapS = THREE.RepeatWrapping;
    return new Juice(lights, tile, foam);
  }

  private constructor(lights: LightUniforms, tile: THREE.Texture, foam: THREE.Texture) {
    this.uniforms = {
      ...lights,
      uTile: { value: tile },
      uFoam: { value: foam },
      uLevel: { value: 0 },
      uDrift: { value: 0 },
      uTime: { value: 0 },
      /** 0 in full detail, 1 the flat colour of the page behind */
      uFlat: { value: 0 },
      uAlpha: { value: 1 },
      uJuice: { value: new THREE.Color("#ff8a12") },
      /** What stands in the juice, as balls: centre and radius. 0 ends the list */
      uBalls: { value: Array.from({ length: BALLS }, () => new THREE.Vector4()) },
      uBallColor: { value: new THREE.Color() },
    };
    this.surface = new THREE.Mesh(
      new THREE.BufferGeometry(),
      new THREE.ShaderMaterial({
        uniforms: this.uniforms,
        side: THREE.DoubleSide,
        vertexShader: surfaceVertex,
        fragmentShader: surfaceFragment,
      }),
    );
    this.glass = new THREE.Mesh(
      new THREE.BufferGeometry(),
      new THREE.ShaderMaterial({
        uniforms: this.uniforms,
        transparent: true,
        side: THREE.DoubleSide,
        vertexShader: glassVertex,
        fragmentShader: glassFragment,
      }),
    );
    this.surface.frustumCulled = this.glass.frustumCulled = false;
    this.glass.renderOrder = 5;
    this.group.add(this.surface, this.glass);
    this.group.visible = false;
  }

  /** Lays the grid out to fit the view, wider at the back. */
  resize(camera: THREE.PerspectiveCamera) {
    const slope = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    const reach = (z: number) => (camera.position.z - z) * slope;
    this.frontHalf = reach(FRONT);
    const columns = Math.round(clamp((2 * reach(0) * camera.aspect) / CELL, 36, 150));
    this.columns = columns;
    this.height = new Float32Array(columns * ROWS);
    this.speed = new Float32Array(columns * ROWS);

    const across = (i: number) => (i / (columns - 1)) * 2 - 1;
    const wide = (z: number) => reach(z) * camera.aspect * 1.04;
    const surface: number[] = [];
    const quads: number[] = [];
    for (let j = 0; j < ROWS; j++)
      for (let i = 0; i < columns; i++) {
        const u = across(i);
        const z = lerp(FRONT, wall(u), j / (ROWS - 1));
        surface.push(u * wide(z), 0, z);
      }
    grid(quads, columns, ROWS, 0);
    this.surface.geometry.dispose();
    this.surface.geometry = new THREE.BufferGeometry()
      .setAttribute("position", new THREE.Float32BufferAttribute(surface, 3))
      .setAttribute("slope", new THREE.Float32BufferAttribute(columns * ROWS * 2, 2))
      .setIndex(quads);

    // Rows of the glass: foam top, surface and floor in front, foam at the back
    const glass: number[] = [];
    const rear: number[] = [];
    for (const [back, y] of [
      [0, FOAM_TOP],
      [0, 0],
      [0, -7],
      [1, FOAM_TOP],
      [1, -0.03],
    ])
      for (let i = 0; i < columns; i++) {
        const u = across(i);
        const z = back ? wall(u) : FRONT;
        glass.push(u * wide(z), y, z);
        rear.push(back);
      }
    const strips: number[] = [];
    grid(strips, columns, 2, 3 * columns);
    grid(strips, columns, 3, 0);
    this.glass.geometry.dispose();
    this.glass.geometry = new THREE.BufferGeometry()
      .setAttribute("position", new THREE.Float32BufferAttribute(glass, 3))
      .setAttribute("rear", new THREE.Float32BufferAttribute(rear, 1))
      .setAttribute("wave", new THREE.Float32BufferAttribute(columns * 5, 1))
      .setIndex(strips);
  }

  /** flood: 0 empty, 1 full, 2 dissolved into a page of the same colour. */
  update(
    flood: number,
    standing: { balls: THREE.Vector4[]; color: THREE.Color },
    pointer: THREE.Vector2,
    time: number,
    dt: number,
  ) {
    this.group.visible = flood > 0.001 && flood < 1.999;
    if (!this.group.visible) return;
    const top = this.frontHalf + FOAM_TOP * 2.5;
    const level = lerp(-top, top, Math.min(flood, 1));
    const rise = dt > 0 ? (level - this.level) / dt : 0;
    this.level = level;
    this.stir = lerp(this.stir, clamp(Math.abs(rise) * 0.28), damp(3, dt));
    this.drift += rise * dt * 0.3 * Math.sin(time * 0.9);

    const u = this.uniforms;
    u.uLevel.value = level;
    u.uDrift.value = this.drift;
    u.uTime.value = time;
    u.uFlat.value = clamp((flood - 0.7) / 0.28);
    u.uAlpha.value = clamp(2 - flood);
    u.uBalls.value.forEach((ball, i) => {
      const from = standing.balls[i];
      if (from) ball.copy(from);
      else ball.w = 0;
    });
    u.uBallColor.value.copy(standing.color);

    this.carry = Math.min(this.carry + dt, STEP * 6);
    for (; this.carry >= STEP; this.carry -= STEP) this.step(pointer);
    this.write();
  }

  private step(pointer: THREE.Vector2) {
    const { columns, height, speed, random } = this;
    // Filling pushes the juice up here and there, and rocks the whole tank
    if (random() < 0.05 + this.stir * 0.4) {
      const push = (random() - 0.45) * (0.5 + this.stir * 6);
      this.press(random() * columns, random() * ROWS, 4 + random() * 9, push);
    }
    if (Math.abs(pointer.x) <= 1)
      this.press((pointer.x * 0.5 + 0.5) * columns, ROWS * 0.25, 3.5, -0.35);

    for (let j = 0; j < ROWS; j++) {
      for (let i = 0; i < columns; i++) {
        const k = j * columns + i;
        const h = height[k];
        const around =
          height[i > 0 ? k - 1 : k] +
          height[i < columns - 1 ? k + 1 : k] +
          height[j > 0 ? k - columns : k] +
          height[j < ROWS - 1 ? k + columns : k];
        speed[k] = (speed[k] + (around - 4 * h) * 14 - h * 0.05) * 0.992;
      }
    }
    for (let k = 0; k < height.length; k++) height[k] += speed[k] * STEP;
  }

  /** Pushes the surface up or down in a soft round spot. */
  private press(x: number, z: number, radius: number, push: number) {
    const { columns, speed } = this;
    const r2 = radius * radius;
    for (let j = Math.max(0, Math.ceil(z - radius)); j < Math.min(ROWS, z + radius); j++)
      for (
        let i = Math.max(0, Math.ceil(x - radius));
        i < Math.min(columns, x + radius);
        i++
      ) {
        const d2 = (i - x) ** 2 + (j - z) ** 2;
        if (d2 < r2) speed[j * columns + i] += push * (1 - d2 / r2) ** 2;
      }
  }

  private write() {
    const { columns, height } = this;
    const position = this.surface.geometry.attributes.position as THREE.BufferAttribute;
    const slope = this.surface.geometry.attributes.slope as THREE.BufferAttribute;
    const wave = this.glass.geometry.attributes.wave as THREE.BufferAttribute;
    const depth = (FRONT - BACK) / (ROWS - 1);
    for (let j = 0; j < ROWS; j++) {
      const width =
        (position.getX((j + 1) * columns - 1) - position.getX(j * columns)) /
        (columns - 1);
      for (let i = 0; i < columns; i++) {
        const k = j * columns + i;
        position.setY(k, height[k]);
        const l = height[i > 0 ? k - 1 : k];
        const r = height[i < columns - 1 ? k + 1 : k];
        const f = height[j > 0 ? k - columns : k];
        const b = height[j < ROWS - 1 ? k + columns : k];
        slope.setXY(k, (r - l) / (2 * width), (f - b) / (2 * depth));
      }
    }
    for (let i = 0; i < columns; i++) {
      for (let row = 0; row < 3; row++) wave.setX(row * columns + i, height[i]);
      const back = height[(ROWS - 1) * columns + i];
      wave.setX(3 * columns + i, back);
      wave.setX(4 * columns + i, back);
    }
    position.needsUpdate = slope.needsUpdate = wave.needsUpdate = true;
  }
}

/** Adds the triangles of a grid of vertices that starts at `from`. */
function grid(out: number[], columns: number, rows: number, from: number) {
  for (let j = 0; j < rows - 1; j++)
    for (let i = 0; i < columns - 1; i++) {
      const a = from + j * columns + i;
      const b = a + columns;
      out.push(a, a + 1, b, b, a + 1, b + 1);
    }
}

const surfaceVertex = /* glsl */ `
attribute vec2 slope;
uniform float uLevel;
varying vec3 vWorld;
varying vec2 vSlope;
void main() {
  vSlope = slope;
  vWorld = position + vec3(0., uLevel, 0.);
  gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.);
}`;

const surfaceFragment = /* glsl */ `
#define BALLS ${BALLS}
varying vec3 vWorld;
varying vec2 vSlope;
uniform sampler2D uTile;
uniform float uTime, uFlat;
uniform vec3 uJuice, uBallColor;
uniform vec4 uBalls[BALLS];
${relightGlsl}

/** Ripples too fine for the grid */
vec2 ripples(vec2 p) {
  vec2 s = vec2(0.);
  for (int i = 0; i < 6; i++) {
    float f = float(i);
    vec2 dir = vec2(cos(f * 2.4 + .6), sin(f * 2.4 + .6));
    float turn = sin(dot(p, dir.yx) * .7 + f * 4.) * 1.6;
    s += dir * cos(dot(p, dir) * (2.6 + f * 1.9) + turn + uTime * (1.2 + f * .4) + f * 9.);
  }
  return s * .014;
}

/** A strip light stands behind the tank. Only slopes that lean back catch it. */
vec3 behind(vec3 r) {
  float strip = smoothstep(.2, .34, r.y) * smoothstep(.62, .46, r.y) * step(r.z, 0.);
  return mix(vec3(1.5, 1.2, .85), vec3(1.9, 1.3, .7), uNight) * strip;
}

void main() {
  vec2 slope = vSlope + ripples(vWorld.xz + vSlope * 2.);
  vec3 n = normalize(vec3(-slope.x, 1., -slope.y));
  vec3 v = normalize(cameraPosition - vWorld);
  vec3 r = reflect(-v, n);
  r.y = abs(r.y);

  float shade = 1., mirrored = 0.;
  for (int i = 0; i < BALLS; i++) {
    vec4 ball = uBalls[i];
    if (ball.w == 0.) break;
    vec3 to = ball.xyz - vWorld;
    float along = dot(to, r);
    float miss = sqrt(max(dot(to, to) - along * along, 0.));
    mirrored = max(mirrored, smoothstep(ball.w, ball.w * .75, miss) * step(0., along));
    shade *= 1. - .5 * min(1., ball.w * ball.w / dot(to, to));
  }

  // Deep down it is lit from inside, so slopes barely change its colour
  vec3 bits = textureGrad(uTile, vWorld.xz / 2.25, dFdx(vWorld.xz) / 3., dFdy(vWorld.xz) / 3.).rgb;
  vec3 color = uJuice * vec3(1., 1.02, 1.6) * (1. - slope.y * 1.2 - slope.x * .5);
  color *= mix(vec3(1.), bits / vec3(.753, .238, .007), .4) * shade;

  vec2 ab = dfg(.12, clamp(dot(n, v), .02, 1.));
  float f = .022 * ab.x + ab.y;
  // Most light comes from inside the juice, so what it mirrors stays warm and weak
  vec3 seen = (reflection(r, .12) + behind(r)) * vec3(1., .76, .36);
  color = color * (1. - f * .35) + mix(seen, uBallColor, mirrored) * f * .6;
  gl_FragColor = vec4(mix(color, uJuice, uFlat), 1.);
  #include <colorspace_fragment>
  gl_FragColor.rgb = dither(gl_FragColor.rgb);
}`;

const glassVertex = /* glsl */ `
attribute float wave;
attribute float rear;
uniform float uLevel;
varying vec3 vWorld;
varying float vUp;
varying float vRear;
void main() {
  vUp = position.y;
  vRear = rear;
  vWorld = vec3(position.x, position.y + wave + uLevel, position.z);
  gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.);
}`;

const glassFragment = /* glsl */ `
varying vec3 vWorld;
varying float vUp;
varying float vRear;
uniform sampler2D uTile, uFoam;
uniform float uTime, uLevel, uDrift, uFlat, uAlpha;
uniform vec3 uJuice;

/** Average colour of juice-tile, so the page colour can take its place */
const vec3 MEAN = vec3(.753, .238, .007);

void main() {
  vec2 foamAt = vec2(vWorld.x / 4.5 + vRear * .37, (${FOAM_TOP.toFixed(2)} - vUp) / ${(FOAM_TOP - FOAM_BOTTOM).toFixed(2)});
  vec4 foam = vUp > ${FOAM_BOTTOM.toFixed(2)} ? textureLod(uFoam, foamAt, 0.) : vec4(0.);
  vec4 color = vec4(foam.rgb * vec3(1.36, 1.1, 1.), foam.a);
  // Half a pixel up, or the line where foam meets juice shows gaps
  if (vRear < .5 && vUp <= fwidth(vUp)) {
    float deep = max(-vUp, 0.);
    // Bits near the glass are sharp. Behind them more drift past, dim and soft
    vec2 p = vec2(vWorld.x + uDrift, vWorld.y - uLevel * .82);
    p += .06 * sin(p.yx * 1.7 + uTime * vec2(.31, .23));
    vec3 near = texture(uTile, p / 2.25).rgb / MEAN;
    vec3 far = texture(uTile, (p * .8 + vec2(uDrift * .4, uLevel * .2)) / 2.25 + .37, 1.5).rgb / MEAN;
    vec3 bits = mix(vec3(1.), near, vec3(.6, .6, .3)) * mix(vec3(1.), far, vec3(.25, .25, .1));
    // Slow currents, just strong enough to see that it moves
    float current = sin(p.x * 1.1 + sin(p.y * 1.9 + uTime * .2) * 1.3) * sin(p.y * .9 - uTime * .13 + p.x * .4);
    // Daylight comes in through the surface and is gone a hand's width down
    float lit = exp(-deep * 1.1);
    vec3 juice = uJuice * mix(vec3(.9, .74, .55), vec3(1.02, 1.3, 3.2), lit) * bits;
    juice *= 1. + current * vec3(.03, .06, .06);
    color.rgb = mix(juice, color.rgb, color.a);
    color.a = 1.;
  }
  color.rgb = mix(color.rgb, uJuice, uFlat);
  gl_FragColor = vec4(color.rgb, color.a * uAlpha);
  #include <colorspace_fragment>
  float grain = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))));
  gl_FragColor.rgb += (grain - .5) / 255.;
}`;
