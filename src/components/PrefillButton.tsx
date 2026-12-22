"use client";

import { emit, PREFILL } from "./events";

export default function PrefillButton({
  idea,
  children,
  className,
}: {
  idea: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <button type="button" className={className} onClick={() => emit(PREFILL, { idea })}>
      {children}
    </button>
  );
}
