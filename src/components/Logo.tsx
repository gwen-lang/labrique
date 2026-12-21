export default function Logo({ className = "" }: { className?: string }) {
  return (
    <span className={`inline-flex items-center gap-2 ${className}`}>
      <svg viewBox="0 0 32 24" className="h-6 w-8" aria-hidden="true">
        <rect x="0" y="6" width="32" height="18" rx="3" fill="#b5452f" />
        <rect x="5" y="1" width="8" height="6" rx="2" fill="#b5452f" />
        <rect x="19" y="1" width="8" height="6" rx="2" fill="#b5452f" />
        <rect x="0" y="6" width="32" height="3" fill="#8f3220" opacity=".35" />
      </svg>
      <span className="font-display text-xl font-semibold tracking-tight">
        La Brique
      </span>
    </span>
  );
}
