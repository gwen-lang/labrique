import { buildScene, partsList } from "./build.mjs";
import { MODELS, COLORS } from "./models.mjs";
import fs from "node:fs";
const out = {};
const jobs = [];
const steps = { dog: [-1, 2, 5, 8, 11, 14, 17, 22] };
for (const name of Object.keys(MODELS)) {
  const s = buildScene(name);
  fs.writeFileSync(`scenes/${name}.json`, JSON.stringify(s));
  const parts = partsList(s);
  const { voxels } = MODELS[name]();
  const h = Math.max(...voxels.map((v) => v.y)) + 1;
  out[name] = {
    parts: parts.reduce((a, p) => a + p.qty, 0),
    widthCm: Math.round(s.base.w * 0.8), depthCm: Math.round(s.base.d * 0.8), heightCm: Math.round((h * 9.6 + 3.2) / 10),
    colors: [...new Set([...s.bricks.map((b) => b.c), ...s.tiles.map((t) => t.c), s.base.c])].map((c) => ({ id: c, hex: COLORS[c] })),
    partsList: parts.map((p) => ({ ...p, hex: COLORS[p.color] })),
  };
  jobs.push({ scene: `/scenes/${name}.json`, out: `out/${name}.png`, w: 1600, h: 1600, params: name === "eiffel" ? { pitch: "20" } : {} });
  for (const [i, y] of (steps[name] || []).entries()) {
    fs.writeFileSync(`scenes/${name}-step${i + 1}.json`, JSON.stringify(buildScene(name, y)));
    jobs.push({ scene: `/scenes/${name}-step${i + 1}.json`, out: `out/${name}-step${i + 1}.png`, w: 700, h: 700, params: { fit: `/scenes/${name}.json` } });
  }
  if (steps[name]) out[name].steps = steps[name].length;
  // front elevation (x–y) for the plan view: nearest voxel per (x, y)
  const front = new Map();
  for (const v of voxels) { const k = `${v.x},${v.y}`; const c = front.get(k); if (!c || v.z > c.z) front.set(k, v); }
  out[name].elevation = [...front.values()].map((v) => [v.x, v.y]);
}
fs.writeFileSync("out/models.json", JSON.stringify(out, null, 1));
fs.writeFileSync("out/jobs.json", JSON.stringify(jobs));
console.log(Object.entries(out).map(([k, v]) => `${k}: ${v.parts} parts ${v.widthCm}x${v.depthCm}x${v.heightCm}cm ${v.colors.length} colours`).join("\n"));
