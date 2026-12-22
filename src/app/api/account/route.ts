import { admin } from "@netlify/identity";
import { NextResponse } from "next/server";
import { currentUser, sameOrigin } from "@/lib/auth";
import { forgetUser } from "@/lib/creations";
import { detachOrders } from "@/lib/orders";

/** DELETE: erase the customer's creations, unlink their orders, close the account. */
export async function DELETE(request: Request) {
  if (!sameOrigin(request)) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  try {
    await detachOrders(user.id);
    await forgetUser(user.id);
    await admin.deleteUser(user.id);
    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error("could not delete the account", e);
    return NextResponse.json({ error: "failed" }, { status: 502 });
  }
}
