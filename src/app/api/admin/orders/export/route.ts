import { currentAdmin } from "@/lib/auth";
import { isTestOrder, listOrders } from "@/lib/orders";

/** One CSV cell. A leading = + - @ would run as a formula in Excel, so it is quoted out. */
const cell = (v: unknown) => {
  let s = v == null ? "" : String(v);
  if (typeof v === "string" && /^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return `"${s.replace(/"/g, '""')}"`;
};

/** GET: every order as a CSV file that Excel and Google Sheets open directly. */
export async function GET() {
  if (!(await currentAdmin())) return new Response("Forbidden", { status: 403 });
  const head = ["order", "created", "status", "test", "title", "parts", "price_eur", "supplier_cost_eur", "name", "email", "phone", "address", "postal_code", "city", "state", "country", "tracking"];
  const rows = (await listOrders()).map((o) => [
    o.id, new Date(o.createdAt).toISOString(), o.status, isTestOrder(o) ? "yes" : "no", o.title, o.partCount, o.quote.priceEur, o.quote.costEur,
    o.shipping.name, o.shipping.email, o.shipping.phone, [o.shipping.line1, o.shipping.line2].filter(Boolean).join(", "),
    o.shipping.postalCode, o.shipping.city, o.shipping.state, o.shipping.country, o.tracking?.number,
  ]);
  const csv = "\ufeff" + [head, ...rows].map((r) => r.map(cell).join(",")).join("\r\n");
  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="brique-brique-orders-${new Date().toISOString().slice(0, 10)}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
