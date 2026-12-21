// Turns a voxel model into real bricks, using only available parts.

import type { Availability, Part } from "./catalog";

export type VoxelModel = {
  /** Colour ids, indexed by the digits used in the layer rows. */
  palette: string[];
  /** Bottom layer first. Each layer is rows of cells; "." is empty. */
  layers: string[][];
};

export type PlacedBrick = {
  itemId: string;
  colourId: string;
  x: number; // stud column
  y: number; // stud row
  z: number; // layer
  w: number; // extent along x
  l: number; // extent along y
};

export type PartLine = { itemId: string; quantity: number; part: Part };

const CELL_CHARS = "0123456789abcdefghijklmnopqrstuvwxyz";

/** Parse the model into a dense grid of colour ids (null = empty). */
export function toGrid(model: VoxelModel) {
  const depth = Math.max(...model.layers.map((l) => l.length), 0);
  const width = Math.max(
    ...model.layers.flatMap((l) => l.map((r) => r.length)),
    0,
  );
  const grid: (string | null)[][][] = model.layers.map((layer) =>
    Array.from({ length: depth }, (_, y) =>
      Array.from({ length: width }, (_, x) => {
        const ch = layer[y]?.[x] ?? ".";
        const idx = CELL_CHARS.indexOf(ch.toLowerCase());
        return idx >= 0 && idx < model.palette.length ? model.palette[idx] : null;
      }),
    ),
  );
  return { grid, width, depth, height: model.layers.length };
}

/**
 * Greedy brick placement, layer by layer. Bricks alternate orientation per
 * layer so walls interlock, and only shapes available in that colour are used.
 */
export function placeBricks(
  model: VoxelModel,
  catalog: Part[],
  available: Availability,
): PlacedBrick[] {
  const { grid, width, depth } = toGrid(model);
  const placed: PlacedBrick[] = [];

  grid.forEach((layer, z) => {
    const used = layer.map((row) => row.map(() => false));
    const horizontalFirst = z % 2 === 0;

    const fits = (x: number, y: number, w: number, l: number, colour: string) => {
      if (x + w > width || y + l > depth) return false;
      for (let dy = 0; dy < l; dy++)
        for (let dx = 0; dx < w; dx++)
          if (used[y + dy][x + dx] || layer[y + dy][x + dx] !== colour) return false;
      return true;
    };

    for (let y = 0; y < depth; y++)
      for (let x = 0; x < width; x++) {
        const colour = layer[y][x];
        if (!colour || used[y][x]) continue;

        const options = catalog.filter(
          (p) => p.colour.id === colour && available.has(p.itemId),
        );
        let chosen: PlacedBrick | null = null;
        for (const part of options) {
          const { w: a, l: b } = part.shape;
          const orientations: [number, number][] = horizontalFirst
            ? [[b, a], [a, b]]
            : [[a, b], [b, a]];
          for (const [w, l] of orientations) {
            if (fits(x, y, w, l, colour)) {
              chosen = { itemId: part.itemId, colourId: colour, x, y, z, w, l };
              break;
            }
          }
          if (chosen) break;
        }
        if (!chosen) continue; // colour has no available part: cell is dropped
        for (let dy = 0; dy < chosen.l; dy++)
          for (let dx = 0; dx < chosen.w; dx++) used[y + dy][x + dx] = true;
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
