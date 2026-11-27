import { NextResponse } from "next/server";
import { getState, mutate } from "@/lib/data/store";
import { uid } from "@/lib/utils";
import type {
  CoSignInput,
  Lang,
  PayoutRequest,
  Transaction,
} from "@/lib/types";

/* ============================================================
   Flow C — POST /api/cosign
   Human-in-the-loop: a guardian (never the requester) either
   confirms a frozen payout (funds released) or rejects it.

   Error codes returned with HTTP 400:
     NOT_FOUND · ALREADY_RESOLVED · NOT_GUARDIAN · SELF_COSIGN
   ============================================================ */

type CosignResult =
  | { ok: true; payout: PayoutRequest }
  | {
      ok: false;
      error: "NOT_FOUND" | "ALREADY_RESOLVED" | "NOT_GUARDIAN" | "SELF_COSIGN";
    };

export async function POST(request: Request) {
  let input: CoSignInput;
  try {
    input = (await request.json()) as CoSignInput;
  } catch {
    return NextResponse.json({ error: "BAD_REQUEST" }, { status: 400 });
  }

  const lang: Lang = input.lang ?? "vi";

  const { state, result } = await mutate<CosignResult>((s) => {
    const payout = s.payouts.find((p) => p.id === input.payoutId);
    if (!payout) return { ok: false, error: "NOT_FOUND" };
    if (payout.status !== "FROZEN") return { ok: false, error: "ALREADY_RESOLVED" };

    const cosigner = s.members.find((m) => m.id === input.memberId);
    if (!cosigner || !cosigner.isGuardian) return { ok: false, error: "NOT_GUARDIAN" };
    if (payout.memberId === input.memberId) return { ok: false, error: "SELF_COSIGN" };

    const at = new Date().toISOString();
    payout.cosigns.push({
      memberId: input.memberId,
      decision: input.decision,
      at,
      note: input.note,
    });

    if (input.decision === "approve") {
      payout.status = "SETTLED";
      s.fund.balance = Math.max(0, s.fund.balance - payout.amount);
      const txn: Transaction = {
        id: uid("tx"),
        kind: "payout",
        amount: payout.amount,
        memberId: payout.memberId,
        categoryId: "cat_bills",
        description:
          lang === "vi"
            ? `Giải ngân sau đồng duyệt cho ${payout.recipientName}`
            : `Released after co-signing to ${payout.recipientName}`,
        createdAt: at,
        status: "settled",
      };
      s.transactions.unshift(txn);
    } else {
      payout.status = "REJECTED";
    }

    return { ok: true, payout };
  });

  if (!result.ok) {
    return NextResponse.json({ error: result.error, state }, { status: 400 });
  }

  return NextResponse.json({ payout: result.payout, state });
}
