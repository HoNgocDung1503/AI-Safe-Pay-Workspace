import { NextResponse } from "next/server";
import { evaluatePayout } from "@/lib/ai/engine";
import { getState, mutate } from "@/lib/data/store";
import { uid } from "@/lib/utils";
import type {
  EvaluatePayoutInput,
  Lang,
  PayoutRequest,
  Transaction,
} from "@/lib/types";

/* ============================================================
   Flow B — POST /api/evaluate-payout
   Runs the 3-layer Pre-Transfer Scam Guard. The payout is always
   persisted; a safe verdict releases funds immediately, anything
   else is frozen for human co-signing (Flow C).
   ============================================================ */

export async function POST(request: Request) {
  let input: EvaluatePayoutInput;
  try {
    input = (await request.json()) as EvaluatePayoutInput;
  } catch {
    return NextResponse.json({ error: "BAD_REQUEST" }, { status: 400 });
  }

  if (!input.amount || !input.recipientName || !input.reason) {
    return NextResponse.json({ error: "MISSING_FIELDS" }, { status: 400 });
  }

  const lang: Lang = input.lang ?? "vi";
  const state = await getState();
  const analysis = await evaluatePayout(input, state);
  const approved = analysis.decision === "APPROVED";
  const now = new Date().toISOString();

  const { state: next, result } = await mutate((s) => {
    const payout: PayoutRequest = {
      id: uid("po"),
      memberId: input.memberId,
      amount: input.amount,
      recipientName: input.recipientName,
      recipientAccount: input.recipientAccount,
      bank: input.bank,
      reason: input.reason,
      evidenceKind: input.evidenceKind,
      evidenceText: input.evidenceText,
      evidenceUrl: input.evidenceUrl,
      evidenceImage: input.evidenceImage,
      createdAt: now,
      status: approved ? "SETTLED" : "FROZEN",
      analysis,
      cosigns: [],
    };
    s.payouts.unshift(payout);

    if (approved) {
      s.fund.balance = Math.max(0, s.fund.balance - payout.amount);
      const txn: Transaction = {
        id: uid("tx"),
        kind: "payout",
        amount: payout.amount,
        memberId: payout.memberId,
        categoryId: "cat_bills",
        description:
          lang === "vi"
            ? `Giải ngân cho ${payout.recipientName} (${payout.bank})`
            : `Released to ${payout.recipientName} (${payout.bank})`,
        createdAt: now,
        status: "settled",
      };
      s.transactions.unshift(txn);
    }

    return payout;
  });

  return NextResponse.json({ analysis, payout: result, state: next });
}
