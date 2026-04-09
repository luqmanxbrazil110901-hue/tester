export type LocaleCode = "en" | "zh-CN" | "vi";

export type RunStatus =
  | "active"
  | "stopping"
  | "stopped"
  | "completed"
  | "completed_with_errors";

export type CycleStatus =
  | "matched"
  | "no_match"
  | "empty_window"
  | "source_not_ready"
  | "source_error"
  | "matcher_error"
  | "stopped";

export type AppendMode = "json" | "packed";

export interface SourceWindowNormalized {
  wallets: string[];
  windowLabel: string;
  windowStartBlock: number | null;
  windowEndBlock: number | null;
  sourceHeadBlock: number | null;
  raw: unknown;
}

export interface SourceHealthSnapshot {
  ok: boolean;
  role: string | null;
  chain: string | null;
  error: string | null;
}

export interface SourceReadinessSnapshot {
  ready: boolean;
  statusCode: number | null;
  error: string | null;
}

export interface SourceIndexerSnapshot {
  backfillComplete: boolean | null;
  nextBackfillBlock: number | null;
  backfillHeadBlock: number | null;
  liveIndexedBlock: number | null;
  latestQualifiedWindowHeadBlock: number | null;
  error: string | null;
}

export interface HostTelemetrySnapshot {
  cpuPercent: number | null;
  memoryUsedMb: number | null;
  memoryTotalMb: number | null;
  memoryPercent: number | null;
}

export interface MatcherGpuSnapshot {
  index: number;
  name: string;
  utilizationGpuPercent: number | null;
  memoryUsedMb: number | null;
  memoryTotalMb: number | null;
}

export interface MatcherHealthSnapshot {
  ok: boolean;
  version: string | null;
  environment: string | null;
  workerId: string | null;
  workerBackend: string | null;
  workerMode: string | null;
  issues: string[];
  error: string | null;
  warmed: boolean | null;
  gpus: MatcherGpuSnapshot[];
}

export interface MatcherMetricSnapshot {
  generationRatePerSec: number | null;
  activeBatches: number | null;
  workerUp: boolean | null;
  gpuCount: number | null;
  walletsAttemptedTotal: number | null;
  matchesFoundTotal: number | null;
  gpus: MatcherGpuSnapshot[];
  raw: Record<string, number>;
}

export interface MatcherRollingSessionSummary {
  sessionId: string;
  status: string | null;
  seedKeyId: string | null;
  suffixLen: number | null;
  maxUnmatchedTargets: number | null;
  startedAt: string | null;
  activeUnmatchedCount: number;
  activeBucketCount: number;
  totalAppendedCount: number;
  totalMatchedCount: number;
  totalPrunedCount: number;
  nextStreamBase: number | null;
  nextMatchCursor: number;
}

export interface MatcherAppendSummary {
  incomingCount: number;
  acceptedCount: number;
  duplicateCount: number;
  prunedCount: number;
  activeUnmatchedCount: number;
  activeBucketCount: number;
}

export interface MatcherMatch {
  originalAddress: string;
  generatedAddress: string;
  matchedSuffix: string;
  streamId: number;
  round: number;
  foundId: number;
  discoveredAt: string | null;
}

export interface MatcherMatchPage {
  cursor: number;
  nextCursor: number;
  hasMore: boolean;
  matches: MatcherMatch[];
}

export interface ResolveMatchResult {
  offsetPrivateKeyHex: string | null;
  finalPrivateKeyHex: string | null;
  keyId: string | null;
}

export interface SystemStatus {
  capturedAt: string;
  host: HostTelemetrySnapshot;
  source: {
    health: SourceHealthSnapshot;
    readiness: SourceReadinessSnapshot;
    indexer: SourceIndexerSnapshot;
  };
  matcher: {
    health: MatcherHealthSnapshot;
    metrics: MatcherMetricSnapshot;
  };
}

export interface RunSummary {
  id: string;
  status: RunStatus;
  seedKeyId: string | null;
  suffixLen: number;
  durationMs: number;
  startedAt: string;
  endsAt: string;
  finishedAt: string | null;
  matcherSessionId: string | null;
  sessionStatus: string | null;
  nextMatchCursor: number;
  cycleCount: number;
  totalIncomingTargets: number;
  totalAppendedTargets: number;
  totalDuplicateTargets: number;
  totalPrunedTargets: number;
  totalMatchedTargets: number;
  totalAttemptedWallets: number;
  activeUnmatchedCount: number;
  activeBucketCount: number;
  avgKeysPerSec: number;
  peakKeysPerSec: number;
  avgGpuUtil: number;
  peakGpuUtil: number;
  avgCpuUtil: number;
  peakCpuUtil: number;
  latestHostMemoryUsedMb: number;
  latestHostMemoryTotalMb: number;
  latestHostMemoryPercent: number;
  errorCount: number;
  matchRate: number;
  appendAcceptanceRate: number;
  duplicateRate: number;
  pruneRate: number;
  yieldPerMillionAttempts: number;
}

export interface RunCycle {
  id: string;
  runId: string;
  cycleIndex: number;
  scheduledAt: string;
  sourceFetchedAt: string | null;
  sourceWalletCount: number;
  appendMode: AppendMode | null;
  matcherSessionStatus: string | null;
  incomingTargetCount: number;
  appendedTargetCount: number;
  duplicateTargetCount: number;
  prunedTargetCount: number;
  matchedTargetCount: number;
  attemptedWallets: number;
  generatorRatePerSec: number | null;
  matcherStartedAt: string | null;
  matcherFinishedAt: string | null;
  matcherDurationMs: number | null;
  gpuUtilPercent: number | null;
  gpuMemoryUsedMb: number | null;
  cpuUtilPercent: number | null;
  hostMemoryUsedMb: number | null;
  hostMemoryTotalMb: number | null;
  hostMemoryPercent: number | null;
  sessionTotalAppendedTargets: number;
  sessionTotalMatchedTargets: number;
  activeUnmatchedCount: number;
  activeBucketCount: number;
  status: CycleStatus;
  errorMessage: string | null;
  sourceWindowLabel: string | null;
  sourceWindowStartBlock: number | null;
  sourceWindowEndBlock: number | null;
  sourceHeadBlock: number | null;
  matchRate: number;
  appendAcceptanceRate: number;
  yieldPerMillionAttempts: number;
}

export interface RunMatch {
  id: string;
  runId: string;
  cycleId: string | null;
  discoveredAt: string | null;
  originalAddress: string;
  generatedAddress: string;
  matchedSuffix: string;
  streamId: number;
  round: number;
  foundId: number;
  createdAt: string;
}

export interface RunMatchPage {
  cursor: string | null;
  nextCursor: string | null;
  hasMore: boolean;
  matches: RunMatch[];
}

export interface RunDetail extends RunSummary {
  stopRequestedAt: string | null;
  cycles: RunCycle[];
  matchCount: number;
}

export interface OverallMetrics {
  totalRuns: number;
  activeRuns: number;
  completedRuns: number;
  totalIncomingTargets: number;
  totalAppendedTargets: number;
  totalMatchedTargets: number;
  totalAttemptedWallets: number;
  overallMatchRate: number;
  latestKeysPerSec: number;
  latestGpuUtil: number;
  latestCpuUtil: number;
  latestHostMemoryPercent: number;
}

export interface DashboardSnapshot {
  generatedAt: string;
  activeRun: RunDetail | null;
  runs: RunSummary[];
  overallMetrics: OverallMetrics;
  systemStatus: SystemStatus;
  availableSeedKeys: string[];
}
