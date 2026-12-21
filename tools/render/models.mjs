// Voxel models for La Brique mock-ups. x → right, z → toward viewer, y ↑ (in bricks).
export const COLORS = {
  craie: "#f1ede2", blanc: "#f8f7f3", brique: "#c8462d", outremer: "#2b37e8", tenon: "#f7c033",
  herbe: "#5c9a52", herbefonce: "#3e7a45", feuille: "#4f8f43", ciel: "#8cc4e8", ardoise: "#3a4157",
  caramel: "#c98846", brun: "#6b4a33", bronze: "#7b5a42", bronzeclair: "#946f52", sable: "#d8c296",
  rose: "#e5869f", noir: "#1d2030", gris: "#9c9b95", grisclair: "#c9c8c1", terre: "#8a6446",
};

class Grid {
  constructor() { this.m = new Map(); }
  set(x, y, z, c) { this.m.set(`${x},${y},${z}`, { x, y, z, c }); }
  del(x, y, z) { this.m.delete(`${x},${y},${z}`); }
  get(x, y, z) { return this.m.get(`${x},${y},${z}`); }
  box(x0, y0, z0, x1, y1, z1, c) { for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) this.set(x, y, z, c); }
  list() { return [...this.m.values()]; }
}

// ── Eiffel Tower ───────────────────────────────────────────────
export function eiffel() {
  const g = new Grid();
  const H = 46;
  const half = (y) => {
    // flared base narrowing to a needle
    const t = y / H;
    return Math.max(0.6, 9.2 * Math.pow(1 - t, 2.2) + 1.1);
  };
  for (let y = 0; y < H; y++) {
    const s = half(y);
    const r = Math.round(s);
    const legW = y < 13 ? 2.6 : 99;
    for (let x = -r; x <= r; x++) for (let z = -r; z <= r; z++) {
      const ax = Math.abs(x), az = Math.abs(z);
      const edge = Math.max(ax, az) === r || (Math.max(ax, az) >= r - 1 && y < 20);
      if (y < 13) {
        // four legs at the corners
        if (ax >= r - legW && az >= r - legW && edge) g.set(x, y, z, "bronze");
        else if (ax >= r - legW && az >= r - legW && ax + az >= 2 * r - legW) g.set(x, y, z, "bronze");
      } else if (edge) {
        // lattice: open panels in the middle of each face on alternate layers
        const mid = Math.min(ax, az);
        const open = r >= 2 && mid < r - 1 && (y + mid) % 2 === 0 && y % 4 !== 1;
        if (!open) g.set(x, y, z, y % 4 === 1 ? "bronzeclair" : "bronze");
      }
    }
    // arches between legs at the first level
    if (y >= 9 && y <= 10) {
      const rr = Math.round(half(y));
      for (let k = -rr; k <= rr; k++) {
        const arch = y === 10 || Math.abs(k) >= rr - 3;
        if (!arch) continue;
        for (const [x, z] of [[k, -rr], [k, rr], [-rr, k], [rr, k]]) g.set(x, y, z, "bronze");
      }
    }
  }
  // platforms
  for (const [y, grow] of [[11, 1], [12, 1], [24, 1], [36, 0]]) {
    const r = Math.round(half(y)) + grow;
    for (let x = -r; x <= r; x++) for (let z = -r; z <= r; z++) if (Math.max(Math.abs(x), Math.abs(z)) >= r - 1) g.set(x, y, z, y === 12 || y === 24 ? "bronzeclair" : "bronze");
  }
  // antenna
  for (let y = H; y < H + 4; y++) g.set(0, y, 0, y === H + 3 ? "tenon" : "grisclair");
  return { voxels: g.list(), base: { w: 26, d: 26, color: "herbe", deco: eiffelBase } };
}
function eiffelBase(set) {
  // Champ-de-Mars: sand paths in a cross, flower beds
  for (let i = -13; i < 13; i++) for (const k of [-1, 0]) { set(i, k, "sable"); set(k, i, "sable"); }
  for (const [x, z] of [[-11, -11], [9, -11], [-11, 9], [9, 9]]) {
    for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) set(x + a, z + b, (a + b) % 2 ? "rose" : "herbefonce");
  }
}

// ── House with garden ──────────────────────────────────────────
export function house() {
  const g = new Grid();
  const X0 = -3, X1 = 8, Z0 = -7, Z1 = 1; // house footprint
  // walls (craie), 7 bricks tall
  for (let y = 0; y < 7; y++) for (let x = X0; x <= X1; x++) for (let z = Z0; z <= Z1; z++) {
    const edge = x === X0 || x === X1 || z === Z0 || z === Z1;
    if (!edge) continue;
    let c = "craie";
    if (y === 0) c = "gris";
    g.set(x, y, z, c);
  }
  // door (front z = Z1)
  for (let y = 1; y <= 4; y++) for (const x of [2, 3]) g.set(x, y, Z1, "outremer");
  g.set(2, 3, Z1 + 1, "tenon"); // knob/lamp
  g.box(1, 5, Z1, 4, 5, Z1, "craie");
  // windows with shutters on front
  for (const wx of [-1, 6]) {
    for (let y = 2; y <= 4; y++) { g.set(wx, y, Z1, "ciel"); g.set(wx + 1 > X1 ? wx : wx + 1, y, Z1, "ciel"); }
    for (let y = 2; y <= 4; y++) { g.set(wx - 1, y, Z1 + 1, "outremer"); g.set(wx + 2, y, Z1 + 1, "outremer"); }
    g.box(wx - 1, 1, Z1 + 1, wx + 2, 1, Z1 + 1, "brique"); // flower box
    g.set(wx, 2, Z1 + 1, "rose"); g.set(wx + 1, 2, Z1 + 1, "tenon");
  }
  // side windows (x = X1)
  for (const wz of [-5, -2]) for (let y = 2; y <= 4; y++) { g.set(X1, y, wz, "ciel"); g.set(X1, y, wz + 1, "ciel"); g.set(X1 + 1, y, wz - 1, "outremer"); g.set(X1 + 1, y, wz + 2, "outremer"); }
  // gable roof along x: steps inward in z
  for (let k = 0; k < 6; k++) {
    const y = 7 + k;
    const z0 = Z0 - 1 + k, z1 = Z1 + 1 - k;
    if (z0 > z1) break;
    for (let x = X0 - 1; x <= X1 + 1; x++) for (let z = z0; z <= z1; z++) {
      const outer = z === z0 || z === z1 || x === X0 - 1 || x === X1 + 1;
      if (outer || k === 5 || z0 + 1 >= z1) g.set(x, y, z, "ardoise");
    }
    // gable ends in wall colour
    for (let z = z0 + 1; z <= z1 - 1; z++) { g.set(X0, y, z, "craie"); g.set(X1, y, z, "craie"); }
  }
  // chimney
  g.box(6, 9, -5, 7, 13, -4, "brique");
  // garden: fence, path, trees, flowers
  const fence = (x, z) => { g.set(x, 0, z, "blanc"); if ((x + z) % 2 === 0) g.set(x, 1, z, "blanc"); };
  for (let x = -12; x <= 13; x++) if (x < 1 || x > 4) fence(x, 11);
  for (let z = -12; z <= 11; z++) { fence(-12, z); fence(13, z); }
  // trees
  const tree = (tx, tz, h) => {
    for (let y = 0; y < h; y++) g.set(tx, y, tz, "brun");
    const cy = h + 2;
    for (let x = -3; x <= 3; x++) for (let y = -2; y <= 3; y++) for (let z = -3; z <= 3; z++) {
      const d = (x * x) / 9 + (y * y) / 7 + (z * z) / 9;
      if (d <= 1.05) g.set(tx + x, cy + y, tz + z, (x + 2 * y + z) % 5 === 0 ? "feuille" : "herbefonce");
    }
  };
  tree(-8, -6, 4); tree(10, 6, 3);
  // flower beds along the front
  for (let x = -10; x <= -4; x++) g.set(x, 0, 5, x % 2 ? "rose" : "tenon");
  for (let x = 6; x <= 7; x++) for (let z = 4; z <= 8; z++) if ((x + z) % 2) g.set(x, 0, z, "brique");
  // a round bush by the door and a bench
  for (const [x, z] of [[-2, 3], [-1, 3], [-2, 4], [-1, 4]]) { g.set(x, 0, z, "herbefonce"); g.set(x, 1, z, "feuille"); }
  g.set(-1, 2, 3, "rose");
  return { voxels: g.list(), base: { w: 28, d: 26, x0: -13, z0: -13, color: "herbe", deco: (set) => {
    for (let z = Z1 + 1; z <= 12; z++) for (const x of [2, 3]) set(x, z, "sable");
    for (let x = -12; x <= 13; x++) for (let z = -12; z <= 11; z++) if ((x * 7 + z * 13) % 23 === 0) set(x, z, "herbefonce");
  } } };
}

// ── Sitting dog ────────────────────────────────────────────────
export function dog() {
  const g = new Grid();
  const S = 1; // scale factor of the implicit model
  const ell = (cx, cy, cz, rx, ry, rz) => (x, y, z) => ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 + ((z - cz) / rz) ** 2 <= 1;
  const parts = [
    ["haunch", ell(0, 4, -3, 5, 4.5, 5), "caramel"],
    ["body", ell(0, 8, 0, 4, 6.5, 4), "caramel"],
    ["chest", ell(0, 8, 2.4, 3, 5, 2.4), "blanc"],
    ["head", ell(0, 16, 1.5, 4, 3.8, 4), "caramel"],
    ["snout", ell(0, 14.5, 5.2, 2.2, 1.8, 2.4), "blanc"],
    ["legL", ell(-2, 2.5, 3, 1.4, 3.5, 1.4), "caramel"],
    ["legR", ell(2, 2.5, 3, 1.4, 3.5, 1.4), "caramel"],
    ["pawL", ell(-2, 0.4, 4, 1.4, 0.9, 1.8), "blanc"],
    ["pawR", ell(2, 0.4, 4, 1.4, 0.9, 1.8), "blanc"],
    ["footL", ell(-4, 0.5, -1, 1.6, 1, 2.6), "blanc"],
    ["footR", ell(4, 0.5, -1, 1.6, 1, 2.6), "blanc"],
  ];
  for (let x = -7; x <= 7; x++) for (let y = 0; y <= 22; y++) for (let z = -9; z <= 9; z++) {
    let col = null;
    for (const [, f, c] of parts) if (f(x, y, z)) col = c;
    if (col) g.set(x, y, z, col);
  }
  // ears (floppy triangles)
  for (const sx of [-1, 1]) for (let k = 0; k < 4; k++) for (let w = 0; w <= 3 - k; w++) g.set(sx * (4 + (k > 1 ? 1 : 0)), 18 - k, 0 + w, "brun");
  for (const sx of [-1, 1]) { g.set(sx * 3, 19, 0, "brun"); g.set(sx * 3, 19, 1, "brun"); }
  // bandana
  for (let x = -4; x <= 4; x++) for (let z = -3; z <= 4; z++) {
    const v = g.get(x, 12, z); if (v) v.c = "outremer";
  }
  for (const [x, y, z] of [[0, 11, 4], [-1, 11, 4], [1, 11, 4], [0, 10, 4]]) g.set(x, y, z, "outremer");
  // face: eyes, nose
  for (const sx of [-2, 2]) { g.set(sx, 17, 5, "noir"); }
  g.set(0, 15, 7, "noir"); g.set(0, 16, 7, "noir");
  for (const x of [-1, 1]) g.set(x, 15, 7, "blanc");
  g.set(0, 13, 6, "brique"); // tongue
  // tail
  for (const [x, y, z] of [[0, 3, -8], [0, 4, -9], [0, 5, -9], [0, 6, -9], [0, 7, -8]]) g.set(x, y, z, "caramel");
  g.set(0, 8, -8, "blanc");
  // ball
  g.box(5, 0, 5, 6, 1, 6, "tenon");
  return { voxels: g.list(), base: { w: 18, d: 22, x0: -9, z0: -11, color: "herbe", deco: (set) => {
    for (let x = -9; x < 9; x++) for (let z = -11; z < 11; z++) if ((x * 5 + z * 11) % 17 === 0) set(x, z, "herbefonce");
  } } };
}

export const MODELS = { eiffel, house, dog };
