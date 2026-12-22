import { NextResponse } from "next/server";
import { z } from "zod";
import { currentAdmin, sameOrigin } from "@/lib/auth";
import { adminUpdateOrder, ORDER_STATUSES } from "@/lib/orders";

const bodySchema = z.object({ status: z.enum(ORDER_STATUSES).optional(), note: z.string().trim().min(1).max(1000).optional() });

export async function PATCH(request: Request, ctx: RouteContext<"/api/admin/orders/[id]">) {
  if (!sameOrigin(request) || !(await currentAdmin())) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "invalid" }, { status: 400 });
  const order = await adminUpdateOrder((await ctx.params).id, parsed.data);
  return order ? NextResponse.json({ ok: true }) : NextResponse.json({ error: "not_found" }, { status: 404 });
}
