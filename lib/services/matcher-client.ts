import type {
  MatcherAppendSummary,
  MatcherHealthSnapshot,
  MatcherMatch,
  MatcherMatchPage,
  MatcherMetricSnapshot,
  MatcherRollingSessionSummary,
  ResolveMatchResult,
} from "@/lib/types";
import { getConfig } from "@/lib/config";
import { parseMatcherMetrics } from "@/lib/services/matcher-metrics";
import { coerceBoolean, coerceNumber } from "@/lib/utils";

type FetchLike = typeof fetch;
type JsonRecord = Record<string, unknown>;

export class MatcherClient {
  private readonly baseUrl: string;
  private readonly fetchImpl: FetchLike;

  constructor(options?: { baseUrl?: string; fetchImpl?: FetchLike }) {
    const config = getConfig();
    this.baseUrl = options?.baseUrl ?? config.matcherBaseUrl;
    this.fetchImpl = options?.fetchImpl ?? fetch;
  }

  async getHealth() {
    try {
      const response = await this.fetchImpl(`${this.baseUrl}/health`, {
        headers: { Accept: "application/json" },
        cache: "no-store",
      });

      const payload = (await response.json().catch(() => ({}))) as JsonRecord;
      const rawDevices = Array.isArray(payload.gpus)
        ? payload.gpus
        : Array.isArray(payload.opencl_devices)
          ? payload.opencl_devices
          : [];
      const gpus = rawDevices.map((gpu, index) => mapGpu(gpu, index));

      return {
        ok: response.ok && String(payload.status ?? "").toLowerCase() === "ok",
        version: readString(payload, "version"),
        environment: readString(payload, "environment"),
        workerId: readString(payload, "worker_id"),
        workerBackend: readString(payload, "worker_backend"),
        workerMode: readString(payload, "worker_mode"),
        issues: Array.isArray(payload.issues)
          ? payload.issues.filter((item): item is string => typeof item === "string")
          : [],
        error: response.ok ? null : `HTTP ${response.status}`,
        warmed: readBoolean(payload, "warmed"),
        gpus,
      } satisfies MatcherHealthSnapshot;
    } catch (error) {
      return {
        ok: false,
        version: null,
        environment: null,
        workerId: null,
        workerBackend: null,
        workerMode: null,
        issues: [],
        error: error instanceof Error ? error.message : "Unable to reach matcher health",
        warmed: null,
        gpus: [],
      } satisfies MatcherHealthSnapshot;
    }
  }

  async getMetrics() {
    try {
      const response = await this.fetchImpl(`${this.baseUrl}/metrics`, {
        headers: { Accept: "text/plain" },
        cache: "no-store",
      });

      if (!response.ok) {
        return emptyMetrics(`HTTP ${response.status}`);
      }

      return parseMatcherMetrics(await response.text());
    } catch (error) {
      return emptyMetrics(
        error instanceof Error ? error.message : "Unable to reach matcher metrics",
      );
    }
  }

  async createRollingSession(input: {
    seedKeyId: string;
    suffixLen: number;
    maxUnmatchedTargets: number;
  }): Promise<MatcherRollingSessionSummary> {
    const response = await this.fetchJson("/v2/rolling-sessions", {
      method: "POST",
      body: JSON.stringify({
        seed_key_id: input.seedKeyId,
        suffix_len: input.suffixLen,
        max_unmatched_targets: input.maxUnmatchedTargets,
      }),
    });

    return mapRollingSession(response);
  }

  async appendJson(input: {
    sessionId: string;
    targets: string[];
  }): Promise<MatcherAppendSummary> {
    const response = await this.fetchJson(
      `/v2/rolling-sessions/${input.sessionId}/append-json`,
      {
        method: "POST",
        body: JSON.stringify({ targets: input.targets }),
      },
    );

    return mapAppendSummary(response, input.targets.length);
  }

  async appendPacked(input: {
    sessionId: string;
    metadata?: Record<string, unknown>;
    packedTargets: Buffer;
  }): Promise<MatcherAppendSummary> {
    const body = new FormData();
    if (input.metadata) {
      body.set(
        "metadata",
        new Blob([JSON.stringify(input.metadata)], { type: "application/json" }),
        "metadata.json",
      );
    }
    body.set(
      "targets_file",
      new Blob(
        [Uint8Array.from(input.packedTargets)],
        { type: "application/octet-stream" },
      ),
      "targets.bmt2.zst",
    );

    const response = await this.fetchJson(
      `/v2/rolling-sessions/${input.sessionId}/append`,
      {
        method: "POST",
        body,
        headers: {
          Accept: "application/json",
        },
      },
    );

    return mapAppendSummary(response, 0);
  }

  async getRollingSession(sessionId: string): Promise<MatcherRollingSessionSummary> {
    const response = await this.fetchJson(`/v2/rolling-sessions/${sessionId}`, {
      headers: { Accept: "application/json" },
    });

    return mapRollingSession(response);
  }

  async getRollingSessionMatches(input: {
    sessionId: string;
    cursor: number;
    limit: number;
  }): Promise<MatcherMatchPage> {
    const response = await this.fetchJson(
      `/v2/rolling-sessions/${input.sessionId}/matches?cursor=${input.cursor}&limit=${input.limit}`,
      { headers: { Accept: "application/json" } },
    );

    return {
      cursor: readNumber(response, "cursor") ?? input.cursor,
      nextCursor:
        readNumber(response, "next_cursor") ??
        readNumber(response, "nextCursor") ??
        input.cursor,
      hasMore:
        readBoolean(response, "has_more") ??
        readBoolean(response, "hasMore") ??
        false,
      matches: readMatches(response.matches),
    };
  }

  async stopRollingSession(sessionId: string) {
    const response = await this.fetchJson(`/v2/rolling-sessions/${sessionId}/stop`, {
      method: "POST",
    });

    return mapRollingSession(response);
  }

  async deleteRollingSession(sessionId: string) {
    const response = await this.fetchImpl(`${this.baseUrl}/v2/rolling-sessions/${sessionId}`, {
      method: "DELETE",
      headers: {
        Accept: "application/json",
      },
      cache: "no-store",
    });

    if (!response.ok) {
      throw new Error(`Matcher delete failed with HTTP ${response.status}`);
    }
  }

  async resolveMatch(input: {
    seedKeyId: string;
    streamId: number;
    round: number;
    foundId: number;
  }): Promise<ResolveMatchResult> {
    const response = await this.fetchJson("/v2/resolve", {
      method: "POST",
      body: JSON.stringify({
        seed_key_id: input.seedKeyId,
        stream_id: input.streamId,
        round: input.round,
        found_id: input.foundId,
      }),
    });

    return {
      offsetPrivateKeyHex:
        readString(response, "offset_private_key_hex") ??
        readString(response, "offsetPrivateKeyHex"),
      finalPrivateKeyHex:
        readString(response, "final_private_key_hex") ??
        readString(response, "finalPrivateKeyHex"),
      keyId: readString(response, "key_id") ?? readString(response, "keyId"),
    };
  }

  private async fetchJson(endpoint: string, init?: RequestInit) {
    const headers =
      init?.body instanceof FormData
        ? {
            Accept: "application/json",
            ...(init?.headers ?? {}),
          }
        : {
            Accept: "application/json",
            "Content-Type": "application/json",
            ...(init?.headers ?? {}),
          };

    const response = await this.fetchImpl(`${this.baseUrl}${endpoint}`, {
      ...init,
      headers,
      cache: "no-store",
    });

    if (!response.ok) {
      throw new Error(`Matcher request failed with HTTP ${response.status}`);
    }

    return (await response.json()) as JsonRecord;
  }
}

function emptyMetrics(errorMessage: string): MatcherMetricSnapshot {
  return {
    generationRatePerSec: null,
    activeBatches: null,
    workerUp: null,
    gpuCount: null,
    walletsAttemptedTotal: null,
    matchesFoundTotal: null,
    gpus: [],
    raw: {
      error: Number.NaN,
      errorMessageLength: errorMessage.length,
    },
  };
}

function mapRollingSession(record: JsonRecord): MatcherRollingSessionSummary {
  return {
    sessionId:
      readString(record, "session_id") ??
      readString(record, "sessionId") ??
      "",
    status: readString(record, "status"),
    seedKeyId:
      readString(record, "seed_key_id") ?? readString(record, "seedKeyId"),
    suffixLen: readNumber(record, "suffix_len") ?? readNumber(record, "suffixLen"),
    maxUnmatchedTargets:
      readNumber(record, "max_unmatched_targets") ??
      readNumber(record, "maxUnmatchedTargets"),
    startedAt: readString(record, "started_at") ?? readString(record, "startedAt"),
    activeUnmatchedCount:
      readNumber(record, "active_unmatched_count") ??
      readNumber(record, "activeUnmatchedCount") ??
      0,
    activeBucketCount:
      readNumber(record, "active_bucket_count") ??
      readNumber(record, "activeBucketCount") ??
      0,
    totalAppendedCount:
      readNumber(record, "total_appended_count") ??
      readNumber(record, "totalAppendedCount") ??
      0,
    totalMatchedCount:
      readNumber(record, "total_matched_count") ??
      readNumber(record, "totalMatchedCount") ??
      0,
    totalPrunedCount:
      readNumber(record, "total_pruned_count") ??
      readNumber(record, "totalPrunedCount") ??
      0,
    nextStreamBase:
      readNumber(record, "next_stream_base") ?? readNumber(record, "nextStreamBase"),
    nextMatchCursor:
      readNumber(record, "next_match_cursor") ??
      readNumber(record, "nextMatchCursor") ??
      0,
  };
}

function mapAppendSummary(record: JsonRecord, fallbackIncomingCount: number) {
  return {
    incomingCount:
      readNumber(record, "incoming_count") ??
      readNumber(record, "incomingCount") ??
      fallbackIncomingCount,
    acceptedCount:
      readNumber(record, "accepted_count") ??
      readNumber(record, "acceptedCount") ??
      0,
    duplicateCount:
      readNumber(record, "duplicate_count") ??
      readNumber(record, "duplicateCount") ??
      0,
    prunedCount:
      readNumber(record, "pruned_count") ?? readNumber(record, "prunedCount") ?? 0,
    activeUnmatchedCount:
      readNumber(record, "active_unmatched_count") ??
      readNumber(record, "activeUnmatchedCount") ??
      0,
    activeBucketCount:
      readNumber(record, "active_bucket_count") ??
      readNumber(record, "activeBucketCount") ??
      0,
  } satisfies MatcherAppendSummary;
}

function readMatches(value: unknown): MatcherMatch[] {
  if (!Array.isArray(value)) {
    return [];
  }

  return value
    .map((item) => mapMatch(item))
    .filter((item): item is MatcherMatch => item !== null);
}

function mapMatch(value: unknown): MatcherMatch | null {
  const record =
    value && typeof value === "object" && !Array.isArray(value)
      ? (value as JsonRecord)
      : null;

  if (!record) {
    return null;
  }

  const originalAddress =
    readString(record, "original_address") ?? readString(record, "originalAddress");
  const generatedAddress =
    readString(record, "generated_address") ??
    readString(record, "generatedAddress");
  const matchedSuffix =
    readString(record, "matched_suffix") ?? readString(record, "matchedSuffix");
  const streamId = readNumber(record, "stream_id") ?? readNumber(record, "streamId");
  const round = readNumber(record, "round");
  const foundId = readNumber(record, "found_id") ?? readNumber(record, "foundId");

  if (
    !originalAddress ||
    !generatedAddress ||
    !matchedSuffix ||
    streamId === null ||
    round === null ||
    foundId === null
  ) {
    return null;
  }

  return {
    originalAddress,
    generatedAddress,
    matchedSuffix,
    streamId,
    round,
    foundId,
    discoveredAt:
      readString(record, "discovered_at") ?? readString(record, "discoveredAt"),
  };
}

function readString(record: JsonRecord, key: string) {
  const value = record[key];
  return typeof value === "string" && value.trim() ? value : null;
}

function readNumber(record: JsonRecord, key: string) {
  return coerceNumber(record[key]);
}

function readBoolean(record: JsonRecord, key: string) {
  return coerceBoolean(record[key]);
}

function mapGpu(value: unknown, fallbackIndex: number) {
  const record =
    value && typeof value === "object" && !Array.isArray(value)
      ? (value as JsonRecord)
      : {};

  return {
    index: readNumber(record, "index") ?? fallbackIndex,
    name:
      readString(record, "name") ??
      readString(record, "device_name") ??
      `GPU ${fallbackIndex}`,
    utilizationGpuPercent:
      readNumber(record, "utilization_gpu_percent") ??
      readNumber(record, "utilizationGpuPercent"),
    memoryUsedMb:
      readNumber(record, "memory_used_mb") ??
      readNumber(record, "memoryUsedMb") ??
      readNumber(record, "memory_used"),
    memoryTotalMb:
      readNumber(record, "memory_total_mb") ??
      readNumber(record, "memoryTotalMb") ??
      readNumber(record, "global_mem_mb"),
  };
}
