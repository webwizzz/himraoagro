import * as THREE from "three";
import type { Assets } from "../assets";
import type { LightUniforms } from "../lighting";
import { placeGlsl, relightGlsl } from "../materials/relight";
import { skinGlsl, type SkinMaps } from "../materials/skin";

/** Moments at which the light was measured, POSES in blender/scenes/peel.py */
const POSES = [0, 0.14, 0.28, 0.42, 0.6, 0.8, 1];
/** The bone that keeps the stem, BUTTON in blender/scenes/peel.py */
const KEEPER = "A10";
/** Slopes of the pith are stored as 0..1, SLOPE_RANGE in blender/textures/pith.py */
const SLOPES = 1.6;

const vertexGlsl = /* glsl */ `
attribute vec3 _dir;
uniform sampler2D uPoses;
uniform vec2 uMoment;
varying vec3 vDir, vSmooth, vWorld;
varying mat3 vTurn;
varying vec4 vSun;
varying float vWarm;
${placeGlsl}

/** What light_image in blender/scenes/peel.py wrote for this point. */
vec3 kept(float pose, float row) {
  return textureLod(uPoses, vec2((pose + uv.x) / ${POSES.length}., (row + uv.y) * .5), 0.).rgb;
}

/** The baked light vector in the rest pose, and how much light gets here. */
void gather(vec3 n) {
  vec2 pose = floor(uMoment.x) + vec2(0., 1.);
  float next = fract(uMoment.x);
  vec3 shift = mix(kept(pose.x, 0.), kept(pose.y, 0.), next) * 2. - 1.;
  vec3 rest = mix(kept(pose.x, 1.), kept(pose.y, 1.), next);
  vSun = vec4(shift + n * rest.x, rest.y * rest.y * 1.5);
  vWarm = rest.z;
}
`;

/** The outside. It starts exactly as the closed fruit, in light and colour. */
function createOutside(uniforms: Record<string, THREE.IUniform>) {
  return new THREE.ShaderMaterial({
    uniforms,
    vertexShader: /* glsl */ `
      attribute vec3 _nrm;
      ${vertexGlsl}
      void main() {
        vDir = _dir;
        vSmooth = _nrm;
        gather(_nrm);
        vSun = mix(vec4(_nrm, 1.), vSun, uMoment.y);
        vWorld = place(position, vTurn);
        gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.);
      }`,
    fragmentShader: /* glsl */ `
      varying vec3 vDir, vSmooth, vWorld;
      varying mat3 vTurn;
      varying vec4 vSun;
      ${relightGlsl}
      ${skinGlsl}
      void main() {
        vec3 d = normalize(vDir);
        vec3 smoothN = normalize(vSmooth);
        vec3 n = vTurn * skinNormal(d, smoothN, texture(uSkinRelief, d).xy - .5);
        vec3 v = normalize(cameraPosition - vWorld);
        vec3 albedo = texture(uSkinColor, d).rgb;
        vec3 color = shadeSkin(albedo, n, vTurn * smoothN, vTurn * vSun.xyz, v, vSun.w, skinRoughness(.33, d));
        gl_FragColor = vec4(color, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        gl_FragColor.rgb = dither(gl_FragColor.rgb);
      }`,
  });
}

/** The white inside and the torn edges, from the skin's colour to the pith's. */
function createInside(uniforms: Record<string, THREE.IUniform>) {
  return new THREE.ShaderMaterial({
    uniforms,
    vertexShader: /* glsl */ `
      attribute float _depth;
      uniform vec3 uKeyDir;
      varying float vDepth;
      varying vec3 vPlace, vKey;
      ${vertexGlsl}
      void main() {
        vDir = _dir;
        vSmooth = normal;
        vDepth = _depth;
        gather(normal);
        vWorld = place(position, vTurn);
        // Where this point and the key light are, seen from the fruit
        vPlace = (vWorld - modelMatrix[3].xyz) * mat3(modelMatrix) / dot(modelMatrix[0], modelMatrix[0]);
        vKey = uKeyDir * mat3(modelMatrix);
        gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.);
      }`,
    fragmentShader: /* glsl */ `
      uniform samplerCube uPithColor, uPithRelief;
      varying vec3 vDir, vSmooth, vWorld;
      varying mat3 vTurn;
      varying vec4 vSun;
      varying float vWarm, vDepth;
      varying vec3 vPlace, vKey;
      uniform vec3 uKeyDir, uKeyFog, uKeyNight;
      ${relightGlsl}
      ${skinGlsl}

      /** How much of the key light gets past the ball of segments. */
      float pastTheBall() {
        const vec3 squash = 1. / vec3(.90, .77, .90);
        vec3 p = vPlace * squash;
        vec3 l = normalize(vKey * squash);
        float along = -dot(p, l);
        float off = length(p + l * along);
        float soft = .06 + .28 * max(along, 0.);
        return along > 0. ? smoothstep(1. - soft, 1. + soft, off) : 1.;
      }

      /** Fine relief, turned from the inside of the rind onto torn edges. */
      vec3 pithNormal(vec3 d, vec3 smoothN, vec2 slope) {
        vec3 t1 = normalize(vec3(d.z, 0., -d.x) + vec3(1e-5, 0., 0.));
        vec3 t2 = cross(d, t1);
        vec3 turn = (smoothN - d) / max(1. - dot(d, smoothN), .05);
        t1 -= dot(smoothN, t1) * turn;
        t2 -= dot(smoothN, t2) * turn;
        return normalize(smoothN - slope.x * t1 - slope.y * t2);
      }

      void main() {
        vec3 d = normalize(vDir);
        vec3 map = texture(uPithRelief, d).rgb;
        vec3 smoothN = normalize(vSmooth);
        vec3 fine = pithNormal(d, smoothN, (map.xy - .5) * ${(2 * SLOPES).toFixed(1)});
        vec3 n = vTurn * fine;
        vec3 v = normalize(cameraPosition - vWorld);

        vec3 albedo = texture(uPithColor, d).rgb;
        vec3 skin = texture(uSkinColor, d).rgb;
        float deep = vDepth + (map.x + map.y - 1.) * .4;
        albedo = mix(albedo * vec3(1., .80, .42), albedo, smoothstep(.12, .42, deep));
        albedo = mix(skin, albedo, smoothstep(.04, .16, deep));

        // The relief bends the light the way it bends the surface
        vec3 sun = vTurn * (vSun.xyz + (fine - smoothN) * length(vSun.xyz));
        vec3 light = softLight(sun) * vSun.w * vec3(1. + .3 * vWarm, 1. - .3 * vWarm, 1. - vWarm);
        // The baked light knows the ball only as a soft gloom around it
        vec3 key = mix(uKeyFog, uKeyNight, uNight) * max(dot(n, uKeyDir), 0.);
        light = max(light - key * (1. - pastTheBall()) * vSun.w * .8, light * .25);
        vec3 color = albedo * light;
        color += gloss(n, v, .8, .035) * .5 * sqrt(vSun.w) * glossShadow(n, v, sun);
        gl_FragColor = vec4(color, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        gl_FragColor.rgb = dither(gl_FragColor.rgb);
      }`,
    // Along a closed tear skin and torn edge touch. The skin wins.
    polygonOffset: true,
    polygonOffsetFactor: 1,
    polygonOffsetUnits: 2,
  });
}

/** The rind as it tears open from the stem and folds out into a flower. */
export class Peel {
  readonly object: THREE.Object3D;
  private inside: THREE.SkinnedMesh;
  private mixer: THREE.AnimationMixer;
  private action: THREE.AnimationAction;
  private moment = { value: new THREE.Vector2() };

  static async load(assets: Assets, lights: LightUniforms, skin: SkinMaps) {
    const [model, poses, color, relief] = await Promise.all([
      assets.model("peel"),
      assets.texture("peel-pose"),
      assets.cube("pith-color", true),
      assets.cube("pith-relief"),
    ]);
    return new Peel(model, lights, skin, { poses, color, relief });
  }

  private constructor(
    { scene, meshes, animations }: Awaited<ReturnType<Assets["model"]>>,
    lights: LightUniforms,
    skin: SkinMaps,
    pith: { poses: THREE.Texture; color: THREE.Texture; relief: THREE.Texture },
  ) {
    const uniforms = {
      ...lights,
      uMoment: this.moment,
      uPoses: { value: pith.poses },
      uSkinColor: { value: skin.color },
      uSkinRelief: { value: skin.relief },
      uPithColor: { value: pith.color },
      uPithRelief: { value: pith.relief },
    };
    this.object = scene;
    this.inside = meshes.Pith as THREE.SkinnedMesh;
    this.inside.material = createInside(uniforms);
    this.inside.geometry.computeVertexNormals();
    meshes.Skin.material = createOutside(uniforms);
    // Its bones carry it far outside of its bounds at rest
    for (const mesh of [this.inside, meshes.Skin]) mesh.frustumCulled = false;
    this.mixer = new THREE.AnimationMixer(scene);
    this.action = this.mixer.clipAction(animations[0]).play();
    this.open(0);
  }

  /** 0 is the closed fruit, 1 lies open. */
  open(amount: number) {
    const t = THREE.MathUtils.clamp(amount, 0, 1);
    this.action.time = t * this.action.getClip().duration;
    this.mixer.update(0);
    this.inside.visible = t > 0;
    const next = Math.max(
      1,
      POSES.findIndex((pose) => pose >= t),
    );
    const from = POSES[next - 1];
    this.moment.value.set(
      Math.min(next - 1 + (t - from) / (POSES[next] - from), POSES.length - 1.001),
      THREE.MathUtils.smoothstep(t, 0, 0.06),
    );
  }

  /** Attaches something, given where it sits on the closed fruit, to the piece with the stem. */
  carry(thing: THREE.Object3D) {
    const { bones, boneInverses } = this.inside.skeleton;
    const keeper = bones.findIndex((bone) => bone.name === KEEPER);
    const holder = new THREE.Group();
    holder.matrixAutoUpdate = false;
    holder.matrix.copy(boneInverses[keeper]);
    holder.add(thing);
    bones[keeper].add(holder);
  }
}
