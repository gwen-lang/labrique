import { connection, NextResponse } from "next/server";
import { connectionStatus, lookupDesigns } from "@/lib/buymebricks";

// Checks the BuyMeBricks partner connection. Returns counts and the shape of
// the API's reply, never the token or prices.
export async function GET(request: Request) {
  await connection();
  try {
    const designs = new URL(request.url).searchParams.get("designs");
    if (designs) return NextResponse.json(await lookupDesigns(designs.split(",").filter((d) => /^[0-9a-z]+$/i.test(d)).slice(0, 50)));
    return NextResponse.json(await connectionStatus());
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "failed" }, { status: 500 });
  }
}
