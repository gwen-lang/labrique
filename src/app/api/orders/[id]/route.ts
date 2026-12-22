import { NextResponse } from "next/server";
import { getOrder, publicOrder, tokenMatches } from "@/lib/orders";

// GET /api/orders/<id>?k=<token> -> the customer's view of their order.

export async function GET(request: Request, ctx: RouteContext<"/api/orders/[id]">) {
  const { id } = await ctx.params;
  const token = new URL(request.url).searchParams.get("k");
  const order = await getOrder(id);
  if (!order || !tokenMatches(order, token)) return NextResponse.json({ error: "not_found" }, { status: 404 });
  return NextResponse.json(publicOrder(order));
}
