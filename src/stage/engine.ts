import * as THREE from "three";
import { clamp, damp, lerp, smoothstep } from "@/lib/math";
import { Assets } from "./assets";
import { director } from "./director";
import { Blossom } from "./fruit/blossom";
import { Kinnow, type FruitParts } from "./fruit/kinnow";
import { Peel } from "./fruit/peel";
import { Segments } from "./fruit/segments";
import { Lighting } from "./lighting";
import { Loader } from "./loader";
import { Fog } from "./scenes/fog";
import { Juice } from "./scenes/juice";
import { Orchard } from "./scenes/orchard";
import { Pile } from "./scenes/pile";

const FOV = 28;
const DISTANCE = 12;

/** Seconds per frame above which the screen is clearly falling behind */
const LATE = 1 / 42;

/** Makes something once and shares it. A failed try is forgotten. */
function once<T>(make: () => Promise<T>) {
  let made: Promise<T> | undefined;
  return () =>
    (made ??= make().catch((error: unknown) => {
      made = undefined;
      throw error;
    }));
}

/**
 * Owns the single WebGL canvas that sits behind every page.
 * It has no loop of its own: call `frame()` after the director has updated.
 */
export class Engine {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 80);
  private lighting: Lighting;
  private assets: Assets;
  private loader: Loader;

  private half = new THREE.Vector2(1, 1);
  private unit = 1;
  private aspect = 1;
  private page = new THREE.Color();
  private pointer = new THREE.Vector2(9, 9);
  private look = new THREE.Vector2();
  private time = 0;
  private blank = false;
  private running = false;
  /** Pixels the horizon is lowered by */
  private lowered = 0;
  private ratio: number;
  private late = 0;

  private kinnow?: Kinnow;
  private pile?: Pile;
  private juice?: Juice;
  private orchard?: Orchard;
  private fog = new Fog();
  /** How far models have eased in since they arrived, 0 to 1 */
  private shown = { kinnow: 1, orchard: 0, juice: 0 };
  private high: boolean;
  private calm: boolean;

  constructor(
    private canvas: HTMLCanvasElement,
    options: { detail: "high" | "low"; reducedMotion: boolean },
  ) {
    this.high = options.detail === "high";
    this.calm = options.reducedMotion;
    this.renderer = new THREE.WebGLRenderer({
      canvas,
      alpha: true,
      antialias: true,
      powerPreference: "high-performance",
    });
    this.renderer.toneMapping = THREE.NeutralToneMapping;
    this.ratio = Math.min(window.devicePixelRatio, this.high ? 1.75 : 1.5);
    this.camera.position.z = DISTANCE;
    this.lighting = new Lighting(this.renderer);
    this.assets = new Assets(
      this.high ? "lg" : "sm",
      Math.min(8, this.renderer.capabilities.getMaxAnisotropy()),
    );
    this.scene.add(this.fog.mesh);
    this.loader = new Loader(this.renderer, this.scene, this.camera, [
      { shownIn: (s) => s.scale > 0, load: this.loadKinnow },
      {
        shownIn: (s) => s.scale > 0 && s.bloom > 0 && s.grow < 0.5,
        load: this.loadFlower,
      },
      { shownIn: (s) => s.scale > 0 && s.open > 0, load: this.loadInside },
      { shownIn: (s) => s.pile > 0, load: this.loadPile },
      { shownIn: (s) => s.flood > 0 && s.flood < 2, load: this.loadJuice },
      { shownIn: (s) => s.orchard > 0, load: this.loadOrchard },
    ]);
    this.resize();
  }

  /** Resolves once everything in view can be drawn. The rest follows on its own. */
  start() {
    return this.loader.start();
  }

  private fruitParts = once(async (): Promise<FruitParts> => {
    const { assets } = this;
    const [fruit, twig, color, relief, turn, green] = await Promise.all([
      assets.geometries("fruit"),
      assets.geometries("twig"),
      assets.cube("rind-color", true),
      assets.cube("rind-relief"),
      assets.cube("turn-relief"),
      assets.baked("twig"),
    ]);
    return {
      fruit,
      twig,
      skin: { color, relief, turn },
      green: { ...green, roughness: 0.34 },
    };
  });

  private wholeFruit = once(
    async () => new Kinnow(this.lighting.uniforms, await this.fruitParts()),
  );

  private loadKinnow = async () => {
    const kinnow = await this.wholeFruit();
    return {
      object: kinnow.group,
      place: () => {
        this.kinnow = kinnow;
        if (this.running) this.shown.kinnow = 0;
        this.scene.add(kinnow.group);
      },
    };
  };

  private loadFlower = async () => {
    const [kinnow, flower] = await Promise.all([
      this.wholeFruit(),
      Blossom.load(this.assets, this.lighting.uniforms),
    ]);
    // In full bloom, so that the first draw already has every part of it
    flower.update(1, 0);
    return { object: flower.object, place: () => kinnow.addFlower(flower) };
  };

  private loadInside = async () => {
    const { assets } = this;
    const { uniforms } = this.lighting;
    const [kinnow, { skin }] = await Promise.all([this.wholeFruit(), this.fruitParts()]);
    const [peel, segments] = await Promise.all([
      Peel.load(assets, uniforms, skin),
      Segments.load(assets, uniforms),
    ]);
    // Half open, so that the first draw already has every side of it
    peel.open(0.5);
    const object = new THREE.Group().add(peel.object, segments.object);
    return { object, place: () => kinnow.addInside(peel, segments) };
  };

  private loadPile = async () => {
    const parts = await this.fruitParts();
    const pile = new Pile(this.lighting, parts, this.high ? 120 : 56);
    return {
      object: pile.group,
      place: () => {
        this.pile = pile;
        this.scene.add(pile.group);
      },
    };
  };

  private loadJuice = async () => {
    const juice = await Juice.load(this.assets, this.lighting.uniforms);
    juice.resize(this.camera);
    return {
      object: juice.group,
      place: () => {
        this.juice = juice;
        juice.resize(this.camera);
        this.scene.add(juice.group);
      },
    };
  };

  private loadOrchard = async () => {
    const orchard = await Orchard.load(this.assets, this.high ? "high" : "low");
    return {
      object: orchard.group,
      place: () => {
        this.orchard = orchard;
        this.scene.add(orchard.group);
      },
    };
  };

  resize = () => {
    const w = this.canvas.clientWidth;
    const h = this.canvas.clientHeight;
    if (!w || !h) return;
    this.renderer.setPixelRatio(this.ratio);
    this.renderer.setSize(w, h, false);
    this.aspect = w / h;
    this.camera.aspect = this.aspect;
    this.camera.updateProjectionMatrix();
    this.half.y = Math.tan(THREE.MathUtils.degToRad(FOV / 2)) * DISTANCE;
    this.half.x = this.half.y * this.aspect;
    this.unit = Math.min(this.half.x, this.half.y) / 3;
    this.juice?.resize(this.camera);
    this.lowered = 0;
    this.camera.clearViewOffset();
    this.blank = false;
  };

  setPointer = (clientX: number, clientY: number) => {
    this.pointer.set(
      (clientX / this.canvas.clientWidth) * 2 - 1,
      1 - (clientY / this.canvas.clientHeight) * 2,
    );
  };

  clearPointer = () => {
    this.pointer.set(9, 9);
  };

  /**
   * In the orchard the lens shifts, so a low horizon leaves open sky for the
   * text, and the view drifts a little after the cursor.
   */
  private aim(orchard: number) {
    const { clientWidth: w, clientHeight: h } = this.canvas;
    const lowered = Math.round(h * 0.24 * smoothstep(orchard));
    if (lowered !== this.lowered) {
      this.lowered = lowered;
      if (lowered) this.camera.setViewOffset(w, h, 0, -lowered, w, h);
      else this.camera.clearViewOffset();
    }
    this.camera.position.x = this.look.x * 0.25 * orchard;
    this.camera.position.y = this.look.y * 0.1 * orchard;
  }

  /** Gives up some sharpness when a device cannot keep pace. */
  private pace(dt: number) {
    this.late = dt > LATE ? this.late + 1 : Math.max(0, this.late - 0.5);
    if (this.late < 24 || this.ratio <= 1) return;
    this.late = 0;
    this.ratio = Math.max(1, this.ratio * 0.8);
    this.resize();
  }

  /** Late models rise out of the fog or the ground, they never pop up. */
  private welcome(dt: number) {
    const { shown } = this;
    const step = this.calm ? 1 : dt;
    if (this.kinnow) shown.kinnow = Math.min(1, shown.kinnow + step / 0.9);
    if (this.orchard) shown.orchard = Math.min(1, shown.orchard + step / 2.2);
    if (this.juice) shown.juice = Math.min(1, shown.juice + step / 0.8);
  }

  frame(dt: number) {
    const { live, bg, intro } = director;
    this.running = true;
    this.loader.update();
    this.pace(dt);
    this.welcome(dt);
    if (!this.calm) this.time += dt;

    // Fruit rises like the sun: up from below the fold, fog thinning as it goes
    const rise = smoothstep(intro.value);
    const { shown } = this;
    const state = {
      ...live,
      scale: live.scale * smoothstep(shown.kinnow),
      orchard: live.orchard * smoothstep(shown.orchard),
      flood: live.flood > 1 ? live.flood : live.flood * smoothstep(shown.juice),
      y: lerp(live.y - 1.7, live.y, rise),
      rotX: live.rotX + (1 - rise) * 1.4,
      fog: Math.max(live.fog, live.fog + (1 - rise) * 0.7),
    };

    const over = Math.abs(this.pointer.x) <= 1;
    const f = damp(4, dt);
    this.look.x = lerp(this.look.x, over && !this.calm ? this.pointer.x : 0, f);
    this.look.y = lerp(this.look.y, over && !this.calm ? this.pointer.y : 0, f);
    state.rotY += this.look.x * 0.35 + director.turns * Math.PI * 2;
    state.rotX -= this.look.y * 0.2;

    this.page.setRGB(bg[0] / 255, bg[1] / 255, bg[2] / 255, THREE.SRGBColorSpace);
    const { r, g, b } = this.page;
    const brightness = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    this.lighting.setMood(1 - smoothstep(clamp((brightness - 0.03) / 0.27)));

    const { unit, half, time } = this;
    this.aim(state.orchard);
    this.orchard?.update({
      amount: state.orchard,
      walk: state.walk,
      time,
      page: this.page,
    });
    this.kinnow?.update(state, { unit, half, time }, dt);
    this.pile?.update(state.pile, half, this.pointer, dt);
    this.juice?.update(
      state.flood,
      this.kinnow?.standing ?? NOTHING,
      this.pointer,
      time,
      dt,
    );
    this.fog.update(
      state.fog,
      this.page,
      { x: state.x, y: state.y, radius: (state.scale * unit) / (half.y * 2) },
      this.pointer,
      this.aspect,
      time,
      dt,
    );

    const empty = ![
      this.orchard?.group,
      this.kinnow?.group,
      this.pile?.group,
      this.juice?.group,
      this.fog.mesh,
    ].some((part) => part?.visible);
    if (empty && this.blank) return;
    this.renderer.render(this.scene, this.camera);
    this.blank = empty;
  }

  dispose() {
    this.loader.stop();
    this.scene.traverse((o) => {
      if (o instanceof THREE.Mesh) {
        o.geometry.dispose();
        for (const m of [o.material].flat()) m.dispose();
      }
    });
    this.lighting.dispose();
    this.renderer.dispose();
  }
}

const NOTHING = { balls: [], color: new THREE.Color() };
