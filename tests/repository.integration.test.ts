import { beforeEach, describe, expect, it } from "vitest";

import { getRunDetail } from "@/lib/dashboard";
import { resetConfigCacheForTests } from "@/lib/config";
import { resetDatabaseForTests } from "@/lib/db/client";
import {
  createRun,
  insertRunCycle,
  refreshRunAggregates,
} from "@/lib/runs/repository";
import { resetRunManagerForTests } from "@/lib/runs/manager";
import { resetSystemStatusCacheForTests } from "@/lib/services/system-status";

describe("run aggregate persistence", () => {
  beforeEach(async () => {
    process.env.DATABASE_URL = ":memory:";
    resetConfigCacheForTests();
    resetSystemStatusCacheForTests();
    resetRunManagerForTests();
    await resetDatabaseForTests();
  });

  it("rolls v2 cycle totals up into the run summary", async () => {
    const now = Date.now();
    const run = await createRun({
      durationMs: 1000,
      now,
      seedKeyId: "seed-alpha",
      suffixLen: 1,
    });

    await insertRunCycle({
      id: crypto.randomUUID(),
      runId: run.id,
      cycleIndex: 1,
      scheduledAt: now,
      sourceFetchedAt: now,
      sourceWalletCount: 10,
      appendMode: "json",
      matcherSessionStatus: "running",
      incomingTargetCount: 10,
      appendedTargetCount: 10,
      duplicateTargetCount: 0,
      prunedTargetCount: 0,
      matchedTargetCount: 4,
      attemptedWallets: 1000,
      generatorRatePerSec: 2000,
      matcherStartedAt: now,
      matcherFinishedAt: now + 200,
      matcherDurationMs: 200,
      gpuUtilPercent: 30,
      gpuMemoryUsedMb: 3000,
      cpuUtilPercent: 20,
      hostMemoryUsedMb: 8000,
      hostMemoryTotalMb: 16000,
      hostMemoryPercent: 50,
      sessionTotalAppendedTargets: 10,
      sessionTotalMatchedTargets: 4,
      activeUnmatchedCount: 6,
      activeBucketCount: 4,
      status: "matched",
      errorMessage: null,
      sourceWindowLabel: "Blocks 1-10",
      sourceWindowStartBlock: 1,
      sourceWindowEndBlock: 10,
      sourceHeadBlock: 10,
      createdAt: now,
    });

    await insertRunCycle({
      id: crypto.randomUUID(),
      runId: run.id,
      cycleIndex: 2,
      scheduledAt: now + 250,
      sourceFetchedAt: now + 250,
      sourceWalletCount: 8,
      appendMode: "json",
      matcherSessionStatus: "running",
      incomingTargetCount: 8,
      appendedTargetCount: 8,
      duplicateTargetCount: 0,
      prunedTargetCount: 0,
      matchedTargetCount: 0,
      attemptedWallets: 1500,
      generatorRatePerSec: 3000,
      matcherStartedAt: now + 250,
      matcherFinishedAt: now + 500,
      matcherDurationMs: 250,
      gpuUtilPercent: 50,
      gpuMemoryUsedMb: 3100,
      cpuUtilPercent: 40,
      hostMemoryUsedMb: 8200,
      hostMemoryTotalMb: 16000,
      hostMemoryPercent: 51.25,
      sessionTotalAppendedTargets: 18,
      sessionTotalMatchedTargets: 4,
      activeUnmatchedCount: 14,
      activeBucketCount: 8,
      status: "no_match",
      errorMessage: null,
      sourceWindowLabel: "Blocks 11-20",
      sourceWindowStartBlock: 11,
      sourceWindowEndBlock: 20,
      sourceHeadBlock: 20,
      createdAt: now + 250,
    });

    await refreshRunAggregates(run.id);

    const detail = await getRunDetail(run.id);
    expect(detail?.cycleCount).toBe(2);
    expect(detail?.totalIncomingTargets).toBe(18);
    expect(detail?.totalAppendedTargets).toBe(18);
    expect(detail?.totalMatchedTargets).toBe(4);
    expect(detail?.avgKeysPerSec).toBe(2500);
    expect(detail?.peakGpuUtil).toBe(50);
    expect(detail?.avgCpuUtil).toBe(30);
    expect(detail?.matchRate).toBeCloseTo(4 / 18);
  });
});
