// Isometric SVG render of placed bricks. Pure function of its props, so it
// works in server and client components alike.

import type { PlacedBrick } from "@/lib/bricks";

function shade(hex: string, factor: number) {
  const n = parseInt(hex.slice(1), 16);
  const ch = (s: number) => Math.max(0, Math.min(255, Math.round(((n >> s) & 255) * factor)));
  return `rgb(${ch(16)},${ch(8)},${ch(0)})`;
}

type Cell = { x: number; y: number; z: number; hex: string; key: string };

export default function IsoBricks({
  bricks,
  colours,
  rotation = 0,
  className,
  label,
}: {
  bricks: PlacedBrick[];
  colours: Record<string, string>;
  rotation?: number; // quarter turns
  className?: string;
  label?: string;
}) {
  if (bricks.length === 0) return null;
  const maxX = Math.max(...bricks.map((b) => b.x + b.w));
  const maxY = Math.max(...bricks.map((b) => b.y + b.l));

  const rotate = (x: number, y: number): [number, number] => {
    switch (((rotation % 4) + 4) % 4) {
      case 1: return [maxY - 1 - y, x];
      case 2: return [maxX - 1 - x, maxY - 1 - y];
      case 3: return [y, maxX - 1 - x];
      default: return [x, y];
    }
  };

  const cells: Cell[] = [];
  bricks.forEach((b, i) => {
    for (let dy = 0; dy < b.l; dy++)
      for (let dx = 0; dx < b.w; dx++) {
        const [x, y] = rotate(b.x + dx, b.y + dy);
        cells.push({ x, y, z: b.z, hex: colours[b.colourId] ?? "#999999", key: `${i}-${dx}-${dy}` });
      }
  });
  const occupied = new Set(cells.map((c) => `${c.x},${c.y},${c.z}`));
  cells.sort((a, b) => a.z - b.z || a.x + a.y - (b.x + b.y));

  const A = 12, B = 7, H = 14;
  const span = Math.max(...cells.map((c) => c.x)) + Math.max(...cells.map((c) => c.y)) + 2;
  const top = Math.max(...cells.map((c) => c.z)) + 1;
  const ox = (Math.max(...cells.map((c) => c.y)) + 1) * A + 8;
  const oy = top * H + 12;
  const P = (x: number, y: number, z: number) => `${ox + (x - y) * A},${oy + (x + y) * B - z * H}`;

  return (
    <svg
      viewBox={`0 0 ${span * A + 16} ${top * H + span * B + 24}`}
      className={className}
      role="img"
      aria-label={label}
    >
      {cells.map(({ x, y, z, hex, key }) => {
        const right = shade(hex, 0.82);
        const left = shade(hex, 0.66);
        const cx = ox + (x - y) * A;
        const cy = oy + (x + y + 1) * B - (z + 1) * H;
        return (
          <g key={key}>
            <polygon points={`${P(x + 1, y, z + 1)} ${P(x + 1, y + 1, z + 1)} ${P(x + 1, y + 1, z)} ${P(x + 1, y, z)}`} fill={right} />
            <polygon points={`${P(x, y + 1, z + 1)} ${P(x + 1, y + 1, z + 1)} ${P(x + 1, y + 1, z)} ${P(x, y + 1, z)}`} fill={left} />
            <polygon points={`${P(x, y, z + 1)} ${P(x + 1, y, z + 1)} ${P(x + 1, y + 1, z + 1)} ${P(x, y + 1, z + 1)}`} fill={hex} />
            {!occupied.has(`${x},${y},${z + 1}`) && (
              <g>
                <rect x={cx - 4.5} y={cy - 3} width={9} height={3} fill={right} />
                <ellipse cx={cx} cy={cy} rx={4.5} ry={2.6} fill={left} />
                <ellipse cx={cx} cy={cy - 3} rx={4.5} ry={2.6} fill={hex} />
              </g>
            )}
          </g>
        );
      })}
    </svg>
  );
}
