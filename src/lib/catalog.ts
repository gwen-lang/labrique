// The parts La Brique is allowed to build with.
//
// Source of truth is BuyMeBricks: once partner API access is granted, the
// catalogue below is checked against POST /api/v1/prices and any part the
// API does not price is treated as unavailable (see lib/buymebricks.ts).
//
// The ids below are SAMPLE placeholders in BuyMeBricks' "GDS-<design>-<colour>"
// shape. Replace them with real ids from the partner portal before launch.

export type Colour = { id: string; name: string; hex: string };

export type BrickShape = { design: string; w: number; l: number };

export type Part = {
  itemId: string;
  shape: BrickShape;
  colour: Colour;
  unitPriceUsd: number; // estimate until the API returns partner prices
};

export const colours: Colour[] = [
  { id: "001", name: "white", hex: "#f4f1ea" },
  { id: "026", name: "black", hex: "#2b2725" },
  { id: "194", name: "light grey", hex: "#a7a9ac" },
  { id: "199", name: "dark grey", hex: "#5e6064" },
  { id: "021", name: "red", hex: "#c4281c" },
  { id: "154", name: "dark red", hex: "#7b2e2f" },
  { id: "106", name: "orange", hex: "#e27a1d" },
  { id: "024", name: "yellow", hex: "#f2cd37" },
  { id: "005", name: "tan", hex: "#d9bb7b" },
  { id: "192", name: "brown", hex: "#6b3f22" },
  { id: "028", name: "green", hex: "#287f46" },
  { id: "119", name: "lime", hex: "#a5ca18" },
  { id: "023", name: "blue", hex: "#1e5aa8" },
  { id: "212", name: "light blue", hex: "#9bc3e5" },
  { id: "222", name: "pink", hex: "#e4adc8" },
  { id: "040", name: "transparent", hex: "#cfe8f0" },
];

// Largest first: the optimiser tries shapes in this order.
export const shapes: BrickShape[] = [
  { design: "3001", w: 2, l: 4 },
  { design: "3002", w: 2, l: 3 },
  { design: "3003", w: 2, l: 2 },
  { design: "3010", w: 1, l: 4 },
  { design: "3622", w: 1, l: 3 },
  { design: "3004", w: 1, l: 2 },
  { design: "3005", w: 1, l: 1 },
];

const priceByStuds = (studs: number) => 0.02 + studs * 0.012;

export function buildCatalog(): Part[] {
  const parts: Part[] = [];
  for (const shape of shapes)
    for (const colour of colours)
      parts.push({
        itemId: `GDS-${shape.design}-${colour.id}`,
        shape,
        colour,
        unitPriceUsd: Number(priceByStuds(shape.w * shape.l).toFixed(3)),
      });
  return parts;
}

export type Availability = Set<string>; // available itemIds

/** Colours that can be used at all: their 1x1 brick must be available. */
export function usableColours(available: Availability): Colour[] {
  return colours.filter((c) => available.has(`GDS-3005-${c.id}`));
}
