// Turns a voxel model into real parts, using only what is available.
//
// The model is a grid of brick-sized cells. Layer 0 is the base and is built
// from plates (one plate tall); every layer above is one brick (three plates)
// tall. Each palette entry gives a colour and a cell kind: plain cells merge
// into the biggest bricks that fit, "round" cells become round 1x1 bricks and
// "slope_*" cells become 45° roof slopes leaning on the cell behind them.

import type { Availability, BrickShape, Part } from "./catalog";

export type Facing = "n" | "e" | "s" | "w";
export type CellKind = "brick" | "round" | `slope_${Facing}`;
export type PaletteEntry = { colour: string; kind: CellKind };

export type VoxelModel = {
  palette: PaletteEntry[];
  /** Bottom layer first. Each layer is rows of cells; "." is empty. */
  layers: string[][];
};

export type PlacedBrick = {
  itemId: string;
  colourId: string;
  kind: BrickShape["kind"];
  x: number; // stud column of the min corner
  y: number; // stud row of the min corner
  z: number; // height of the bottom, in plates
  w: number; // extent along x
  l: number; // extent along y
  h: number; // height in plates
  /** Slopes: the direction the slope goes down towards. */
  facing?: Facing;
};

export type PartLine = { itemId: string; quantity: number; part: Part };

const CELL_CHARS = "0123456789abcdefghijklmnopqrstuvwxyz";
export const FACING: Record<Facing, [number, number]> = { n: [0, -1], s: [0, 1], e: [1, 0], w: [-1, 0] };

type Cell = PaletteEntry | null;

/** Parse the model into a dense grid of palette entries (null = empty). */
export function toGrid(model: VoxelModel) {
  const depth = Math.max(...model.layers.map((l) => l.length), 0);
  const width = Math.max(...model.layers.flatMap((l) => l.map((r) => r.length)), 0);
  const grid: Cell[][][] = model.layers.map((layer) =>
    Array.from({ length: depth }, (_, y) =>
      Array.from({ length: width }, (_, x) => {
        const idx = CELL_CHARS.indexOf((layer[y]?.[x] ?? ".").toLowerCase());
        return idx >= 0 && idx < model.palette.length ? model.palette[idx] : null;
      }),
    ),
  );
  return { grid, width, depth, height: model.layers.length };
}

/** Filled cells above the base: a measure of how much model there is. */
export function countCells(model: VoxelModel) {
  return model.layers.slice(1).reduce((n, layer) => n + layer.join("").replace(/\./g, "").length, 0);
}

export const layerZ = (layer: number) => (layer === 0 ? 0 : 1 + (layer - 1) * 3);

export function placeBricks(model: VoxelModel, catalog: Part[], available: Availability): PlacedBrick[] {
  const { grid, width, depth } = toGrid(model);
  const placed: PlacedBrick[] = [];
  const partFor = (design: string, colour: string) =>
    catalog.find((p) => p.shape.design === design && p.colour.id === colour && available.has(p.itemId));

  grid.forEach((layer, k) => {
    const z = layerZ(k);
    const used = layer.map((row) => row.map(() => false));
    const at = (x: number, y: number) => (x >= 0 && y >= 0 && x < width && y < depth ? layer[y][x] : null);
    const free = (x: number, y: number) => x >= 0 && y >= 0 && x < width && y < depth && !used[y][x];
    const take = (x: number, y: number, w: number, l: number) => {
      for (let dy = 0; dy < l; dy++) for (let dx = 0; dx < w; dx++) used[y + dy][x + dx] = true;
    };

    if (k > 0) {
      // Round bricks: one per cell.
      for (let y = 0; y < depth; y++)
        for (let x = 0; x < width; x++) {
          const c = layer[y][x];
          if (c?.kind !== "round" || used[y][x]) continue;
          const part = partFor("3062", c.colour);
          if (!part) continue; // falls back to a plain brick below
          used[y][x] = true;
          placed.push({ itemId: part.itemId, colourId: c.colour, kind: "round", x, y, z, w: 1, l: 1, h: 3 });
        }

      // Slopes: the sloped cell leans on the cell behind it (same colour, plain).
      for (let y = 0; y < depth; y++)
        for (let x = 0; x < width; x++) {
          const c = layer[y][x];
          if (!c?.kind.startsWith("slope_") || used[y][x]) continue;
          const facing = c.kind.slice(6) as Facing;
          const [fx, fy] = FACING[facing];
          const backOk = (cx: number, cy: number) => {
            const b = at(cx - fx, cy - fy);
            return free(cx - fx, cy - fy) && b?.colour === c.colour && b.kind === "brick";
          };
          if (!backOk(x, y)) continue;
          // Try a 2-wide slope with the next cell sideways.
          const [sx, sy] = [Math.abs(fy), Math.abs(fx)];
          const side = at(x + sx, y + sy);
          const wide = partFor("3039", c.colour);
          const two = wide && free(x + sx, y + sy) && side?.kind === c.kind && side.colour === c.colour && backOk(x + sx, y + sy);
          const part = two ? wide : partFor("3040", c.colour);
          if (!part) continue;
          const width2 = two ? 2 : 1;
          const xs = [x, x - fx, x + (width2 - 1) * sx, x + (width2 - 1) * sx - fx];
          const ys = [y, y - fy, y + (width2 - 1) * sy, y + (width2 - 1) * sy - fy];
          const minX = Math.min(...xs), minY = Math.min(...ys);
          const w = Math.max(...xs) - minX + 1, l = Math.max(...ys) - minY + 1;
          take(minX, minY, w, l);
          placed.push({ itemId: part.itemId, colourId: c.colour, kind: "slope", x: minX, y: minY, z, w, l, h: 3, facing });
        }
    }

    // Everything else: biggest bricks (or plates for the base) that fit.
    // Orientation alternates per layer so walls interlock.
    const kind = k === 0 ? "plate" : "brick";
    const horizontalFirst = k % 2 === 0;
    const fits = (x: number, y: number, w: number, l: number, colour: string) => {
      if (x + w > width || y + l > depth) return false;
      for (let dy = 0; dy < l; dy++)
        for (let dx = 0; dx < w; dx++) if (used[y + dy][x + dx] || layer[y + dy][x + dx]?.colour !== colour) return false;
      return true;
    };
    for (let y = 0; y < depth; y++)
      for (let x = 0; x < width; x++) {
        const c = layer[y][x];
        if (!c || used[y][x]) continue;
        const options = catalog.filter((p) => p.shape.kind === kind && p.colour.id === c.colour && available.has(p.itemId));
        let chosen: PlacedBrick | null = null;
        for (const part of options) {
          const { w: a, l: b, h } = part.shape;
          const orientations: [number, number][] = horizontalFirst ? [[b, a], [a, b]] : [[a, b], [b, a]];
          const fit = orientations.find(([w, l]) => fits(x, y, w, l, c.colour));
          if (fit) {
            chosen = { itemId: part.itemId, colourId: c.colour, kind, x, y, z, w: fit[0], l: fit[1], h };
            break;
          }
        }
        if (!chosen) continue; // no part in this colour: the cell is dropped
        take(x, y, chosen.w, chosen.l);
        placed.push(chosen);
      }
  });

  return placed;
}

export function partsList(bricks: PlacedBrick[], catalog: Part[]): PartLine[] {
  const counts = new Map<string, number>();
  for (const b of bricks) counts.set(b.itemId, (counts.get(b.itemId) ?? 0) + 1);
  const byId = new Map(catalog.map((p) => [p.itemId, p]));
  return [...counts.entries()]
    .map(([itemId, quantity]) => ({ itemId, quantity, part: byId.get(itemId)! }))
    .sort((a, b) => b.quantity - a.quantity);
}
