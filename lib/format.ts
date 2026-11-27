import type {
  Lang,
  RiskLevel,
  PayoutStatus,
  TxnKind,
  PayoutRequest,
} from "./types";

const VI_LOCALE = "vi-VN";

/** Format VND currency, e.g. 1250000 -> "1.250.000 ₫" */
export function formatVND(
  amount: number,
  opts?: { compact?: boolean; sign?: boolean; lang?: Lang },
) {
  const sign = opts?.sign && amount > 0 ? "+" : "";
  if (opts?.compact) {
    return sign + compactVND(amount, opts.lang);
  }
  return (
    sign +
    new Intl.NumberFormat(opts?.lang === "en" ? "en-US" : VI_LOCALE, {
      style: "currency",
      currency: "VND",
      maximumFractionDigits: 0,
    }).format(amount)
  );
}

export function compactVND(amount: number, lang: Lang = "vi") {
  const abs = Math.abs(amount);
  if (abs >= 1_000_000_000) return `${trim(amount / 1_000_000_000)} ${lang === "vi" ? "tỷ" : "B"}`;
  if (abs >= 1_000_000) return `${trim(amount / 1_000_000)} ${lang === "vi" ? "tr" : "M"}`;
  if (abs >= 1_000) return `${trim(amount / 1_000)}${lang === "vi" ? "k" : "K"}`;
  return `${amount}`;
}

function trim(n: number) {
  return Number(n.toFixed(1)).toString();
}

export function formatNumber(n: number, lang: Lang = "vi") {
  return new Intl.NumberFormat(lang === "vi" ? VI_LOCALE : "en-US").format(n);
}

export function formatPercent(n: number, digits = 0) {
  return `${n.toFixed(digits)}%`;
}

export function formatDate(iso: string, lang: Lang = "vi") {
  const d = new Date(iso);
  return new Intl.DateTimeFormat(lang === "vi" ? VI_LOCALE : "en-US", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(d);
}

export function formatDateTime(iso: string, lang: Lang = "vi") {
  const d = new Date(iso);
  return new Intl.DateTimeFormat(lang === "vi" ? VI_LOCALE : "en-US", {
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).format(d);
}

export function relativeTime(iso: string, lang: Lang = "vi") {
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.round(diff / 60000);
  const rtf = new Intl.RelativeTimeFormat(lang === "vi" ? VI_LOCALE : "en-US", {
    numeric: "auto",
  });
  if (Math.abs(mins) < 60) return rtf.format(-mins, "minute");
  const hours = Math.round(mins / 60);
  if (Math.abs(hours) < 24) return rtf.format(-hours, "hour");
  const days = Math.round(hours / 24);
  return rtf.format(-days, "day");
}

export function maskAccount(account: string) {
  const clean = account.replace(/\s+/g, "");
  if (clean.length <= 6) return clean;
  return `${clean.slice(0, 4)}••••${clean.slice(-3)}`;
}

export const riskTone: Record<
  RiskLevel,
  { text: string; bg: string; border: string; ring: string; dot: string }
> = {
  safe: {
    text: "text-safe",
    bg: "bg-safe/10",
    border: "border-safe/30",
    ring: "ring-safe/30",
    dot: "bg-safe",
  },
  suspicious: {
    text: "text-warn",
    bg: "bg-warn/10",
    border: "border-warn/30",
    ring: "ring-warn/30",
    dot: "bg-warn",
  },
  danger: {
    text: "text-danger",
    bg: "bg-danger/10",
    border: "border-danger/30",
    ring: "ring-danger/30",
    dot: "bg-danger",
  },
};

export const statusTone: Record<PayoutStatus, { text: string; bg: string; border: string }> = {
  DRAFT: { text: "text-mist", bg: "bg-ink-800/60", border: "border-line" },
  ANALYZING: { text: "text-info", bg: "bg-info/10", border: "border-info/30" },
  APPROVED_AUTO: { text: "text-safe", bg: "bg-safe/10", border: "border-safe/30" },
  PAID: { text: "text-safe", bg: "bg-safe/10", border: "border-safe/30" },
  FROZEN: { text: "text-warn", bg: "bg-warn/10", border: "border-warn/30" },
  APPROVED_BY_GUARDIAN: {
    text: "text-brand-300",
    bg: "bg-brand-500/10",
    border: "border-brand-500/30",
  },
  REJECTED: { text: "text-danger", bg: "bg-danger/10", border: "border-danger/30" },
  CANCELLED: { text: "text-mist", bg: "bg-ink-800/60", border: "border-line" },
  EXPIRED: { text: "text-mist", bg: "bg-ink-800/60", border: "border-line" },
};

/** Fallback tone dùng cho trạng thái lạ/legacy (vd SETTLED từ seed cũ). */
const UNKNOWN_STATUS_TONE = { text: "text-mist", bg: "bg-ink-800/60", border: "border-line" };

/** Lấy tone an toàn cho bất kỳ status nào (kể cả legacy không hợp lệ). */
export function statusToneFor(status: string) {
  return statusTone[status as PayoutStatus] ?? UNKNOWN_STATUS_TONE;
}

/** Trạng thái nào đang cần con người xử lý (đồng duyệt). */
export function isFrozenStatus(status: PayoutStatus) {
  return status === "FROZEN" || status === "APPROVED_BY_GUARDIAN";
}

/** Trạng thái nào coi như tiền đã/vẫn an toàn trong quỹ (đã giải ngân). */
export function isReleasedStatus(status: PayoutStatus) {
  return status === "PAID" || status === "APPROVED_AUTO";
}

export const txnTone: Record<TxnKind, { text: string; sign: string }> = {
  contribution: { text: "text-safe", sign: "+" },
  expense: { text: "text-mist", sign: "−" },
  payout: { text: "text-info", sign: "−" },
};

/* ---------------- derived helpers ---------------- */

/** Risk level of a payout, falling back to its status for seeded demo rows. */
export function payoutLevel(p: PayoutRequest): RiskLevel {
  if (p.analysis) return p.analysis.level;
  if (isReleasedStatus(p.status) || p.status === "APPROVED_BY_GUARDIAN") return "safe";
  if (p.status === "REJECTED") return "danger";
  return "suspicious";
}

/** Budget bar tone based on how close spending is to the limit. */
export function budgetTone(spent: number, planned: number): "safe" | "warn" | "danger" {
  const pct = planned > 0 ? (spent / planned) * 100 : 0;
  if (pct >= 100) return "danger";
  if (pct >= 85) return "warn";
  return "safe";
}
