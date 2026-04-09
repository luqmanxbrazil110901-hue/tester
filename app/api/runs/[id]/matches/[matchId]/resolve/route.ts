import { NextResponse } from "next/server";

import { getRunDetail, getRunMatch } from "@/lib/dashboard";
import { getRunManager } from "@/lib/runs/manager";
import { MatcherClient } from "@/lib/services/matcher-client";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function POST(
  _request: Request,
  context: { params: Promise<{ id: string; matchId: string }> },
) {
  const manager = getRunManager();
  await manager.initialize();

  const { id, matchId } = await context.params;
  const [run, match] = await Promise.all([getRunDetail(id), getRunMatch(matchId)]);

  if (!run || !match || match.runId !== id) {
    return NextResponse.json({ errorCode: "MATCH_NOT_FOUND" }, { status: 404 });
  }

  if (!run.seedKeyId) {
    return NextResponse.json(
      { errorCode: "RUN_SEED_KEY_REQUIRED" },
      { status: 500 },
    );
  }

  try {
    const matcherClient = new MatcherClient();
    const resolved = await matcherClient.resolveMatch({
      seedKeyId: run.seedKeyId,
      streamId: match.streamId,
      round: match.round,
      foundId: match.foundId,
    });

    return NextResponse.json({ resolved });
  } catch {
    return NextResponse.json(
      { errorCode: "MATCH_RESOLVE_FAILED" },
      { status: 502 },
    );
  }
}
