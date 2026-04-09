import { NextResponse } from "next/server";

import { getRunDetail } from "@/lib/dashboard";
import { getRunManager } from "@/lib/runs/manager";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const manager = getRunManager();
  await manager.initialize();

  const { id } = await context.params;
  const run = await getRunDetail(id);

  if (!run) {
    return NextResponse.json({ errorCode: "RUN_NOT_FOUND" }, { status: 404 });
  }

  return NextResponse.json(
    { run },
    { headers: { "Cache-Control": "no-store" } },
  );
}
