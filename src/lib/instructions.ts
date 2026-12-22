// Building instructions: the parts in build order, cut into small steps.
// Bottom layer first; within a layer, back to front and left to right, with
// a bounded number of parts per step so each step is easy to follow.

import type { PlacedBrick } from "./bricks";

/** About 10 parts per step for small kits, up to 30 for a 5,000-part kit. */
export const maxPerStep = (parts: number) => Math.min(30, Math.max(10, Math.round(parts / 150)));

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
  const MAX_PER_STEP = maxPerStep(ordered.length);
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
