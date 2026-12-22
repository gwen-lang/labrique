import { MODELS, COLORS } from "./models.mjs";
import fs from "node:fs";

const SIZES = [[2, 4], [4, 2], [2, 3], [3, 2], [2, 2], [1, 4], [4, 1], [1, 3], [3, 1], [1, 2], [2, 1], [1, 1]];

export function buildScene(name, maxLayer = Infinity) {
  const { voxels: all, base } = MODELS[name]();
  const voxels = all.filter((v) => v.y <= maxLayer);
  const key = (x, y, z) => `${x},${y},${z}`;
  const map = new Map(voxels.map((v) => [key(v.x, v.y, v.z), v]));
  const used = new Set();
  const bricks = [];
  const layers = [...new Set(voxels.map((v) => v.y))].sort((a, b) => a - b);
  for (const y of layers) {
    const cells = voxels.filter((v) => v.y === y).sort((a, b) => a.z - b.z || a.x - b.x);
    // alternate preferred orientation per layer so seams stagger like a real build
    const order = y % 2 ? SIZES.map(([a, b]) => [b, a]) : SIZES;
    for (const v of cells) {
      if (used.has(key(v.x, y, v.z))) continue;
      for (const [w, d] of order) {
        let ok = true;
        for (let i = 0; i < w && ok; i++) for (let j = 0; j < d && ok; j++) {
          const k = key(v.x + i, y, v.z + j);
          const o = map.get(k);
          if (!o || o.c !== v.c || used.has(k)) ok = false;
        }
        if (!ok) continue;
        for (let i = 0; i < w; i++) for (let j = 0; j < d; j++) used.add(key(v.x + i, y, v.z + j));
        bricks.push({ x: v.x, y, z: v.z, w, d, c: v.c });
        break;
      }
    }
  }
  const studs = voxels.filter((v) => !map.has(key(v.x, v.y + 1, v.z))).map((v) => ({ x: v.x, y: v.y, z: v.z, c: v.c }));
  // baseplate
  const x0 = base.x0 ?? -Math.floor(base.w / 2), z0 = base.z0 ?? -Math.floor(base.d / 2);
  const tiles = new Map();
  base.deco?.((x, z, c) => { if (x >= x0 && x < x0 + base.w && z >= z0 && z < z0 + base.d) tiles.set(`${x},${z}`, { x, z, c }); });
  const occupied0 = new Set(voxels.filter((v) => v.y === 0).map((v) => `${v.x},${v.z}`));
  const baseStuds = [];
  for (let x = x0; x < x0 + base.w; x++) for (let z = z0; z < z0 + base.d; z++) {
    const k = `${x},${z}`;
    if (occupied0.has(k)) continue;
    const t = tiles.get(k);
    if (t && t.c === "sable") continue; // smooth tiles on paths
    baseStuds.push({ x, z, c: t ? t.c : base.color, tile: !!t });
  }
  for (const k of occupied0) tiles.delete(k);
  return { name, colors: COLORS, bricks, studs, base: { x0, z0, w: base.w, d: base.d, c: base.color }, tiles: [...tiles.values()], baseStuds, layers: Math.max(...all.map((v) => v.y)) + 1 };
}

export function partsList(scene) {
  const m = new Map();
  for (const b of scene.bricks) {
    const [a, c] = [Math.min(b.w, b.d), Math.max(b.w, b.d)];
    const k = `brick ${a}x${c}|${b.c}`;
    m.set(k, (m.get(k) ?? 0) + 1);
  }
  for (const t of scene.tiles) { const k = `${t.c === "sable" ? "tile" : "plate"} 1x1|${t.c}`; m.set(k, (m.get(k) ?? 0) + 1); }
  m.set(`baseplate ${scene.base.w}x${scene.base.d}|${scene.base.c}`, 1);
  return [...m.entries()].map(([k, qty]) => { const [part, color] = k.split("|"); return { part, color, qty }; }).sort((a, b) => b.qty - a.qty);
}

if (process.argv[2]) {
  const s = buildScene(process.argv[2], process.argv[3] ? Number(process.argv[3]) : Infinity);
  fs.writeFileSync(process.argv[4] ?? `/tmp/${process.argv[2]}.json`, JSON.stringify(s));
  const p = partsList(s);
  console.log(process.argv[2], "bricks", s.bricks.length, "tiles", s.tiles.length, "layers", s.layers, "total parts", p.reduce((a, b) => a + b.qty, 0));
}
