import type { Metadata } from "next";

export const metadata: Metadata = { title: "Admin · Brique Brique", robots: { index: false, follow: false } };

// Access is checked by each page, next to the data it reads.
export default function AdminLayout({ children }: LayoutProps<"/[lang]/admin">) {
  return children;
}
