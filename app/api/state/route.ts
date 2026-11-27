import { NextResponse, connection } from "next/server";
import { engineStatus } from "@/lib/ai/engine";
import { getState, resetState } from "@/lib/data/store";

/** Full fund snapshot + which AI engine is active. */
export async function GET() {
  await connection();
  const state = await getState();
  return NextResponse.json({ state, engine: engineStatus() });
}

/** Reset the demo dataset (used by the "reset sample data" button). */
export async function POST(request: Request) {
  const body = (await request.json().catch(() => ({}))) as { action?: string };
  const state = body?.action === "reset" ? await resetState() : await getState();
  return NextResponse.json({ state, engine: engineStatus() });
}
