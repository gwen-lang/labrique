// The "pièce unique" seal: a rotating ring of mono text around the logomark.
export default function Stamp({
  text,
  className = "h-28 w-28",
  spin = true,
}: {
  text: string;
  className?: string;
  spin?: boolean;
}) {
  const id = "stamp-path";
  return (
    <svg viewBox="0 0 120 120" className={className} aria-hidden="true">
      <circle cx="60" cy="60" r="58" fill="#2b37e8" />
      <g className={spin ? "stamp-spin" : undefined}>
        <defs>
          <path id={id} d="M60,60 m-44,0 a44,44 0 1,1 88,0 a44,44 0 1,1 -88,0" />
        </defs>
        <text fill="#ffffff" style={{ fontFamily: "var(--font-geist-mono)", fontSize: 9.5 }}>
          <textPath href={`#${id}`} textLength="272" lengthAdjust="spacing">{text}</textPath>
        </text>
      </g>
      <rect x="40" y="48" width="40" height="24" rx="6" fill="#ffffff" opacity=".12" />
      <circle cx="52" cy="60" r="6" fill="#ffc83d" />
      <circle cx="68" cy="60" r="6" fill="#ffc83d" />
    </svg>
  );
}
