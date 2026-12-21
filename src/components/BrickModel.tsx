// An isometric brick-built cottage, rendered as static SVG on the server.
// Each voxel is one 1x1 brick; bricks animate in layer by layer.

type Voxel = { x: number; y: number; z: number; c: keyof typeof palette };

const palette = {
  grass: ["#8fae88", "#7f9c7a", "#6a8566"],
  wall: ["#c9573e", "#b5452f", "#953724"],
  roof: ["#4a4442", "#3a3533", "#2b2725"],
  glass: ["#b7d6e3", "#9cc3d5", "#7ea8bc"],
  door: ["#e3b354", "#d9a441", "#b98a30"],
  trunk: ["#8a6a4f", "#765a42", "#5f4734"],
  leaf: ["#9bbb8b", "#88a978", "#6f8d61"],
} as const;

function buildModel(): Voxel[] {
  const v: Voxel[] = [];
  const add = (x: number, y: number, z: number, c: Voxel["c"]) =>
    v.push({ x, y, z, c });

  // Baseplate
  for (let x = 0; x < 9; x++) for (let y = 0; y < 7; y++) add(x, y, 0, "grass");

  // Walls (perimeter of a 6x4 footprint, 4 bricks high)
  for (let z = 1; z <= 4; z++)
    for (let x = 1; x <= 6; x++)
      for (let y = 1; y <= 4; y++) {
        const edge = x === 1 || x === 6 || y === 1 || y === 4;
        if (!edge) continue;
        let c: Voxel["c"] = "wall";
        if (y === 4 && x === 2 && z <= 2) c = "door";
        if (y === 4 && (x === 4 || x === 5) && (z === 2 || z === 3)) c = "glass";
        if (x === 6 && (y === 2 || y === 3) && (z === 2 || z === 3)) c = "glass";
        add(x, y, z, c);
      }

  // Stepped roof
  for (let x = 1; x <= 6; x++) for (let y = 1; y <= 4; y++) add(x, y, 5, "roof");
  for (let x = 1; x <= 6; x++) for (let y = 2; y <= 3; y++) add(x, y, 6, "roof");

  // Tree
  add(8, 5, 1, "trunk");
  add(8, 5, 2, "trunk");
  for (let x = 7; x <= 8; x++) for (let y = 4; y <= 5; y++) add(x, y, 3, "leaf");
  add(8, 5, 4, "leaf");

  return v;
}

const A = 17; // half-width of a brick top along screen x
const B = 10; // half-height of a brick top along screen y
const H = 20; // brick height

export default function BrickModel({ className }: { className?: string }) {
  const voxels = buildModel();
  const occupied = new Set(voxels.map((p) => `${p.x},${p.y},${p.z}`));
  const ox = 7 * A + 10;
  const oy = 7 * H + 20;
  const P = (x: number, y: number, z: number) =>
    `${ox + (x - y) * A},${oy + (x + y) * B - z * H}`;

  const sorted = [...voxels].sort(
    (a, b) => a.z - b.z || a.x + a.y - (b.x + b.y),
  );

  return (
    <svg
      viewBox={`0 0 ${16 * A + 20} ${7 * H + 16 * B + 40}`}
      className={className}
      role="img"
      aria-label="Brick-built cottage"
    >
      {sorted.map(({ x, y, z, c }) => {
        const [top, right, left] = palette[c];
        const hasAbove = occupied.has(`${x},${y},${z + 1}`);
        const cx = ox + (x - y + 0) * A;
        const cy = oy + (x + y + 1) * B - (z + 1) * H;
        return (
          <g
            key={`${x}-${y}-${z}`}
            className="brick-in"
            style={{ animationDelay: `${z * 220 + (x + y) * 18}ms` }}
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
