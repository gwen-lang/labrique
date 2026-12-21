// The La Brique signature: "Le Tenon" — a 2×1 plate seen from above,
// ultramarine with two stud-yellow studs, beside a serif wordmark.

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
  suffix = false,
  suffixClass = "text-outremer",
}: {
  className?: string;
  suffix?: boolean;
  suffixClass?: string;
}) {
  return (
    <span className={`inline-flex items-center gap-2.5 ${className}`}>
      <LogoMark />
      <span className="font-display text-[26px] leading-none tracking-[-0.01em]">
        <em className="italic">la</em> brique
        {suffix && (
          <span className={`ml-0.5 align-super font-mono text-[10px] tracking-normal ${suffixClass}`}>
            .ai
          </span>
        )}
      </span>
    </span>
  );
}
