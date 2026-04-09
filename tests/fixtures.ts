import type {
  DashboardSnapshot,
  RunCycle,
  RunDetail,
  RunMatch,
  RunSummary,
  SystemStatus,
} from "@/lib/types";

export function createSystemStatus(overrides?: Partial<SystemStatus>): SystemStatus {
  return {
    capturedAt: "2026-04-09T00:00:00.000Z",
    host: {
      cpuPercent: 23,
      memoryUsedMb: 12_288,
      memoryTotalMb: 32_768,
      memoryPercent: 37.5,
    },
    source: {
      health: {
        ok: true,
        role: "indexer",
        chain: "bnb",
        error: null,
      },
      readiness: {
        ready: true,
        statusCode: 200,
        error: null,
      },
      indexer: {
        backfillComplete: true,
        nextBackfillBlock: null,
        backfillHeadBlock: 100,
        liveIndexedBlock: 120,
        latestQualifiedWindowHeadBlock: 120,
        error: null,
      },
    },
    matcher: {
      health: {
        ok: true,
        version: "2.0.0",
        environment: "test",
        workerId: "worker-0",
        workerBackend: "native-process",
        workerMode: "local",
        issues: [],
        error: null,
        warmed: true,
        gpus: [
          {
            index: 0,
            name: "GPU 0",
            utilizationGpuPercent: 17,
            memoryUsedMb: 4096,
            memoryTotalMb: 16384,
          },
        ],
      },
      metrics: {
        generationRatePerSec: 5_300_000,
        activeBatches: 0,
        workerUp: true,
        gpuCount: 1,
        walletsAttemptedTotal: 50_000_000,
        matchesFoundTotal: 1_200,
        gpus: [
          {
            index: 0,
            name: "GPU 0",
            utilizationGpuPercent: 17,
            memoryUsedMb: 4096,
            memoryTotalMb: 16384,
          },
        ],
        raw: {},
      },
    },
    ...overrides,
  };
}

export function createRunSummary(overrides?: Partial<RunSummary>): RunSummary {
  return {
    id: "run-1",
    status: "completed",
    seedKeyId: "seed-alpha",
    suffixLen: 1,
    durationMs: 3_600_000,
    startedAt: "2026-04-09T00:00:00.000Z",
    endsAt: "2026-04-09T01:00:00.000Z",
    finishedAt: "2026-04-09T01:00:00.000Z",
    matcherSessionId: "session-1",
    sessionStatus: "running",
    nextMatchCursor: 3,
    cycleCount: 4,
    totalIncomingTargets: 120,
    totalAppendedTargets: 120,
    totalDuplicateTargets: 6,
    totalPrunedTargets: 2,
    totalMatchedTargets: 36,
    totalAttemptedWallets: 5_000_000,
    activeUnmatchedCount: 84,
    activeBucketCount: 32,
    avgKeysPerSec: 4_800_000,
    peakKeysPerSec: 5_400_000,
    avgGpuUtil: 48,
    peakGpuUtil: 62,
    avgCpuUtil: 31,
    peakCpuUtil: 45,
    latestHostMemoryUsedMb: 12_288,
    latestHostMemoryTotalMb: 32_768,
    latestHostMemoryPercent: 37.5,
    errorCount: 0,
    matchRate: 0.3,
    appendAcceptanceRate: 1,
    duplicateRate: 0.05,
    pruneRate: 0.02,
    yieldPerMillionAttempts: 7.2,
    ...overrides,
  };
}

export function createRunCycle(overrides?: Partial<RunCycle>): RunCycle {
  return {
    id: crypto.randomUUID(),
    runId: "run-1",
    cycleIndex: 1,
    scheduledAt: "2026-04-09T00:00:00.000Z",
    sourceFetchedAt: "2026-04-09T00:00:00.100Z",
    sourceWalletCount: 30,
    appendMode: "json",
    matcherSessionStatus: "running",
    incomingTargetCount: 30,
    appendedTargetCount: 30,
    duplicateTargetCount: 0,
    prunedTargetCount: 0,
    matchedTargetCount: 12,
    attemptedWallets: 1_200_000,
    generatorRatePerSec: 5_400_000,
    matcherStartedAt: "2026-04-09T00:00:00.100Z",
    matcherFinishedAt: "2026-04-09T00:00:03.900Z",
    matcherDurationMs: 3800,
    gpuUtilPercent: 57,
    gpuMemoryUsedMb: 4096,
    cpuUtilPercent: 33,
    hostMemoryUsedMb: 12_288,
    hostMemoryTotalMb: 32_768,
    hostMemoryPercent: 37.5,
    sessionTotalAppendedTargets: 30,
    sessionTotalMatchedTargets: 12,
    activeUnmatchedCount: 18,
    activeBucketCount: 12,
    status: "matched",
    errorMessage: null,
    sourceWindowLabel: "Blocks 111-120",
    sourceWindowStartBlock: 111,
    sourceWindowEndBlock: 120,
    sourceHeadBlock: 120,
    matchRate: 0.4,
    appendAcceptanceRate: 1,
    yieldPerMillionAttempts: 10,
    ...overrides,
  };
}

export function createRunMatch(overrides?: Partial<RunMatch>): RunMatch {
  return {
    id: crypto.randomUUID(),
    runId: "run-1",
    cycleId: null,
    discoveredAt: "2026-04-09T00:00:03.500Z",
    originalAddress: "0x1111111111111111111111111111111111111111",
    generatedAddress: "0xaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
    matchedSuffix: "1",
    streamId: 11,
    round: 7,
    foundId: 3,
    createdAt: "2026-04-09T00:00:03.500Z",
    ...overrides,
  };
}

export function createRunDetail(overrides?: Partial<RunDetail>): RunDetail {
  return {
    ...createRunSummary(),
    stopRequestedAt: null,
    cycles: [createRunCycle()],
    matchCount: 1,
    ...overrides,
  };
}

export function createSnapshot(overrides?: Partial<DashboardSnapshot>): DashboardSnapshot {
  return {
    generatedAt: "2026-04-09T00:00:00.000Z",
    activeRun: null,
    runs: [createRunSummary()],
    overallMetrics: {
      totalRuns: 1,
      activeRuns: 0,
      completedRuns: 1,
      totalIncomingTargets: 120,
      totalAppendedTargets: 120,
      totalMatchedTargets: 36,
      totalAttemptedWallets: 5_000_000,
      overallMatchRate: 0.3,
      latestKeysPerSec: 5_300_000,
      latestGpuUtil: 17,
      latestCpuUtil: 23,
      latestHostMemoryPercent: 37.5,
    },
    systemStatus: createSystemStatus(),
    availableSeedKeys: ["seed-alpha", "seed-beta"],
    ...overrides,
  };
}
