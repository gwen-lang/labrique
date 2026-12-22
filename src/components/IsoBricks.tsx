// Isometric SVG render of placed parts: bricks, thin plates, 45° slopes and
// round bricks, with seams between parts. Pure function of its props, so it
// works in server and client components alike.

import { FACING, type PlacedBrick } from "@/lib/bricks";

function shade(hex: string, factor: number) {
  const n = parseInt(hex.slice(1), 16);
  const ch = (s: number) => Math.max(0, Math.min(255, Math.round(((n >> s) & 255) * factor)));
  return `rgb(${ch(16)},${ch(8)},${ch(0)})`;
}

type Cell = {
  x: number;
  y: number;
  z: number; // bottom, in plates
  h: number; // height, in plates
  hex: string;
  brick: number;
  round: boolean;
  /** For the low half of a slope: the rotated direction it goes down towards. */
  slope: [number, number] | null;
};

const A = 12; // half the width of a stud on screen
const B = 7; // half its depth
const PH = 14 / 3; // one plate tall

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
  const turn = ((rotation % 4) + 4) % 4;

  const rotate = (x: number, y: number): [number, number] => {
    switch (turn) {
      case 1: return [maxY - 1 - y, x];
      case 2: return [maxX - 1 - x, maxY - 1 - y];
      case 3: return [y, maxX - 1 - x];
      default: return [x, y];
    }
  };
  const rotateVec = ([vx, vy]: [number, number]): [number, number] => {
    const [ax, ay] = rotate(0, 0);
    const [bx, by] = rotate(vx, vy);
    return [bx - ax, by - ay];
  };

  const cells: Cell[] = [];
  bricks.forEach((b, i) => {
    const f = b.facing ? FACING[b.facing] : null;
    for (let dy = 0; dy < b.l; dy++)
      for (let dx = 0; dx < b.w; dx++) {
        // The low half of a slope is the row furthest along its facing.
        const low =
          f !== null &&
          ((f[0] > 0 && dx === b.w - 1) || (f[0] < 0 && dx === 0) || (f[1] > 0 && dy === b.l - 1) || (f[1] < 0 && dy === 0));
        const [x, y] = rotate(b.x + dx, b.y + dy);
        cells.push({
          x,
          y,
          z: b.z,
          h: b.h,
          hex: colours[b.colourId] ?? "#999999",
          brick: i,
          round: b.kind === "round",
          slope: low && f ? rotateVec(f) : null,
        });
      }
  });

  const byPos = new Map(cells.map((c) => [`${c.x},${c.y},${c.z}`, c]));
  const bottoms = new Set(cells.map((c) => `${c.x},${c.y},${c.z}`));
  const sameBrick = (c: Cell, x: number, y: number) => byPos.get(`${x},${y},${c.z}`)?.brick === c.brick;
  cells.sort((a, b) => a.x + a.y - (b.x + b.y) || a.z - b.z);

  const top = Math.max(...cells.map((c) => c.z + c.h));
  const spanX = Math.max(...cells.map((c) => c.x)) + 1;
  const spanY = Math.max(...cells.map((c) => c.y)) + 1;
  const ox = spanY * A + 8;
  const oy = top * PH + 12;
  const sx = (x: number, y: number) => ox + (x - y) * A;
  const sy = (x: number, y: number, z: number) => oy + (x + y) * B - z * PH;
  const P = (x: number, y: number, z: number) => `${sx(x, y).toFixed(1)},${sy(x, y, z).toFixed(1)}`;

  return (
    <svg
      viewBox={`0 0 ${(spanX + spanY) * A + 16} ${top * PH + (spanX + spanY) * B + 24}`}
      className={className}
      role="img"
      aria-label={label}
    >
      {cells.map((c, i) => {
        const { x, y, z, h, hex } = c;
        const light = hex;
        const right = shade(hex, 0.82);
        const left = shade(hex, 0.66);
        const seam = shade(hex, 0.5);
        const zt = z + h;
        const covered = bottoms.has(`${x},${y},${zt}`);
        const cx = sx(x + 0.5, y + 0.5);

        if (c.round) {
          const rx = A * 0.86, ry = B * 0.86;
          const yb = sy(x + 0.5, y + 0.5, z), yt = sy(x + 0.5, y + 0.5, zt);
          return (
            <g key={i}>
              <ellipse cx={cx} cy={yb} rx={rx} ry={ry} fill={left} />
              <rect x={cx - rx} y={yt} width={rx * 2} height={yb - yt} fill={right} />
              <rect x={cx - rx} y={yt} width={rx * 0.9} height={yb - yt} fill={left} opacity={0.5} />
              <ellipse cx={cx} cy={yt} rx={rx} ry={ry} fill={light} stroke={seam} strokeWidth={0.4} />
              {!covered && <Stud cx={cx} cy={yt} hex={hex} />}
            </g>
          );
        }

        // Top height at each corner (a slope's low edge sits one plate up).
        const corner = (dx: number, dy: number) => {
          if (!c.slope) return zt;
          const [fx, fy] = c.slope;
          const front = (fx > 0 && dx === 1) || (fx < 0 && dx === 0) || (fy > 0 && dy === 1) || (fy < 0 && dy === 0);
          return front ? z + 1 : zt;
        };
        const h00 = corner(0, 0), h10 = corner(1, 0), h11 = corner(1, 1), h01 = corner(0, 1);
        const topFill = c.slope ? shade(hex, c.slope[0] + c.slope[1] > 0 ? 0.92 : 1.08) : light;

        return (
          <g key={i}>
            <polygon points={`${P(x + 1, y, z)} ${P(x + 1, y + 1, z)} ${P(x + 1, y + 1, h11)} ${P(x + 1, y, h10)}`} fill={right} />
            <polygon points={`${P(x, y + 1, z)} ${P(x + 1, y + 1, z)} ${P(x + 1, y + 1, h11)} ${P(x, y + 1, h01)}`} fill={left} />
            <polygon points={`${P(x, y, h00)} ${P(x + 1, y, h10)} ${P(x + 1, y + 1, h11)} ${P(x, y + 1, h01)}`} fill={topFill} />
            {/* Seams: where this part meets another one. */}
            <g stroke={seam} strokeWidth={0.5} strokeLinecap="round">
              <line x1={sx(x, y + 1)} y1={sy(x, y + 1, z)} x2={sx(x + 1, y + 1)} y2={sy(x + 1, y + 1, z)} />
              <line x1={sx(x + 1, y)} y1={sy(x + 1, y, z)} x2={sx(x + 1, y + 1)} y2={sy(x + 1, y + 1, z)} />
              {!sameBrick(c, x, y - 1) && (
                <line x1={sx(x + 1, y)} y1={sy(x + 1, y, z)} x2={sx(x + 1, y)} y2={sy(x + 1, y, h10)} />
              )}
              {!sameBrick(c, x - 1, y) && (
                <line x1={sx(x, y + 1)} y1={sy(x, y + 1, z)} x2={sx(x, y + 1)} y2={sy(x, y + 1, h01)} />
              )}
              {!sameBrick(c, x - 1, y) && (
                <line x1={sx(x, y)} y1={sy(x, y, h00)} x2={sx(x, y + 1)} y2={sy(x, y + 1, h01)} />
              )}
              {!sameBrick(c, x, y - 1) && (
                <line x1={sx(x, y)} y1={sy(x, y, h00)} x2={sx(x + 1, y)} y2={sy(x + 1, y, h10)} />
              )}
            </g>
            {!covered && !c.slope && <Stud cx={cx} cy={sy(x + 0.5, y + 0.5, zt)} hex={hex} />}
          </g>
        );
      })}
    </svg>
  );
}

function Stud({ cx, cy, hex }: { cx: number; cy: number; hex: string }) {
  return (
    <g>
      <rect x={cx - 4.5} y={cy - 3} width={9} height={3} fill={shade(hex, 0.75)} />
      <ellipse cx={cx} cy={cy} rx={4.5} ry={2.6} fill={shade(hex, 0.75)} />
      <ellipse cx={cx} cy={cy - 3} rx={4.5} ry={2.6} fill={hex} />
      <ellipse cx={cx - 1.2} cy={cy - 3.6} rx={1.8} ry={0.9} fill="#fff" opacity={0.25} />
    </g>
  );
}
