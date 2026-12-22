// The Brique Brique signature: "Le Tenon" — a 2×1 plate seen from above,
// ultramarine with two stud-yellow studs (one per "brique"), beside a serif wordmark.

export function LogoMark({ className = "h-6 w-10" }: { className?: string }) {
  return (
    <svg viewBox="0 0 40 24" className={className} aria-hidden="true">
      <rect width="40" height="24" rx="6" fill="#2b37e8" />
      <circle cx="12" cy="12" r="5.5" fill="#ffc83d" />
      <circle cx="28" cy="12" r="5.5" fill="#ffc83d" />
      <circle cx="12" cy="12" r="5.5" fill="none" stroke="#0f1430" strokeOpacity=".18" strokeWidth="1" />
      <circle cx="28" cy="12" r="5.5" fill="none" stroke="#0f1430" strokeOpacity=".18" strokeWidth="1" />
    </svg>
  );
}

export default function Logo({
  className = "",
}: {
  className?: string;
}) {
  return (
    <span className={`inline-flex items-center gap-2.5 ${className}`}>
      <LogoMark />
      <span className="font-display text-[26px] leading-none tracking-[-0.01em]">
        <em className="italic">brique</em> brique
      </span>
    </span>
  );
}
