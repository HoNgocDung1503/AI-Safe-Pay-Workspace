import { NextResponse } from "next/server";
import { evaluatePayout } from "@/lib/ai/engine";
import { mutate } from "@/lib/data/store";
import { releaseFunds } from "@/lib/data/lifecycle";
import type { PayoutActionInput, PayoutRequest } from "@/lib/types";
import { MAX_EVIDENCE_SUPPLEMENTS } from "@/lib/types";

/* ============================================================
   POST /api/payout-action — thao tác của người tạo lệnh chi

   • action "cancel"     → tự huỷ lệnh khi còn đóng băng / chờ giải ngân
   • action "supplement" → bổ sung bằng chứng (tối đa 2 lần) rồi
                           chấm điểm lại; nếu đủ an toàn thì giải ngân

   Chỉ chính người tạo lệnh mới được thực hiện (không thể tự duyệt).
   ============================================================ */

type ActionResult =
  | { ok: true; payout: PayoutRequest }
  | {
      ok: false;
      error:
        | "NOT_FOUND"
        | "NOT_OWNER"
        | "NOT_FROZEN"
        | "ALREADY_RESOLVED"
        | "SUPPLEMENT_LIMIT"
        | "MISSING_TEXT";
    };

export async function POST(request: Request) {
  let input: PayoutActionInput;
  try {
    input = (await request.json()) as PayoutActionInput;
  } catch {
    return NextResponse.json({ error: "BAD_REQUEST" }, { status: 400 });
  }

  const { state, result } = await mutate<ActionResult>(async (s) => {
    const payout = s.payouts.find((p) => p.id === input.payoutId);
    if (!payout) return { ok: false, error: "NOT_FOUND" };
    if (payout.memberId !== input.memberId) return { ok: false, error: "NOT_OWNER" };

    payout.events ??= [];
    payout.supplements ??= [];
    const at = new Date().toISOString();

    /* ---- tự huỷ lệnh chi ---- */
    if (input.action === "cancel") {
      if (payout.status !== "FROZEN" && payout.status !== "APPROVED_BY_GUARDIAN") {
        return { ok: false, error: "ALREADY_RESOLVED" };
      }
      payout.status = "CANCELLED";
      payout.events.push({ at, type: "CANCELLED", actorId: input.memberId });
      return { ok: true, payout };
    }

    /* ---- bổ sung bằng chứng ---- */
    if (payout.status !== "FROZEN") return { ok: false, error: "NOT_FROZEN" };
    if (payout.supplements.length >= MAX_EVIDENCE_SUPPLEMENTS) {
      return { ok: false, error: "SUPPLEMENT_LIMIT" };
    }
    const text = input.text?.trim();
    if (!text) return { ok: false, error: "MISSING_TEXT" };

    payout.supplements.push({ at, by: input.memberId, text });

    // hợp nhất bằng chứng gốc + phần bổ sung rồi chấm điểm lại
    const analysis = await evaluatePayout(
      {
        lang: input.lang,
        memberId: payout.memberId,
        amount: payout.amount,
        recipientName: payout.recipientName,
        recipientAccount: payout.recipientAccount,
        bank: payout.bank,
        reason: payout.reason,
        evidenceKind: payout.evidenceKind,
        evidenceText: [payout.evidenceText, text].filter(Boolean).join("\n"),
        evidenceUrl: payout.evidenceUrl,
        evidenceImage: payout.evidenceImage,
        deviceSignals: payout.deviceSignals,
      },
      s,
    );
    payout.analysis = analysis;
    payout.events.push({
      at,
      type: "EVIDENCE_ADDED",
      actorId: input.memberId,
      note: text.slice(0, 140),
    });
    payout.events.push({ at, type: "ANALYZED", note: `SCORE ${analysis.score}` });

    if (analysis.decision === "APPROVED") {
      payout.events.push({ at, type: "APPROVED_AUTO" });
      releaseFunds(s, payout);
    }

    return { ok: true, payout };
  });

  if (!result.ok) {
    const status =
      result.error === "NOT_FOUND"
        ? 404
        : result.error === "ALREADY_RESOLVED"
          ? 409
          : 400;
    return NextResponse.json({ error: result.error, state }, { status });
  }

  return NextResponse.json({ payout: result.payout, state });
}
