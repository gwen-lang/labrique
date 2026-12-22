import { NextResponse } from "next/server";
import { currentAdmin, sameOrigin } from "@/lib/auth";
import { backfill } from "@/lib/creations";

/** POST: add the models made before the dashboard existed, a batch per call. */
export async function POST(request: Request) {
  if (!sameOrigin(request) || !(await currentAdmin())) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  return NextResponse.json(await backfill());
}
