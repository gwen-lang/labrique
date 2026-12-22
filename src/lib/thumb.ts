// A small PNG picture of a model, drawn on the server: same isometric view as
// IsoBricks, but as pixels, so a page can show many models at once.

import { deflateSync } from "node:zlib";
import { FACING, type PlacedBrick } from "./bricks";

type RGB = [number, number, number];
type Point = [number, number];

const A = 12, B = 7, PH = 14 / 3; // stud half-width, half-depth, plate height

const parse = (hex: string): RGB => {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
const shade = (c: RGB, f: number): RGB => c.map((v) => Math.max(0, Math.min(255, Math.round(v * f)))) as RGB;

export function renderThumb(bricks: PlacedBrick[], colours: Record<string, string>, size = 480): Buffer {
  const S = size * 2; // drawn at twice the size, then averaged
  const px = new Uint8Array(S * S * 4);

  type Cell = { x: number; y: number; z: number; h: number; rgb: RGB; brick: number; slope: Point | null };
  const cells: Cell[] = [];
  bricks.forEach((b, i) => {
    const f = b.facing ? FACING[b.facing] : null;
    const rgb = parse(colours[b.colourId] ?? "#999999");
    for (let dy = 0; dy < b.l; dy++)
      for (let dx = 0; dx < b.w; dx++) {
        const low =
          f !== null &&
          ((f[0] > 0 && dx === b.w - 1) || (f[0] < 0 && dx === 0) || (f[1] > 0 && dy === b.l - 1) || (f[1] < 0 && dy === 0));
        cells.push({ x: b.x + dx, y: b.y + dy, z: b.z, h: b.h, rgb, brick: i, slope: low ? f : null });
      }
  });
  cells.sort((a, b) => a.x + a.y - (b.x + b.y) || a.z - b.z);
  const at = new Map(cells.map((c) => [`${c.x},${c.y},${c.z}`, c.brick]));

  // Fit the drawing in the square.
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (const c of cells) {
    x0 = Math.min(x0, (c.x - c.y - 1) * A);
    x1 = Math.max(x1, (c.x - c.y + 1) * A);
    y0 = Math.min(y0, (c.x + c.y) * B - (c.z + c.h) * PH - 4);
    y1 = Math.max(y1, (c.x + c.y + 2) * B - c.z * PH);
  }
  const k = cells.length ? (S * 0.92) / Math.max(x1 - x0, y1 - y0) : 1;
  const ox = S / 2 - ((x0 + x1) / 2) * k, oy = S / 2 - ((y0 + y1) / 2) * k;
  const P = (x: number, y: number, z: number): Point => [ox + (x - y) * A * k, oy + ((x + y) * B - z * PH) * k];

  /** Fill a convex polygon. */
  const fill = (pts: Point[], [r, g, b]: RGB) => {
    const top = Math.max(0, Math.ceil(Math.min(...pts.map((p) => p[1])) - 0.5));
    const bottom = Math.min(S - 1, Math.floor(Math.max(...pts.map((p) => p[1])) - 0.5));
    for (let y = top; y <= bottom; y++) {
      const yc = y + 0.5;
      let a = Infinity, z = -Infinity;
      for (let i = 0; i < pts.length; i++) {
        const [px0, py0] = pts[i], [px1, py1] = pts[(i + 1) % pts.length];
        if (py0 <= yc !== py1 <= yc) {
          const x = px0 + ((yc - py0) / (py1 - py0)) * (px1 - px0);
          a = Math.min(a, x);
          z = Math.max(z, x);
        }
      }
      for (let x = Math.max(0, Math.ceil(a - 0.5)); x < z - 0.5 && x < S; x++) {
        const o = (y * S + x) * 4;
        px[o] = r; px[o + 1] = g; px[o + 2] = b; px[o + 3] = 255;
      }
    }
  };
  const line = ([ax, ay]: Point, [bx, by]: Point, c: RGB) => {
    const len = Math.hypot(bx - ax, by - ay) || 1;
    const nx = (-(by - ay) / len) * 0.8, ny = ((bx - ax) / len) * 0.8;
    fill([[ax + nx, ay + ny], [bx + nx, by + ny], [bx - nx, by - ny], [ax - nx, ay - ny]], c);
  };
  const ellipse = ([cx, cy]: Point, rx: number, ry: number, c: RGB) =>
    fill(Array.from({ length: 14 }, (_, i): Point => [cx + rx * Math.cos((i * Math.PI) / 7), cy + ry * Math.sin((i * Math.PI) / 7)]), c);

  for (const { x, y, z, h, rgb, brick, slope } of cells) {
    const zt = z + h;
    const corner = (dx: number, dy: number) => {
      if (!slope) return zt;
      const [fx, fy] = slope;
      const front = (fx > 0 && dx === 1) || (fx < 0 && dx === 0) || (fy > 0 && dy === 1) || (fy < 0 && dy === 0);
      return front ? z + 1 : zt;
    };
    const h00 = corner(0, 0), h10 = corner(1, 0), h11 = corner(1, 1), h01 = corner(0, 1);
    const seam = shade(rgb, 0.55);
    fill([P(x + 1, y, z), P(x + 1, y + 1, z), P(x + 1, y + 1, h11), P(x + 1, y, h10)], shade(rgb, 0.82));
    fill([P(x, y + 1, z), P(x + 1, y + 1, z), P(x + 1, y + 1, h11), P(x, y + 1, h01)], shade(rgb, 0.66));
    fill([P(x, y, h00), P(x + 1, y, h10), P(x + 1, y + 1, h11), P(x, y + 1, h01)], slope ? shade(rgb, slope[0] + slope[1] > 0 ? 0.92 : 1.08) : rgb);
    line(P(x, y + 1, z), P(x + 1, y + 1, z), seam);
    line(P(x + 1, y, z), P(x + 1, y + 1, z), seam);
    if (at.get(`${x},${y - 1},${z}`) !== brick) {
      line(P(x + 1, y, z), P(x + 1, y, h10), seam);
      line(P(x, y, h00), P(x + 1, y, h10), seam);
    }
    if (at.get(`${x - 1},${y},${z}`) !== brick) {
      line(P(x, y + 1, z), P(x, y + 1, h01), seam);
      line(P(x, y, h00), P(x, y + 1, h01), seam);
    }
    if (!slope && !at.has(`${x},${y},${zt}`)) {
      const [cx, cy] = P(x + 0.5, y + 0.5, zt);
      ellipse([cx, cy], 4.5 * k, 2.6 * k, shade(rgb, 0.72));
      ellipse([cx, cy - 2.6 * k], 4.5 * k, 2.6 * k, shade(rgb, 1.06));
    }
  }

  // Average 2x2 pixels, then write rows with PNG filter 0.
  const raw = Buffer.alloc(size * (size * 4 + 1));
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const at4 = [0, 1, S, S + 1].map((d) => ((y * 2) * S + x * 2 + d) * 4);
      const alpha = at4.reduce((n, o) => n + px[o + 3], 0);
      const out = y * (size * 4 + 1) + 1 + x * 4;
      if (alpha === 0) continue;
      for (let c = 0; c < 3; c++) raw[out + c] = Math.round(at4.reduce((n, o) => n + px[o + c] * px[o + 3], 0) / alpha);
      raw[out + 3] = Math.round(alpha / 4);
    }
  return png(raw, size);
}

const CRC = Array.from({ length: 256 }, (_, n) => {
  for (let i = 0; i < 8; i++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1;
  return n >>> 0;
});

function png(raw: Buffer, size: number) {
  const chunk = (type: string, data: Buffer) => {
    const body = Buffer.concat([Buffer.from(type), data]);
    let crc = 0xffffffff;
    for (const byte of body) crc = CRC[(crc ^ byte) & 255] ^ (crc >>> 8);
    const out = Buffer.alloc(body.length + 8);
    out.writeUInt32BE(data.length, 0);
    body.copy(out, 4);
    out.writeUInt32BE((crc ^ 0xffffffff) >>> 0, body.length + 4);
    return out;
  };
  const head = Buffer.alloc(13);
  head.writeUInt32BE(size, 0);
  head.writeUInt32BE(size, 4);
  head.set([8, 6, 0, 0, 0], 8); // 8 bits, RGBA
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", head),
    chunk("IDAT", deflateSync(raw)),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}
