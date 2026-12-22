# Model mock-up renderer

Renders the brick models shown on the site (`public/models/*.webp`) with real brick geometry:
greedy-merged bricks (1×1 to 2×4), studs, a studded baseplate, plastic material, soft shadows.

1. `npm install` here (three.js), then `node serve.mjs &` (serves this folder on :8765).
2. `mkdir -p scenes out && node gen.mjs` builds each model, its parts list and `out/models.json`.
3. `node shoot.cjs "$(cat out/jobs.json)"` renders PNGs with Playwright + headless Chromium (SwiftShader WebGL).
4. Crop and convert to WebP, then regenerate `src/data/models.ts` from `out/models.json`.

Add a model by writing a function in `models.mjs` that fills a voxel grid (x right, z toward viewer, y up, in bricks).
