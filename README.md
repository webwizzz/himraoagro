# Himrao Agro

Website for Himrao Agro, a kinnow farm that sells in bulk. Next.js (App Router), TypeScript, Tailwind CSS, GSAP, Lenis and three.js.

```bash
npm install
npm run dev      # http://localhost:3000
npm run check    # types, lint and formatting
npm run build && npm start
```

Copy `.env.example` to `.env.local` and fill it in before deploying.

## Before launch

Facts nobody has confirmed yet are wrapped in `pending("...")` and show on the site as dashed slots. List them with:

```bash
grep -rn "pending(" src/content
```

Replace each `pending(...)` with a plain string. The director's portrait goes in `public/images`, then set `portrait` in `src/content/about.ts`.

Also check with the farm: the month ranges in `src/content/home.ts` (they describe a typical north Indian kinnow year) and permission to name Mother Dairy.

## Structure

```
src/
  app/                 Routes, metadata, sitemap, robots, contact server action
  content/             All copy and facts. Edit text here, not in components
  components/
    layout/            Header, footer, page transition, canvas, animation loop
    motion/            Reusable text and scroll animation
    sections/          One folder per page
    ui/                Buttons, form fields, pending-fact marker
  stage/               The WebGL scene. Plain three.js, no React
    director.ts        Turns scroll position into a pose for the scene
    engine.ts          Renderer and camera, passes the pose on to the models
    loader.ts          Fetches models before the page gets to them
    fruit/             The kinnow: blossom, fruit, leaves, peel and segments
    scenes/            Pile, juice, orchard and fog
    materials/         Shading that matches the Blender renders
  hooks/  lib/         Shared hooks and helpers, enquiry validation and delivery
blender/               Where the 3D models are made. See blender/README.md
public/models/         The same models, compressed for the web
```

## How the 3D works

One canvas stays mounted behind every page. Each section describes what it wants to see as keyframes and registers them with `useStageTrack`:

```ts
const track: StageKey[] = [
  { vh: 0, to: { open: 0 } }, // section top reaches the viewport top
  { vh: 1, to: { open: 1, rotX: 0.8 } }, // one viewport of scroll later
];
```

The director sorts every key down the page and draws one smooth curve through them, so the scene depends only on scroll position. `src/stage/state.ts` lists everything that can be animated.

The models are made in Blender and their light is measured there with a path tracer, but they are drawn live, so they can turn, open and react. [blender/README.md](blender/README.md) explains how to change or rebuild them.

three.js loads after first paint, and models load one after the other, nearest first. Slow devices get a slightly softer picture instead of dropped frames. Without WebGL the page still works, with a photograph in place of the 3D fruit. With reduced motion on, smooth scrolling, text splitting and idle movement are off.

## Contact form

`src/app/contact/actions.ts` validates on the server and `src/lib/enquiry/deliver.ts` posts JSON to `ENQUIRY_WEBHOOK_URL`. In development with no URL set, enquiries print to the terminal.
