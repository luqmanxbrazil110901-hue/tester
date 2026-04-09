import type { RunCycleRow, RunMatchRow, RunRow } from "@/db/schema";
import { getConfig } from "@/lib/config";
import {
  computeOverallMetrics,
  countRunMatches,
  getActiveRunRow,
  getRunCycles,
  getRunMatchById,
  getRunRowById,
  listHistoricalRuns,
  listRunMatches,
} from "@/lib/runs/repository";
import { getSystemStatus } from "@/lib/services/system-status";
import type {
  DashboardSnapshot,
  RunCycle,
  RunDetail,
  RunMatch,
  RunMatchPage,
  RunSummary,
} from "@/lib/types";
import { computeRatio, toIso } from "@/lib/utils";

export async function getDashboardSnapshot() {
  const config = getConfig();
  const [systemStatus, activeRunRow, historicalRuns] = await Promise.all([
    getSystemStatus(),
    getActiveRunRow(),
    listHistoricalRuns(),
  ]);

  const activeRun = activeRunRow ? await getRunDetail(activeRunRow.id) : null;

  return {
    generatedAt: new Date().toISOString(),
    activeRun,
    runs: historicalRuns.map(toRunSummary),
    overallMetrics: await computeOverallMetrics({
      latestCpuUtil: systemStatus.host.cpuPercent ?? 0,
      latestGpuUtil: maxGpuUtil(systemStatus),
      latestHostMemoryPercent: systemStatus.host.memoryPercent ?? 0,
      latestKeysPerSec: systemStatus.matcher.metrics.generationRatePerSec ?? 0,
    }),
    systemStatus,
    availableSeedKeys: config.matcherV2SeedKeys,
  } satisfies DashboardSnapshot;
}

export async function getRunDetail(runId: string) {
  const runRow = await getRunRowById(runId);
  if (!runRow) {
    return null;
  }

  const [cycles, matchCount] = await Promise.all([
    getRunCycles(runId),
    countRunMatches(runId),
  ]);

  return {
    ...toRunSummary(runRow),
    stopRequestedAt: toIso(runRow.stopRequestedAt),
    cycles: cycles.map(toRunCycle),
    matchCount,
  } satisfies RunDetail;
}

export async function getRunMatchPage(
  runId: string,
  cursor: string | null,
  limit = 25,
) {
  const offset = cursor ? Number.parseInt(cursor, 10) : 0;
  const rows = await listRunMatches(runId, Number.isFinite(offset) ? offset : 0, limit);
  const hasMore = rows.length > limit;
  const matches = rows.slice(0, limit).map(toRunMatch);
  const nextOffset = (Number.isFinite(offset) ? offset : 0) + matches.length;

  return {
    cursor,
    nextCursor: hasMore ? String(nextOffset) : null,
    hasMore,
    matches,
  } satisfies RunMatchPage;
}

export async function getRunMatch(matchId: string) {
  const row = await getRunMatchById(matchId);
  return row ? toRunMatch(row) : null;
}

function toRunSummary(run: RunRow): RunSummary {
  return {
    id: run.id,
    status: run.status,
    seedKeyId: run.seedKeyId,
    suffixLen: run.suffixLen,
    durationMs: run.durationMs,
    startedAt: new Date(run.startedAt).toISOString(),
    endsAt: new Date(run.endsAt).toISOString(),
    finishedAt: toIso(run.finishedAt),
    matcherSessionId: run.matcherSessionId,
    sessionStatus: run.sessionStatus,
    nextMatchCursor: run.nextMatchCursor,
    cycleCount: run.cycleCount,
    totalIncomingTargets: run.totalIncomingTargets,
    totalAppendedTargets: run.totalAppendedTargets,
    totalDuplicateTargets: run.totalDuplicateTargets,
    totalPrunedTargets: run.totalPrunedTargets,
    totalMatchedTargets: run.totalMatchedTargets,
    totalAttemptedWallets: run.totalAttemptedWallets,
    activeUnmatchedCount: run.activeUnmatchedCount,
    activeBucketCount: run.activeBucketCount,
    avgKeysPerSec: run.avgKeysPerSec,
    peakKeysPerSec: run.peakKeysPerSec,
    avgGpuUtil: run.avgGpuUtil,
    peakGpuUtil: run.peakGpuUtil,
    avgCpuUtil: run.avgCpuUtil,
    peakCpuUtil: run.peakCpuUtil,
    latestHostMemoryUsedMb: run.latestHostMemoryUsedMb,
    latestHostMemoryTotalMb: run.latestHostMemoryTotalMb,
    latestHostMemoryPercent: run.latestHostMemoryPercent,
    errorCount: run.errorCount,
    matchRate: computeRatio(run.totalMatchedTargets, run.totalAppendedTargets),
    appendAcceptanceRate: computeRatio(
      run.totalAppendedTargets,
      run.totalIncomingTargets,
    ),
    duplicateRate: computeRatio(run.totalDuplicateTargets, run.totalIncomingTargets),
    pruneRate: computeRatio(run.totalPrunedTargets, run.totalIncomingTargets),
    yieldPerMillionAttempts:
      run.totalAttemptedWallets > 0
        ? (run.totalMatchedTargets / run.totalAttemptedWallets) * 1_000_000
        : 0,
  };
}

function toRunCycle(cycle: RunCycleRow): RunCycle {
  return {
    id: cycle.id,
    runId: cycle.runId,
    cycleIndex: cycle.cycleIndex,
    scheduledAt: new Date(cycle.scheduledAt).toISOString(),
    sourceFetchedAt: toIso(cycle.sourceFetchedAt),
    sourceWalletCount: cycle.sourceWalletCount,
    appendMode: cycle.appendMode,
    matcherSessionStatus: cycle.matcherSessionStatus,
    incomingTargetCount: cycle.incomingTargetCount,
    appendedTargetCount: cycle.appendedTargetCount,
    duplicateTargetCount: cycle.duplicateTargetCount,
    prunedTargetCount: cycle.prunedTargetCount,
    matchedTargetCount: cycle.matchedTargetCount,
    attemptedWallets: cycle.attemptedWallets,
    generatorRatePerSec: cycle.generatorRatePerSec,
    matcherStartedAt: toIso(cycle.matcherStartedAt),
    matcherFinishedAt: toIso(cycle.matcherFinishedAt),
    matcherDurationMs: cycle.matcherDurationMs,
    gpuUtilPercent: cycle.gpuUtilPercent,
    gpuMemoryUsedMb: cycle.gpuMemoryUsedMb,
    cpuUtilPercent: cycle.cpuUtilPercent,
    hostMemoryUsedMb: cycle.hostMemoryUsedMb,
    hostMemoryTotalMb: cycle.hostMemoryTotalMb,
    hostMemoryPercent: cycle.hostMemoryPercent,
    sessionTotalAppendedTargets: cycle.sessionTotalAppendedTargets,
    sessionTotalMatchedTargets: cycle.sessionTotalMatchedTargets,
    activeUnmatchedCount: cycle.activeUnmatchedCount,
    activeBucketCount: cycle.activeBucketCount,
    status: cycle.status,
    errorMessage: cycle.errorMessage,
    sourceWindowLabel: cycle.sourceWindowLabel,
    sourceWindowStartBlock: cycle.sourceWindowStartBlock,
    sourceWindowEndBlock: cycle.sourceWindowEndBlock,
    sourceHeadBlock: cycle.sourceHeadBlock,
    matchRate: computeRatio(
      cycle.sessionTotalMatchedTargets,
      cycle.sessionTotalAppendedTargets,
    ),
    appendAcceptanceRate: computeRatio(
      cycle.appendedTargetCount,
      cycle.incomingTargetCount,
    ),
    yieldPerMillionAttempts:
      cycle.attemptedWallets > 0
        ? (cycle.matchedTargetCount / cycle.attemptedWallets) * 1_000_000
        : 0,
  };
}

function toRunMatch(match: RunMatchRow): RunMatch {
  return {
    id: match.id,
    runId: match.runId,
    cycleId: match.cycleId,
    discoveredAt: toIso(match.discoveredAt),
    originalAddress: match.originalAddress,
    generatedAddress: match.generatedAddress,
    matchedSuffix: match.matchedSuffix,
    streamId: match.streamId,
    round: match.round,
    foundId: match.foundId,
    createdAt: new Date(match.createdAt).toISOString(),
  };
}

function maxGpuUtil(snapshot: DashboardSnapshot["systemStatus"]) {
  return snapshot.matcher.metrics.gpus.reduce((max, gpu) => {
    return Math.max(max, gpu.utilizationGpuPercent ?? 0);
  }, 0);
}
