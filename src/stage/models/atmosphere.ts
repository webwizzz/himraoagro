import * as THREE from "three";
import { noiseGlsl } from "../materials/noise";

const TRAIL_W = 128;
const TRAIL_H = 72;

/** Full-screen pass in front of the fruit: winter fog, and the rising juice. */
export class Atmosphere {
  readonly mesh: THREE.Mesh;
  private trail: CanvasRenderingContext2D;
  private texture: THREE.CanvasTexture;
  private last = new THREE.Vector2(9, 9);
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
      uFlood: { value: 0 },
      uFogColor: { value: new THREE.Color() },
      uTrail: { value: this.texture },
      uSun: { value: new THREE.Vector3() },
      uJuice: { value: new THREE.Color("#ff8a12") },
      uJuiceDeep: { value: new THREE.Color("#f56a00") },
      uJuiceLight: { value: new THREE.Color("#ffc35a") },
    };
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute(
      "position",
      new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3),
    );
    this.mesh = new THREE.Mesh(
      geometry,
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
          uniform float uTime, uAspect, uFog, uFlood;
          uniform vec3 uFogColor, uJuice, uJuiceDeep, uJuiceLight;
          uniform sampler2D uTrail;
          uniform vec3 uSun; // fruit centre in uv, radius in screen heights
          ${noiseGlsl}
          void main() {
            vec2 p = vec2(vUv.x * uAspect, vUv.y);
            vec4 col = vec4(0.);

            if (uFog > .003) {
              float t = uTime * .05;
              float n = fbm(vec3(p * vec2(1.3, 2.4) + vec2(t, 0.), t * .8));
              n = fbm(vec3(p * vec2(1.6, 3.) + n * 1.3 - vec2(t * .7, 0.), t * .6 + 4.));
              float low = mix(1.25, .7, vUv.y);
              float a = smoothstep(.62 - uFog * .62, 1.02 - uFog * .5, n * low + uFog * .28);
              float wiped = texture2D(uTrail, vUv).r;
              a *= min(uFog * 1.5, 1.) * (1. - wiped * .85);
              // The fruit burns the fog off around itself, like the sun does
              float away = distance(p, vec2(uSun.x * uAspect, uSun.y));
              float warm = smoothstep(uSun.z * 2.6, uSun.z * .7, away) * step(.001, uSun.z);
              a *= 1. - warm * .82;
              col = vec4(mix(uFogColor, uFogColor * vec3(1.03, .93, .74), warm), a);
            }

            if (uFlood > .001) {
              float swell = sin(min(uFlood, 1.) * 3.14159);
              float wave = sin(p.x * 3.2 + uTime * 1.5) * .032
                         + sin(p.x * 7.1 - uTime * 2.1) * .014
                         + (vnoise(vec3(p.x * 2.2, uTime * .6, 0.)) - .5) * .11;
              float level = min(uFlood, 1.) * 1.3 - .15 + wave * (.35 + swell);
              float d = level - vUv.y;
              float inside = smoothstep(0., .004, d);
              float warp = fbm(vec3(p * 2.1, uTime * .16));
              float body = fbm(vec3(p * 2.6 + warp * 2.2, uTime * .1));
              vec3 juice = mix(uJuiceDeep, uJuice, smoothstep(.25, .6, body));
              // The body calms to flat colour as it fills, so it meets the page background
              juice = mix(juice, uJuice, smoothstep(.8, 1., uFlood));
              float skin = smoothstep(.035, .0, d) * inside;
              float caustic = smoothstep(.03, .0, abs(body - .47)) * (1. - smoothstep(.75, 1., uFlood));
              juice = mix(juice, uJuiceLight, max(skin * .8, caustic * .4));
              // 1 to 2 dissolves the flood once the page behind it is the same orange
              col = mix(col, vec4(juice, 1.), inside * (1. - clamp(uFlood - 1., 0., 1.)));
            }
            if (col.a < .002) discard;
            gl_FragColor = col;
            #include <colorspace_fragment>
          }`,
      }),
    );
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 10;
  }

  update(
    fog: number,
    flood: number,
    color: THREE.Color,
    sun: { x: number; y: number; radius: number },
    pointer: THREE.Vector2,
    aspect: number,
    time: number,
  ) {
    const u = this.uniforms;
    this.mesh.visible = fog > 0.003 || flood > 0.001;
    if (!this.mesh.visible) return;
    u.uTime.value = time;
    u.uAspect.value = aspect;
    u.uFog.value = fog;
    u.uFlood.value = flood;
    u.uSun.value.set(sun.x * 0.5 + 0.5, sun.y * 0.5 + 0.5, sun.radius);
    // Fog is the page colour with a little more light in it
    u.uFogColor.value.copy(color).lerp(WHITE, 0.35);
    if (fog > 0.003) this.wipe(pointer, aspect);
  }

  /** Paints the cursor's path, which fades as the fog closes over it again. */
  private wipe(pointer: THREE.Vector2, aspect: number) {
    const { trail } = this;
    trail.globalCompositeOperation = "source-over";
    trail.fillStyle = "rgba(0,0,0,0.028)";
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

const WHITE = new THREE.Color("#ffffff");
