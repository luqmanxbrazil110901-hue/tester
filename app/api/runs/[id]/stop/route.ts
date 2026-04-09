import { NextResponse } from "next/server";

import { getRunManager } from "@/lib/runs/manager";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function POST(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const manager = getRunManager();
  await manager.initialize();

  const { id } = await context.params;
  const run = await manager.stopRun(id);

  if (!run) {
    return NextResponse.json({ errorCode: "RUN_NOT_ACTIVE" }, { status: 404 });
  }

  return NextResponse.json({ run });
}
