// Building instructions: the parts in build order, cut into small steps.
// Bottom layer first; within a layer, back to front and left to right, with
// at most MAX_PER_STEP parts per step so each step is easy to follow.

import type { PlacedBrick } from "./bricks";

const MAX_PER_STEP = 10;

export type Step = {
  /** Index of the first part of this step in the ordered list. */
  from: number;
  /** One past the last part of this step. */
  to: number;
  /** The layer (bottom height in plates) this step builds. */
  z: number;
};

export function buildOrder(bricks: PlacedBrick[]) {
  return [...bricks].sort((a, b) => a.z - b.z || a.y - b.y || a.x - b.x);
}

export function buildSteps(ordered: PlacedBrick[]): Step[] {
  const steps: Step[] = [];
  let i = 0;
  while (i < ordered.length) {
    const z = ordered[i].z;
    let end = i;
    while (end < ordered.length && ordered[end].z === z) end++;
    // Split the layer into near-equal chunks rather than 10 + a lonely 1.
    const count = end - i;
    const chunks = Math.ceil(count / MAX_PER_STEP);
    for (let c = 0; c < chunks; c++) {
      const from = i + Math.round((c * count) / chunks);
      const to = i + Math.round(((c + 1) * count) / chunks);
      steps.push({ from, to, z });
    }
    i = end;
  }
  return steps;
}
