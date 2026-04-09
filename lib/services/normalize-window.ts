import type { SourceWindowNormalized } from "@/lib/types";
import { coerceNumber, dedupeWallets } from "@/lib/utils";

type UnknownRecord = Record<string, unknown>;

const CANDIDATE_ARRAY_KEYS = [
  "wallets",
  "addresses",
  "uniqueWallets",
  "unique_wallets",
  "items",
  "results",
  "data",
];

const ADDRESS_KEYS = ["address", "wallet", "account", "holder"];

const START_BLOCK_KEYS = [
  "windowStartBlock",
  "window_start_block",
  "startBlock",
  "start_block",
];

const END_BLOCK_KEYS = [
  "windowEndBlock",
  "window_end_block",
  "endBlock",
  "end_block",
  "latestBlock",
  "latest_block",
];

const HEAD_BLOCK_KEYS = [
  "latestQualifiedWindowHeadBlock",
  "latest_qualified_window_head_block",
  "headBlock",
  "head_block",
  "liveIndexedBlock",
  "live_indexed_block",
];

export function normalizeLatestWindowPayload(payload: unknown): SourceWindowNormalized {
  const wallets = dedupeWallets(extractWallets(payload));
  const record = asRecord(payload);

  const windowStartBlock = findNumber(record, START_BLOCK_KEYS);
  const windowEndBlock = findNumber(record, END_BLOCK_KEYS);
  const sourceHeadBlock = findNumber(record, HEAD_BLOCK_KEYS) ?? windowEndBlock;

  return {
    wallets,
    windowLabel: buildWindowLabel(record, windowStartBlock, windowEndBlock),
    windowStartBlock,
    windowEndBlock,
    sourceHeadBlock,
    raw: payload,
  };
}

function extractWallets(payload: unknown): string[] {
  if (Array.isArray(payload)) {
    return payload.flatMap((item) => extractWalletsFromValue(item));
  }

  const record = asRecord(payload);
  if (!record) {
    return [];
  }

  for (const key of CANDIDATE_ARRAY_KEYS) {
    const value = record[key];
    if (Array.isArray(value)) {
      const extracted = value.flatMap((item) => extractWalletsFromValue(item));
      if (extracted.length) {
        return extracted;
      }
    }
  }

  return extractWalletsFromObject(record);
}

function extractWalletsFromValue(value: unknown): string[] {
  if (typeof value === "string") {
    return [value];
  }

  const record = asRecord(value);
  if (!record) {
    return [];
  }

  return extractWalletsFromObject(record);
}

function extractWalletsFromObject(record: UnknownRecord) {
  for (const key of ADDRESS_KEYS) {
    if (typeof record[key] === "string") {
      return [record[key] as string];
    }
  }

  for (const key of CANDIDATE_ARRAY_KEYS) {
    const nested = record[key];
    if (Array.isArray(nested)) {
      return nested.flatMap((item) => extractWalletsFromValue(item));
    }
  }

  return [];
}

function buildWindowLabel(
  record: UnknownRecord | null,
  windowStartBlock: number | null,
  windowEndBlock: number | null,
) {
  if (windowStartBlock !== null && windowEndBlock !== null) {
    return `Blocks ${windowStartBlock}-${windowEndBlock}`;
  }

  if (windowEndBlock !== null) {
    return `Head ${windowEndBlock}`;
  }

  const timestamp =
    readString(record, "generatedAt") ??
    readString(record, "generated_at") ??
    readString(record, "timestamp");

  if (timestamp) {
    return `Window ${timestamp}`;
  }

  return "Latest unique window";
}

function findNumber(record: UnknownRecord | null, keys: string[]) {
  if (!record) {
    return null;
  }

  for (const key of keys) {
    const coerced = coerceNumber(record[key]);
    if (coerced !== null) {
      return coerced;
    }
  }

  return null;
}

function readString(record: UnknownRecord | null, key: string) {
  const value = record?.[key];
  return typeof value === "string" && value.trim() ? value : null;
}

function asRecord(value: unknown) {
  if (value && typeof value === "object" && !Array.isArray(value)) {
    return value as UnknownRecord;
  }

  return null;
}
