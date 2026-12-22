import { connection, NextResponse } from "next/server";
import { connectionStatus } from "@/lib/buymebricks";

// Checks the BuyMeBricks partner connection. Returns counts and the shape of
// the API's reply, never the token or prices.
export async function GET() {
  await connection();
  try {
    return NextResponse.json(await connectionStatus());
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "failed" }, { status: 500 });
  }
}
