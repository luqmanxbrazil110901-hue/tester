import { intervalToDuration } from "date-fns";

import type { LocaleCode } from "@/lib/types";
import type { Dictionary } from "@/lib/i18n";

export function formatPercent(locale: LocaleCode, value: number) {
  return new Intl.NumberFormat(locale, {
    maximumFractionDigits: 2,
    style: "percent",
  }).format(value);
}

export function formatRate(
  locale: LocaleCode,
  value: number,
) {
  if (!Number.isFinite(value) || value <= 0) {
    return "0 / s";
  }

  return `${formatCompact(locale, value)} / s`;
}

export function formatCompact(locale: LocaleCode, value: number) {
  return new Intl.NumberFormat(locale, {
    maximumFractionDigits: value >= 1000 ? 2 : 1,
    notation: value >= 1000 ? "compact" : "standard",
  }).format(value);
}

export function formatInteger(
  locale: LocaleCode,
  value: number | null,
  dictionary: Dictionary,
) {
  if (value === null || !Number.isFinite(value)) {
    return dictionary.noData;
  }

  return new Intl.NumberFormat(locale, {
    maximumFractionDigits: 0,
  }).format(value);
}

export function formatNumber(
  locale: LocaleCode,
  value: number | null | undefined,
  maximumFractionDigits: number,
  dictionary: Dictionary,
) {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return dictionary.noData;
  }

  return new Intl.NumberFormat(locale, {
    maximumFractionDigits,
  }).format(value);
}

export function formatDateTime(locale: LocaleCode, value: string) {
  return new Intl.DateTimeFormat(locale, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

export function formatDurationShort(locale: LocaleCode, durationMs: number) {
  const duration = intervalToDuration({ start: 0, end: durationMs });
  const units = {
    en: { hours: "h", minutes: "m", seconds: "s" },
    "zh-CN": { hours: "小时", minutes: "分", seconds: "秒" },
    vi: { hours: "g", minutes: "p", seconds: "s" },
  } as const;
  const parts: string[] = [];
  const labels = units[locale];

  if (duration.hours) {
    parts.push(`${duration.hours}${labels.hours}`);
  }
  if (duration.minutes) {
    parts.push(`${duration.minutes}${labels.minutes}`);
  }
  if (duration.seconds || parts.length === 0) {
    parts.push(`${duration.seconds ?? 0}${labels.seconds}`);
  }

  return parts.join(" ");
}
