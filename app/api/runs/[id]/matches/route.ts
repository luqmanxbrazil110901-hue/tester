import { NextResponse } from "next/server";

import { getRunDetail, getRunMatchPage } from "@/lib/dashboard";
import { getRunManager } from "@/lib/runs/manager";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const manager = getRunManager();
  await manager.initialize();

  const { id } = await context.params;
  const run = await getRunDetail(id);

  if (!run) {
    return NextResponse.json({ errorCode: "RUN_NOT_FOUND" }, { status: 404 });
  }

  const url = new URL(request.url);
  const cursor = url.searchParams.get("cursor");
  const limit = Number.parseInt(url.searchParams.get("limit") ?? "25", 10);
  const page = await getRunMatchPage(id, cursor, Number.isFinite(limit) ? limit : 25);

  return NextResponse.json(page, {
    headers: { "Cache-Control": "no-store" },
  });
}
