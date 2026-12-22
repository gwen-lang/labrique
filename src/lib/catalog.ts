// The parts Brique Brique builds with, from the BuyMeBricks (GoBricks) range.
//
// Item ids follow BuyMeBricks: GDS-<product_id>-<gobricks colour code>.
// Design ids are the usual brick numbers (3001 = brick 2x4, ...), which is
// what GET /api/v1/prices?design_id= takes. Live availability and partner
// prices come from that endpoint (lib/buymebricks.ts); the unit prices here
// are only a fallback estimate.

export type Colour = {
  id: string; // LDraw colour code, used inside voxel models
  gobricks: string; // BuyMeBricks colour code, used in item ids
  name: string;
  hex: string;
};

export type ShapeKind = "brick" | "plate" | "slope" | "round";

export type BrickShape = {
  design: string;
  productId: string;
  kind: ShapeKind;
  /** Footprint in studs. A slope's l runs from its high back to its low front. */
  w: number;
  l: number;
  /** Height in plates (a brick is 3 plates tall). */
  h: number;
};

export type Part = {
  itemId: string;
  shape: BrickShape;
  colour: Colour;
  unitPriceUsd: number;
};

// A curated palette (opaque colours plus two clears for windows). Codes mapped
// from the partner API's colour table (gobricks / ldraw / bricklink).
export const colours: Colour[] = [
  { id: "15", gobricks: "090", name: "white", hex: "#f4f4f4" },
  { id: "0", gobricks: "080", name: "black", hex: "#1b2a34" },
  { id: "71", gobricks: "071", name: "light grey", hex: "#a0a5a9" },
  { id: "72", gobricks: "072", name: "dark grey", hex: "#6c6e68" },
  { id: "4", gobricks: "010", name: "red", hex: "#c91a09" },
  { id: "320", gobricks: "014", name: "dark red", hex: "#720e0f" },
  { id: "25", gobricks: "021", name: "orange", hex: "#fe8a18" },
  { id: "191", gobricks: "036", name: "light orange", hex: "#f8bb3d" },
  { id: "14", gobricks: "030", name: "yellow", hex: "#f2cd37" },
  { id: "226", gobricks: "033", name: "light yellow", hex: "#fff03a" },
  { id: "19", gobricks: "031", name: "tan", hex: "#e4cd9e" },
  { id: "28", gobricks: "034", name: "dark tan", hex: "#958a73" },
  { id: "78", gobricks: "032", name: "light nougat", hex: "#f6d7b3" },
  { id: "92", gobricks: "038", name: "nougat", hex: "#d09168" },
  { id: "84", gobricks: "084", name: "medium nougat", hex: "#aa7d55" },
  { id: "70", gobricks: "081", name: "reddish brown", hex: "#582a12" },
  { id: "308", gobricks: "082", name: "dark brown", hex: "#352100" },
  { id: "2", gobricks: "040", name: "green", hex: "#237841" },
  { id: "10", gobricks: "043", name: "bright green", hex: "#4b9f4a" },
  { id: "27", gobricks: "042", name: "lime", hex: "#bbe90b" },
  { id: "288", gobricks: "047", name: "dark green", hex: "#184632" },
  { id: "378", gobricks: "048", name: "sand green", hex: "#a0bcac" },
  { id: "1", gobricks: "050", name: "blue", hex: "#0055bf" },
  { id: "272", gobricks: "055", name: "dark blue", hex: "#0a3463" },
  { id: "73", gobricks: "052", name: "medium blue", hex: "#5a93db" },
  { id: "212", gobricks: "053", name: "light blue", hex: "#9fc3e9" },
  { id: "322", gobricks: "046", name: "medium azure", hex: "#36aebf" },
  { id: "321", gobricks: "051", name: "dark azure", hex: "#078bc9" },
  { id: "379", gobricks: "054", name: "sand blue", hex: "#6074a1" },
  { id: "29", gobricks: "011", name: "pink", hex: "#e4adc8" },
  { id: "47", gobricks: "180", name: "clear", hex: "#e8f4f8" },
  { id: "43", gobricks: "152", name: "clear light blue", hex: "#aee9ef" },
];

// Within each kind, largest first: the optimiser tries shapes in this order.
// Product ids checked against GET /prices?design_id= on 2026-12-22.
export const shapes: BrickShape[] = [
  { design: "3001", productId: "542", kind: "brick", w: 2, l: 4, h: 3 },
  { design: "3002", productId: "541", kind: "brick", w: 2, l: 3, h: 3 },
  { design: "3003", productId: "540", kind: "brick", w: 2, l: 2, h: 3 },
  { design: "3010", productId: "534", kind: "brick", w: 1, l: 4, h: 3 },
  { design: "3622", productId: "533", kind: "brick", w: 1, l: 3, h: 3 },
  { design: "3004", productId: "532", kind: "brick", w: 1, l: 2, h: 3 },
  { design: "3005", productId: "531", kind: "brick", w: 1, l: 1, h: 3 },
  { design: "3035", productId: "521", kind: "plate", w: 4, l: 8, h: 1 },
  { design: "3034", productId: "513", kind: "plate", w: 2, l: 8, h: 1 },
  { design: "3020", productId: "511", kind: "plate", w: 2, l: 4, h: 1 },
  { design: "3021", productId: "510", kind: "plate", w: 2, l: 3, h: 1 },
  { design: "3022", productId: "509", kind: "plate", w: 2, l: 2, h: 1 },
  { design: "3710", productId: "504", kind: "plate", w: 1, l: 4, h: 1 },
  { design: "3623", productId: "503", kind: "plate", w: 1, l: 3, h: 1 },
  { design: "3023", productId: "502", kind: "plate", w: 1, l: 2, h: 1 },
  { design: "3024", productId: "501", kind: "plate", w: 1, l: 1, h: 1 },
  { design: "3039", productId: "589", kind: "slope", w: 2, l: 2, h: 3 },
  { design: "3040", productId: "588", kind: "slope", w: 1, l: 2, h: 3 },
  { design: "3062", productId: "605", kind: "round", w: 1, l: 1, h: 3 },
];

/** Name of a shape for the parts list. */
export function shapeLabel(shape: BrickShape, lang: "fr" | "en") {
  const size = `${shape.w}x${shape.l}`;
  const names = {
    fr: { brick: `Brique ${size}`, plate: `Plaque ${size}`, slope: `Pente 45° ${size}`, round: "Brique ronde 1x1" },
    en: { brick: `Brick ${size}`, plate: `Plate ${size}`, slope: `Slope 45° ${size}`, round: "Round brick 1x1" },
  };
  return names[lang][shape.kind];
}

const estimateByStuds = (studs: number) => Number((0.02 + studs * 0.012).toFixed(3));

export const itemIdFor = (shape: BrickShape, colour: Colour) =>
  `GDS-${shape.productId}-${colour.gobricks}`;

export function buildCatalog(): Part[] {
  return shapes.flatMap((shape) =>
    colours.map((colour) => ({
      itemId: itemIdFor(shape, colour),
      shape,
      colour,
      unitPriceUsd: estimateByStuds(shape.w * shape.l),
    })),
  );
}

export type Availability = Set<string>; // available itemIds

/** Colours that can be used at all: their 1x1 brick must be available. */
export function usableColours(available: Availability): Colour[] {
  const oneByOne = shapes.find((s) => s.design === "3005")!;
  return colours.filter((c) => available.has(itemIdFor(oneByOne, c)));
}
