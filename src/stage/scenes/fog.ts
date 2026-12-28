import * as THREE from "three";

const TRAIL_W = 128;
const TRAIL_H = 72;
/** Seconds between two steps of the fog closing over the cursor's path */
const STEP = 1 / 60;

/** Winter fog in front of the fruit. The cursor wipes it, and it closes again. */
export class Fog {
  readonly mesh: THREE.Mesh;
  private trail: CanvasRenderingContext2D;
  private texture: THREE.CanvasTexture;
  private last = new THREE.Vector2(9, 9);
  private owed = 0;
  private uniforms;

  constructor() {
    const canvas = document.createElement("canvas");
    canvas.width = TRAIL_W;
    canvas.height = TRAIL_H;
    this.trail = canvas.getContext("2d")!;
    this.trail.fillRect(0, 0, TRAIL_W, TRAIL_H);
    this.texture = new THREE.CanvasTexture(canvas);
    this.texture.generateMipmaps = false;
    this.texture.minFilter = THREE.LinearFilter;

    this.uniforms = {
      uTime: { value: 0 },
      uAspect: { value: 1 },
      uFog: { value: 0 },
      uColor: { value: new THREE.Color() },
      uTrail: { value: this.texture },
      uSun: { value: new THREE.Vector3() },
    };
    this.mesh = new THREE.Mesh(
      screenTriangle(),
      new THREE.ShaderMaterial({
        uniforms: this.uniforms,
        transparent: true,
        depthTest: false,
        depthWrite: false,
        vertexShader: /* glsl */ `
          varying vec2 vUv;
          void main() { vUv = position.xy * .5 + .5; gl_Position = vec4(position.xy, 0., 1.); }`,
        fragmentShader: /* glsl */ `
          varying vec2 vUv;
          uniform float uTime, uAspect, uFog;
          uniform vec3 uColor;
          uniform sampler2D uTrail;
          uniform vec3 uSun; // fruit centre in uv, radius in screen heights

          float hash(vec2 p) {
            p = fract(p * vec2(.1031, .1030));
            p += dot(p, p.yx + 33.33);
            return fract((p.x + p.y) * p.x);
          }
          float noise(vec2 p) {
            vec2 i = floor(p), f = fract(p);
            f = f * f * f * (f * (f * 6. - 15.) + 10.);
            return mix(mix(hash(i), hash(i + vec2(1., 0.)), f.x),
                       mix(hash(i + vec2(0., 1.)), hash(i + vec2(1.)), f.x), f.y);
          }
          /** Three soft layers at different depths, each drifting at its own pace */
          float bank(vec2 p, float t) {
            float far = noise(p * vec2(.9, 1.9) + vec2(t * .5, t * .1));
            float mid = noise(p * vec2(1.7, 3.3) + vec2(-t * .8, 7.) + far * .9);
            float near = noise(p * vec2(3.1, 5.6) + vec2(t * 1.3, 19.) + mid * .8);
            return far * .5 + mid * .33 + near * .17;
          }
          void main() {
            vec2 p = vec2(vUv.x * uAspect, vUv.y);
            float n = bank(p, uTime * .09);
            // It lies low, so the top of the fruit clears first
            float a = smoothstep(.72 - uFog * .72, 1.1 - uFog * .42, n * mix(1.3, .7, vUv.y) + uFog * .26);
            a *= min(uFog * 1.5, 1.) * (1. - texture2D(uTrail, vUv).r * .85);
            // The fruit burns the fog off around itself and its leaves, like the sun does
            float away = distance(p, vec2(uSun.x * uAspect, uSun.y));
            float warm = smoothstep(uSun.z * 3.1, uSun.z * 1.45, away) * step(.001, uSun.z);
            a *= 1. - warm * .94;
            vec3 color = mix(uColor, uColor * vec3(1.03, .93, .74), warm);
            gl_FragColor = vec4(color, a);
            #include <colorspace_fragment>
            float grain = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))));
            gl_FragColor.a += (grain - .5) / 255.;
          }`,
      }),
    );
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 10;
  }

  update(
    amount: number,
    color: THREE.Color,
    sun: { x: number; y: number; radius: number },
    pointer: THREE.Vector2,
    aspect: number,
    time: number,
    dt: number,
  ) {
    this.mesh.visible = amount > 0.003;
    if (!this.mesh.visible) return;
    const u = this.uniforms;
    u.uTime.value = time;
    u.uAspect.value = aspect;
    u.uFog.value = amount;
    u.uSun.value.set(sun.x * 0.5 + 0.5, sun.y * 0.5 + 0.5, sun.radius);
    // Fog is the page colour with a little more light in it
    u.uColor.value.copy(color).lerp(WHITE, 0.35);
    this.wipe(pointer, aspect, dt);
  }

  /** Paints the cursor's path, which fades as the fog closes over it again. */
  private wipe(pointer: THREE.Vector2, aspect: number, dt: number) {
    const { trail } = this;
    trail.fillStyle = "rgba(0,0,0,0.028)";
    for (this.owed += dt; this.owed >= STEP; this.owed -= STEP)
      trail.fillRect(0, 0, TRAIL_W, TRAIL_H);
    const speed = Math.min(1, pointer.distanceTo(this.last) * 9);
    if (speed > 0.01 && Math.abs(pointer.x) <= 1) {
      const x = (pointer.x * 0.5 + 0.5) * TRAIL_W;
      const y = (0.5 - pointer.y * 0.5) * TRAIL_H;
      const r = 15;
      trail.save();
      trail.translate(x, y);
      trail.scale(TRAIL_W / TRAIL_H / aspect, 1);
      const g = trail.createRadialGradient(0, 0, 0, 0, 0, r);
      g.addColorStop(0, `rgba(255,255,255,${0.3 * speed})`);
      g.addColorStop(1, "rgba(255,255,255,0)");
      trail.fillStyle = g;
      trail.fillRect(-r, -r, r * 2, r * 2);
      trail.restore();
    }
    this.last.copy(pointer);
    this.texture.needsUpdate = true;
  }
}

function screenTriangle() {
  const corners = [-1, -1, 0, 3, -1, 0, -1, 3, 0];
  return new THREE.BufferGeometry().setAttribute(
    "position",
    new THREE.Float32BufferAttribute(corners, 3),
  );
}

const WHITE = new THREE.Color("#ffffff");
