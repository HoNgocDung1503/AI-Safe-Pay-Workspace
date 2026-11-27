/* ============================================================
   Domain model — AI Safe-Pay Workspace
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

export type RiskLevel = "safe" | "suspicious" | "danger";

export interface RiskCheck {
  key: "behavior" | "context" | "decision";
  score: number;
  status: RiskLevel;
  findings: string[];
}

export interface RiskAnalysis {
  score: number;
  level: RiskLevel;
  decision: "APPROVED" | "FROZEN_FOR_REVIEW";
  summary: string;
  redFlags: string[];
  checks: RiskCheck[];
  recommendation: string;
  engine: "gemini" | "heuristic";
}

export type PayoutStatus = "APPROVED" | "FROZEN" | "REJECTED" | "SETTLED";

export interface CoSign {
  memberId: string;
  decision: "approve" | "reject";
  at: string;
  note?: string;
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
}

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
  updatedAt: string;
  storage: "supabase" | "file" | "memory";
}

/* ---------------- API payloads ---------------- */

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
}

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
