// Isometric brick-built models, rendered as static SVG on the server.
// Each voxel is one 1×1 brick; bricks rise in layer by layer.
// "blueprint" mode draws the same model as a flat front elevation
// (the "plan" that becomes the brick), in ultramarine lines.

type Tone = readonly [top: string, right: string, left: string];

export const modelPalette = {
  brique: ["#e06a4f", "#d2553a", "#ad4129"],
  outremer: ["#4752f0", "#2b37e8", "#1f28b8"],
  tenon: ["#ffd466", "#ffc83d", "#e0a920"],
  sauge: ["#97c2a5", "#7fae8f", "#668f74"],
  ciel: ["#a9d4f0", "#8cc4e8", "#6ca7cf"],
  craie: ["#fbf9f2", "#f1ede0", "#dcd6c4"],
  nuit: ["#3a4066", "#262c4f", "#171c3b"],
  caramel: ["#d99a5e", "#c8874a", "#a86c35"],
  pierre: ["#b9b8b1", "#a3a29a", "#86857e"],
} as const satisfies Record<string, Tone>;

type Color = keyof typeof modelPalette;
type Voxel = { x: number; y: number; z: number; c: Color };

export type ModelName = "cottage" | "lighthouse" | "dog" | "boat";

function builder() {
  const v: Voxel[] = [];
  const add = (x: number, y: number, z: number, c: Color) => v.push({ x, y, z, c });
  return { v, add };
}

function cottage(): Voxel[] {
  const { v, add } = builder();
  for (let x = 0; x < 9; x++) for (let y = 0; y < 7; y++) add(x, y, 0, "sauge");
  for (let z = 1; z <= 4; z++)
    for (let x = 1; x <= 6; x++)
      for (let y = 1; y <= 4; y++) {
        const edge = x === 1 || x === 6 || y === 1 || y === 4;
        if (!edge) continue;
        let c: Color = "brique";
        if (y === 4 && x === 2 && z <= 2) c = "outremer";
        if (y === 4 && (x === 4 || x === 5) && (z === 2 || z === 3)) c = "ciel";
        if (x === 6 && (y === 2 || y === 3) && (z === 2 || z === 3)) c = "ciel";
        add(x, y, z, c);
      }
  for (let x = 1; x <= 6; x++) for (let y = 1; y <= 4; y++) add(x, y, 5, "nuit");
  for (let x = 1; x <= 6; x++) for (let y = 2; y <= 3; y++) add(x, y, 6, "nuit");
  add(5, 2, 7, "craie");
  add(8, 5, 1, "caramel");
  add(8, 5, 2, "caramel");
  for (let x = 7; x <= 8; x++) for (let y = 4; y <= 5; y++) add(x, y, 3, "sauge");
  add(8, 5, 4, "sauge");
  add(3, 5, 1, "tenon");
  add(4, 6, 1, "tenon");
  return v;
}

function lighthouse(): Voxel[] {
  const { v, add } = builder();
  for (let x = 0; x < 8; x++) for (let y = 0; y < 8; y++) add(x, y, 0, x + y < 5 || x > 5 ? "ciel" : "pierre");
  for (let x = 2; x <= 5; x++) for (let y = 2; y <= 5; y++) add(x, y, 1, "pierre");
  for (let z = 2; z <= 9; z++)
    for (let x = 3; x <= 4; x++)
      for (let y = 3; y <= 4; y++) add(x, y, z, Math.floor((z - 2) / 2) % 2 === 0 ? "craie" : "brique");
  for (let x = 2; x <= 5; x++) for (let y = 2; y <= 5; y++) {
    if (x === 2 || x === 5 || y === 2 || y === 5) add(x, y, 10, "nuit");
  }
  for (let x = 3; x <= 4; x++) for (let y = 3; y <= 4; y++) add(x, y, 10, "tenon");
  for (let x = 3; x <= 4; x++) for (let y = 3; y <= 4; y++) add(x, y, 11, "tenon");
  add(3, 3, 12, "outremer");
  add(4, 3, 12, "outremer");
  add(3, 4, 12, "outremer");
  add(4, 4, 12, "outremer");
  add(6, 6, 1, "sauge");
  add(6, 5, 1, "sauge");
  return v;
}

function dog(): Voxel[] {
  const { v, add } = builder();
  // Side profile (x → right, z ↑), extruded two bricks deep.
  const rows = [
    ".....E...",
    "....HHH..",
    "....HHHHN",
    "T...KKH..",
    "TBBBBBB..",
    ".BBBBBB..",
    ".L.L.LL..",
  ];
  for (let x = 0; x < 10; x++) for (let y = 0; y < 5; y++) add(x, y, 0, "sauge");
  rows.forEach((row, i) => {
    const z = rows.length - i;
    [...row].forEach((ch, x) => {
      if (ch === ".") return;
      const c: Color =
        ch === "N" ? "nuit" : ch === "K" ? "outremer" : "caramel";
      const ys = ch === "T" || ch === "E" ? [2] : ch === "L" ? [1, 3] : [1, 2, 3];
      ys.forEach((y) => add(x, y, z, c));
    });
  });
  // eye, on the visible side of the head
  v.forEach((p) => {
    if (p.x === 6 && p.y === 3 && p.z === 6) p.c = "nuit";
  });
  add(0, 4, 1, "tenon"); // a ball
  return v.filter(
    (p, i, all) => all.findIndex((q) => q.x === p.x && q.y === p.y && q.z === p.z) === i,
  );
}

function boat(): Voxel[] {
  const { v, add } = builder();
  for (let x = 0; x < 11; x++) for (let y = 0; y < 6; y++) add(x, y, 0, "ciel");
  for (let x = 2; x <= 9; x++) for (let y = 1; y <= 4; y++) {
    const edge = x === 2 || x === 9 || y === 1 || y === 4;
    if (x === 2 && (y === 1 || y === 4)) continue;
    add(x, y, 1, "outremer");
    if (edge) add(x, y, 2, x === 9 || x === 2 ? "craie" : "outremer");
  }
  for (let x = 3; x <= 8; x++) for (let y = 2; y <= 3; y++) add(x, y, 2, "caramel");
  for (let x = 5; x <= 7; x++) for (let y = 2; y <= 3; y++) {
    add(x, y, 3, "craie");
    add(x, y, 4, x === 7 ? "ciel" : "craie");
  }
  for (let x = 5; x <= 7; x++) for (let y = 2; y <= 3; y++) add(x, y, 5, "brique");
  for (let z = 3; z <= 8; z++) add(4, 2, z, "nuit");
  add(4, 2, 9, "tenon");
  add(8, 3, 3, "tenon");
  return v;
}

const builders: Record<ModelName, () => Voxel[]> = { cottage, lighthouse, dog, boat };

export function modelStats(name: ModelName) {
  const v = builders[name]();
  const colors = new Set(v.map((p) => p.c));
  const w = Math.max(...v.map((p) => p.x)) + 1;
  const d = Math.max(...v.map((p) => p.y)) + 1;
  const h = Math.max(...v.map((p) => p.z)) + 1;
  // One voxel ≈ one 1×1 brick (8 mm wide, 9.6 mm tall).
  return {
    parts: v.length,
    colors: [...colors],
    width: Math.round(w * 0.8),
    depth: Math.round(d * 0.8),
    height: Math.round(h * 0.96),
  };
}

export function modelParts(name: ModelName) {
  const v = builders[name]();
  const counts = new Map<Color, number>();
  for (const p of v) counts.set(p.c, (counts.get(p.c) ?? 0) + 1);
  return {
    layers: Math.max(...v.map((p) => p.z)) + 1,
    parts: [...counts.entries()]
      .map(([color, qty]) => ({ color, qty, hex: modelPalette[color][1] }))
      .sort((a, b) => b.qty - a.qty),
  };
}

const A = 17;
const B = 10;
const H = 20;

export default function BrickModel({
  model = "cottage",
  className,
  label,
  animate = true,
  upTo,
}: {
  model?: ModelName;
  className?: string;
  label?: string;
  animate?: boolean;
  /** Only draw layers 0..upTo (for building steps). The frame stays the full model's. */
  upTo?: number;
}) {
  const all = builders[model]();
  const voxels = upTo === undefined ? all : all.filter((p) => p.z <= upTo);
  const occupied = new Set(voxels.map((p) => `${p.x},${p.y},${p.z}`));
  const maxY = Math.max(...all.map((p) => p.y)) + 1;
  const maxZ = Math.max(...all.map((p) => p.z)) + 1;
  const ox = maxY * A + 10;
  const oy = maxZ * H + 20;
  const P = (x: number, y: number, z: number) =>
    `${ox + (x - y) * A},${oy + (x + y) * B - z * H}`;
  const sorted = [...voxels].sort((a, b) => a.z - b.z || a.x + a.y - (b.x + b.y));
  // Tight frame around the full model (studs included), so it fills its box.
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (const p of all)
    for (const [dx, dy, dz] of [[0, 0, 1], [1, 0, 1], [0, 1, 1], [1, 1, 0], [1, 0, 0], [0, 1, 0]]) {
      const sx = ox + (p.x + dx - (p.y + dy)) * A;
      const sy = oy + (p.x + dx + p.y + dy) * B - (p.z + dz) * H;
      x0 = Math.min(x0, sx); x1 = Math.max(x1, sx); y0 = Math.min(y0, sy); y1 = Math.max(y1, sy);
    }
  const pad = 6;

  return (
    <svg
      viewBox={`${x0 - pad} ${y0 - pad - 8} ${x1 - x0 + pad * 2} ${y1 - y0 + pad * 2 + 8}`}
      className={className}
      role="img"
      aria-label={label ?? model}
    >
      {sorted.map(({ x, y, z, c }) => {
        const [top, right, left] = modelPalette[c];
        const hasAbove = occupied.has(`${x},${y},${z + 1}`);
        const cx = ox + (x - y) * A;
        const cy = oy + (x + y + 1) * B - (z + 1) * H;
        return (
          <g
            key={`${x}-${y}-${z}`}
            className={animate ? "brick-in" : undefined}
            style={animate ? { animationDelay: `${z * 200 + (x + y) * 16}ms` } : undefined}
          >
            <polygon
              points={`${P(x + 1, y, z + 1)} ${P(x + 1, y + 1, z + 1)} ${P(x + 1, y + 1, z)} ${P(x + 1, y, z)}`}
              fill={right}
            />
            <polygon
              points={`${P(x, y + 1, z + 1)} ${P(x + 1, y + 1, z + 1)} ${P(x + 1, y + 1, z)} ${P(x, y + 1, z)}`}
              fill={left}
            />
            <polygon
              points={`${P(x, y, z + 1)} ${P(x + 1, y, z + 1)} ${P(x + 1, y + 1, z + 1)} ${P(x, y + 1, z + 1)}`}
              fill={top}
            />
            {!hasAbove && (
              <g>
                <rect x={cx - 6} y={cy - 4} width={12} height={4} fill={right} />
                <ellipse cx={cx} cy={cy} rx={6} ry={3.5} fill={left} />
                <ellipse cx={cx} cy={cy - 4} rx={6} ry={3.5} fill={top} />
              </g>
            )}
          </g>
        );
      })}
    </svg>
  );
}

/** The model's front elevation, drawn as an architect's line plan. */
export function BlueprintModel({
  model = "cottage",
  className,
  label,
}: {
  model?: ModelName;
  className?: string;
  label?: string;
}) {
  const voxels = builders[model]();
  // Project onto the x–z plane; keep the voxel nearest the viewer (max y).
  const front = new Map<string, Voxel>();
  for (const p of voxels) {
    const k = `${p.x},${p.z}`;
    const cur = front.get(k);
    if (!cur || p.y > cur.y) front.set(k, p);
  }
  const cells = [...front.values()];
  const maxX = Math.max(...cells.map((p) => p.x)) + 1;
  const maxZ = Math.max(...cells.map((p) => p.z)) + 1;
  const S = 22;
  const pad = 28;
  const W = maxX * S + pad * 2;
  const Ht = maxZ * S + pad * 2;
  return (
    <svg viewBox={`0 0 ${W} ${Ht}`} className={className} role="img" aria-label={label ?? model}>
      {cells.map((p) => {
        const x = pad + p.x * S;
        const y = pad + (maxZ - 1 - p.z) * S;
        const hatch = p.c === "ciel" || p.c === "outremer" || p.c === "nuit";
        return (
          <g key={`${p.x}-${p.z}`}>
            <rect
              x={x + 1}
              y={y + 1}
              width={S - 2}
              height={S - 2}
              rx={2}
              fill={hatch ? "#dfe1fd" : "#ffffff"}
              stroke="#2b37e8"
              strokeWidth={1.25}
            />
            {!front.has(`${p.x},${p.z + 1}`) && (
              <rect x={x + 6} y={y - 3} width={S - 12} height={4} rx={1} fill="#ffffff" stroke="#2b37e8" strokeWidth={1.25} />
            )}
          </g>
        );
      })}
      {/* dimension line (cote) along the base */}
      <g stroke="#2b37e8" strokeWidth={1}>
        <line x1={pad} x2={pad + maxX * S} y1={Ht - 10} y2={Ht - 10} />
        <line x1={pad} x2={pad} y1={Ht - 15} y2={Ht - 5} />
        <line x1={pad + maxX * S} x2={pad + maxX * S} y1={Ht - 15} y2={Ht - 5} />
      </g>
    </svg>
  );
}
