"use client";

import { useEffect, useState } from "react";

export default function PromptTicker({
  prompts,
  quotes = ["“", "”"],
}: {
  prompts: string[];
  quotes?: [string, string];
}) {
  const [i, setI] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setI((n) => (n + 1) % prompts.length), 3200);
    return () => clearInterval(id);
  }, [prompts.length]);
  return (
    <span key={i} className="prompt-swap inline-block">
      {quotes[0]}
      {prompts[i]}
      {quotes[1]}
    </span>
  );
}
