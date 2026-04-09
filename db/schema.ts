import {
  integer,
  real,
  sqliteTable,
  text,
  uniqueIndex,
} from "drizzle-orm/sqlite-core";

import type { AppendMode, CycleStatus, RunStatus } from "@/lib/types";

export const runs = sqliteTable("runs", {
  id: text("id").primaryKey(),
  status: text("status").$type<RunStatus>().notNull(),
  seedKeyId: text("seed_key_id"),
  suffixLen: integer("suffix_len").notNull(),
  durationMs: integer("duration_ms").notNull(),
  startedAt: integer("started_at").notNull(),
  endsAt: integer("ends_at").notNull(),
  finishedAt: integer("finished_at"),
  stopRequestedAt: integer("stop_requested_at"),
  matcherSessionId: text("matcher_session_id"),
  sessionStatus: text("session_status"),
  nextMatchCursor: integer("next_match_cursor").notNull().default(0),
  cycleCount: integer("cycle_count").notNull().default(0),
  totalIncomingTargets: integer("total_incoming_targets").notNull().default(0),
  totalAppendedTargets: integer("total_appended_targets").notNull().default(0),
  totalDuplicateTargets: integer("total_duplicate_targets").notNull().default(0),
  totalPrunedTargets: integer("total_pruned_targets").notNull().default(0),
  totalMatchedTargets: integer("total_matched_targets").notNull().default(0),
  totalAttemptedWallets: integer("total_attempted_wallets").notNull().default(0),
  activeUnmatchedCount: integer("active_unmatched_count").notNull().default(0),
  activeBucketCount: integer("active_bucket_count").notNull().default(0),
  avgKeysPerSec: real("avg_keys_per_sec").notNull().default(0),
  peakKeysPerSec: real("peak_keys_per_sec").notNull().default(0),
  avgGpuUtil: real("avg_gpu_util").notNull().default(0),
  peakGpuUtil: real("peak_gpu_util").notNull().default(0),
  avgCpuUtil: real("avg_cpu_util").notNull().default(0),
  peakCpuUtil: real("peak_cpu_util").notNull().default(0),
  latestHostMemoryUsedMb: real("latest_host_memory_used_mb").notNull().default(0),
  latestHostMemoryTotalMb: real("latest_host_memory_total_mb").notNull().default(0),
  latestHostMemoryPercent: real("latest_host_memory_percent").notNull().default(0),
  errorCount: integer("error_count").notNull().default(0),
  createdAt: integer("created_at").notNull(),
  updatedAt: integer("updated_at").notNull(),
});

export const runCycles = sqliteTable("run_cycles", {
  id: text("id").primaryKey(),
  runId: text("run_id")
    .notNull()
    .references(() => runs.id, { onDelete: "cascade" }),
  cycleIndex: integer("cycle_index").notNull(),
  scheduledAt: integer("scheduled_at").notNull(),
  sourceFetchedAt: integer("source_fetched_at"),
  sourceWalletCount: integer("source_wallet_count").notNull().default(0),
  appendMode: text("append_mode").$type<AppendMode>(),
  matcherSessionStatus: text("matcher_session_status"),
  incomingTargetCount: integer("incoming_target_count").notNull().default(0),
  appendedTargetCount: integer("appended_target_count").notNull().default(0),
  duplicateTargetCount: integer("duplicate_target_count").notNull().default(0),
  prunedTargetCount: integer("pruned_target_count").notNull().default(0),
  matchedTargetCount: integer("matched_target_count").notNull().default(0),
  attemptedWallets: integer("attempted_wallets").notNull().default(0),
  generatorRatePerSec: real("generator_rate_per_sec"),
  matcherStartedAt: integer("matcher_started_at"),
  matcherFinishedAt: integer("matcher_finished_at"),
  matcherDurationMs: integer("matcher_duration_ms"),
  gpuUtilPercent: real("gpu_util_percent"),
  gpuMemoryUsedMb: real("gpu_memory_used_mb"),
  cpuUtilPercent: real("cpu_util_percent"),
  hostMemoryUsedMb: real("host_memory_used_mb"),
  hostMemoryTotalMb: real("host_memory_total_mb"),
  hostMemoryPercent: real("host_memory_percent"),
  sessionTotalAppendedTargets: integer("session_total_appended_targets")
    .notNull()
    .default(0),
  sessionTotalMatchedTargets: integer("session_total_matched_targets")
    .notNull()
    .default(0),
  activeUnmatchedCount: integer("active_unmatched_count").notNull().default(0),
  activeBucketCount: integer("active_bucket_count").notNull().default(0),
  status: text("status").$type<CycleStatus>().notNull(),
  errorMessage: text("error_message"),
  sourceWindowLabel: text("source_window_label"),
  sourceWindowStartBlock: integer("source_window_start_block"),
  sourceWindowEndBlock: integer("source_window_end_block"),
  sourceHeadBlock: integer("source_head_block"),
  createdAt: integer("created_at").notNull(),
});

export const runMatches = sqliteTable(
  "run_matches",
  {
    id: text("id").primaryKey(),
    runId: text("run_id")
      .notNull()
      .references(() => runs.id, { onDelete: "cascade" }),
    cycleId: text("cycle_id").references(() => runCycles.id, {
      onDelete: "set null",
    }),
    discoveredAt: integer("discovered_at"),
    originalAddress: text("original_address").notNull(),
    generatedAddress: text("generated_address").notNull(),
    matchedSuffix: text("matched_suffix").notNull(),
    streamId: integer("stream_id").notNull(),
    round: integer("round").notNull(),
    foundId: integer("found_id").notNull(),
    createdAt: integer("created_at").notNull(),
  },
  (table) => ({
    matchUnique: uniqueIndex("run_matches_run_token_idx").on(
      table.runId,
      table.streamId,
      table.round,
      table.foundId,
    ),
  }),
);

export type RunRow = typeof runs.$inferSelect;
export type NewRunRow = typeof runs.$inferInsert;
export type RunCycleRow = typeof runCycles.$inferSelect;
export type NewRunCycleRow = typeof runCycles.$inferInsert;
export type RunMatchRow = typeof runMatches.$inferSelect;
export type NewRunMatchRow = typeof runMatches.$inferInsert;
