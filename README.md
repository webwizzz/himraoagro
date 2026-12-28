# Himrao Agro International

The website of Himrao Agro International Pvt. Ltd., a farm business from Sri Ganganagar, Rajasthan, and its brand Colonel's Kinnow. Three pages: Home, About and Contact.

Built with Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS 4 and GSAP.

## Run it

You need Node 20.9 or newer.

```bash
npm install
npm run dev
```

Then open http://localhost:3000.

| Command          | What it does                           |
| ---------------- | -------------------------------------- |
| `npm run dev`    | Development server                     |
| `npm run build`  | Production build                       |
| `npm start`      | Serves the production build            |
| `npm run check`  | Types, lint and formatting, all in one |
| `npm run format` | Formats the code                       |

## Before going live

1. **Fill in the missing facts.** Details the farm has not confirmed show on the site as dashed tags. Each one is a `todo("...")` in the content files. Replace the whole call with plain text.
   - `src/content/site.ts`: phone number, email address, office or farm address
   - `src/content/about.ts`: farm size. The directors' portrait is still missing too: set `portrait` in the same file
2. **Replace the photos.** They are free Unsplash stock photos, not photos of this farm. Save your own over the file of the same name in `src/assets/images`, then update its description in `src/content/images.ts`.
3. **Confirm the Mother Dairy mention** in `src/content/home.ts`. Check that they are happy to be named.
4. **Set the environment variables** below.

## Environment variables

Copy `.env.example` to `.env.local`.

| Name                   | Purpose                                                                  |
| ---------------------- | ------------------------------------------------------------------------ |
| `NEXT_PUBLIC_SITE_URL` | The site's public address, used for the sitemap and share links          |
| `ENQUIRY_WEBHOOK_URL`  | Where contact form enquiries are sent as JSON (n8n, Zapier, Make, a CRM) |

Without `ENQUIRY_WEBHOOK_URL`, enquiries print to the terminal in development. In production the form shows an error instead of losing the enquiry silently.

## Where things are

```
src/
  app/          Routes, metadata, sitemap, robots, global styles
  content/      All text, facts and photo descriptions
  components/
    layout/     Header, footer, smooth scrolling, page transition
    sections/   One file per page section: home, about, contact
    motion/     Reusable animations
    ui/         Buttons, headings, form fields
  hooks/
  lib/          GSAP setup, enquiry validation and delivery
  assets/       Logos and photos
public/
  sequence/     The 60 frames of the turning kinnow, in two sizes
scripts/
  pack-sequence.mjs   Turns rendered PNG frames into public/sequence
```

To change wording, edit `src/content`. No component needs touching.

## Motion

The turning kinnow at the top of the home page is the one big animation. Its frames load after the page itself. Everything else is a light reveal on scroll. Visitors whose device asks for reduced motion get a still version.
