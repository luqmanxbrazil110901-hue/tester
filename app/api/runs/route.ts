import { NextResponse } from "next/server";

import { toApiErrorCode } from "@/lib/api-errors";
import { getDashboardSnapshot } from "@/lib/dashboard";
import { getRunManager } from "@/lib/runs/manager";
import { startRunSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET() {
  const manager = getRunManager();
  await manager.initialize();

  return NextResponse.json(await getDashboardSnapshot(), {
    headers: { "Cache-Control": "no-store" },
  });
}

export async function POST(request: Request) {
  const manager = getRunManager();
  await manager.initialize();

  const payload = await request.json().catch(() => null);
  const parsed = startRunSchema.safeParse(payload);

  if (!parsed.success) {
    return NextResponse.json(
      {
        details: parsed.error.flatten(),
        errorCode: "INVALID_RUN_INPUT",
      },
      { status: 400 },
    );
  }

  try {
    const run = await manager.startRun(parsed.data);
    return NextResponse.json({ run }, { status: 201 });
  } catch (error) {
    const errorCode = toApiErrorCode(error);
    const status = errorCode === "RUN_ALREADY_ACTIVE" ? 409 : 500;

    return NextResponse.json({ errorCode }, { status });
  }
}
