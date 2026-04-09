import type {
  SourceHealthSnapshot,
  SourceIndexerSnapshot,
  SourceReadinessSnapshot,
  SourceWindowNormalized,
} from "@/lib/types";
import { getConfig } from "@/lib/config";
import { normalizeLatestWindowPayload } from "@/lib/services/normalize-window";
import { coerceBoolean, coerceNumber } from "@/lib/utils";

type FetchLike = typeof fetch;
type JsonRecord = Record<string, unknown>;

export class SourceClient {
  private readonly apiKey: string;
  private readonly baseUrl: string;
  private readonly fetchImpl: FetchLike;

  constructor(options?: {
    apiKey?: string;
    baseUrl?: string;
    fetchImpl?: FetchLike;
  }) {
    const config = getConfig();
    this.apiKey = options?.apiKey ?? config.windowSourceApiKey;
    this.baseUrl = options?.baseUrl ?? config.windowSourceBaseUrl;
    this.fetchImpl = options?.fetchImpl ?? fetch;
  }

  async getHealth() {
    try {
      const response = await this.fetchImpl(`${this.baseUrl}/healthz`, {
        headers: { Accept: "application/json" },
        cache: "no-store",
      });

      const payload = (await response.json().catch(() => ({}))) as JsonRecord;

      return {
        ok: response.ok && readBoolean(payload, "ok") !== false,
        role: readString(payload, "role"),
        chain: readString(payload, "chain"),
        error: response.ok ? null : `HTTP ${response.status}`,
      } satisfies SourceHealthSnapshot;
    } catch (error) {
      return {
        ok: false,
        role: null,
        chain: null,
        error: error instanceof Error ? error.message : "Unable to reach source health",
      } satisfies SourceHealthSnapshot;
    }
  }

  async getReadiness() {
    try {
      const response = await this.fetchImpl(`${this.baseUrl}/readyz`, {
        headers: { Accept: "application/json" },
        cache: "no-store",
      });

      return {
        ready: response.ok,
        statusCode: response.status,
        error: response.ok ? null : `HTTP ${response.status}`,
      } satisfies SourceReadinessSnapshot;
    } catch (error) {
      return {
        ready: false,
        statusCode: null,
        error: error instanceof Error ? error.message : "Unable to reach source readiness",
      } satisfies SourceReadinessSnapshot;
    }
  }

  async getIndexerStatus() {
    try {
      const response = await this.fetchImpl(`${this.baseUrl}/v1/indexer/status`, {
        headers: {
          Accept: "application/json",
          "x-api-key": this.apiKey,
        },
        cache: "no-store",
      });

      const payload = (await response.json().catch(() => ({}))) as JsonRecord;

      return {
        backfillComplete:
          readBoolean(payload, "backfillComplete") ??
          readBoolean(payload, "backfill_complete"),
        nextBackfillBlock:
          readNumber(payload, "nextBackfillBlock") ??
          readNumber(payload, "next_backfill_block"),
        backfillHeadBlock:
          readNumber(payload, "backfillHeadBlock") ??
          readNumber(payload, "backfill_head_block"),
        liveIndexedBlock:
          readNumber(payload, "liveIndexedBlock") ??
          readNumber(payload, "live_indexed_block"),
        latestQualifiedWindowHeadBlock:
          readNumber(payload, "latestQualifiedWindowHeadBlock") ??
          readNumber(payload, "latest_qualified_window_head_block"),
        error: response.ok ? null : `HTTP ${response.status}`,
      } satisfies SourceIndexerSnapshot;
    } catch (error) {
      return {
        backfillComplete: null,
        nextBackfillBlock: null,
        backfillHeadBlock: null,
        liveIndexedBlock: null,
        latestQualifiedWindowHeadBlock: null,
        error: error instanceof Error ? error.message : "Unable to reach source indexer status",
      } satisfies SourceIndexerSnapshot;
    }
  }

  async getLatestUniqueWindow(): Promise<SourceWindowNormalized> {
    const response = await this.fetchImpl(
      `${this.baseUrl}/v1/windows/latest?mode=unique`,
      {
        headers: {
          Accept: "application/json",
          "x-api-key": this.apiKey,
        },
        cache: "no-store",
      },
    );

    if (!response.ok) {
      throw new Error(`Source latest window failed with HTTP ${response.status}`);
    }

    return normalizeLatestWindowPayload(await response.json());
  }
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
