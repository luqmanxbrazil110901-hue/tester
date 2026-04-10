import type { Dictionary } from "@/lib/i18n";
import type {
  DashboardSnapshot,
  LocaleCode,
  RunCycle,
  RunDetail,
  RunSummary,
  SystemStatus,
} from "@/lib/types";
import {
  formatCompact,
  formatDateTime,
  formatDurationShort,
  formatInteger,
  formatNumber,
  formatPercent,
  formatRate,
} from "@/lib/ui-format";

export interface ReportSection {
  columns: string[];
  rows: string[][];
  title: string;
}

export interface GeneratedReport {
  generatedAt: string;
  id: string;
  kind: "overall" | "run";
  markdown: string;
  sections: ReportSection[];
  subtitle: string;
  title: string;
}

interface ReportLabels {
  activeRuns: string;
  averageShort: string;
  completedRuns: string;
  configuration: string;
  copied: string;
  copyReport: string;
  currentBacklog: string;
  description: string;
  distribution: string;
  downloadReport: string;
  generateOverallReport: string;
  generateSessionReport: string;
  generatedAt: string;
  generatedReport: string;
  generating: string;
  generationSpeed: string;
  incrementalImport: string;
  initialImport: string;
  item: string;
  latestHostGpu: string;
  matchSpeed: string;
  noCycleData: string;
  observedDuration: string;
  overallAnalytics: string;
  overallReportTitle: string;
  peakShort: string;
  perfectLevel: string;
  phase: string;
  phaseClosing: string;
  phaseClosingDescription: string;
  phaseObserved: string;
  phaseObservedDescription: string;
  phaseRampUp: string;
  phaseRampUpDescription: string;
  phaseSteady: string;
  phaseSteadyDescription: string;
  plannedDuration: string;
  prefixThreshold: string;
  prunedTargets: string;
  recentSessionPerformance: string;
  sessionReportTitle: string;
  sessionShort: string;
  suffixThreshold: string;
  time: string;
  topSessionsTitle: string;
  totalAddresses: string;
  totalGeneratedThisRun: string;
  unmatched: string;
  value: string;
}

const reportLabelsByLocale: Record<LocaleCode, ReportLabels> = {
  en: {
    activeRuns: "Active runs",
    averageShort: "avg",
    completedRuns: "Completed runs",
    configuration: "Configuration",
    copied: "Copied",
    copyReport: "Copy report",
    currentBacklog: "Current backlog",
    description: "Description",
    distribution: "Distribution by level",
    downloadReport: "Download markdown",
    generateOverallReport: "Generate overall report",
    generateSessionReport: "Generate session report",
    generatedAt: "Generated at",
    generatedReport: "Generated report",
    generating: "Generating...",
    generationSpeed: "Generation speed",
    incrementalImport: "Incremental import",
    initialImport: "Initial import",
    item: "Item",
    latestHostGpu: "Latest host GPU",
    matchSpeed: "Match speed",
    noCycleData: "Waiting for cycle data.",
    observedDuration: "Observed duration",
    overallAnalytics: "Overall analytics",
    overallReportTitle: "Overall matching report",
    peakShort: "peak",
    perfectLevel: "Perfect (>=",
    phase: "Phase",
    phaseClosing: "Closing",
    phaseClosingDescription: "Final cycles as the run wraps up and backlog settles.",
    phaseObserved: "Observed",
    phaseObservedDescription: "Observed performance from the cycle data available so far.",
    phaseRampUp: "Ramp-up",
    phaseRampUpDescription: "Early cycles while new targets are still being absorbed.",
    phaseSteady: "Stable",
    phaseSteadyDescription: "Middle cycles where matching throughput is comparatively steady.",
    plannedDuration: "Planned duration",
    prefixThreshold: "Prefix threshold",
    prunedTargets: "Pruned targets",
    recentSessionPerformance: "Recent session performance",
    sessionReportTitle: "Session report",
    sessionShort: "Session",
    suffixThreshold: "Suffix threshold",
    time: "Time",
    topSessionsTitle: "Top sessions",
    totalAddresses: "Total addresses",
    totalGeneratedThisRun: "Total generated (this run)",
    unmatched: "Unmatched",
    value: "Value",
  },
  "zh-CN": {
    activeRuns: "\u6d3b\u52a8\u4f1a\u8bdd",
    averageShort: "\u5747\u503c",
    completedRuns: "\u5df2\u5b8c\u6210\u4f1a\u8bdd",
    configuration: "\u914d\u7f6e",
    copied: "\u5df2\u590d\u5236",
    copyReport: "\u590d\u5236\u62a5\u544a",
    currentBacklog: "\u5f53\u524d\u79ef\u538b",
    description: "\u8bf4\u660e",
    distribution: "\u5206\u5e03\u60c5\u51b5",
    downloadReport: "\u4e0b\u8f7d Markdown",
    generateOverallReport: "\u751f\u6210\u603b\u4f53\u62a5\u544a",
    generateSessionReport: "\u751f\u6210\u4f1a\u8bdd\u62a5\u544a",
    generatedAt: "\u751f\u6210\u65f6\u95f4",
    generatedReport: "\u751f\u6210\u7684\u62a5\u544a",
    generating: "\u751f\u6210\u4e2d...",
    generationSpeed: "\u751f\u6210\u901f\u5ea6",
    incrementalImport: "\u589e\u91cf\u5bfc\u5165",
    initialImport: "\u521d\u59cb\u5bfc\u5165",
    item: "\u9879\u76ee",
    latestHostGpu: "\u6700\u65b0\u4e3b\u673a GPU",
    matchSpeed: "\u5339\u914d\u901f\u5ea6",
    noCycleData: "\u7b49\u5f85\u5468\u671f\u6570\u636e\u3002",
    observedDuration: "\u5df2\u89c2\u5bdf\u65f6\u957f",
    overallAnalytics: "\u603b\u4f53\u5206\u6790",
    overallReportTitle: "\u603b\u4f53\u5339\u914d\u62a5\u544a",
    peakShort: "\u5cf0\u503c",
    perfectLevel: "\u5b8c\u7f8e (>=",
    phase: "\u9636\u6bb5",
    phaseClosing: "\u6536\u5c3e",
    phaseClosingDescription: "\u8fd0\u884c\u5373\u5c06\u7ed3\u675f\uff0c\u79ef\u538b\u9010\u6b65\u56de\u843d\u3002",
    phaseObserved: "\u89c2\u5bdf",
    phaseObservedDescription: "\u57fa\u4e8e\u5f53\u524d\u5df2\u8bb0\u5f55\u5468\u671f\u7684\u89c2\u5bdf\u7ed3\u679c\u3002",
    phaseRampUp: "\u71b1\u8eab",
    phaseRampUpDescription: "\u65b0\u76ee\u6807\u521a\u8fdb\u5165 session \u7684\u524d\u671f\u9636\u6bb5\u3002",
    phaseSteady: "\u7a33\u5b9a",
    phaseSteadyDescription: "\u4e2d\u6bb5\u5468\u671f\u7684\u5339\u914d\u541e\u5410\u76f8\u5bf9\u7a33\u5b9a\u3002",
    plannedDuration: "\u8ba1\u5212\u65f6\u957f",
    prefixThreshold: "\u524d\u7f00\u9608\u503c",
    prunedTargets: "\u88ab\u526a\u679d\u7684\u76ee\u6807",
    recentSessionPerformance: "\u6700\u8fd1\u4f1a\u8bdd\u8868\u73b0",
    sessionReportTitle: "\u4f1a\u8bdd\u62a5\u544a",
    sessionShort: "\u4f1a\u8bdd",
    suffixThreshold: "\u540e\u7f00\u9608\u503c",
    time: "\u65f6\u95f4",
    topSessionsTitle: "\u4f18\u5148\u4f1a\u8bdd",
    totalAddresses: "\u603b\u5730\u5740\u6570",
    totalGeneratedThisRun: "\u672c\u6b21\u603b\u751f\u6210\u91cf",
    unmatched: "\u672a\u5339\u914d",
    value: "\u6570\u503c",
  },
  vi: {
    activeRuns: "Luot dang chay",
    averageShort: "tb",
    completedRuns: "Luot da xong",
    configuration: "Cau hinh",
    copied: "Da copy",
    copyReport: "Copy bao cao",
    currentBacklog: "Hang doi hien tai",
    description: "Mo ta",
    distribution: "Phan bo theo muc",
    downloadReport: "Tai markdown",
    generateOverallReport: "Tao bao cao tong",
    generateSessionReport: "Tao bao cao session",
    generatedAt: "Tao luc",
    generatedReport: "Bao cao da tao",
    generating: "Dang tao...",
    generationSpeed: "Toc do sinh",
    incrementalImport: "Nap them",
    initialImport: "Nap ban dau",
    item: "Muc",
    latestHostGpu: "GPU may chu moi nhat",
    matchSpeed: "Toc do match",
    noCycleData: "Dang cho du lieu chu ky.",
    observedDuration: "Thoi gian da quan sat",
    overallAnalytics: "Phan tich tong",
    overallReportTitle: "Bao cao matching tong",
    peakShort: "peak",
    perfectLevel: "Perfect (>=",
    phase: "Giai doan",
    phaseClosing: "Ket thuc",
    phaseClosingDescription: "Doan cuoi khi luot chay sap xong va backlog giam dan.",
    phaseObserved: "Quan sat",
    phaseObservedDescription: "Hieu nang quan sat duoc tu du lieu chu ky hien co.",
    phaseRampUp: "Khoi dong",
    phaseRampUpDescription: "Cac chu ky dau khi muc tieu moi dang duoc dua vao session.",
    phaseSteady: "On dinh",
    phaseSteadyDescription: "Cac chu ky giua voi thong luong match tuong doi on dinh.",
    plannedDuration: "Thoi gian du kien",
    prefixThreshold: "Nguong prefix",
    prunedTargets: "Muc tieu bi cat",
    recentSessionPerformance: "Hieu nang session gan day",
    sessionReportTitle: "Bao cao session",
    sessionShort: "Session",
    suffixThreshold: "Nguong suffix",
    time: "Thoi gian",
    topSessionsTitle: "Session noi bat",
    totalAddresses: "Tong dia chi",
    totalGeneratedThisRun: "Tong da sinh (luot nay)",
    unmatched: "Chua match",
    value: "Gia tri",
  },
};

export function getReportLabels(locale: LocaleCode) {
  return reportLabelsByLocale[locale];
}

export function buildOverallReport(input: {
  dictionary: Dictionary;
  locale: LocaleCode;
  snapshot: DashboardSnapshot;
}) {
  const { dictionary, locale, snapshot } = input;
  const labels = getReportLabels(locale);
  const activeRun = snapshot.activeRun;
  const runs = compactRuns(snapshot);
  const gpu =
    snapshot.systemStatus.matcher.metrics.gpus[0] ??
    snapshot.systemStatus.matcher.health.gpus[0] ??
    null;
  const unmatched = Math.max(
    snapshot.overallMetrics.totalAppendedTargets -
      snapshot.overallMetrics.totalMatchedTargets,
    0,
  );
  const topRuns = [...runs]
    .sort((left, right) => {
      if (right.matchRate !== left.matchRate) {
        return right.matchRate - left.matchRate;
      }

      return right.totalMatchedTargets - left.totalMatchedTargets;
    })
    .slice(0, 5);

  const sections: ReportSection[] = [
    {
      columns: [labels.item, labels.value],
      rows: [
        [labels.generatedAt, formatDateTime(locale, snapshot.generatedAt)],
        [
          dictionary.sourceService,
          snapshot.systemStatus.source.health.ok
            ? `${dictionary.healthy}${
                snapshot.systemStatus.source.health.role
                  ? ` | ${snapshot.systemStatus.source.health.role}`
                  : ""
              }`
            : snapshot.systemStatus.source.health.error ?? dictionary.systemDown,
        ],
        [
          dictionary.matcherWorker,
          snapshot.systemStatus.matcher.health.ok
            ? snapshot.systemStatus.matcher.health.workerId ?? dictionary.healthy
            : snapshot.systemStatus.matcher.health.error ?? dictionary.systemDown,
        ],
        [labels.latestHostGpu, gpu ? gpu.name : dictionary.noData],
        [
          dictionary.seedKey,
          snapshot.availableSeedKeys.length > 0
            ? snapshot.availableSeedKeys.join(", ")
            : dictionary.noData,
        ],
        [
          dictionary.hostMemory,
          formatMemory(
            locale,
            snapshot.systemStatus.host.memoryUsedMb,
            snapshot.systemStatus.host.memoryTotalMb,
            dictionary,
          ),
        ],
      ],
      title: labels.configuration,
    },
    {
      columns: [dictionary.matchRate, labels.value],
      rows: [
        [
          dictionary.totalRuns,
          formatInteger(locale, snapshot.overallMetrics.totalRuns, dictionary),
        ],
        [
          labels.activeRuns,
          formatInteger(locale, snapshot.overallMetrics.activeRuns, dictionary),
        ],
        [
          labels.completedRuns,
          formatInteger(locale, snapshot.overallMetrics.completedRuns, dictionary),
        ],
        [
          labels.totalAddresses,
          formatInteger(
            locale,
            snapshot.overallMetrics.totalAppendedTargets,
            dictionary,
          ),
        ],
        [
          dictionary.matchedTargets,
          formatInteger(
            locale,
            snapshot.overallMetrics.totalMatchedTargets,
            dictionary,
          ),
        ],
        [labels.unmatched, formatInteger(locale, unmatched, dictionary)],
        [
          dictionary.overallMatchRate,
          formatPercent(locale, snapshot.overallMetrics.overallMatchRate),
        ],
        [
          labels.matchSpeed,
          formatOverallMatchSpeed(
            locale,
            snapshot.overallMetrics,
            runs,
            dictionary,
          ),
        ],
        [
          labels.generationSpeed,
          formatRate(locale, snapshot.overallMetrics.latestKeysPerSec),
        ],
        [
          dictionary.targetsProcessed,
          formatCompact(locale, snapshot.overallMetrics.totalAttemptedWallets),
        ],
        [
          dictionary.latestCpuUtil,
          `${formatNumber(
            locale,
            snapshot.overallMetrics.latestCpuUtil,
            1,
            dictionary,
          )}%`,
        ],
        [
          dictionary.latestGpuUtil,
          `${formatNumber(
            locale,
            snapshot.overallMetrics.latestGpuUtil,
            1,
            dictionary,
          )}%`,
        ],
      ],
      title: dictionary.overallMatchRate,
    },
    {
      columns: [dictionary.status, labels.value],
      rows: [
        [
          dictionary.matchedTargets,
          formatInteger(
            locale,
            snapshot.overallMetrics.totalMatchedTargets,
            dictionary,
          ),
        ],
        [labels.unmatched, formatInteger(locale, unmatched, dictionary)],
        [
          labels.currentBacklog,
          formatInteger(locale, activeRun?.activeUnmatchedCount ?? 0, dictionary),
        ],
        [
          labels.activeRuns,
          formatInteger(locale, snapshot.overallMetrics.activeRuns, dictionary),
        ],
        [
          labels.completedRuns,
          formatInteger(locale, snapshot.overallMetrics.completedRuns, dictionary),
        ],
      ],
      title: labels.distribution,
    },
    {
      columns: [
        labels.sessionShort,
        dictionary.matchRate,
        labels.matchSpeed,
        labels.generationSpeed,
        labels.description,
      ],
      rows:
        topRuns.length === 0
          ? [
              [
                dictionary.noData,
                dictionary.noData,
                dictionary.noData,
                dictionary.noData,
                labels.noCycleData,
              ],
            ]
          : topRuns.map((run) => [
              `${labels.sessionShort} ${run.id.slice(0, 8)}`,
              formatPercent(locale, run.matchRate),
              formatRate(locale, approximateRunMatchSpeed(run)),
              formatRate(locale, run.peakKeysPerSec || run.avgKeysPerSec),
              `${getStatusLabel(run, dictionary)} | ${dictionary.suffixShort} ${run.suffixLen}`,
            ]),
      title: labels.recentSessionPerformance,
    },
  ];

  return finalizeReport({
    generatedAt: snapshot.generatedAt,
    id: `overall-${snapshot.generatedAt}`,
    kind: "overall",
    sections,
    subtitle: `${labels.topSessionsTitle}: ${formatInteger(
      locale,
      topRuns.length,
      dictionary,
    )}`,
    title: labels.overallReportTitle,
  });
}

export function buildRunReport(input: {
  dictionary: Dictionary;
  locale: LocaleCode;
  run: RunDetail;
  systemStatus: SystemStatus;
}) {
  const { dictionary, locale, run, systemStatus } = input;
  const labels = getReportLabels(locale);
  const gpu =
    systemStatus.matcher.metrics.gpus[0] ??
    systemStatus.matcher.health.gpus[0] ??
    null;
  const unmatched = Math.max(run.totalAppendedTargets - run.totalMatchedTargets, 0);
  const firstCycle = run.cycles[0] ?? null;
  const observedEnd = run.finishedAt ?? new Date().toISOString();
  const observedDurationMs = Math.max(
    0,
    new Date(observedEnd).getTime() - new Date(run.startedAt).getTime(),
  );
  const matchSpeedStats = summarizeMatchSpeed(run.cycles);

  const sections: ReportSection[] = [
    {
      columns: [labels.item, labels.value],
      rows: [
        [labels.generatedAt, formatDateTime(locale, observedEnd)],
        [dictionary.seedKey, run.seedKeyId ?? dictionary.noData],
        [labels.suffixThreshold, formatInteger(locale, run.suffixLen, dictionary)],
        [labels.prefixThreshold, "0"],
        [dictionary.sessionStatus, run.sessionStatus ?? dictionary.noData],
        [labels.plannedDuration, formatDurationShort(locale, run.durationMs)],
        [labels.observedDuration, formatDurationShort(locale, observedDurationMs)],
        [
          labels.initialImport,
          firstCycle
            ? `${formatInteger(
                locale,
                firstCycle.incomingTargetCount,
                dictionary,
              )} addresses`
            : dictionary.noData,
        ],
        [
          labels.incrementalImport,
          run.cycleCount > 0
            ? `${formatCompact(locale, run.totalIncomingTargets / run.cycleCount)} / cycle`
            : dictionary.noData,
        ],
        [labels.latestHostGpu, gpu ? gpu.name : dictionary.noData],
      ],
      title: labels.configuration,
    },
    {
      columns: [dictionary.matchRate, labels.value],
      rows: [
        [labels.totalAddresses, formatInteger(locale, run.totalAppendedTargets, dictionary)],
        [dictionary.matchedTargets, formatInteger(locale, run.totalMatchedTargets, dictionary)],
        [labels.unmatched, formatInteger(locale, unmatched, dictionary)],
        [dictionary.matchRate, formatPercent(locale, run.matchRate)],
        [labels.matchSpeed, formatMatchSpeedStats(locale, matchSpeedStats, labels, dictionary)],
        [
          labels.generationSpeed,
          `${formatRate(locale, run.avgKeysPerSec)} ${labels.averageShort} | ${formatRate(locale, run.peakKeysPerSec)} ${labels.peakShort}`,
        ],
        [labels.totalGeneratedThisRun, formatCompact(locale, run.totalAttemptedWallets)],
        [dictionary.duplicateRate, formatPercent(locale, run.duplicateRate)],
        [dictionary.appendAcceptanceRate, formatPercent(locale, run.appendAcceptanceRate)],
        [dictionary.yieldPerMillion, formatCompact(locale, run.yieldPerMillionAttempts)],
        [
          dictionary.cpuUsage,
          `${formatNumber(locale, run.avgCpuUtil, 1, dictionary)}% ${labels.averageShort} | ${formatNumber(locale, run.peakCpuUtil, 1, dictionary)}% ${labels.peakShort}`,
        ],
        [
          dictionary.gpuUsage,
          `${formatNumber(locale, run.avgGpuUtil, 1, dictionary)}% ${labels.averageShort} | ${formatNumber(locale, run.peakGpuUtil, 1, dictionary)}% ${labels.peakShort}`,
        ],
      ],
      title: dictionary.matchRate,
    },
    {
      columns: [dictionary.status, labels.value],
      rows: [
        [
          `${labels.perfectLevel} ${formatInteger(locale, run.suffixLen, dictionary)})`,
          formatInteger(locale, run.totalMatchedTargets, dictionary),
        ],
        [labels.unmatched, formatInteger(locale, unmatched, dictionary)],
        [dictionary.activeBacklog, formatInteger(locale, run.activeUnmatchedCount, dictionary)],
        [
          dictionary.duplicateRate,
          formatInteger(locale, run.totalDuplicateTargets, dictionary),
        ],
        [labels.prunedTargets, formatInteger(locale, run.totalPrunedTargets, dictionary)],
      ],
      title: labels.distribution,
    },
    {
      columns: [
        labels.phase,
        labels.time,
        labels.matchSpeed,
        labels.generationSpeed,
        labels.description,
      ],
      rows: buildRunTrendRows(run, locale, dictionary, labels),
      title: labels.recentSessionPerformance,
    },
  ];

  return finalizeReport({
    generatedAt: observedEnd,
    id: `run-${run.id}-${observedEnd}`,
    kind: "run",
    sections,
    subtitle: `${labels.sessionShort} ${run.id.slice(0, 8)} | ${dictionary.suffixShort} ${run.suffixLen}`,
    title: labels.sessionReportTitle,
  });
}

function buildRunTrendRows(
  run: RunDetail,
  locale: LocaleCode,
  dictionary: Dictionary,
  labels: ReportLabels,
) {
  if (run.cycles.length === 0) {
    return [
      [
        labels.phaseObserved,
        dictionary.noData,
        dictionary.noData,
        dictionary.noData,
        labels.noCycleData,
      ],
    ];
  }

  const groups = splitCycles(run.cycles, labels);

  return groups.map((group, index) => {
    const speeds = summarizeMatchSpeed(group.cycles);
    const avgKeys =
      group.cycles.reduce((sum, cycle) => sum + (cycle.generatorRatePerSec ?? 0), 0) /
      group.cycles.length;

    return [
      group.label,
      formatRelativeWindow(run.startedAt, group.cycles, locale),
      formatMatchSpeedStats(locale, speeds, labels, dictionary),
      avgKeys > 0 ? formatRate(locale, avgKeys) : dictionary.noData,
      describePhase(index, groups.length, labels),
    ];
  });
}

function compactRuns(snapshot: DashboardSnapshot) {
  return [
    ...(snapshot.activeRun ? [snapshot.activeRun] : []),
    ...snapshot.runs,
  ] satisfies Array<RunDetail | RunSummary>;
}

function describePhase(index: number, total: number, labels: ReportLabels) {
  if (total === 1) {
    return labels.phaseObservedDescription;
  }

  if (index === 0) {
    return labels.phaseRampUpDescription;
  }

  if (index === total - 1) {
    return labels.phaseClosingDescription;
  }

  return labels.phaseSteadyDescription;
}

function finalizeReport(input: {
  generatedAt: string;
  id: string;
  kind: "overall" | "run";
  sections: ReportSection[];
  subtitle: string;
  title: string;
}) {
  return {
    generatedAt: input.generatedAt,
    id: input.id,
    kind: input.kind,
    markdown: renderMarkdown(input.title, input.subtitle, input.sections),
    sections: input.sections,
    subtitle: input.subtitle,
    title: input.title,
  } satisfies GeneratedReport;
}

function formatMatchSpeedStats(
  locale: LocaleCode,
  stats: { average: number; peak: number },
  labels: ReportLabels,
  dictionary: Dictionary,
) {
  if (stats.average <= 0 && stats.peak <= 0) {
    return dictionary.noData;
  }

  return `${formatRate(locale, stats.average)} ${labels.averageShort} | ${formatRate(locale, stats.peak)} ${labels.peakShort}`;
}

function formatMemory(
  locale: LocaleCode,
  usedMb: number | null,
  totalMb: number | null,
  dictionary: Dictionary,
) {
  if (usedMb === null || totalMb === null) {
    return dictionary.noData;
  }

  return `${formatInteger(locale, usedMb, dictionary)} / ${formatInteger(locale, totalMb, dictionary)} MB`;
}

function formatOverallMatchSpeed(
  locale: LocaleCode,
  overall: DashboardSnapshot["overallMetrics"],
  runs: Array<RunDetail | RunSummary>,
  dictionary: Dictionary,
) {
  const observedSeconds = runs.reduce((sum, run) => {
    const endAt = new Date(run.finishedAt ?? run.endsAt).getTime();
    const startAt = new Date(run.startedAt).getTime();
    return sum + Math.max(0, endAt - startAt) / 1000;
  }, 0);

  if (observedSeconds <= 0) {
    return dictionary.noData;
  }

  return formatRate(locale, overall.totalMatchedTargets / observedSeconds);
}

function formatRelativeWindow(
  startedAt: string,
  cycles: RunCycle[],
  locale: LocaleCode,
) {
  const base = new Date(startedAt).getTime();
  const startMs = Math.max(0, new Date(cycles[0].scheduledAt).getTime() - base);
  const lastCycle = cycles[cycles.length - 1];
  const endAnchor =
    lastCycle.matcherFinishedAt ?? lastCycle.matcherStartedAt ?? lastCycle.scheduledAt;
  const endMs = Math.max(0, new Date(endAnchor).getTime() - base);

  return `${formatDurationShort(locale, startMs)} - ${formatDurationShort(locale, endMs)}`;
}

function getStatusLabel(run: RunDetail | RunSummary, dictionary: Dictionary) {
  switch (run.status) {
    case "active":
      return dictionary.live;
    case "stopping":
      return dictionary.stopping;
    case "stopped":
      return dictionary.status;
    case "completed":
      return dictionary.ready;
    case "completed_with_errors":
      return dictionary.systemDown;
    default:
      return dictionary.noData;
  }
}

function approximateRunMatchSpeed(run: RunDetail | RunSummary) {
  const endAt = new Date(run.finishedAt ?? run.endsAt).getTime();
  const startAt = new Date(run.startedAt).getTime();
  const seconds = Math.max(1, (endAt - startAt) / 1000);
  return run.totalMatchedTargets / seconds;
}

function renderMarkdown(
  title: string,
  subtitle: string,
  sections: ReportSection[],
) {
  const lines = [`# ${title}`, "", subtitle, ""];

  for (const section of sections) {
    lines.push(`## ${section.title}`);
    lines.push("");
    lines.push(`| ${section.columns.join(" | ")} |`);
    lines.push(`| ${section.columns.map(() => "---").join(" | ")} |`);
    for (const row of section.rows) {
      lines.push(`| ${row.map(escapeMarkdownCell).join(" | ")} |`);
    }
    lines.push("");
  }

  return lines.join("\n").trim();
}

function escapeMarkdownCell(value: string) {
  return value.replace(/\|/g, "\\|");
}

function splitCycles(cycles: RunCycle[], labels: ReportLabels) {
  if (cycles.length <= 1) {
    return [{ cycles, label: labels.phaseObserved }];
  }

  const groupCount = Math.min(3, cycles.length);
  const chunkSize = Math.ceil(cycles.length / groupCount);
  const groups: Array<{ cycles: RunCycle[]; label: string }> = [];

  for (let index = 0; index < cycles.length; index += chunkSize) {
    groups.push({
      cycles: cycles.slice(index, index + chunkSize),
      label: labels.phaseObserved,
    });
  }

  if (groups.length === 1) {
    groups[0].label = labels.phaseObserved;
    return groups;
  }

  if (groups.length === 2) {
    groups[0].label = labels.phaseRampUp;
    groups[1].label = labels.phaseClosing;
    return groups;
  }

  groups[0].label = labels.phaseRampUp;
  groups[1].label = labels.phaseSteady;
  groups[2].label = labels.phaseClosing;
  return groups;
}

function summarizeMatchSpeed(cycles: RunCycle[]) {
  const speeds = cycles
    .map((cycle) => {
      if (!cycle.matcherDurationMs || cycle.matcherDurationMs <= 0) {
        return 0;
      }

      return cycle.matchedTargetCount / (cycle.matcherDurationMs / 1000);
    })
    .filter((value) => Number.isFinite(value) && value >= 0);

  if (speeds.length === 0) {
    return { average: 0, peak: 0 };
  }

  return {
    average: speeds.reduce((sum, value) => sum + value, 0) / speeds.length,
    peak: Math.max(...speeds),
  };
}
