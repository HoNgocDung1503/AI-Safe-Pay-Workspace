/* ============================================================
   Domain model — Finance Guard (AI Safe-Pay Workspace)
   Phản ánh đặc tả "Scam Guard 3 lớp" + máy trạng thái lệnh chi.
   ============================================================ */

export type Lang = "vi" | "en";

export type MemberRole = "parent" | "child" | "member";

export interface Member {
  id: string;
  name: string;
  role: MemberRole;
  /** guardians can co-sign (approve / reject) frozen payouts */
  isGuardian: boolean;
  accent: string;
  initials: string;
  contributed: number;
}

export interface Fund {
  id: string;
  name: string;
  currency: "VND";
  balance: number;
  monthlyTarget: number;
}

export interface BudgetCategory {
  id: string;
  name: string;
  planned: number;
  spent: number;
  /** lucide icon key resolved on the client */
  icon: string;
}

export type TxnKind = "contribution" | "expense" | "payout";

export interface Transaction {
  id: string;
  kind: TxnKind;
  amount: number;
  memberId: string;
  categoryId: string;
  description: string;
  createdAt: string;
  status: "settled" | "frozen" | "rejected" | "pending";
}

/* ------------------------------------------------------------------
   Risk model — 3 lớp (Lớp 0 tín hiệu thiết bị, Lớp 1 luật, Lớp 2 AI)
   ------------------------------------------------------------------ */

/** Mức hiển thị: Xanh (0–29) · Vàng (30–69) · Đỏ (70–100) */
export type RiskLevel = "safe" | "suspicious" | "danger";

/** Lớp 2 — kiểu kịch bản lừa đảo, schema cố định */
export type ScamType =
  | "IMPERSONATE_AUTHORITY"
  | "TASK_JOB"
  | "INVESTMENT"
  | "PHISHING_LINK"
  | "PRIZE"
  | "FAKE_RELATIVE"
  | "OTHER"
  | "NONE";

/** Lớp 2 — chiến thuật thao túng tâm lý */
export type Tactic = "URGENCY" | "THREAT" | "AUTHORITY" | "REWARD" | "SECRECY";

export type Confidence = "LOW" | "MEDIUM" | "HIGH";

/** Chống bịa: mỗi cờ đỏ phải kèm câu trích (quote) khớp bằng chứng gốc. */
export interface RedFlag {
  code: string;
  quote: string;
  why: string;
}

/** Lớp 1 — một luật R1…R8 và số điểm cộng khi khớp. */
export interface RiskRule {
  code: string;
  label: string;
  points: number;
  hit: boolean;
  evidence?: string;
}

/** Lớp 0 — tín hiệu thiết bị (chống lừa đảo đang điều khiển nạn nhân). */
export interface DeviceSignal {
  code: "D1" | "D2";
  label: string;
  points: number;
  active: boolean;
}

export interface RiskCheck {
  key: "behavior" | "context" | "decision";
  score: number;
  status: RiskLevel;
  findings: string[];
}

/** Kiểm toán — lưu model/prompt/thời gian suy luận để truy vết. */
export interface AuditTrail {
  model: string;
  promptVersion: string;
  latencyMs: number;
  /** true khi model lỗi/quá hạn → hệ thống tự hạ về mức Vàng */
  degraded: boolean;
  /** hàng rào chống bịa: số cờ đỏ bị loại vì trích dẫn không khớp bằng chứng */
  quoteGuard: { checked: number; dropped: number };
}

export interface RiskAnalysis {
  /** Lớp 3 — công thức: min(100, max(rule, context) + (rule>=30 && context>=30 ? 10 : 0)) */
  score: number;
  ruleScore: number;
  contextScore: number;
  level: RiskLevel;
  decision: "APPROVED" | "FROZEN_FOR_REVIEW";
  scamType: ScamType;
  tactics: Tactic[];
  confidence: Confidence;
  redFlags: RedFlag[];
  rules: RiskRule[];
  deviceSignals: DeviceSignal[];
  checks: RiskCheck[];
  summary: string;
  summaryRequester: string;
  summaryGuardian: string;
  recommendation: string;
  audit: AuditTrail;
  engine: "gemini" | "heuristic";
}

/* ------------------------------------------------------------------
   Máy trạng thái lệnh chi
   DRAFT → ANALYZING → APPROVED_AUTO → PAID
                     ↘ FROZEN → APPROVED_BY_GUARDIAN → PAID
                                ↘ REJECTED
                     ↘ EXPIRED (24h) / CANCELLED (tự hủy)
   ------------------------------------------------------------------ */

export type PayoutStatus =
  | "DRAFT"
  | "ANALYZING"
  | "APPROVED_AUTO"
  | "PAID"
  | "FROZEN"
  | "APPROVED_BY_GUARDIAN"
  | "REJECTED"
  | "CANCELLED"
  | "EXPIRED";

export type PayoutEventType =
  | "CREATED"
  | "ANALYZED"
  | "APPROVED_AUTO"
  | "FROZEN"
  | "EVIDENCE_ADDED"
  | "COSIGN_APPROVED"
  | "COSIGN_REJECTED"
  | "BIOMETRIC"
  | "RELEASED"
  | "CANCELLED"
  | "EXPIRED";

export interface PayoutEvent {
  at: string;
  type: PayoutEventType;
  actorId?: string;
  note?: string;
  meta?: Record<string, string | number>;
}

export interface CoSign {
  memberId: string;
  decision: "approve" | "reject";
  at: string;
  note?: string;
  /** mức Đỏ yêu cầu sinh trắc học trước khi mở đóng băng */
  biometric?: boolean;
}

export interface EvidenceSupplement {
  at: string;
  by: string;
  text: string;
}

export interface PayoutRequest {
  id: string;
  memberId: string;
  amount: number;
  recipientName: string;
  recipientAccount: string;
  bank: string;
  reason: string;
  evidenceKind: "text" | "image" | "link";
  evidenceText?: string;
  evidenceImage?: string;
  evidenceUrl?: string;
  createdAt: string;
  status: PayoutStatus;
  analysis?: RiskAnalysis;
  cosigns: CoSign[];
  /** tối đa 2 lần bổ sung bằng chứng (đặc tả) */
  supplements?: EvidenceSupplement[];
  /** Lớp 0 — tín hiệu thiết bị tại thời điểm tạo lệnh */
  deviceSignals?: { screenSharing?: boolean; inCall?: boolean };
  /** mức Đỏ: thời điểm sớm nhất được phép giải ngân (chờ 30 phút) */
  releaseAfter?: string;
  blockedRecipient?: boolean;
  events: PayoutEvent[];
}

/* ------------------------------------------------------------------
   Hoá đơn & ngân sách (giữ nguyên)
   ------------------------------------------------------------------ */

export interface ReceiptItem {
  name: string;
  qty: number;
  unitPrice: number;
  amount: number;
}

export interface ReceiptSplit {
  memberId: string;
  share: number;
}

export interface ReceiptResult {
  merchant: string;
  date?: string;
  items: ReceiptItem[];
  subtotal: number;
  tax: number;
  serviceFee: number;
  total: number;
  categoryId: string;
  note?: string;
  engine: "gemini" | "heuristic";
  split: ReceiptSplit[];
}

export interface BudgetDraftCategory {
  id: string;
  name: string;
  planned: number;
  icon: string;
  note?: string;
}

export interface BudgetPlan {
  goal: string;
  total: number;
  categories: BudgetDraftCategory[];
  engine: "gemini" | "heuristic";
}

export interface AppState {
  fund: Fund;
  members: Member[];
  budgets: BudgetCategory[];
  transactions: Transaction[];
  payouts: PayoutRequest[];
  /** danh sách người nhận bị chặn (R8 — ép mức Đỏ) */
  blocklist: string[];
  updatedAt: string;
  storage: "supabase" | "file" | "memory";
}

/* ---------------- API payloads ---------------- */

export interface DeviceSignalInput {
  screenSharing?: boolean;
  inCall?: boolean;
}

export interface EvaluatePayoutInput {
  lang?: Lang;
  memberId: string;
  amount: number;
  recipientName: string;
  recipientAccount: string;
  bank: string;
  reason: string;
  evidenceKind: "text" | "image" | "link";
  evidenceText?: string;
  evidenceUrl?: string;
  evidenceImage?: string;
  /** tín hiệu thiết bị do app native cung cấp (bản web mô phỏng qua toggle) */
  deviceSignals?: DeviceSignalInput;
  /** sample scenario id, when the judge taps a demo button */
  sampleId?: string;
}

export interface AnalyzeReceiptInput {
  lang?: Lang;
  categoryId?: string;
  /** data URL of an uploaded image (multimodal path) */
  imageBase64?: string;
  imageMimeType?: string;
  /** sample scenario id */
  sampleId?: string;
  /** OCR text of the receipt, used when no image is uploaded */
  rawText?: string;
  /** participants to split among; defaults to all members */
  participantIds?: string[];
  /** when true, the parsed expense is written into the fund ledger */
  commit?: boolean;
  /** member who pays / scanned the receipt */
  memberId?: string;
}

export interface BudgetPlanInput {
  lang?: Lang;
  prompt: string;
  /** when true, the generated plan replaces the fund budget categories */
  commit?: boolean;
}

export interface CoSignInput {
  lang?: Lang;
  payoutId: string;
  memberId: string;
  decision: "approve" | "reject";
  note?: string;
  /** mức Đỏ bắt buộc xác nhận sinh trắc học */
  biometric?: boolean;
}

export interface PayoutActionInput {
  lang?: Lang;
  payoutId: string;
  memberId: string;
  /** cancel = tự hủy lệnh; supplement = bổ sung bằng chứng */
  action: "cancel" | "supplement";
  text?: string;
}

/* ---------------- shared constants ---------------- */

/** Ngưỡng điểm rủi ro (đặc tả Lớp 3) */
export const RISK_THRESHOLDS = { green: 29, yellow: 69 } as const;

/** Cửa sổ khoá lệnh Vàng trước khi hết hạn (giờ) */
export const FROZEN_TTL_HOURS = 24;

/** Mức Đỏ: chờ bao lâu kể từ lúc Guardian mở khoá mới được giải ngân (phút) */
export const RED_COOLDOWN_MINUTES = 30;

/** Số lần bổ sung bằng chứng tối đa */
export const MAX_EVIDENCE_SUPPLEMENTS = 2;

export const CATEGORY_ICONS = [
  "utensils",
  "car",
  "hotel",
  "ticket",
  "shopping-bag",
  "receipt",
  "zap",
  "heart-pulse",
  "gift",
  "piggy-bank",
] as const;

export type CategoryIcon = (typeof CATEGORY_ICONS)[number];
