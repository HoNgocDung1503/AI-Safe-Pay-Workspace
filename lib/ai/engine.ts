import type {
  AnalyzeReceiptInput,
  AppState,
  BudgetPlan,
  EvaluatePayoutInput,
  Lang,
  ReceiptResult,
  RiskAnalysis,
} from "@/lib/types";
import { SAMPLE_PAYOUTS, SAMPLE_RECEIPTS } from "@/lib/data/seed";
import { isGeminiConfigured, geminiAnalyzeReceipt, geminiEvaluatePayout, geminiPlanBudget } from "./gemini";
import {
  analyzeReceiptHeuristic,
  buildDegradedAnalysis,
  evaluatePayoutHeuristic,
  planBudgetHeuristic,
} from "./heuristics";

/** Ngân sách thời gian cho lớp AI ngữ cảnh (đặc tả Finance Guard). */
export const AI_TIMEOUT_MS = 15_000;

export function engineStatus() {
  return {
    gemini: isGeminiConfigured(),
    model: process.env.GEMINI_MODEL ?? "gemini-2.5-flash",
    timeoutMs: AI_TIMEOUT_MS,
  };
}

/** conservative guard: never let a slow/failed AI call break the demo */
function withTimeout<T>(p: Promise<T>, ms: number): Promise<T> {
  return Promise.race([
    p,
    new Promise<T>((_, reject) => setTimeout(() => reject(new Error("AI_TIMEOUT")), ms)),
  ]);
}

export async function analyzeReceipt(
  input: AnalyzeReceiptInput,
  state: AppState,
): Promise<ReceiptResult> {
  const sample = input.sampleId ? SAMPLE_RECEIPTS[input.sampleId] : undefined;
  const wantsImage = Boolean(input.imageBase64);

  if (isGeminiConfigured() && (wantsImage || sample)) {
    try {
      const merged: AnalyzeReceiptInput = {
        ...input,
        rawText: input.rawText ?? (sample ? sample.rawLines.join("\n") : undefined),
      };
      return await withTimeout(geminiAnalyzeReceipt(merged, state), 30_000);
    } catch {
      // fall through to heuristic
    }
  }
  return analyzeReceiptHeuristic(input, state);
}

export async function evaluatePayout(
  input: EvaluatePayoutInput,
  state: AppState,
): Promise<RiskAnalysis> {
  let merged = input;
  const sample = input.sampleId ? SAMPLE_PAYOUTS[input.sampleId] : undefined;
  if (sample) {
    merged = {
      ...input,
      recipientName: input.recipientName || sample.recipientName,
      recipientAccount: input.recipientAccount || sample.recipientAccount,
      bank: input.bank || sample.bank,
      reason: input.reason || sample.reason,
      evidenceKind: input.evidenceKind || sample.evidenceKind,
      evidenceText: input.evidenceText || sample.evidenceText,
      evidenceUrl: input.evidenceUrl ?? sample.evidenceUrl,
    };
  }

  if (isGeminiConfigured()) {
    const startedAt = Date.now();
    try {
      return await withTimeout(geminiEvaluatePayout(merged, state), AI_TIMEOUT_MS);
    } catch {
      // Hàng rào chống lỗi hạ tầng: model lỗi / quá hạn → mặc định mức Vàng,
      // tuyệt đối không để lệnh chi tự động về Xanh.
      return buildDegradedAnalysis(merged, state, {
        model: process.env.GEMINI_MODEL ?? "gemini-2.5-flash",
        latencyMs: Date.now() - startedAt,
      });
    }
  }
  return evaluatePayoutHeuristic(merged, state);
}

export async function planBudget(
  prompt: string,
  lang: Lang,
  state: AppState,
): Promise<BudgetPlan> {
  if (isGeminiConfigured()) {
    try {
      return await withTimeout(geminiPlanBudget(prompt, lang, state), 30_000);
    } catch {
      // fall through
    }
  }
  return planBudgetHeuristic(prompt, lang, state);
}
