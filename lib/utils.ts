export function normalizeWallet(value: string) {
  const normalized = value.trim().toLowerCase();

  return /^0x[a-f0-9]{40}$/.test(normalized) ? normalized : null;
}

export function dedupeWallets(values: string[]) {
  const deduped = new Set<string>();

  for (const value of values) {
    const normalized = normalizeWallet(value);
    if (normalized) {
      deduped.add(normalized);
    }
  }

  return [...deduped];
}

export function sleep(ms: number) {
  return new Promise<void>((resolve) => {
    setTimeout(resolve, ms);
  });
}

export function toIso(ms: number | null | undefined) {
  return typeof ms === "number" ? new Date(ms).toISOString() : null;
}

export function computeRatio(numerator: number, denominator: number) {
  if (!denominator) {
    return 0;
  }

  return numerator / denominator;
}

export function coerceNumber(value: unknown) {
  if (typeof value === "number" && Number.isFinite(value)) {
    return value;
  }

  if (typeof value === "string" && value.trim()) {
    const parsed = Number(value);
    if (Number.isFinite(parsed)) {
      return parsed;
    }
  }

  return null;
}

export function coerceBoolean(value: unknown) {
  if (typeof value === "boolean") {
    return value;
  }

  if (typeof value === "string") {
    const normalized = value.trim().toLowerCase();
    if (normalized === "true") {
      return true;
    }
    if (normalized === "false") {
      return false;
    }
  }

  return null;
}

export function createBatchId(runId: string, cycleIndex: number) {
  return `${runId}-cycle-${String(cycleIndex).padStart(4, "0")}`;
}

export function calculateCycleDelay(elapsedMs: number, intervalMs = 4500) {
  return Math.max(0, intervalMs - elapsedMs);
}
