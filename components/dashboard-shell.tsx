"use client";

import {
  Activity,
  AlertCircle,
  Bolt,
  Clock3,
  Cpu,
  Database,
  FileText,
  HardDrive,
  Play,
  ShieldCheck,
  Square,
  Zap,
} from "lucide-react";
import {
  startTransition,
  useDeferredValue,
  useEffect,
  useState,
} from "react";

import type { ApiErrorCode } from "@/lib/api-errors";
import { GeneratedReportPanel } from "@/components/generated-report-panel";
import { LocaleSwitcher } from "@/components/locale-switcher";
import { RunCharts } from "@/components/run-charts";
import { RunCycleTable } from "@/components/run-cycle-table";
import { RunMatchesSection } from "@/components/run-matches-section";
import {
  LOCALE_COOKIE_NAME,
  getDictionary,
  getErrorLabel,
  getRunStatusLabel,
} from "@/lib/i18n";
import {
  buildOverallReport,
  buildRunReport,
  getReportLabels,
  type GeneratedReport,
} from "@/lib/reporting";
import type {
  DashboardSnapshot,
  LocaleCode,
  ResolveMatchResult,
  RunDetail,
  RunMatch,
  RunMatchPage,
  RunSummary,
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

interface DashboardShellProps {
  initialLocale: LocaleCode;
  initialSnapshot: DashboardSnapshot;
}

type DurationOption = "60" | "120" | "240" | "480" | "custom";
type StreamState = "live" | "reconnecting";
type NoticeTone = "error" | "info";

interface MatchState {
  hasMore: boolean;
  items: RunMatch[];
  loading: boolean;
  nextCursor: string | null;
  syncedMatchCount: number;
}

interface ResolvedMatchState {
  errorCode?: ApiErrorCode;
  loading?: boolean;
  value?: ResolveMatchResult;
}

interface ApiPayload {
  error?: string;
  errorCode?: string;
}

const MATCH_PAGE_SIZE = 25;

export function DashboardShell({
  initialLocale,
  initialSnapshot,
}: DashboardShellProps) {
  const [locale, setLocale] = useState(initialLocale);
  const [snapshot, setSnapshot] = useState(initialSnapshot);
  const [customDuration, setCustomDuration] = useState("60");
  const [durationOption, setDurationOption] = useState<DurationOption>("60");
  const [expandedRunId, setExpandedRunId] = useState<string | null>(
    initialSnapshot.runs[0]?.id ?? null,
  );
  const [notice, setNotice] = useState<{
    message: string;
    tone: NoticeTone;
  } | null>(null);
  const [now, setNow] = useState(Date.now());
  const [runDetails, setRunDetails] = useState<Record<string, RunDetail>>(() => {
    if (!initialSnapshot.activeRun) {
      return {};
    }

    return { [initialSnapshot.activeRun.id]: initialSnapshot.activeRun };
  });
  const [matchesByRun, setMatchesByRun] = useState<Record<string, MatchState>>({});
  const [resolvedMatches, setResolvedMatches] = useState<
    Record<string, Record<string, ResolvedMatchState>>
  >({});
  const [generatedReport, setGeneratedReport] = useState<GeneratedReport | null>(
    null,
  );
  const [reportBusyTarget, setReportBusyTarget] = useState<string | null>(null);
  const [reportCopyState, setReportCopyState] = useState<"copied" | "idle">(
    "idle",
  );
  const [streamState, setStreamState] = useState<StreamState>("live");
  const [submitting, setSubmitting] = useState<"start" | "stop" | null>(null);
  const [suffixLen, setSuffixLen] = useState(
    String(initialSnapshot.activeRun?.suffixLen ?? 1),
  );
  const [seedKeyId, setSeedKeyId] = useState(
    initialSnapshot.activeRun?.seedKeyId ??
      initialSnapshot.availableSeedKeys[0] ??
      "",
  );

  const dictionary = getDictionary(locale);
  const reportLabels = getReportLabels(locale);
  const displayedRuns = useDeferredValue(snapshot.runs);
  const activeRun = snapshot.activeRun;
  const chosenDurationMinutes =
    durationOption === "custom" ? Number(customDuration) : Number(durationOption);
  const primaryGpu =
    snapshot.systemStatus.matcher.metrics.gpus[0] ??
    snapshot.systemStatus.matcher.health.gpus[0] ??
    null;
  const remainingMs = activeRun
    ? Math.max(0, new Date(activeRun.endsAt).getTime() - now)
    : 0;
  const progressRatio = activeRun
    ? Math.min(
        1,
        Math.max(
          0,
          (now - new Date(activeRun.startedAt).getTime()) / activeRun.durationMs,
        ),
      )
    : 0;

  useEffect(() => {
    const timer = setInterval(() => {
      setNow(Date.now());
    }, 1000);

    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!activeRun) {
      return;
    }

    setRunDetails((previous) => ({
      ...previous,
      [activeRun.id]: activeRun,
    }));
  }, [activeRun]);

  useEffect(() => {
    if (!activeRun || activeRun.matchCount === 0) {
      return;
    }

    void loadRunMatches(activeRun.id, {
      reset: true,
      syncedMatchCount: activeRun.matchCount,
    });
  }, [activeRun?.id, activeRun?.matchCount]);

  useEffect(() => {
    if (seedKeyId && snapshot.availableSeedKeys.includes(seedKeyId)) {
      return;
    }

    setSeedKeyId(activeRun?.seedKeyId ?? snapshot.availableSeedKeys[0] ?? "");
  }, [activeRun?.seedKeyId, seedKeyId, snapshot.availableSeedKeys]);

  useEffect(() => {
    document.documentElement.lang = locale;
    document.cookie = `${LOCALE_COOKIE_NAME}=${locale}; path=/; max-age=31536000; samesite=lax`;
  }, [locale]);

  useEffect(() => {
    setReportCopyState("idle");
  }, [generatedReport?.id]);

  useEffect(() => {
    const source = new EventSource("/api/stream");

    source.onopen = () => setStreamState("live");
    source.onmessage = (event) => {
      const nextSnapshot = JSON.parse(event.data) as DashboardSnapshot;
      startTransition(() => {
        setSnapshot(nextSnapshot);
      });
      setStreamState("live");
    };
    source.onerror = () => setStreamState("reconnecting");

    return () => source.close();
  }, []);

  async function refreshSnapshot() {
    const response = await fetch("/api/runs", { cache: "no-store" });
    const payload = (await safeJson<DashboardSnapshot & ApiPayload>(response)) ?? null;

    if (!response.ok || !payload) {
      throw new Error(getPayloadMessage(payload, locale));
    }

    startTransition(() => {
      setSnapshot(payload);
    });
  }

  async function loadRunDetail(runId: string) {
    const response = await fetch(`/api/runs/${runId}`, { cache: "no-store" });
    const payload =
      (await safeJson<{ errorCode?: string; run?: RunDetail }>(response)) ?? null;

    if (!response.ok || !payload?.run) {
      throw new Error(getPayloadMessage(payload, locale));
    }

    startTransition(() => {
      setRunDetails((previous) => ({ ...previous, [runId]: payload.run! }));
    });

    return payload.run;
  }

  async function loadRunMatches(
    runId: string,
    options?: {
      reset?: boolean;
      syncedMatchCount?: number;
    },
  ) {
    const previousState = matchesByRun[runId];
    const cursor = options?.reset ? null : previousState?.nextCursor ?? null;
    const query = new URLSearchParams({ limit: String(MATCH_PAGE_SIZE) });
    if (cursor) {
      query.set("cursor", cursor);
    }

    setMatchesByRun((previous) => ({
      ...previous,
      [runId]: {
        hasMore: previous[runId]?.hasMore ?? false,
        items: options?.reset ? [] : previous[runId]?.items ?? [],
        loading: true,
        nextCursor: previous[runId]?.nextCursor ?? null,
        syncedMatchCount:
          options?.syncedMatchCount ?? previous[runId]?.syncedMatchCount ?? 0,
      },
    }));

    const response = await fetch(`/api/runs/${runId}/matches?${query.toString()}`, {
      cache: "no-store",
    });
    const payload = (await safeJson<RunMatchPage & ApiPayload>(response)) ?? null;

    if (!response.ok || !payload) {
      setMatchesByRun((previous) => ({
        ...previous,
        [runId]: {
          hasMore: previous[runId]?.hasMore ?? false,
          items: previous[runId]?.items ?? [],
          loading: false,
          nextCursor: previous[runId]?.nextCursor ?? null,
          syncedMatchCount: previous[runId]?.syncedMatchCount ?? 0,
        },
      }));
      throw new Error(getPayloadMessage(payload, locale));
    }

    setMatchesByRun((previous) => {
      const nextItems = options?.reset
        ? payload.matches
        : dedupeMatches([...(previous[runId]?.items ?? []), ...payload.matches]);

      return {
        ...previous,
        [runId]: {
          hasMore: payload.hasMore,
          items: nextItems,
          loading: false,
          nextCursor: payload.nextCursor,
          syncedMatchCount:
            options?.syncedMatchCount ?? previous[runId]?.syncedMatchCount ?? 0,
        },
      };
    });
  }

  async function handleStartRun() {
    setSubmitting("start");
    setNotice(null);

    try {
      const response = await fetch("/api/runs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          durationMinutes: chosenDurationMinutes,
          seedKeyId,
          suffixLen: Number(suffixLen),
        }),
      });
      const payload = (await safeJson<ApiPayload>(response)) ?? null;

      if (!response.ok) {
        throw new Error(getPayloadMessage(payload, locale));
      }

      await refreshSnapshot();
      setNotice({ message: dictionary.noticeRunStarted, tone: "info" });
    } catch (error) {
      setNotice({
        message:
          error instanceof Error
            ? error.message
            : getErrorLabel(locale, "INTERNAL_ERROR"),
        tone: "error",
      });
    } finally {
      setSubmitting(null);
    }
  }

  async function handleStopRun() {
    if (!activeRun) {
      return;
    }

    setSubmitting("stop");
    setNotice(null);

    try {
      const response = await fetch(`/api/runs/${activeRun.id}/stop`, {
        method: "POST",
      });
      const payload = (await safeJson<ApiPayload>(response)) ?? null;

      if (!response.ok) {
        throw new Error(getPayloadMessage(payload, locale));
      }

      await refreshSnapshot();
      setNotice({ message: dictionary.noticeStopRequested, tone: "info" });
    } catch (error) {
      setNotice({
        message:
          error instanceof Error
            ? error.message
            : getErrorLabel(locale, "INTERNAL_ERROR"),
        tone: "error",
      });
    } finally {
      setSubmitting(null);
    }
  }

  async function handleResolveMatch(runId: string, matchId: string) {
    setResolvedMatches((previous) => ({
      ...previous,
      [runId]: {
        ...previous[runId],
        [matchId]: { loading: true },
      },
    }));

    try {
      const response = await fetch(
        `/api/runs/${runId}/matches/${matchId}/resolve`,
        { method: "POST" },
      );
      const payload =
        (await safeJson<{ errorCode?: string; resolved?: ResolveMatchResult }>(
          response,
        )) ?? null;

      if (!response.ok || !payload?.resolved) {
        setResolvedMatches((previous) => ({
          ...previous,
          [runId]: {
            ...previous[runId],
            [matchId]: {
              errorCode: toApiErrorCode(payload?.errorCode),
              loading: false,
            },
          },
        }));
        return;
      }

      setResolvedMatches((previous) => ({
        ...previous,
        [runId]: {
          ...previous[runId],
          [matchId]: {
            loading: false,
            value: payload.resolved,
          },
        },
      }));
    } catch {
      setResolvedMatches((previous) => ({
        ...previous,
        [runId]: {
          ...previous[runId],
          [matchId]: {
            errorCode: "MATCH_RESOLVE_FAILED",
            loading: false,
          },
        },
      }));
    }
  }

  async function handleGenerateOverallReport() {
    setReportBusyTarget("overall");
    setReportCopyState("idle");

    try {
      setGeneratedReport(
        buildOverallReport({
          dictionary,
          locale,
          snapshot,
        }),
      );
    } finally {
      setReportBusyTarget(null);
    }
  }

  async function handleGenerateRunReport(runId: string) {
    setReportBusyTarget(runId);
    setReportCopyState("idle");

    try {
      const detail = runDetails[runId] ?? (await loadRunDetail(runId));

      if (!detail) {
        throw new Error(getErrorLabel(locale, "RUN_NOT_FOUND"));
      }

      setGeneratedReport(
        buildRunReport({
          dictionary,
          locale,
          run: detail,
          systemStatus: snapshot.systemStatus,
        }),
      );
    } catch (error) {
      setNotice({
        message:
          error instanceof Error
            ? error.message
            : getErrorLabel(locale, "INTERNAL_ERROR"),
        tone: "error",
      });
    } finally {
      setReportBusyTarget(null);
    }
  }

  async function handleCopyGeneratedReport() {
    if (!generatedReport) {
      return;
    }

    try {
      await copyToClipboard(generatedReport.markdown);
      setReportCopyState("copied");
    } catch {
      setNotice({
        message: getErrorLabel(locale, "INTERNAL_ERROR"),
        tone: "error",
      });
    }
  }

  function handleDownloadGeneratedReport() {
    if (!generatedReport) {
      return;
    }

    const fileName = `${generatedReport.kind}-${generatedReport.id
      .replace(/[^a-z0-9-]+/gi, "-")
      .toLowerCase()}.md`;
    const blob = new Blob([generatedReport.markdown], {
      type: "text/markdown;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");

    anchor.href = url;
    anchor.download = fileName;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(url);
  }

  async function toggleRun(run: RunSummary) {
    const nextId = expandedRunId === run.id ? null : run.id;
    setExpandedRunId(nextId);

    if (!nextId) {
      return;
    }

    try {
      const detail = runDetails[nextId] ?? (await loadRunDetail(nextId));

      if (!detail || detail.matchCount === 0) {
        return;
      }

      const cached = matchesByRun[nextId];
      if (!cached || cached.syncedMatchCount !== detail.matchCount) {
        await loadRunMatches(nextId, {
          reset: true,
          syncedMatchCount: detail.matchCount,
        });
      }
    } catch (error) {
      setNotice({
        message:
          error instanceof Error
            ? error.message
            : getErrorLabel(locale, "INTERNAL_ERROR"),
        tone: "error",
      });
    }
  }

  return (
    <main className="app-shell">
      <section className="hero-card">
        <div className="hero-copy">
          <div className="eyebrow">{dictionary.appName}</div>
          <h1>{dictionary.heroTitle}</h1>
          <p>{dictionary.heroBody}</p>
        </div>

        <div className="hero-status">
          <LocaleSwitcher
            currentLocale={locale}
            dictionary={dictionary}
            onChange={setLocale}
          />
          <StatusPill
            icon={<ShieldCheck size={16} />}
            label={`${dictionary.stream} ${
              streamState === "live" ? dictionary.live : dictionary.reconnecting
            }`}
            tone={streamState === "live" ? "good" : "warn"}
          />
          <StatusPill
            icon={<Cpu size={16} />}
            label={activeRun ? dictionary.activeRunLock : dictionary.readyForRun}
            tone={activeRun ? "locked" : "available"}
          />
        </div>
      </section>

      <section className="panel control-panel fade-up">
        <div className="panel-heading">
          <div>
            <div className="panel-kicker">{dictionary.runControls}</div>
            <h2>{dictionary.startTimedRun}</h2>
          </div>
          <div className="subtle-copy">{dictionary.oneActiveRun}</div>
        </div>

        <div className="control-grid">
          <label className="field">
            <span>{dictionary.seedKey}</span>
            <select
              className="text-input"
              disabled={Boolean(activeRun) || snapshot.availableSeedKeys.length === 0}
              onChange={(event) => setSeedKeyId(event.target.value)}
              value={seedKeyId}
            >
              {snapshot.availableSeedKeys.length === 0 ? (
                <option value="">{dictionary.noData}</option>
              ) : null}
              {snapshot.availableSeedKeys.map((key) => (
                <option key={key} value={key}>
                  {key}
                </option>
              ))}
            </select>
          </label>

          <label className="field">
            <span>{dictionary.suffixLength}</span>
            <input
              className="text-input"
              inputMode="numeric"
              max={40}
              min={1}
              onChange={(event) => setSuffixLen(event.target.value)}
              type="number"
              value={suffixLen}
            />
          </label>

          <div className="field">
            <span>{dictionary.duration}</span>
            <div className="duration-row">
              {[
                { label: "1h", value: "60" },
                { label: "2h", value: "120" },
                { label: "4h", value: "240" },
                { label: "8h", value: "480" },
                { label: dictionary.custom, value: "custom" },
              ].map((option) => (
                <button
                  className={`duration-chip ${
                    durationOption === option.value ? "selected" : ""
                  }`}
                  key={option.value}
                  onClick={() => setDurationOption(option.value as DurationOption)}
                  type="button"
                >
                  {option.label}
                </button>
              ))}
            </div>
          </div>

          {durationOption === "custom" ? (
            <label className="field">
              <span>{dictionary.customMinutes}</span>
              <input
                className="text-input"
                inputMode="numeric"
                min={1}
                onChange={(event) => setCustomDuration(event.target.value)}
                type="number"
                value={customDuration}
              />
            </label>
          ) : null}
        </div>

        <div className="action-row">
          <button
            className="primary-button"
            disabled={
              Boolean(activeRun) ||
              submitting === "start" ||
              !seedKeyId ||
              !Number.isInteger(Number(suffixLen)) ||
              Number(suffixLen) < 1 ||
              Number(suffixLen) > 40 ||
              !Number.isInteger(chosenDurationMinutes) ||
              chosenDurationMinutes < 1
            }
            onClick={handleStartRun}
            type="button"
          >
            <Play size={18} />
            {submitting === "start" ? dictionary.starting : dictionary.startRun}
          </button>

          <button
            className="secondary-button"
            disabled={!activeRun || submitting === "stop"}
            onClick={handleStopRun}
            type="button"
          >
            <Square size={18} />
            {submitting === "stop"
              ? dictionary.stopping
              : dictionary.stopActiveRun}
          </button>

          <div className="action-hint">{dictionary.actionHint}</div>
        </div>

        {notice ? (
          <div className={`notice ${notice.tone}`}>{notice.message}</div>
        ) : null}
      </section>

      <section className="status-ribbon fade-up">
        <StatusCard
          icon={<Activity size={18} />}
          title={dictionary.sourceService}
          subtitle={
            snapshot.systemStatus.source.health.ok
              ? dictionary.processResponding
              : snapshot.systemStatus.source.health.error ?? dictionary.systemDown
          }
          value={
            snapshot.systemStatus.source.health.ok
              ? dictionary.healthy
              : dictionary.systemDown
          }
        />
        <StatusCard
          icon={<ShieldCheck size={18} />}
          title={dictionary.readiness}
          subtitle={dictionary.windowState}
          value={
            snapshot.systemStatus.source.readiness.ready
              ? dictionary.ready
              : `${dictionary.waiting} (${snapshot.systemStatus.source.readiness.statusCode ?? "n/a"})`
          }
        />
        <StatusCard
          icon={<Database size={18} />}
          title={dictionary.indexer}
          subtitle={dictionary.readinessSubtitle}
          value={formatInteger(
            locale,
            snapshot.systemStatus.source.indexer.latestQualifiedWindowHeadBlock,
            dictionary,
          )}
        />
        <StatusCard
          icon={<Cpu size={18} />}
          title={dictionary.matcherWorker}
          subtitle={
            snapshot.systemStatus.matcher.health.workerMode
              ? `${snapshot.systemStatus.matcher.health.workerMode} / ${snapshot.systemStatus.matcher.health.workerBackend}`
              : dictionary.matcherWorker
          }
          value={
            snapshot.systemStatus.matcher.health.ok
              ? snapshot.systemStatus.matcher.health.workerId ?? dictionary.healthy
              : snapshot.systemStatus.matcher.health.error ?? dictionary.systemDown
          }
        />
        <StatusCard
          icon={<Bolt size={18} />}
          title={dictionary.keysPerSec}
          subtitle={dictionary.latestMatcherGauge}
          value={formatRate(
            locale,
            snapshot.systemStatus.matcher.metrics.generationRatePerSec ?? 0,
          )}
        />
        <StatusCard
          icon={<Zap size={18} />}
          title={dictionary.gpuUsage}
          subtitle={primaryGpu?.name ?? dictionary.noData}
          value={
            primaryGpu
              ? `${formatNumber(locale, primaryGpu.utilizationGpuPercent, 1, dictionary)}% / ${formatInteger(
                  locale,
                  primaryGpu.memoryUsedMb,
                  dictionary,
                )} MB`
              : dictionary.noData
          }
        />
        <StatusCard
          icon={<Cpu size={18} />}
          title={dictionary.latestCpuUtil}
          subtitle={dictionary.hostMachineSample}
          value={
            snapshot.systemStatus.host.cpuPercent === null
              ? dictionary.noData
              : `${formatNumber(
                  locale,
                  snapshot.systemStatus.host.cpuPercent,
                  1,
                  dictionary,
                )}%`
          }
        />
        <StatusCard
          icon={<HardDrive size={18} />}
          title={dictionary.hostMemory}
          subtitle={dictionary.hostMachineSample}
          value={formatMemorySummary(
            locale,
            snapshot.systemStatus.host.memoryUsedMb,
            snapshot.systemStatus.host.memoryTotalMb,
            dictionary,
          )}
        />
      </section>

      <section className="panel fade-up">
        <div className="panel-heading">
          <div>
            <div className="panel-kicker">{reportLabels.overallAnalytics}</div>
            <h2>{dictionary.overallMatchRate}</h2>
          </div>
          <button
            className="secondary-button small-button"
            disabled={reportBusyTarget === "overall"}
            onClick={() => void handleGenerateOverallReport()}
            type="button"
          >
            <FileText size={16} />
            {reportBusyTarget === "overall"
              ? reportLabels.generating
              : reportLabels.generateOverallReport}
          </button>
        </div>

        <div className="kpi-grid">
          <MetricCard
            label={dictionary.totalRuns}
            value={formatInteger(locale, snapshot.overallMetrics.totalRuns, dictionary)}
          />
          <MetricCard
            label={dictionary.overallMatchRate}
            value={formatPercent(locale, snapshot.overallMetrics.overallMatchRate)}
          />
          <MetricCard
            label={dictionary.matchedTargets}
            value={formatInteger(
              locale,
              snapshot.overallMetrics.totalMatchedTargets,
              dictionary,
            )}
          />
          <MetricCard
            label={dictionary.appendedTargets}
            value={formatInteger(
              locale,
              snapshot.overallMetrics.totalAppendedTargets,
              dictionary,
            )}
          />
          <MetricCard
            label={dictionary.targetsProcessed}
            value={formatCompact(
              locale,
              snapshot.overallMetrics.totalAttemptedWallets,
            )}
          />
          <MetricCard
            label={dictionary.latestGpuUtil}
            value={`${formatNumber(
              locale,
              snapshot.overallMetrics.latestGpuUtil,
              1,
              dictionary,
            )}%`}
          />
          <MetricCard
            label={dictionary.latestCpuUtil}
            value={`${formatNumber(
              locale,
              snapshot.overallMetrics.latestCpuUtil,
              1,
              dictionary,
            )}%`}
          />
          <MetricCard
            label={dictionary.hostMemory}
            value={`${formatNumber(
              locale,
              snapshot.overallMetrics.latestHostMemoryPercent,
              1,
              dictionary,
            )}%`}
          />
        </div>
      </section>

      {generatedReport ? (
        <GeneratedReportPanel
          copyState={reportCopyState}
          locale={locale}
          onCopy={() => void handleCopyGeneratedReport()}
          onDownload={handleDownloadGeneratedReport}
          report={generatedReport}
        />
      ) : null}

      <section className="panel active-run-panel fade-up">
        <div className="panel-heading">
          <div>
            <div className="panel-kicker">{dictionary.activeRun}</div>
            <h2>
              {activeRun
                ? `Run ${activeRun.id.slice(0, 8)}`
                : dictionary.noActiveRun}
            </h2>
          </div>
          {activeRun ? (
            <div className="panel-heading-actions">
              <button
                className="secondary-button small-button"
                disabled={reportBusyTarget === activeRun.id}
                onClick={() => void handleGenerateRunReport(activeRun.id)}
                type="button"
              >
                <FileText size={16} />
                {reportBusyTarget === activeRun.id
                  ? reportLabels.generating
                  : reportLabels.generateSessionReport}
              </button>
              <StatusPill
                icon={<Clock3 size={16} />}
                label={getRunStatusLabel(locale, activeRun.status)}
                tone={activeRun.status === "active" ? "good" : "warn"}
              />
            </div>
          ) : null}
        </div>

        {activeRun ? (
          <>
            <div className="progress-strip">
              <div className="progress-meta">
                <span>{formatDurationShort(locale, activeRun.durationMs)}</span>
                <span>
                  {remainingMs > 0
                    ? `${formatDurationShort(locale, remainingMs)} ${dictionary.remaining}`
                    : dictionary.finishingCurrentCycle}
                </span>
              </div>
              <div className="progress-bar">
                <div
                  className="progress-fill"
                  style={{ width: `${Math.max(progressRatio * 100, 6)}%` }}
                />
              </div>
            </div>

            <div className="run-summary-grid">
              <MiniMetric
                label={dictionary.seedKey}
                value={activeRun.seedKeyId ?? dictionary.noData}
              />
              <MiniMetric
                label={dictionary.sessionStatus}
                value={activeRun.sessionStatus ?? dictionary.noData}
              />
              <MiniMetric
                label={dictionary.cumulativeMatchRate}
                value={formatPercent(locale, activeRun.matchRate)}
              />
              <MiniMetric
                label={dictionary.appendAcceptanceRate}
                value={formatPercent(locale, activeRun.appendAcceptanceRate)}
              />
              <MiniMetric
                label={dictionary.duplicateRate}
                value={formatPercent(locale, activeRun.duplicateRate)}
              />
              <MiniMetric
                label={dictionary.activeBacklog}
                value={formatInteger(locale, activeRun.activeUnmatchedCount, dictionary)}
              />
            </div>

            <div className="run-metric-grid">
              <MetricCard
                label={dictionary.cycles}
                value={formatInteger(locale, activeRun.cycleCount, dictionary)}
              />
              <MetricCard
                label={dictionary.avgKeysPerSec}
                value={formatRate(locale, activeRun.avgKeysPerSec)}
              />
              <MetricCard
                label={dictionary.peakKeysPerSec}
                value={formatRate(locale, activeRun.peakKeysPerSec)}
              />
              <MetricCard
                label={dictionary.avgCpuUtil}
                value={`${formatNumber(locale, activeRun.avgCpuUtil, 1, dictionary)}%`}
              />
              <MetricCard
                label={dictionary.peakCpuUtil}
                value={`${formatNumber(locale, activeRun.peakCpuUtil, 1, dictionary)}%`}
              />
              <MetricCard
                label={dictionary.avgGpuUtil}
                value={`${formatNumber(locale, activeRun.avgGpuUtil, 1, dictionary)}%`}
              />
              <MetricCard
                label={dictionary.peakGpuUtil}
                value={`${formatNumber(locale, activeRun.peakGpuUtil, 1, dictionary)}%`}
              />
              <MetricCard
                label={dictionary.yieldPerMillion}
                value={formatCompact(locale, activeRun.yieldPerMillionAttempts)}
              />
            </div>

            <RunCharts
              cycles={activeRun.cycles}
              labels={{
                appendAcceptanceRate: dictionary.appendAcceptanceRate,
                backlog: dictionary.backlogTrend,
                compute: dictionary.computeUsage,
                cumulativeMatchRate: dictionary.cumulativeMatchRate,
                matchDelta: dictionary.cycleMatchDelta,
                throughput: dictionary.keysPerSec,
              }}
              locale={locale}
            />
            <RunCycleTable
              cycles={activeRun.cycles}
              dictionary={dictionary}
              locale={locale}
            />
            <RunMatchesSection
              dictionary={dictionary}
              locale={locale}
              matchesState={matchesByRun[activeRun.id]}
              onLoadMore={() =>
                void loadRunMatches(activeRun.id, {
                  syncedMatchCount: matchesByRun[activeRun.id]?.syncedMatchCount ?? 0,
                })
              }
              onResolve={(matchId) => void handleResolveMatch(activeRun.id, matchId)}
              resolvedMatches={resolvedMatches[activeRun.id] ?? {}}
              run={activeRun}
            />
          </>
        ) : (
          <EmptyState
            body={dictionary.emptyStateActiveRunBody}
            title={dictionary.emptyStateActiveRunTitle}
          />
        )}
      </section>

      <section className="panel history-panel fade-up">
        <div className="panel-heading">
          <div>
            <div className="panel-kicker">{dictionary.runHistory}</div>
            <h2>{dictionary.historyTitle}</h2>
          </div>
        </div>

        {displayedRuns.length === 0 ? (
          <EmptyState
            body={dictionary.emptyStateHistoryBody}
            title={dictionary.emptyStateHistoryTitle}
          />
        ) : (
          <div className="run-list">
            {displayedRuns.map((run) => {
              const detail = expandedRunId === run.id ? runDetails[run.id] ?? null : null;

              return (
                <article className="run-card" key={run.id}>
                  <button
                    className="run-card-header"
                    onClick={() => void toggleRun(run)}
                    type="button"
                  >
                    <div>
                      <div className="run-card-title">
                        Run {run.id.slice(0, 8)} {dictionary.suffixShort} {run.suffixLen}
                      </div>
                      <div className="run-card-subtitle">
                        {formatDateTime(locale, run.startedAt)} to{" "}
                        {formatDateTime(locale, run.finishedAt ?? run.endsAt)}
                      </div>
                    </div>
                    <div className="run-card-meta">
                      <StatusPill
                        icon={
                          run.errorCount > 0 ? (
                            <AlertCircle size={16} />
                          ) : (
                            <ShieldCheck size={16} />
                          )
                        }
                        label={getRunStatusLabel(locale, run.status)}
                        tone={run.errorCount > 0 ? "warn" : "good"}
                      />
                    </div>
                  </button>

                  <div className="run-summary-grid">
                    <MiniMetric
                      label={dictionary.seedKey}
                      value={run.seedKeyId ?? dictionary.noData}
                    />
                    <MiniMetric
                      label={dictionary.runMatchRate}
                      value={formatPercent(locale, run.matchRate)}
                    />
                    <MiniMetric
                      label={dictionary.matchedTargets}
                      value={formatInteger(locale, run.totalMatchedTargets, dictionary)}
                    />
                    <MiniMetric
                      label={dictionary.appendedTargets}
                      value={formatInteger(locale, run.totalAppendedTargets, dictionary)}
                    />
                    <MiniMetric
                      label={dictionary.peakKeysPerSec}
                      value={formatRate(locale, run.peakKeysPerSec)}
                    />
                    <MiniMetric
                      label={dictionary.peakGpuUtil}
                      value={`${formatNumber(locale, run.peakGpuUtil, 1, dictionary)}%`}
                    />
                  </div>

                  <div className="inline-actions">
                    <button
                      className="secondary-button small-button"
                      disabled={reportBusyTarget === run.id}
                      onClick={() => void handleGenerateRunReport(run.id)}
                      type="button"
                    >
                      <FileText size={16} />
                      {reportBusyTarget === run.id
                        ? reportLabels.generating
                        : reportLabels.generateSessionReport}
                    </button>
                  </div>

                  {expandedRunId === run.id ? (
                    detail ? (
                      <div className="run-detail">
                        <div className="run-summary-grid detail-summary-grid">
                          <MiniMetric
                            label={dictionary.sessionStatus}
                            value={detail.sessionStatus ?? dictionary.noData}
                          />
                          <MiniMetric
                            label={dictionary.activeBacklog}
                            value={formatInteger(
                              locale,
                              detail.activeUnmatchedCount,
                              dictionary,
                            )}
                          />
                          <MiniMetric
                            label={dictionary.duplicateRate}
                            value={formatPercent(locale, detail.duplicateRate)}
                          />
                          <MiniMetric
                            label={dictionary.yieldPerMillion}
                            value={formatCompact(
                              locale,
                              detail.yieldPerMillionAttempts,
                            )}
                          />
                        </div>
                        <RunCharts
                          cycles={detail.cycles}
                          labels={{
                            appendAcceptanceRate: dictionary.appendAcceptanceRate,
                            backlog: dictionary.backlogTrend,
                            compute: dictionary.computeUsage,
                            cumulativeMatchRate: dictionary.cumulativeMatchRate,
                            matchDelta: dictionary.cycleMatchDelta,
                            throughput: dictionary.keysPerSec,
                          }}
                          locale={locale}
                        />
                        <RunCycleTable
                          cycles={detail.cycles}
                          dictionary={dictionary}
                          locale={locale}
                        />
                        <RunMatchesSection
                          dictionary={dictionary}
                          locale={locale}
                          matchesState={matchesByRun[detail.id]}
                          onLoadMore={() =>
                            void loadRunMatches(detail.id, {
                              syncedMatchCount:
                                matchesByRun[detail.id]?.syncedMatchCount ??
                                detail.matchCount,
                            })
                          }
                          onResolve={(matchId) =>
                            void handleResolveMatch(detail.id, matchId)
                          }
                          resolvedMatches={resolvedMatches[detail.id] ?? {}}
                          run={detail}
                        />
                      </div>
                    ) : (
                      <div className="loading-detail">{dictionary.loading}</div>
                    )
                  ) : null}
                </article>
              );
            })}
          </div>
        )}
      </section>
    </main>
  );
}

function StatusCard({
  icon,
  subtitle,
  title,
  value,
}: Readonly<{
  icon: React.ReactNode;
  subtitle: string;
  title: string;
  value: string;
}>) {
  return (
    <div className="status-card">
      <div className="status-card-top">
        <div className="status-card-icon">{icon}</div>
        <div>
          <div className="status-card-title">{title}</div>
          <div className="status-card-subtitle">{subtitle}</div>
        </div>
      </div>
      <div className="status-card-value">{value}</div>
    </div>
  );
}

function MetricCard({
  label,
  value,
}: Readonly<{ label: string; value: string }>) {
  return (
    <div className="metric-card">
      <div className="metric-card-label">{label}</div>
      <div className="metric-card-value">{value}</div>
    </div>
  );
}

function MiniMetric({
  label,
  value,
}: Readonly<{ label: string; value: string }>) {
  return (
    <div className="mini-metric">
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  );
}

function StatusPill({
  icon,
  label,
  tone,
}: Readonly<{
  icon: React.ReactNode;
  label: string;
  tone: "available" | "good" | "locked" | "warn";
}>) {
  return (
    <div className={`status-pill ${tone}`}>
      {icon}
      <span>{label}</span>
    </div>
  );
}

function EmptyState({
  body,
  title,
}: Readonly<{ body: string; title: string }>) {
  return (
    <div className="empty-state">
      <h3>{title}</h3>
      <p>{body}</p>
    </div>
  );
}

function formatMemorySummary(
  locale: LocaleCode,
  usedMb: number | null,
  totalMb: number | null,
  dictionary: ReturnType<typeof getDictionary>,
) {
  if (usedMb === null || totalMb === null) {
    return dictionary.noData;
  }

  return `${formatInteger(locale, usedMb, dictionary)} / ${formatInteger(
    locale,
    totalMb,
    dictionary,
  )} MB`;
}

function dedupeMatches(matches: RunMatch[]) {
  const seen = new Set<string>();
  return matches.filter((match) => {
    if (seen.has(match.id)) {
      return false;
    }

    seen.add(match.id);
    return true;
  });
}

async function safeJson<T>(response: Response) {
  return (await response.json().catch(() => null)) as T | null;
}

async function copyToClipboard(value: string) {
  if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(value);
    return;
  }

  if (typeof document === "undefined") {
    throw new Error("clipboard_unavailable");
  }

  const textarea = document.createElement("textarea");
  textarea.value = value;
  textarea.setAttribute("readonly", "true");
  textarea.style.position = "fixed";
  textarea.style.opacity = "0";
  document.body.appendChild(textarea);
  textarea.select();
  document.execCommand("copy");
  textarea.remove();
}

function getPayloadMessage(payload: ApiPayload | null, locale: LocaleCode) {
  const errorCode = toApiErrorCode(payload?.errorCode);
  if (errorCode) {
    return getErrorLabel(locale, errorCode);
  }

  return payload?.error ?? getErrorLabel(locale, "INTERNAL_ERROR");
}

function toApiErrorCode(value: string | undefined): ApiErrorCode | undefined {
  switch (value) {
    case "INVALID_RUN_INPUT":
    case "RUN_ALREADY_ACTIVE":
    case "RUN_NOT_ACTIVE":
    case "RUN_NOT_FOUND":
    case "RUN_SEED_KEY_REQUIRED":
    case "MATCH_NOT_FOUND":
    case "MATCH_RESOLVE_FAILED":
    case "INTERNAL_ERROR":
      return value;
    default:
      return undefined;
  }
}
