import { NextResponse } from "next/server";
import { z } from "zod";
import { currentUser, sameOrigin } from "@/lib/auth";
import { deleteCreation, ownCreation, updateCreation } from "@/lib/creations";
import { JOB_ID } from "@/lib/jobs";

// Rename or delete one of the signed-in customer's creations.

async function own(request: Request, ctx: RouteContext<"/api/creations/[id]">) {
  if (!sameOrigin(request)) return { error: NextResponse.json({ error: "forbidden" }, { status: 403 }) };
  const user = await currentUser();
  if (!user) return { error: NextResponse.json({ error: "unauthorized" }, { status: 401 }) };
  const { id } = await ctx.params;
  const creation = JOB_ID.test(id) ? await ownCreation(id, user.id) : null;
  if (!creation) return { error: NextResponse.json({ error: "not_found" }, { status: 404 }) };
  return { user, creation };
}

export async function PATCH(request: Request, ctx: RouteContext<"/api/creations/[id]">) {
  const found = await own(request, ctx);
  if (found.error) return found.error;
  const parsed = z.object({ title: z.string().trim().min(1).max(80) }).safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "invalid" }, { status: 400 });
  await updateCreation(found.creation.id, found.creation.createdAt, (c) => ({ ...c, title: parsed.data.title }));
  return NextResponse.json({ ok: true });
}

export async function DELETE(request: Request, ctx: RouteContext<"/api/creations/[id]">) {
  const found = await own(request, ctx);
  if (found.error) return found.error;
  if (found.creation.status === "running") return NextResponse.json({ error: "running" }, { status: 409 });
  await deleteCreation(found.creation, found.user.id);
  return NextResponse.json({ ok: true });
}
