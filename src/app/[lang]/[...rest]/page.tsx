import { notFound } from "next/navigation";

// Any unknown path under /fr or /en renders the branded 404 (not-found.tsx).
export default function CatchAll() {
  notFound();
}
