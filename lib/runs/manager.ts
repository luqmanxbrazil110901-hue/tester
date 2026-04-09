import type { RunRow } from "@/db/schema";
import { getConfig } from "@/lib/config";
import { getRunDetail } from "@/lib/dashboard";
import {
  clearRunSession,
  createRun,
  getActiveRunRow,
  getLatestCycle,
  getResumableRuns,
  getRunRowById,
  getRunsNeedingSessionCleanup,
  insertRunCycle,
  insertRunMatches,
  markRunStopRequested,
  refreshRunAggregates,
  updateRunRow,
  updateRunStatus,
} from "@/lib/runs/repository";
import { MatcherClient } from "@/lib/services/matcher-client";
import { SourceClient } from "@/lib/services/source-client";
import { getSystemStatus } from "@/lib/services/system-status";
import { TargetPacker } from "@/lib/services/target-packer";
import type {
  AppendMode,
  CycleStatus,
  MatcherHealthSnapshot,
  MatcherMatch,
  MatcherMetricSnapshot,
  RunStatus,
  SystemStatus,
} from "@/lib/types";
import { calculateCycleDelay, sleep } from "@/lib/utils";

const DEFAULT_MAX_UNMATCHED_TARGETS = 1_000_000;

interface RunManagerOptions {
  cycleIntervalMs?: number;
  getSystemStatusFn?: (options?: { force?: boolean }) => Promise<SystemStatus>;
  jsonAppendMax?: number;
  matcherClient?: MatcherClient;
  matchPageSize?: number;
  maxUnmatchedTargets?: number;
  sleepFn?: (ms: number) => Promise<void>;
  sourceClient?: SourceClient;
  targetPacker?: TargetPacker;
}

declare global {
  var __walletMatcherRunManager: RunManager | undefined;
}

export class RunManager {
  private readonly activeLoops = new Map<string, Promise<void>>();
  private readonly cycleIntervalMs: number;
  private readonly getSystemStatusFn: (
    options?: { force?: boolean },
  ) => Promise<SystemStatus>;
  private readonly jsonAppendMax: number;
  private readonly matcherClient: MatcherClient;
  private readonly matchPageSize: number;
  private readonly maxUnmatchedTargets: number;
  private readonly sleepFn: (ms: number) => Promise<void>;
  private readonly sourceClient: SourceClient;
  private readonly targetPacker: TargetPacker;
  private resumePromise: Promise<void> | null = null;

  constructor(options: RunManagerOptions = {}) {
    const config = getConfig();

    this.cycleIntervalMs = options.cycleIntervalMs ?? 4500;
    this.getSystemStatusFn = options.getSystemStatusFn ?? getSystemStatus;
    this.jsonAppendMax = options.jsonAppendMax ?? config.matcherV2JsonAppendMax;
    this.matcherClient = options.matcherClient ?? new MatcherClient();
    this.matchPageSize = options.matchPageSize ?? config.matcherV2MatchPageSize;
    this.maxUnmatchedTargets =
      options.maxUnmatchedTargets ?? DEFAULT_MAX_UNMATCHED_TARGETS;
    this.sourceClient = options.sourceClient ?? new SourceClient();
    this.sleepFn = options.sleepFn ?? sleep;
    this.targetPacker = options.targetPacker ?? new TargetPacker();
  }

  async initialize() {
    if (!this.resumePromise) {
      this.resumePromise = this.cleanupResidualSessions()
        .then(() => this.resumeActiveRuns())
        .finally(() => {
          this.resumePromise = null;
        });
    }

    await this.resumePromise;
  }

  async startRun(input: {
    durationMinutes: number;
    seedKeyId: string;
    suffixLen: number;
  }) {
    await this.initialize();

    const active = await getActiveRunRow();
    if (active) {
      throw new Error("RUN_ALREADY_ACTIVE");
    }

    const run = await createRun({
      durationMs: input.durationMinutes * 60 * 1000,
      seedKeyId: input.seedKeyId,
      suffixLen: input.suffixLen,
    });

    try {
      await this.ensureMatcherSession(run);
    } catch (error) {
      await updateRunStatus(run.id, "completed_with_errors", {
        finishedAt: Date.now(),
      });
      throw error;
    }

    this.scheduleRun(run.id);

    return getRunDetail(run.id);
  }

  async stopRun(runId: string) {
    await this.initialize();
    const run = await markRunStopRequested(runId);
    if (!run) {
      return null;
    }

    return getRunDetail(run.id);
  }

  async waitForRun(runId: string) {
    await this.activeLoops.get(runId);
  }

  private async cleanupResidualSessions() {
    const candidates = await getRunsNeedingSessionCleanup();

    for (const run of candidates) {
      await this.cleanupRemoteSession(run, { stopFirst: true });
    }
  }

  private async resumeActiveRuns() {
    const runs = await getResumableRuns();
    let activeScheduled = false;
    const now = Date.now();

    for (const run of runs) {
      if (run.status === "stopping") {
        await this.finalizeStoppedRun(run.id, run.stopRequestedAt ?? now);
        continue;
      }

      if (run.endsAt <= now) {
        await this.finalizeCompletedRun(run.id);
        continue;
      }

      if (activeScheduled) {
        await updateRunStatus(run.id, "completed_with_errors", {
          finishedAt: now,
        });
        continue;
      }

      activeScheduled = true;
      this.scheduleRun(run.id);
    }
  }

  private scheduleRun(runId: string) {
    if (this.activeLoops.has(runId)) {
      return;
    }

    const loop = this.runLoop(runId).finally(() => {
      this.activeLoops.delete(runId);
    });

    this.activeLoops.set(runId, loop);
  }

  private async runLoop(runId: string) {
    while (true) {
      const run = await getRunRowById(runId);
      if (!run) {
        return;
      }

      if (run.status === "stopping") {
        await this.finalizeStoppedRun(run.id, run.stopRequestedAt ?? Date.now());
        return;
      }

      if (Date.now() >= run.endsAt) {
        await this.finalizeCompletedRun(run.id);
        return;
      }

      const cycleStartedAt = Date.now();
      await this.executeCycle(run);
      await refreshRunAggregates(run.id);

      const refreshed = await getRunRowById(run.id);
      if (!refreshed) {
        return;
      }

      if (refreshed.status === "stopping") {
        await this.finalizeStoppedRun(
          refreshed.id,
          refreshed.stopRequestedAt ?? Date.now(),
        );
        return;
      }

      if (Date.now() >= refreshed.endsAt) {
        await this.finalizeCompletedRun(refreshed.id);
        return;
      }

      const elapsedMs = Date.now() - cycleStartedAt;
      const waitMs = calculateCycleDelay(elapsedMs, this.cycleIntervalMs);

      if (waitMs > 0) {
        await this.sleepFn(waitMs);
      }
    }
  }

  private async executeCycle(run: RunRow) {
    const latestCycle = await getLatestCycle(run.id);
    const cycleIndex = (latestCycle?.cycleIndex ?? 0) + 1;
    const cycleId = crypto.randomUUID();
    const scheduledAt = Date.now();
    const runWithSession = await this.ensureMatcherSession(run);

    const statusBefore = await this.getSystemStatusFn({ force: true });
    const matcherStartedAt = Date.now();

    let appendMode: AppendMode | null = null;
    let cycleStatus: CycleStatus = "no_match";
    let errorMessage: string | null = null;
    let incomingTargetCount = 0;
    let appendedTargetCount = 0;
    let duplicateTargetCount = 0;
    let prunedTargetCount = 0;
    let sourceFetchedAt: number | null = null;
    let sourceWalletCount = 0;
    let sourceWindowLabel: string | null = null;
    let sourceWindowStartBlock: number | null = null;
    let sourceWindowEndBlock: number | null = null;
    let sourceHeadBlock =
      statusBefore.source.indexer.latestQualifiedWindowHeadBlock ?? null;

    if (!statusBefore.source.readiness.ready) {
      cycleStatus = "source_not_ready";
      errorMessage = statusBefore.source.readiness.error;
      sourceWindowLabel = "Source not ready";
    } else {
      try {
        const window = await this.sourceClient.getLatestUniqueWindow();
        sourceFetchedAt = Date.now();
        sourceWalletCount = window.wallets.length;
        sourceWindowLabel = window.windowLabel;
        sourceWindowStartBlock = window.windowStartBlock;
        sourceWindowEndBlock = window.windowEndBlock;
        sourceHeadBlock = window.sourceHeadBlock;

        if (window.wallets.length === 0) {
          cycleStatus = "empty_window";
        } else {
          incomingTargetCount = window.wallets.length;

          try {
            const appendSummary = await this.appendTargets(runWithSession, cycleIndex, window);
            appendMode = window.wallets.length <= this.jsonAppendMax ? "json" : "packed";
            appendedTargetCount = appendSummary.acceptedCount;
            duplicateTargetCount = appendSummary.duplicateCount;
            prunedTargetCount = appendSummary.prunedCount;
            cycleStatus = "no_match";
          } catch (error) {
            cycleStatus = "matcher_error";
            errorMessage =
              error instanceof Error ? error.message : "MATCHER_APPEND_FAILED";
          }
        }
      } catch (error) {
        cycleStatus = "source_error";
        errorMessage = error instanceof Error ? error.message : "SOURCE_FETCH_FAILED";
        sourceWindowLabel = "Source fetch failed";
      }
    }

    let sessionStatus = runWithSession.sessionStatus;
    let sessionTotalAppendedTargets = runWithSession.totalAppendedTargets;
    let sessionTotalMatchedTargets = runWithSession.totalMatchedTargets;
    let activeUnmatchedCount = runWithSession.activeUnmatchedCount;
    let activeBucketCount = runWithSession.activeBucketCount;
    let nextMatchCursor = runWithSession.nextMatchCursor;
    let matchedTargetCount = 0;

    try {
      const drained = await this.drainSessionMatches(
        runWithSession.id,
        runWithSession.matcherSessionId!,
        runWithSession.nextMatchCursor,
      );
      matchedTargetCount = drained.insertedCount;
      nextMatchCursor = drained.nextCursor;

      const sessionSummary = await this.matcherClient.getRollingSession(
        runWithSession.matcherSessionId!,
      );
      sessionStatus = sessionSummary.status;
      sessionTotalAppendedTargets = sessionSummary.totalAppendedCount;
      sessionTotalMatchedTargets = Math.max(
        sessionSummary.totalMatchedCount,
        runWithSession.totalMatchedTargets + matchedTargetCount,
      );
      activeUnmatchedCount = sessionSummary.activeUnmatchedCount;
      activeBucketCount = sessionSummary.activeBucketCount;
      nextMatchCursor = Math.max(nextMatchCursor, sessionSummary.nextMatchCursor);

      await updateRunRow(runWithSession.id, {
        activeBucketCount,
        activeUnmatchedCount,
        nextMatchCursor,
        sessionStatus,
      });
    } catch (error) {
      if (!isSourceFailure(cycleStatus)) {
        cycleStatus = "matcher_error";
      }

      errorMessage =
        error instanceof Error ? error.message : "MATCHER_MATCH_DRAIN_FAILED";
    }

    const statusAfter = await this.getSystemStatusFn({ force: true });
    const matcherFinishedAt = Date.now();
    const attemptedWallets = computeAttemptedDelta(
      statusBefore.matcher.metrics.walletsAttemptedTotal,
      statusAfter.matcher.metrics.walletsAttemptedTotal,
    );

    cycleStatus = finalizeCycleStatus(cycleStatus, matchedTargetCount);

    await insertRunCycle({
      id: cycleId,
      runId: runWithSession.id,
      cycleIndex,
      scheduledAt,
      sourceFetchedAt,
      sourceWalletCount,
      appendMode,
      matcherSessionStatus: sessionStatus,
      incomingTargetCount,
      appendedTargetCount,
      duplicateTargetCount,
      prunedTargetCount,
      matchedTargetCount,
      attemptedWallets,
      generatorRatePerSec: statusAfter.matcher.metrics.generationRatePerSec,
      matcherStartedAt,
      matcherFinishedAt,
      matcherDurationMs: Math.max(0, matcherFinishedAt - matcherStartedAt),
      gpuUtilPercent: primaryGpuUtil(
        statusAfter.matcher.metrics,
        statusAfter.matcher.health,
      ),
      gpuMemoryUsedMb: primaryGpuMemory(
        statusAfter.matcher.metrics,
        statusAfter.matcher.health,
      ),
      cpuUtilPercent: statusAfter.host.cpuPercent,
      hostMemoryUsedMb: statusAfter.host.memoryUsedMb,
      hostMemoryTotalMb: statusAfter.host.memoryTotalMb,
      hostMemoryPercent: statusAfter.host.memoryPercent,
      sessionTotalAppendedTargets,
      sessionTotalMatchedTargets,
      activeUnmatchedCount,
      activeBucketCount,
      status: cycleStatus,
      errorMessage,
      sourceWindowLabel,
      sourceWindowStartBlock,
      sourceWindowEndBlock,
      sourceHeadBlock,
      createdAt: Date.now(),
    });

    await updateRunRow(runWithSession.id, {
      activeBucketCount,
      activeUnmatchedCount,
      nextMatchCursor,
      sessionStatus,
    });
  }

  private async appendTargets(
    run: RunRow,
    cycleIndex: number,
    window: {
      wallets: string[];
      windowLabel: string;
      windowStartBlock: number | null;
      windowEndBlock: number | null;
    },
  ) {
    if (window.wallets.length <= this.jsonAppendMax) {
      return this.matcherClient.appendJson({
        sessionId: run.matcherSessionId!,
        targets: window.wallets,
      });
    }

    const packedTargets = await this.targetPacker.packTargets(window.wallets);

    return this.matcherClient.appendPacked({
      sessionId: run.matcherSessionId!,
      packedTargets,
      metadata: {
        cycle_index: cycleIndex,
        source_window_end_block: window.windowEndBlock,
        source_window_label: window.windowLabel,
        source_window_start_block: window.windowStartBlock,
      },
    });
  }

  private async ensureMatcherSession(run: RunRow) {
    if (run.matcherSessionId) {
      return run;
    }

    if (!run.seedKeyId) {
      throw new Error("RUN_SEED_KEY_REQUIRED");
    }

    const session = await this.matcherClient.createRollingSession({
      seedKeyId: run.seedKeyId,
      suffixLen: run.suffixLen,
      maxUnmatchedTargets: this.maxUnmatchedTargets,
    });

    const updated = await updateRunRow(run.id, {
      matcherSessionId: session.sessionId,
      nextMatchCursor: session.nextMatchCursor,
      sessionStatus: session.status,
    });

    return updated ?? run;
  }

  private async drainSessionMatches(
    runId: string,
    sessionId: string,
    initialCursor: number,
  ) {
    let cursor = initialCursor;
    let insertedCount = 0;

    while (true) {
      const page = await this.matcherClient.getRollingSessionMatches({
        sessionId,
        cursor,
        limit: this.matchPageSize,
      });
      const now = Date.now();
      const rows = page.matches.map((match) => toRunMatchRow(runId, match, now));
      insertedCount += await insertRunMatches(rows);
      cursor = page.nextCursor;

      await updateRunRow(runId, {
        nextMatchCursor: cursor,
      });

      if (!page.hasMore || page.nextCursor === page.cursor) {
        break;
      }
    }

    return { insertedCount, nextCursor: cursor };
  }

  private async finalizeCompletedRun(runId: string) {
    const run = await getRunRowById(runId);
    if (!run) {
      return;
    }

    const cleanupError = await this.cleanupRemoteSession(run, { stopFirst: true });
    const refreshed = await refreshRunAggregates(runId);
    const status: RunStatus =
      cleanupError || Boolean(refreshed && refreshed.errorCount > 0)
        ? "completed_with_errors"
        : "completed";

    await updateRunStatus(runId, status, {
      finishedAt: Date.now(),
      stopRequestedAt: refreshed?.stopRequestedAt ?? null,
    });
  }

  private async finalizeStoppedRun(runId: string, stopRequestedAt: number) {
    const run = await getRunRowById(runId);
    if (!run) {
      return;
    }

    const cleanupError = await this.cleanupRemoteSession(run, { stopFirst: true });
    await refreshRunAggregates(runId);
    await updateRunStatus(
      runId,
      cleanupError ? "completed_with_errors" : "stopped",
      {
        finishedAt: Date.now(),
        stopRequestedAt,
      },
    );
  }

  private async cleanupRemoteSession(
    run: RunRow,
    options: { stopFirst: boolean },
  ) {
    if (!run.matcherSessionId) {
      return false;
    }

    let cleanupError = false;
    let sessionMissing = false;

    if (options.stopFirst) {
      try {
        await this.matcherClient.stopRollingSession(run.matcherSessionId);
      } catch (error) {
        if (isHttpNotFound(error)) {
          sessionMissing = true;
        } else {
          cleanupError = true;
        }
      }
    }

    if (!sessionMissing) {
      try {
        const latestRun = (await getRunRowById(run.id)) ?? run;
        await this.drainSessionMatches(
          latestRun.id,
          latestRun.matcherSessionId!,
          latestRun.nextMatchCursor,
        );
      } catch (error) {
        if (isHttpNotFound(error)) {
          sessionMissing = true;
        } else {
          cleanupError = true;
        }
      }
    }

    if (!sessionMissing) {
      try {
        const latestRun = (await getRunRowById(run.id)) ?? run;
        const session = await this.matcherClient.getRollingSession(
          latestRun.matcherSessionId!,
        );
        await updateRunRow(run.id, {
          activeBucketCount: session.activeBucketCount,
          activeUnmatchedCount: session.activeUnmatchedCount,
          nextMatchCursor: session.nextMatchCursor,
          sessionStatus: session.status,
        });
      } catch (error) {
        if (!isHttpNotFound(error)) {
          cleanupError = true;
        } else {
          sessionMissing = true;
        }
      }
    }

    if (!sessionMissing) {
      try {
        await this.matcherClient.deleteRollingSession(run.matcherSessionId);
      } catch (error) {
        if (!isHttpNotFound(error)) {
          cleanupError = true;
          return cleanupError;
        }
      }
    }

    await clearRunSession(run.id);
    return cleanupError;
  }
}

export function getRunManager() {
  if (!globalThis.__walletMatcherRunManager) {
    globalThis.__walletMatcherRunManager = new RunManager();
  }

  return globalThis.__walletMatcherRunManager;
}

export function resetRunManagerForTests() {
  globalThis.__walletMatcherRunManager = undefined;
}

function primaryGpuUtil(
  metrics: MatcherMetricSnapshot,
  health: MatcherHealthSnapshot,
) {
  return (
    metrics.gpus[0]?.utilizationGpuPercent ??
    health.gpus[0]?.utilizationGpuPercent ??
    null
  );
}

function primaryGpuMemory(
  metrics: MatcherMetricSnapshot,
  health: MatcherHealthSnapshot,
) {
  return metrics.gpus[0]?.memoryUsedMb ?? health.gpus[0]?.memoryUsedMb ?? null;
}

function computeAttemptedDelta(before: number | null, after: number | null) {
  if (before === null || after === null) {
    return 0;
  }

  return Math.max(0, Math.round(after - before));
}

function finalizeCycleStatus(status: CycleStatus, matchedTargetCount: number) {
  if (isSourceFailure(status) || status === "matcher_error") {
    return status;
  }

  return matchedTargetCount > 0 ? "matched" : status;
}

function isSourceFailure(status: CycleStatus) {
  return status === "source_error" || status === "source_not_ready";
}

function isHttpNotFound(error: unknown) {
  return error instanceof Error && error.message.includes("HTTP 404");
}

function toRunMatchRow(runId: string, match: MatcherMatch, now: number) {
  return {
    id: crypto.randomUUID(),
    runId,
    cycleId: null,
    discoveredAt: match.discoveredAt ? Date.parse(match.discoveredAt) : now,
    originalAddress: match.originalAddress,
    generatedAddress: match.generatedAddress,
    matchedSuffix: match.matchedSuffix,
    streamId: match.streamId,
    round: match.round,
    foundId: match.foundId,
    createdAt: now,
  };
}
