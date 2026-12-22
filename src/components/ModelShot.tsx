import Image from "next/image";
import { models, type ModelName } from "@/data/models";

/** A rendered brick model (real brick geometry, see src/data/models.ts). */
export default function ModelShot({
  model,
  alt,
  className,
  thumb = false,
  priority = false,
  sizes = "(min-width: 1024px) 560px, 100vw",
}: {
  model: ModelName;
  alt: string;
  className?: string;
  thumb?: boolean;
  priority?: boolean;
  sizes?: string;
}) {
  const img = thumb ? models[model].thumb : models[model].image;
  return (
    <Image
      src={img.src}
      width={img.width}
      height={img.height}
      alt={alt}
      sizes={sizes}
      priority={priority}
      className={`object-contain ${className ?? ""}`}
    />
  );
}

/** The model's front elevation drawn as an architect's line plan. */
export function Blueprint({ model, label, className }: { model: ModelName; label: string; className?: string }) {
  const cells = models[model].elevation as readonly (readonly [number, number])[];
  const xs = cells.map((c) => c[0]);
  const ys = cells.map((c) => c[1]);
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const maxY = Math.max(...ys);
  const S = 12;
  const pad = 24;
  const W = (maxX - minX + 1) * S + pad * 2;
  const H = (maxY + 1) * S * 1.2 + pad * 2;
  const set = new Set(cells.map(([x, y]) => `${x},${y}`));
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className={className} role="img" aria-label={label}>
      {cells.map(([x, y]) => {
        const px = pad + (x - minX) * S;
        const py = pad + (maxY - y) * S * 1.2;
        return (
          <g key={`${x},${y}`}>
            <rect x={px + 0.75} y={py + 0.75} width={S - 1.5} height={S * 1.2 - 1.5} rx={1.5} fill={(x + y) % 3 === 0 ? "#dfe1fd" : "#ffffff"} stroke="#2b37e8" strokeWidth={1} />
            {!set.has(`${x},${y + 1}`) && <rect x={px + 3} y={py - 2} width={S - 6} height={2.5} rx={0.8} fill="#fff" stroke="#2b37e8" strokeWidth={0.9} />}
          </g>
        );
      })}
      <g stroke="#2b37e8" strokeWidth={1}>
        <line x1={pad} x2={W - pad} y1={H - 8} y2={H - 8} />
        <line x1={pad} x2={pad} y1={H - 13} y2={H - 3} />
        <line x1={W - pad} x2={W - pad} y1={H - 13} y2={H - 3} />
        <line x1={W - 10} x2={W - 10} y1={pad} y2={H - pad} />
        <line x1={W - 15} x2={W - 5} y1={pad} y2={pad} />
        <line x1={W - 15} x2={W - 5} y1={H - pad} y2={H - pad} />
      </g>
    </svg>
  );
}
