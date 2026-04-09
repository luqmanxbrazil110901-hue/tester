import type { MatcherGpuSnapshot, MatcherMetricSnapshot } from "@/lib/types";
import { coerceNumber } from "@/lib/utils";

const PROMETHEUS_LINE =
  /^([a-zA-Z_:][a-zA-Z0-9_:]*)(?:\{([^}]*)\})?\s+(-?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?)$/;

interface MetricSample {
  labels: Record<string, string>;
  name: string;
  value: number;
}

export function parseMatcherMetrics(text: string): MatcherMetricSnapshot {
  const samples = parseMetricSamples(text);

  const gpuNames = new Map<number, string>();
  const gpuUtilization = new Map<number, number>();
  const gpuMemoryUsed = new Map<number, number>();
  const gpuMemoryTotal = new Map<number, number>();

  const raw: Record<string, number> = {};

  for (const sample of samples) {
    raw[serializeMetricKey(sample)] = sample.value;

    const gpuIndex = coerceNumber(
      sample.labels.gpu_index ?? sample.labels.index ?? null,
    );

    if (gpuIndex === null) {
      continue;
    }

    const gpuName = sample.labels.gpu_name ?? sample.labels.name ?? `GPU ${gpuIndex}`;
    gpuNames.set(gpuIndex, gpuName);

    switch (sample.name) {
      case "bnb_matcher_gpu_utilization_percent":
        gpuUtilization.set(gpuIndex, sample.value);
        break;
      case "bnb_matcher_gpu_memory_used_mb":
        gpuMemoryUsed.set(gpuIndex, sample.value);
        break;
      case "bnb_matcher_gpu_memory_total_mb":
        gpuMemoryTotal.set(gpuIndex, sample.value);
        break;
      default:
        break;
    }
  }

  const gpus = [...new Set([...gpuNames.keys(), ...gpuUtilization.keys()])].sort(
    (left, right) => left - right,
  ).map<MatcherGpuSnapshot>((index) => ({
    index,
    name: gpuNames.get(index) ?? `GPU ${index}`,
    utilizationGpuPercent: gpuUtilization.get(index) ?? null,
    memoryUsedMb: gpuMemoryUsed.get(index) ?? null,
    memoryTotalMb: gpuMemoryTotal.get(index) ?? null,
  }));

  return {
    generationRatePerSec: findSingleMetric(
      samples,
      "bnb_matcher_generation_rate_per_sec",
    ),
    activeBatches: findSingleMetric(samples, "bnb_matcher_active_batches"),
    workerUp: toBooleanMetric(findSingleMetric(samples, "bnb_matcher_worker_up")),
    gpuCount: findSingleMetric(samples, "bnb_matcher_gpu_count"),
    walletsAttemptedTotal: findSingleMetric(
      samples,
      "bnb_matcher_wallets_attempted_total",
    ),
    matchesFoundTotal: findSingleMetric(
      samples,
      "bnb_matcher_matches_found_total",
    ),
    gpus,
    raw,
  };
}

function parseMetricSamples(text: string): MetricSample[] {
  const lines = text.split(/\r?\n/);
  const samples: MetricSample[] = [];

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) {
      continue;
    }

    const match = PROMETHEUS_LINE.exec(trimmed);
    if (!match) {
      continue;
    }

    const [, name, labelsString, numericValue] = match;
    const value = Number(numericValue);
    if (!Number.isFinite(value)) {
      continue;
    }

    samples.push({
      name,
      value,
      labels: parseLabels(labelsString),
    });
  }

  return samples;
}

function parseLabels(labelsString: string | undefined) {
  if (!labelsString) {
    return {};
  }

  const labels: Record<string, string> = {};
  const labelPattern = /([a-zA-Z_][a-zA-Z0-9_]*)="([^"]*)"/g;

  for (const match of labelsString.matchAll(labelPattern)) {
    const [, key, value] = match;
    labels[key] = value;
  }

  return labels;
}

function serializeMetricKey(sample: MetricSample) {
  const labelEntries = Object.entries(sample.labels).sort(([left], [right]) =>
    left.localeCompare(right),
  );

  if (!labelEntries.length) {
    return sample.name;
  }

  return `${sample.name}{${labelEntries
    .map(([key, value]) => `${key}=${value}`)
    .join(",")}}`;
}

function findSingleMetric(samples: MetricSample[], metricName: string) {
  const sample = samples.find(
    (item) => item.name === metricName && Object.keys(item.labels).length === 0,
  );

  return sample?.value ?? null;
}

function toBooleanMetric(value: number | null) {
  if (value === null) {
    return null;
  }

  return value >= 1;
}
