import { beforeEach, describe, expect, it, vi } from "vitest";

import { getRunDetail } from "@/lib/dashboard";
import { resetConfigCacheForTests } from "@/lib/config";
import { resetDatabaseForTests } from "@/lib/db/client";
import { createRun } from "@/lib/runs/repository";
import {
  resetRunManagerForTests,
  RunManager,
} from "@/lib/runs/manager";
import { resetSystemStatusCacheForTests } from "@/lib/services/system-status";
import type {
  MatcherAppendSummary,
  MatcherMatchPage,
  MatcherRollingSessionSummary,
  SourceWindowNormalized,
  SystemStatus,
} from "@/lib/types";
import { createSystemStatus } from "@/tests/fixtures";

describe("RunManager integration", () => {
  beforeEach(async () => {
    process.env.DATABASE_URL = ":memory:";
    resetConfigCacheForTests();
    resetSystemStatusCacheForTests();
    resetRunManagerForTests();
    await resetDatabaseForTests();
  });

  it("completes a successful timed v2 run and persists match analytics", async () => {
    const manager = new RunManager({
      cycleIntervalMs: 1,
      getSystemStatusFn: createStatusSequence([
        createMetricStatus(1_000_000, 5_000_000),
        createMetricStatus(2_500_000, 5_100_000),
      ]),
      sleepFn: (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
      sourceClient: {
        getLatestUniqueWindow: vi.fn().mockResolvedValue(
          createWindow([
            "0x1111111111111111111111111111111111111111",
            "0x2222222222222222222222222222222222222222",
          ]),
        ),
      } as never,
      matcherClient: createMatcherClient({
        appendJson: createAppendSummary({
          acceptedCount: 2,
          activeUnmatchedCount: 1,
          incomingCount: 2,
        }),
        matchPages: [
          createMatchPage({
            hasMore: false,
            matches: [
              {
                discoveredAt: "2026-04-09T00:00:03.500Z",
                foundId: 3,
                generatedAddress:
                  "0xaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
                matchedSuffix: "1",
                originalAddress:
                  "0x1111111111111111111111111111111111111111",
                round: 7,
                streamId: 11,
              },
            ],
            nextCursor: 1,
          }),
        ],
        session: createSessionSummary({
          activeBucketCount: 1,
          activeUnmatchedCount: 1,
          nextMatchCursor: 1,
          totalAppendedCount: 2,
          totalMatchedCount: 1,
        }),
      }),
    });

    const run = await manager.startRun({
      durationMinutes: 0.0004,
      seedKeyId: "seed-alpha",
      suffixLen: 1,
    });
    await manager.waitForRun(run!.id);

    const detail = await getRunDetail(run!.id);

    expect(detail?.status).toBe("completed");
    expect(detail?.seedKeyId).toBe("seed-alpha");
    expect(detail?.cycleCount).toBeGreaterThan(0);
    expect(detail?.totalAppendedTargets).toBeGreaterThan(0);
    expect(detail?.totalMatchedTargets).toBeGreaterThan(0);
    expect(detail?.matchCount).toBeGreaterThan(0);
    expect(detail?.cycles[0]?.appendMode).toBe("json");
    expect(detail?.cycles[0]?.status).toBe("matched");
  });

  it("records empty windows without appending targets", async () => {
    const matcherClient = createMatcherClient();

    const manager = new RunManager({
      cycleIntervalMs: 1,
      getSystemStatusFn: createStatusSequence([
        createMetricStatus(100, 5_000_000),
        createMetricStatus(100, 5_000_000),
      ]),
      sleepFn: (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
      sourceClient: {
        getLatestUniqueWindow: vi.fn().mockResolvedValue(createWindow([])),
      } as never,
      matcherClient,
    });

    const run = await manager.startRun({
      durationMinutes: 0.00025,
      seedKeyId: "seed-alpha",
      suffixLen: 1,
    });
    await manager.waitForRun(run!.id);

    const detail = await getRunDetail(run!.id);
    expect(detail?.cycles[0]?.status).toBe("empty_window");
    expect(matcherClient.appendJson).not.toHaveBeenCalled();
    expect(matcherClient.appendPacked).not.toHaveBeenCalled();
  });

  it("marks the run as completed_with_errors when the source is not ready", async () => {
    const notReady = createSystemStatus({
      source: {
        ...createSystemStatus().source,
        readiness: {
          ready: false,
          statusCode: 503,
          error: "backfill pending",
        },
      },
    });

    const manager = new RunManager({
      cycleIntervalMs: 1,
      getSystemStatusFn: createStatusSequence([notReady, notReady]),
      sleepFn: (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
      sourceClient: {
        getLatestUniqueWindow: vi.fn(),
      } as never,
      matcherClient: createMatcherClient(),
    });

    const run = await manager.startRun({
      durationMinutes: 0.00025,
      seedKeyId: "seed-alpha",
      suffixLen: 1,
    });
    await manager.waitForRun(run!.id);

    const detail = await getRunDetail(run!.id);
    expect(detail?.status).toBe("completed_with_errors");
    expect(detail?.cycles[0]?.status).toBe("source_not_ready");
  });

  it("captures matcher append failures as cycle errors and still finishes the run", async () => {
    const manager = new RunManager({
      cycleIntervalMs: 1,
      getSystemStatusFn: createStatusSequence([
        createMetricStatus(100, 5_000_000),
        createMetricStatus(100, 5_000_000),
      ]),
      sleepFn: (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
      sourceClient: {
        getLatestUniqueWindow: vi
          .fn()
          .mockResolvedValue(
            createWindow(["0x1111111111111111111111111111111111111111"]),
          ),
      } as never,
      matcherClient: createMatcherClient({
        appendError: new Error("matcher exploded"),
      }),
    });

    const run = await manager.startRun({
      durationMinutes: 0.0003,
      seedKeyId: "seed-alpha",
      suffixLen: 1,
    });
    await manager.waitForRun(run!.id);

    const detail = await getRunDetail(run!.id);
    expect(detail?.status).toBe("completed_with_errors");
    expect(detail?.cycles[0]?.status).toBe("matcher_error");
  });

  it("enforces the one-active-run rule", async () => {
    const manager = new RunManager({
      cycleIntervalMs: 10,
      getSystemStatusFn: createStatusSequence([
        createMetricStatus(100, 5_000_000),
        createMetricStatus(100, 5_000_000),
      ]),
      sleepFn: (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
      sourceClient: {
        getLatestUniqueWindow: vi.fn().mockResolvedValue(createWindow([])),
      } as never,
      matcherClient: createMatcherClient(),
    });

    const run = await manager.startRun({
      durationMinutes: 0.01,
      seedKeyId: "seed-alpha",
      suffixLen: 1,
    });

    await expect(
      manager.startRun({
        durationMinutes: 0.01,
        seedKeyId: "seed-beta",
        suffixLen: 2,
      }),
    ).rejects.toThrow("RUN_ALREADY_ACTIVE");

    await manager.stopRun(run!.id);
    await manager.waitForRun(run!.id);
  });

  it("resumes an already-active run from persisted state", async () => {
    const existingRun = await createRun({
      durationMs: 30,
      now: Date.now(),
      seedKeyId: "seed-alpha",
      suffixLen: 1,
    });

    const manager = new RunManager({
      cycleIntervalMs: 1,
      getSystemStatusFn: createStatusSequence([
        createMetricStatus(1_000_000, 5_000_000),
        createMetricStatus(1_500_000, 5_100_000),
      ]),
      sleepFn: (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
      sourceClient: {
        getLatestUniqueWindow: vi
          .fn()
          .mockResolvedValue(
            createWindow(["0x1111111111111111111111111111111111111111"]),
          ),
      } as never,
      matcherClient: createMatcherClient({
        appendJson: createAppendSummary(),
        session: createSessionSummary({
          activeBucketCount: 1,
          activeUnmatchedCount: 0,
          nextMatchCursor: 0,
          totalAppendedCount: 1,
          totalMatchedCount: 0,
        }),
      }),
    });

    await manager.initialize();
    await manager.waitForRun(existingRun.id);

    const detail = await getRunDetail(existingRun.id);
    expect(detail?.status).toBe("completed");
    expect(detail?.cycleCount).toBeGreaterThan(0);
  });
});

function createWindow(wallets: string[]): SourceWindowNormalized {
  return {
    wallets,
    windowLabel: "Blocks 111-120",
    windowStartBlock: 111,
    windowEndBlock: 120,
    sourceHeadBlock: 120,
    raw: {},
  };
}

function createMetricStatus(
  walletsAttemptedTotal: number,
  generationRatePerSec: number,
): SystemStatus {
  return createSystemStatus({
    matcher: {
      ...createSystemStatus().matcher,
      metrics: {
        ...createSystemStatus().matcher.metrics,
        generationRatePerSec,
        walletsAttemptedTotal,
      },
    },
  });
}

function createStatusSequence(statuses: SystemStatus[]) {
  let index = 0;
  return vi.fn(async () => statuses[Math.min(index++, statuses.length - 1)]);
}

function createAppendSummary(
  overrides?: Partial<MatcherAppendSummary>,
): MatcherAppendSummary {
  return {
    incomingCount: 1,
    acceptedCount: 1,
    duplicateCount: 0,
    prunedCount: 0,
    activeUnmatchedCount: 1,
    activeBucketCount: 1,
    ...overrides,
  };
}

function createMatchPage(
  overrides?: Partial<MatcherMatchPage>,
): MatcherMatchPage {
  return {
    cursor: 0,
    nextCursor: 0,
    hasMore: false,
    matches: [],
    ...overrides,
  };
}

function createSessionSummary(
  overrides?: Partial<MatcherRollingSessionSummary>,
): MatcherRollingSessionSummary {
  return {
    sessionId: "session-1",
    status: "running",
    seedKeyId: "seed-alpha",
    suffixLen: 1,
    maxUnmatchedTargets: 1_000_000,
    startedAt: "2026-04-09T00:00:00.000Z",
    activeUnmatchedCount: 0,
    activeBucketCount: 0,
    totalAppendedCount: 0,
    totalMatchedCount: 0,
    totalPrunedCount: 0,
    nextStreamBase: 1,
    nextMatchCursor: 0,
    ...overrides,
  };
}

function createMatcherClient(options?: {
  appendError?: Error;
  appendJson?: MatcherAppendSummary;
  matchPages?: MatcherMatchPage[];
  session?: MatcherRollingSessionSummary;
}) {
  const session = options?.session ?? createSessionSummary();
  const matchPages = options?.matchPages ?? [createMatchPage()];
  let pageIndex = 0;

  return {
    createRollingSession: vi.fn().mockResolvedValue(session),
    appendJson: options?.appendError
      ? vi.fn().mockRejectedValue(options.appendError)
      : vi.fn().mockResolvedValue(options?.appendJson ?? createAppendSummary()),
    appendPacked: vi.fn().mockResolvedValue(createAppendSummary()),
    getRollingSessionMatches: vi.fn().mockImplementation(async () => {
      const page = matchPages[Math.min(pageIndex, matchPages.length - 1)];
      pageIndex += 1;
      return page;
    }),
    getRollingSession: vi.fn().mockResolvedValue(session),
    stopRollingSession: vi.fn().mockResolvedValue(undefined),
    deleteRollingSession: vi.fn().mockResolvedValue(undefined),
  } as never;
}
