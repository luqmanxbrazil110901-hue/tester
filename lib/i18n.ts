import type { ApiErrorCode } from "@/lib/api-errors";
import type { CycleStatus, LocaleCode, RunStatus } from "@/lib/types";

export const LOCALE_COOKIE_NAME = "wallet-matcher-locale";
export const SUPPORTED_LOCALES: LocaleCode[] = ["en", "zh-CN", "vi"];

export interface Dictionary {
  activeBacklog: string;
  activeRun: string;
  activeRunLock: string;
  actionHint: string;
  actions: string;
  appName: string;
  appendAcceptanceRate: string;
  appendedTargets: string;
  avgCpuUtil: string;
  avgGpuUtil: string;
  avgKeysPerSec: string;
  backlogTrend: string;
  computeUsage: string;
  cumulativeMatchRate: string;
  custom: string;
  customMinutes: string;
  cpuUsage: string;
  cycleDuration: string;
  cycleMatchDelta: string;
  cycles: string;
  discoveredAt: string;
  duration: string;
  duplicateRate: string;
  emptyStateActiveRunBody: string;
  emptyStateActiveRunTitle: string;
  emptyStateHistoryBody: string;
  emptyStateHistoryTitle: string;
  emptyStateMatchesBody: string;
  emptyStateMatchesTitle: string;
  finalPrivateKey: string;
  finishingCurrentCycle: string;
  foundId: string;
  generatedAddress: string;
  gpuUsage: string;
  healthy: string;
  heroBody: string;
  heroTitle: string;
  historyTitle: string;
  hostMachineSample: string;
  hostMemory: string;
  incomingTargets: string;
  indexer: string;
  keysPerSec: string;
  language: string;
  latestCpuUtil: string;
  latestGpuUtil: string;
  latestMatcherGauge: string;
  live: string;
  liveMatches: string;
  loadOlder: string;
  loading: string;
  matcherWorker: string;
  matchRate: string;
  matchedSuffix: string;
  matchedTargets: string;
  noActiveRun: string;
  noData: string;
  noticeRunStarted: string;
  noticeStopRequested: string;
  oneActiveRun: string;
  originalAddress: string;
  overallMatchRate: string;
  peakCpuUtil: string;
  peakGpuUtil: string;
  peakKeysPerSec: string;
  privateKey: string;
  processResponding: string;
  readiness: string;
  readinessSubtitle: string;
  ready: string;
  readyForRun: string;
  reconnecting: string;
  remaining: string;
  resolvePrivateKey: string;
  resolving: string;
  round: string;
  runControls: string;
  runHistory: string;
  runMatchRate: string;
  seedKey: string;
  sessionStatus: string;
  sourceService: string;
  sourceWindow: string;
  startRun: string;
  starting: string;
  startTimedRun: string;
  status: string;
  stopActiveRun: string;
  stopping: string;
  stream: string;
  suffixLength: string;
  suffixShort: string;
  systemDown: string;
  targetsProcessed: string;
  totalRuns: string;
  waiting: string;
  windowState: string;
  yieldPerMillion: string;
}

const dictionaries: Record<LocaleCode, Dictionary> = {
  en: {
    activeBacklog: "Active backlog",
    activeRun: "Active Run",
    activeRunLock: "Active run lock",
    actionHint: "Suffix 1 remains the primary live-search workflow.",
    actions: "Actions",
    appName: "Wallet Matcher Analytics",
    appendAcceptanceRate: "Acceptance rate",
    appendedTargets: "Appended targets",
    avgCpuUtil: "Avg CPU util",
    avgGpuUtil: "Avg GPU util",
    avgKeysPerSec: "Avg keys / sec",
    backlogTrend: "Backlog",
    computeUsage: "CPU / GPU usage",
    cumulativeMatchRate: "Cumulative match rate",
    custom: "Custom",
    customMinutes: "Custom minutes",
    cpuUsage: "CPU usage",
    cycleDuration: "Duration",
    cycleMatchDelta: "Match delta",
    cycles: "Cycles",
    discoveredAt: "Discovered",
    duration: "Duration",
    duplicateRate: "Duplicate rate",
    emptyStateActiveRunBody:
      "Choose a seed key, suffix length, and duration to start a rolling v2 session.",
    emptyStateActiveRunTitle: "The backend is idle.",
    emptyStateHistoryBody:
      "Finished runs will appear here with their own analytics, charts, and matches.",
    emptyStateHistoryTitle: "No completed runs yet.",
    emptyStateMatchesBody:
      "New matches will stream in here once the rolling session discovers them.",
    emptyStateMatchesTitle: "No matches captured yet.",
    finalPrivateKey: "Final private key",
    finishingCurrentCycle: "Finishing current cycle",
    foundId: "Found ID",
    generatedAddress: "Generated address",
    gpuUsage: "GPU usage",
    healthy: "Healthy",
    heroBody:
      "The dashboard now tracks v2 rolling sessions, appends live source windows, drains matches continuously, and keeps host plus matcher telemetry visible at a glance.",
    heroTitle: "Rolling suffix matching with live telemetry and match inspection.",
    historyTitle: "Each completed run keeps analytics, charts, and persisted matches",
    hostMachineSample: "Host machine sample",
    hostMemory: "Host memory",
    incomingTargets: "Incoming targets",
    indexer: "Indexer",
    keysPerSec: "Keys / sec",
    language: "Language",
    latestCpuUtil: "Latest CPU util",
    latestGpuUtil: "Latest GPU util",
    latestMatcherGauge: "Latest matcher gauge",
    live: "live",
    liveMatches: "Live matches",
    loadOlder: "Load older",
    loading: "Loading...",
    matcherWorker: "Matcher Worker",
    matchRate: "Match rate",
    matchedSuffix: "Matched suffix",
    matchedTargets: "Matched targets",
    noActiveRun: "No active run",
    noData: "n/a",
    noticeRunStarted:
      "Run started. The backend created a v2 rolling session and is appending live windows.",
    noticeStopRequested:
      "Stop requested. The backend will stop, drain matches, and clean up the session.",
    oneActiveRun: "One backend-owned run at a time.",
    originalAddress: "Original address",
    overallMatchRate: "Overall match rate",
    peakCpuUtil: "Peak CPU util",
    peakGpuUtil: "Peak GPU util",
    peakKeysPerSec: "Peak keys / sec",
    privateKey: "Private key",
    processResponding: "Process responding",
    readiness: "Readiness",
    readinessSubtitle: "Latest qualified window state",
    ready: "Ready",
    readyForRun: "Ready for run",
    reconnecting: "reconnecting",
    remaining: "remaining",
    resolvePrivateKey: "Resolve private key",
    resolving: "Resolving...",
    round: "Round",
    runControls: "Run Controls",
    runHistory: "Run History",
    runMatchRate: "Run match rate",
    seedKey: "Seed key",
    sessionStatus: "Session status",
    sourceService: "Source Service",
    sourceWindow: "Window",
    startRun: "Start run",
    starting: "Starting...",
    startTimedRun: "Start a timed v2 rolling session",
    status: "Status",
    stopActiveRun: "Stop active run",
    stopping: "Stopping...",
    stream: "Stream",
    suffixLength: "Suffix length",
    suffixShort: "suffix",
    systemDown: "Down",
    targetsProcessed: "Attempted wallets",
    totalRuns: "Total runs",
    waiting: "Waiting",
    windowState: "Latest qualified window state",
    yieldPerMillion: "Yield / 1M attempts",
  },
  "zh-CN": {
    activeBacklog: "活动积压",
    activeRun: "当前运行",
    activeRunLock: "运行锁定中",
    actionHint: "后缀 1 仍然是主要的实时搜索流程。",
    actions: "操作",
    appName: "钱包匹配分析面板",
    appendAcceptanceRate: "接收率",
    appendedTargets: "已追加目标",
    avgCpuUtil: "平均 CPU 使用率",
    avgGpuUtil: "平均 GPU 使用率",
    avgKeysPerSec: "平均密钥/秒",
    backlogTrend: "积压",
    computeUsage: "CPU / GPU 使用情况",
    cumulativeMatchRate: "累计匹配率",
    custom: "自定义",
    customMinutes: "自定义分钟数",
    cpuUsage: "CPU 使用率",
    cycleDuration: "耗时",
    cycleMatchDelta: "新增匹配",
    cycles: "周期",
    discoveredAt: "发现时间",
    duration: "持续时间",
    duplicateRate: "重复率",
    emptyStateActiveRunBody: "选择种子密钥、后缀长度和持续时间以启动 v2 滚动会话。",
    emptyStateActiveRunTitle: "后端当前空闲。",
    emptyStateHistoryBody: "已完成的运行会显示在这里，包括分析、图表和匹配结果。",
    emptyStateHistoryTitle: "还没有已完成的运行。",
    emptyStateMatchesBody: "滚动会话发现新匹配后，会实时显示在这里。",
    emptyStateMatchesTitle: "还没有捕获到匹配。",
    finalPrivateKey: "最终私钥",
    finishingCurrentCycle: "正在完成当前周期",
    foundId: "发现 ID",
    generatedAddress: "生成地址",
    gpuUsage: "GPU 使用情况",
    healthy: "正常",
    heroBody:
      "面板现在会跟踪 v2 滚动会话、追加实时来源窗口、持续拉取匹配结果，并展示主机与匹配器遥测数据。",
    heroTitle: "带实时遥测和匹配检查的滚动后缀匹配。",
    historyTitle: "每个已完成运行都会保留分析、图表和持久化匹配结果",
    hostMachineSample: "主机采样",
    hostMemory: "主机内存",
    incomingTargets: "输入目标",
    indexer: "索引器",
    keysPerSec: "密钥 / 秒",
    language: "语言",
    latestCpuUtil: "最新 CPU 使用率",
    latestGpuUtil: "最新 GPU 使用率",
    latestMatcherGauge: "最新匹配器指标",
    live: "实时",
    liveMatches: "实时匹配",
    loadOlder: "加载更多",
    loading: "加载中...",
    matcherWorker: "匹配器工作进程",
    matchRate: "匹配率",
    matchedSuffix: "匹配后缀",
    matchedTargets: "匹配目标",
    noActiveRun: "没有活动运行",
    noData: "无",
    noticeRunStarted: "运行已启动。后端已创建 v2 滚动会话，并正在追加实时窗口。",
    noticeStopRequested: "已请求停止。后端会停止、拉取剩余匹配并清理会话。",
    oneActiveRun: "同一时间只允许一个后端运行。",
    originalAddress: "原始地址",
    overallMatchRate: "总体匹配率",
    peakCpuUtil: "峰值 CPU 使用率",
    peakGpuUtil: "峰值 GPU 使用率",
    peakKeysPerSec: "峰值密钥/秒",
    privateKey: "私钥",
    processResponding: "服务在线",
    readiness: "就绪状态",
    readinessSubtitle: "最新合格窗口状态",
    ready: "就绪",
    readyForRun: "可开始运行",
    reconnecting: "重连中",
    remaining: "剩余",
    resolvePrivateKey: "解析私钥",
    resolving: "解析中...",
    round: "轮次",
    runControls: "运行控制",
    runHistory: "运行历史",
    runMatchRate: "运行匹配率",
    seedKey: "种子密钥",
    sessionStatus: "会话状态",
    sourceService: "来源服务",
    sourceWindow: "窗口",
    startRun: "开始运行",
    starting: "启动中...",
    startTimedRun: "启动定时 v2 滚动会话",
    status: "状态",
    stopActiveRun: "停止当前运行",
    stopping: "停止中...",
    stream: "流",
    suffixLength: "后缀长度",
    suffixShort: "后缀",
    systemDown: "不可用",
    targetsProcessed: "尝试钱包数",
    totalRuns: "总运行数",
    waiting: "等待中",
    windowState: "最新合格窗口状态",
    yieldPerMillion: "每百万尝试产出",
  },
  vi: {
    activeBacklog: "Hang doi dang chay",
    activeRun: "Luot dang chay",
    activeRunLock: "Dang khoa luot chay",
    actionHint: "Suffix 1 van la luong tim kiem truc tiep chinh.",
    actions: "Hanh dong",
    appName: "Bang dieu khien Wallet Matcher",
    appendAcceptanceRate: "Ti le chap nhan",
    appendedTargets: "Muc tieu da them",
    avgCpuUtil: "CPU trung binh",
    avgGpuUtil: "GPU trung binh",
    avgKeysPerSec: "Khoa / giay trung binh",
    backlogTrend: "Hang doi",
    computeUsage: "CPU / GPU",
    cumulativeMatchRate: "Ti le match tich luy",
    custom: "Tuy chinh",
    customMinutes: "So phut tuy chinh",
    cpuUsage: "Muc dung CPU",
    cycleDuration: "Thoi gian",
    cycleMatchDelta: "So match moi",
    cycles: "Chu ky",
    discoveredAt: "Thoi diem",
    duration: "Thoi luong",
    duplicateRate: "Ti le trung lap",
    emptyStateActiveRunBody:
      "Chon seed key, do dai suffix va thoi gian de bat dau rolling session v2.",
    emptyStateActiveRunTitle: "Backend dang rong.",
    emptyStateHistoryBody:
      "Cac luot da xong se hien o day cung analytics, bieu do va cac match.",
    emptyStateHistoryTitle: "Chua co luot nao hoan tat.",
    emptyStateMatchesBody:
      "Match moi se hien truc tiep tai day khi rolling session tim thay.",
    emptyStateMatchesTitle: "Chua co match nao.",
    finalPrivateKey: "Private key cuoi cung",
    finishingCurrentCycle: "Dang hoan tat chu ky hien tai",
    foundId: "Found ID",
    generatedAddress: "Dia chi sinh ra",
    gpuUsage: "Muc dung GPU",
    healthy: "Tot",
    heroBody:
      "Bang dieu khien nay theo doi rolling session v2, them cua so nguon truc tiep, rut match lien tuc va hien telemetry cua may chu cung matcher.",
    heroTitle: "Rolling suffix matching voi telemetry truc tiep va kiem tra match.",
    historyTitle: "Moi luot da xong deu giu analytics, bieu do va match da luu",
    hostMachineSample: "Mau lay tu may chu",
    hostMemory: "Bo nho may chu",
    incomingTargets: "Muc tieu dau vao",
    indexer: "Indexer",
    keysPerSec: "Khoa / giay",
    language: "Ngon ngu",
    latestCpuUtil: "CPU moi nhat",
    latestGpuUtil: "GPU moi nhat",
    latestMatcherGauge: "Chi so matcher moi nhat",
    live: "truc tiep",
    liveMatches: "Match truc tiep",
    loadOlder: "Tai cu hon",
    loading: "Dang tai...",
    matcherWorker: "Tien trinh matcher",
    matchRate: "Ti le match",
    matchedSuffix: "Suffix da match",
    matchedTargets: "Muc tieu da match",
    noActiveRun: "Khong co luot dang chay",
    noData: "khong co",
    noticeRunStarted:
      "Luot chay da bat dau. Backend da tao rolling session v2 va dang them cua so moi.",
    noticeStopRequested:
      "Da yeu cau dung. Backend se dung, rut het match va don dep session.",
    oneActiveRun: "Chi mot luot do backend quan ly tai mot thoi diem.",
    originalAddress: "Dia chi goc",
    overallMatchRate: "Ti le match tong",
    peakCpuUtil: "CPU cao nhat",
    peakGpuUtil: "GPU cao nhat",
    peakKeysPerSec: "Khoa / giay cao nhat",
    privateKey: "Private key",
    processResponding: "Tien trinh dang tra loi",
    readiness: "San sang",
    readinessSubtitle: "Trang thai cua cua so du dieu kien moi nhat",
    ready: "San sang",
    readyForRun: "San sang de chay",
    reconnecting: "dang ket noi lai",
    remaining: "con lai",
    resolvePrivateKey: "Giai private key",
    resolving: "Dang giai...",
    round: "Vong",
    runControls: "Dieu khien",
    runHistory: "Lich su chay",
    runMatchRate: "Ti le match cua luot",
    seedKey: "Seed key",
    sessionStatus: "Trang thai session",
    sourceService: "Dich vu nguon",
    sourceWindow: "Cua so",
    startRun: "Bat dau",
    starting: "Dang bat dau...",
    startTimedRun: "Bat dau rolling session v2 co thoi gian",
    status: "Trang thai",
    stopActiveRun: "Dung luot dang chay",
    stopping: "Dang dung...",
    stream: "Luong",
    suffixLength: "Do dai suffix",
    suffixShort: "suffix",
    systemDown: "Mat ket noi",
    targetsProcessed: "So vi da thu",
    totalRuns: "Tong so luot",
    waiting: "Dang cho",
    windowState: "Trang thai cua cua so du dieu kien moi nhat",
    yieldPerMillion: "San luong / 1M lan thu",
  },
};

const runStatusLabels: Record<LocaleCode, Record<RunStatus, string>> = {
  en: {
    active: "Active",
    stopping: "Stopping",
    stopped: "Stopped",
    completed: "Completed",
    completed_with_errors: "Completed with errors",
  },
  "zh-CN": {
    active: "运行中",
    stopping: "停止中",
    stopped: "已停止",
    completed: "已完成",
    completed_with_errors: "完成但有错误",
  },
  vi: {
    active: "Dang chay",
    stopping: "Dang dung",
    stopped: "Da dung",
    completed: "Hoan tat",
    completed_with_errors: "Hoan tat co loi",
  },
};

const cycleStatusLabels: Record<LocaleCode, Record<CycleStatus, string>> = {
  en: {
    matched: "Matched",
    no_match: "No match",
    empty_window: "Empty window",
    source_not_ready: "Source not ready",
    source_error: "Source error",
    matcher_error: "Matcher error",
    stopped: "Stopped",
  },
  "zh-CN": {
    matched: "已匹配",
    no_match: "无匹配",
    empty_window: "空窗口",
    source_not_ready: "源未就绪",
    source_error: "源错误",
    matcher_error: "匹配器错误",
    stopped: "已停止",
  },
  vi: {
    matched: "Da match",
    no_match: "Khong co match",
    empty_window: "Cua so rong",
    source_not_ready: "Nguon chua san sang",
    source_error: "Loi nguon",
    matcher_error: "Loi matcher",
    stopped: "Da dung",
  },
};

const errorLabels: Record<LocaleCode, Record<ApiErrorCode, string>> = {
  en: {
    INVALID_RUN_INPUT: "Run input is invalid.",
    RUN_ALREADY_ACTIVE: "An active run already exists.",
    RUN_NOT_ACTIVE: "Run not found or already inactive.",
    RUN_NOT_FOUND: "Run not found.",
    RUN_SEED_KEY_REQUIRED: "A seed key is required to start or resolve this run.",
    MATCH_NOT_FOUND: "Match not found.",
    MATCH_RESOLVE_FAILED: "Unable to resolve the private key right now.",
    INTERNAL_ERROR: "Something went wrong while talking to the backend.",
  },
  "zh-CN": {
    INVALID_RUN_INPUT: "运行输入无效。",
    RUN_ALREADY_ACTIVE: "已有一个活动运行。",
    RUN_NOT_ACTIVE: "未找到运行或运行已停止。",
    RUN_NOT_FOUND: "未找到运行。",
    RUN_SEED_KEY_REQUIRED: "启动或解析此运行需要种子密钥。",
    MATCH_NOT_FOUND: "未找到匹配。",
    MATCH_RESOLVE_FAILED: "当前无法解析私钥。",
    INTERNAL_ERROR: "与后端通信时发生错误。",
  },
  vi: {
    INVALID_RUN_INPUT: "Du lieu luot chay khong hop le.",
    RUN_ALREADY_ACTIVE: "Da co mot luot dang chay.",
    RUN_NOT_ACTIVE: "Khong tim thay luot chay hoac luot da dung.",
    RUN_NOT_FOUND: "Khong tim thay luot chay.",
    RUN_SEED_KEY_REQUIRED: "Can seed key de bat dau hoac giai luot nay.",
    MATCH_NOT_FOUND: "Khong tim thay match.",
    MATCH_RESOLVE_FAILED: "Chua the giai private key luc nay.",
    INTERNAL_ERROR: "Co loi khi ket noi backend.",
  },
};

export function getDictionary(locale: LocaleCode) {
  return dictionaries[normalizeLocale(locale)];
}

export function normalizeLocale(value: string | null | undefined): LocaleCode {
  if (value === "zh" || value === "zh-CN") {
    return "zh-CN";
  }

  if (value === "vi" || value === "vi-VN") {
    return "vi";
  }

  return "en";
}

export function getRunStatusLabel(locale: LocaleCode, status: RunStatus) {
  return runStatusLabels[normalizeLocale(locale)][status];
}

export function getCycleStatusLabel(locale: LocaleCode, status: CycleStatus) {
  return cycleStatusLabels[normalizeLocale(locale)][status];
}

export function getErrorLabel(locale: LocaleCode, errorCode: ApiErrorCode) {
  return errorLabels[normalizeLocale(locale)][errorCode];
}
