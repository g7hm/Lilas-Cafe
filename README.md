# Lilas Café

A responsive café and pâtisserie website built around a pastel editorial design and an interactive Three.js hero scene.

**Designed and built by Goutham ([@g7hm](https://github.com/g7hm)).**

**Live site: [lilas-cafe.vercel.app](https://lilas-cafe.vercel.app/)**

![Full-page screenshot of the Lilas Café website](docs/full-page.webp)

## Design and experience

The visual direction pairs warm ivory, pistachio and blush-pink surfaces with deep-plum text, oversized Instrument Serif headlines and Manrope supporting type. The page is arranged like a café lifestyle feature: an immersive hero, story, menu, specials, philosophy, space gallery, journal and visit details.

GSAP and ScrollTrigger animate the hero entrance, section reveals and restrained scroll parallax. Layouts adapt for smaller screens, and motion-sensitive visitors get a reduced-motion experience.

## 3D implementation

The hero's transparent WebGL canvas is rendered with Three.js. Its centerpiece combines the heart-shaped cake, cherry, raspberry and rose GLB models in a studio-lit scene:

- `GLTFLoader` and the Meshopt decoder load optimized models from `public/models/`.
- `src/lib/pastry/scene.ts` assembles the scene, camera, lights, shadows, model placement and animation.
- `src/lib/pastry/materials.ts` applies the café's pastel food materials and procedural surface maps.
- The Poly Haven HDR environment in `public/hdr/` provides reflections; a generated softbox environment is used when the HDR cannot load.
- Pointer movement and page scroll gently influence the scene. The renderer pauses when the hero leaves view and is disposed when the component unmounts.
- `scripts/inline-build.mjs` supports the production build's local `file://` model loading.

## Run locally

Requirements are listed in [`requirements.txt`](requirements.txt). Then:

```bash
git clone https://github.com/g7hm/Lilas-Cafe.git
cd Lilas-Cafe
npm ci
npm run dev
```

Open the local URL printed by Vite. To create and preview a production build:

```bash
npm run build
npm run preview
```

JavaScript dependencies and exact resolved versions are maintained in `package.json` and `package-lock.json`; `requirements.txt` documents system prerequisites and is not a Python package list.

## Project notes

- `DESIGN.MD` describes the visual direction and design system.
- `CREDITS.md` lists photography, typeface, 3D model and environment sources and licenses.
- `src/components/` contains the page sections; `src/lib/pastry/` contains the Three.js scene implementation.
