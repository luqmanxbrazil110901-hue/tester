import { and, count, desc, eq, inArray, sql } from "drizzle-orm";

import {
  runCycles,
  runMatches,
  runs,
  type NewRunCycleRow,
  type NewRunMatchRow,
  type RunCycleRow,
  type RunMatchRow,
  type RunRow,
} from "@/db/schema";
import { withDatabase, withDatabaseWrite } from "@/lib/db/client";
import type { OverallMetrics, RunStatus } from "@/lib/types";

const ACTIVE_RUN_STATUSES: RunStatus[] = ["active", "stopping"];
const COMPLETED_RUN_STATUSES: RunStatus[] = ["completed", "completed_with_errors"];

export async function createRun(input: {
  durationMs: number;
  now?: number;
  seedKeyId: string;
  suffixLen: number;
}) {
  return withDatabaseWrite(async ({ db }) => {
    const now = input.now ?? Date.now();
    const row: RunRow = {
      id: crypto.randomUUID(),
      status: "active",
      seedKeyId: input.seedKeyId,
      suffixLen: input.suffixLen,
      durationMs: input.durationMs,
      startedAt: now,
      endsAt: now + input.durationMs,
      finishedAt: null,
      stopRequestedAt: null,
      matcherSessionId: null,
      sessionStatus: null,
      nextMatchCursor: 0,
      cycleCount: 0,
      totalIncomingTargets: 0,
      totalAppendedTargets: 0,
      totalDuplicateTargets: 0,
      totalPrunedTargets: 0,
      totalMatchedTargets: 0,
      totalAttemptedWallets: 0,
      activeUnmatchedCount: 0,
      activeBucketCount: 0,
      avgKeysPerSec: 0,
      peakKeysPerSec: 0,
      avgGpuUtil: 0,
      peakGpuUtil: 0,
      avgCpuUtil: 0,
      peakCpuUtil: 0,
      latestHostMemoryUsedMb: 0,
      latestHostMemoryTotalMb: 0,
      latestHostMemoryPercent: 0,
      errorCount: 0,
      createdAt: now,
      updatedAt: now,
    };

    await db.insert(runs).values(row).run();

    return row;
  });
}

export async function getRunRowById(runId: string) {
  return withDatabase(async ({ db }) => {
    return (await db.select().from(runs).where(eq(runs.id, runId)).get()) ?? null;
  });
}

export async function getRunCycles(runId: string) {
  return withDatabase(async ({ db }) => {
    return await db
      .select()
      .from(runCycles)
      .where(eq(runCycles.runId, runId))
      .orderBy(runCycles.cycleIndex)
      .all();
  });
}

export async function getLatestCycle(runId: string) {
  return withDatabase(async ({ db }) => {
    return (
      (await db
        .select()
        .from(runCycles)
        .where(eq(runCycles.runId, runId))
        .orderBy(desc(runCycles.cycleIndex))
        .limit(1)
        .get()) ?? null
    );
  });
}

export async function getActiveRunRow() {
  return withDatabase(async ({ db }) => {
    return (
      (await db
        .select()
        .from(runs)
        .where(inArray(runs.status, ACTIVE_RUN_STATUSES))
        .orderBy(desc(runs.startedAt))
        .limit(1)
        .get()) ?? null
    );
  });
}

export async function getResumableRuns() {
  return withDatabase(async ({ db }) => {
    return await db
      .select()
      .from(runs)
      .where(inArray(runs.status, ACTIVE_RUN_STATUSES))
      .orderBy(runs.startedAt)
      .all();
  });
}

export async function getRunsNeedingSessionCleanup(limit = 20) {
  return withDatabase(async ({ db }) => {
    return await db
      .select()
      .from(runs)
      .where(
        and(
          sql`${runs.status} not in ('active', 'stopping')`,
          sql`${runs.matcherSessionId} is not null`,
        ),
      )
      .orderBy(desc(runs.updatedAt))
      .limit(limit)
      .all();
  });
}

export async function listHistoricalRuns(limit = 12) {
  return withDatabase(async ({ db }) => {
    return await db
      .select()
      .from(runs)
      .where(sql`${runs.status} not in ('active', 'stopping')`)
      .orderBy(desc(runs.startedAt))
      .limit(limit)
      .all();
  });
}

export async function listAllRuns(limit = 100) {
  return withDatabase(async ({ db }) => {
    return await db
      .select()
      .from(runs)
      .orderBy(desc(runs.startedAt))
      .limit(limit)
      .all();
  });
}

export async function insertRunCycle(row: NewRunCycleRow) {
  return withDatabaseWrite(async ({ db }) => {
    await db.insert(runCycles).values(row).run();
    return row;
  });
}

export async function insertRunMatches(rows: NewRunMatchRow[]) {
  return withDatabaseWrite(async ({ db }) => {
    let inserted = 0;

    for (const row of rows) {
      const existing = await db
        .select({ id: runMatches.id })
        .from(runMatches)
        .where(
          and(
            eq(runMatches.runId, row.runId),
            eq(runMatches.streamId, row.streamId),
            eq(runMatches.round, row.round),
            eq(runMatches.foundId, row.foundId),
          ),
        )
        .limit(1)
        .get();

      if (existing) {
        continue;
      }

      await db.insert(runMatches).values(row).run();
      inserted += 1;
    }

    return inserted;
  });
}

export async function listRunMatches(runId: string, cursor = 0, limit = 25) {
  const offset = Math.max(0, cursor);
  const pageSize = Math.max(1, limit);

  return withDatabase(async ({ db }) => {
    return await db
      .select()
      .from(runMatches)
      .where(eq(runMatches.runId, runId))
      .orderBy(desc(runMatches.discoveredAt), desc(runMatches.createdAt))
      .limit(pageSize + 1)
      .offset(offset)
      .all();
  });
}

export async function countRunMatches(runId: string) {
  const result = await withDatabase(async ({ db }) => {
    return await db
      .select({ count: count(runMatches.id) })
      .from(runMatches)
      .where(eq(runMatches.runId, runId))
      .get();
  });

  return result?.count ?? 0;
}

export async function getRunMatchById(matchId: string) {
  return withDatabase(async ({ db }) => {
    return (
      (await db.select().from(runMatches).where(eq(runMatches.id, matchId)).get()) ??
      null
    );
  });
}

export async function markRunStopRequested(runId: string, now = Date.now()) {
  return withDatabaseWrite(async ({ db }) => {
    const active = await db
      .select()
      .from(runs)
      .where(eq(runs.id, runId))
      .limit(1)
      .get();

    if (!active || active.status !== "active") {
      return null;
    }

    await db
      .update(runs)
      .set({
        status: "stopping",
        stopRequestedAt: now,
        updatedAt: now,
      })
      .where(eq(runs.id, runId))
      .run();

    return (await db.select().from(runs).where(eq(runs.id, runId)).get()) ?? null;
  });
}

export async function updateRunStatus(
  runId: string,
  status: RunStatus,
  options?: { finishedAt?: number | null; stopRequestedAt?: number | null },
) {
  return updateRunRow(runId, {
    status,
    finishedAt: options?.finishedAt ?? null,
    stopRequestedAt:
      options?.stopRequestedAt === undefined ? undefined : options.stopRequestedAt,
  });
}

export async function updateRunRow(
  runId: string,
  values: Partial<RunRow>,
) {
  return withDatabaseWrite(async ({ db }) => {
    await db
      .update(runs)
      .set({
        ...values,
        updatedAt: Date.now(),
      })
      .where(eq(runs.id, runId))
      .run();

    return (await db.select().from(runs).where(eq(runs.id, runId)).get()) ?? null;
  });
}

export async function clearRunSession(runId: string) {
  return updateRunRow(runId, {
    matcherSessionId: null,
    sessionStatus: null,
  });
}

export async function refreshRunAggregates(runId: string) {
  return withDatabaseWrite(async ({ db }) => {
    const cycles = await db
      .select()
      .from(runCycles)
      .where(eq(runCycles.runId, runId))
      .orderBy(runCycles.cycleIndex)
      .all();
    const latestCycle = cycles.length > 0 ? cycles[cycles.length - 1] : null;
    const keyedRates = cycles
      .map((cycle) => cycle.generatorRatePerSec)
      .filter((value): value is number => typeof value === "number");
    const gpuValues = cycles
      .map((cycle) => cycle.gpuUtilPercent)
      .filter((value): value is number => typeof value === "number");
    const cpuValues = cycles
      .map((cycle) => cycle.cpuUtilPercent)
      .filter((value): value is number => typeof value === "number");
    const errorStatuses = new Set(["source_not_ready", "source_error", "matcher_error"]);
    const matchCount =
      (await db
        .select({ count: count(runMatches.id) })
        .from(runMatches)
        .where(eq(runMatches.runId, runId))
        .get())?.count ?? 0;
    const totalMatchedTargets = Math.max(
      matchCount,
      latestCycle?.sessionTotalMatchedTargets ?? 0,
    );

    const aggregate = {
      cycleCount: cycles.length,
      totalIncomingTargets: cycles.reduce(
        (sum, cycle) => sum + cycle.incomingTargetCount,
        0,
      ),
      totalAppendedTargets: cycles.reduce(
        (sum, cycle) => sum + cycle.appendedTargetCount,
        0,
      ),
      totalDuplicateTargets: cycles.reduce(
        (sum, cycle) => sum + cycle.duplicateTargetCount,
        0,
      ),
      totalPrunedTargets: cycles.reduce(
        (sum, cycle) => sum + cycle.prunedTargetCount,
        0,
      ),
      totalMatchedTargets,
      totalAttemptedWallets: cycles.reduce(
        (sum, cycle) => sum + cycle.attemptedWallets,
        0,
      ),
      activeUnmatchedCount: latestCycle?.activeUnmatchedCount ?? 0,
      activeBucketCount: latestCycle?.activeBucketCount ?? 0,
      avgKeysPerSec:
        keyedRates.length > 0
          ? keyedRates.reduce((sum, value) => sum + value, 0) / keyedRates.length
          : 0,
      peakKeysPerSec: keyedRates.length > 0 ? Math.max(...keyedRates) : 0,
      avgGpuUtil:
        gpuValues.length > 0
          ? gpuValues.reduce((sum, value) => sum + value, 0) / gpuValues.length
          : 0,
      peakGpuUtil: gpuValues.length > 0 ? Math.max(...gpuValues) : 0,
      avgCpuUtil:
        cpuValues.length > 0
          ? cpuValues.reduce((sum, value) => sum + value, 0) / cpuValues.length
          : 0,
      peakCpuUtil: cpuValues.length > 0 ? Math.max(...cpuValues) : 0,
      latestHostMemoryUsedMb: latestCycle?.hostMemoryUsedMb ?? 0,
      latestHostMemoryTotalMb: latestCycle?.hostMemoryTotalMb ?? 0,
      latestHostMemoryPercent: latestCycle?.hostMemoryPercent ?? 0,
      errorCount: cycles.filter((cycle) => errorStatuses.has(cycle.status)).length,
      sessionStatus: latestCycle?.matcherSessionStatus,
    };

    await db
      .update(runs)
      .set({
        cycleCount: aggregate.cycleCount,
        totalIncomingTargets: aggregate.totalIncomingTargets,
        totalAppendedTargets: aggregate.totalAppendedTargets,
        totalDuplicateTargets: aggregate.totalDuplicateTargets,
        totalPrunedTargets: aggregate.totalPrunedTargets,
        totalMatchedTargets: aggregate.totalMatchedTargets,
        totalAttemptedWallets: aggregate.totalAttemptedWallets,
        activeUnmatchedCount: aggregate.activeUnmatchedCount,
        activeBucketCount: aggregate.activeBucketCount,
        avgKeysPerSec: aggregate.avgKeysPerSec,
        peakKeysPerSec: aggregate.peakKeysPerSec,
        avgGpuUtil: aggregate.avgGpuUtil,
        peakGpuUtil: aggregate.peakGpuUtil,
        avgCpuUtil: aggregate.avgCpuUtil,
        peakCpuUtil: aggregate.peakCpuUtil,
        latestHostMemoryUsedMb: aggregate.latestHostMemoryUsedMb,
        latestHostMemoryTotalMb: aggregate.latestHostMemoryTotalMb,
        latestHostMemoryPercent: aggregate.latestHostMemoryPercent,
        sessionStatus: aggregate.sessionStatus ?? undefined,
        errorCount: aggregate.errorCount,
        updatedAt: Date.now(),
      })
      .where(eq(runs.id, runId))
      .run();

    return (await db.select().from(runs).where(eq(runs.id, runId)).get()) ?? null;
  });
}

export async function computeOverallMetrics(input: {
  latestCpuUtil: number;
  latestGpuUtil: number;
  latestHostMemoryPercent: number;
  latestKeysPerSec: number;
}): Promise<OverallMetrics> {
  const aggregate =
    (await withDatabase(async ({ db }) =>
      await db
        .select({
          totalRuns: count(runs.id),
          activeRuns: sql<number>`
            coalesce(sum(case when ${runs.status} in ('active', 'stopping') then 1 else 0 end), 0)
          `,
          completedRuns: sql<number>`
            coalesce(sum(case when ${runs.status} in ('completed', 'completed_with_errors') then 1 else 0 end), 0)
          `,
          totalIncomingTargets: sql<number>`coalesce(sum(${runs.totalIncomingTargets}), 0)`,
          totalAppendedTargets: sql<number>`coalesce(sum(${runs.totalAppendedTargets}), 0)`,
          totalMatchedTargets: sql<number>`coalesce(sum(${runs.totalMatchedTargets}), 0)`,
          totalAttemptedWallets: sql<number>`coalesce(sum(${runs.totalAttemptedWallets}), 0)`,
        })
        .from(runs)
        .get(),
    )) ?? {
      totalRuns: 0,
      activeRuns: 0,
      completedRuns: 0,
      totalIncomingTargets: 0,
      totalAppendedTargets: 0,
      totalMatchedTargets: 0,
      totalAttemptedWallets: 0,
    };

  const overallMatchRate =
    aggregate.totalAppendedTargets > 0
      ? aggregate.totalMatchedTargets / aggregate.totalAppendedTargets
      : 0;

  return {
    totalRuns: aggregate.totalRuns,
    activeRuns: aggregate.activeRuns,
    completedRuns: aggregate.completedRuns,
    totalIncomingTargets: aggregate.totalIncomingTargets,
    totalAppendedTargets: aggregate.totalAppendedTargets,
    totalMatchedTargets: aggregate.totalMatchedTargets,
    totalAttemptedWallets: aggregate.totalAttemptedWallets,
    overallMatchRate,
    latestKeysPerSec: input.latestKeysPerSec,
    latestGpuUtil: input.latestGpuUtil,
    latestCpuUtil: input.latestCpuUtil,
    latestHostMemoryPercent: input.latestHostMemoryPercent,
  };
}

export function hasRunErrors(run: Pick<RunRow, "errorCount">) {
  return run.errorCount > 0;
}

export function shouldTreatAsActive(status: RunStatus) {
  return ACTIVE_RUN_STATUSES.includes(status);
}

export function isNaturallyCompleted(status: RunStatus) {
  return COMPLETED_RUN_STATUSES.includes(status);
}

export type PersistedRun = RunRow;
export type PersistedRunCycle = RunCycleRow;
export type PersistedRunMatch = RunMatchRow;
