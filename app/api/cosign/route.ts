import { NextResponse } from "next/server";
import { mutate } from "@/lib/data/store";
import { releaseFunds } from "@/lib/data/lifecycle";
import type { CoSignInput, PayoutRequest } from "@/lib/types";
import { RED_COOLDOWN_MINUTES } from "@/lib/types";

/* ============================================================
   Flow C — POST /api/cosign
   Human-in-the-loop: a guardian (never the requester) resolves a
   frozen payout.

   • Vàng/Xanh → giải ngân ngay (PAID)
   • Đỏ       → bắt buộc sinh trắc học, chờ 30 phút mới giải ngân
                (APPROVED_BY_GUARDIAN → tự động PAID khi hết hạn chờ)

   Error codes returned with HTTP 400:
     NOT_FOUND · ALREADY_RESOLVED · NOT_GUARDIAN · SELF_COSIGN
     BIOMETRIC_REQUIRED
   ============================================================ */

type CosignResult =
  | { ok: true; payout: PayoutRequest }
  | {
      ok: false;
      error:
        | "NOT_FOUND"
        | "ALREADY_RESOLVED"
        | "NOT_GUARDIAN"
        | "SELF_COSIGN"
        | "BIOMETRIC_REQUIRED";
    };

export async function POST(request: Request) {
  let input: CoSignInput;
  try {
    input = (await request.json()) as CoSignInput;
  } catch {
    return NextResponse.json({ error: "BAD_REQUEST" }, { status: 400 });
  }

  const { state, result } = await mutate<CosignResult>((s) => {
    const payout = s.payouts.find((p) => p.id === input.payoutId);
    if (!payout) return { ok: false, error: "NOT_FOUND" };
    if (payout.status !== "FROZEN") return { ok: false, error: "ALREADY_RESOLVED" };

    const cosigner = s.members.find((m) => m.id === input.memberId);
    if (!cosigner || !cosigner.isGuardian) return { ok: false, error: "NOT_GUARDIAN" };
    if (payout.memberId === input.memberId) return { ok: false, error: "SELF_COSIGN" };

    payout.events ??= [];
    const at = new Date().toISOString();
    const isRed = payout.analysis?.level === "danger" || Boolean(payout.blockedRecipient);

    payout.cosigns.push({
      memberId: input.memberId,
      decision: input.decision,
      at,
      note: input.note,
      biometric: input.biometric,
    });

    if (input.decision === "reject") {
      payout.status = "REJECTED";
      payout.events.push({ at, type: "COSIGN_REJECTED", actorId: input.memberId, note: input.note });
      return { ok: true, payout };
    }

    /* ---- approve ---- */
    if (isRed) {
      // Mức Đỏ bắt buộc sinh trắc học trước khi mở đóng băng
      if (!input.biometric) {
        payout.cosigns.pop();
        return { ok: false, error: "BIOMETRIC_REQUIRED" };
      }
      payout.events.push({ at, type: "BIOMETRIC", actorId: input.memberId });
      payout.events.push({ at, type: "COSIGN_APPROVED", actorId: input.memberId, note: input.note });
      payout.status = "APPROVED_BY_GUARDIAN";
      payout.releaseAfter = new Date(Date.now() + RED_COOLDOWN_MINUTES * 60_000).toISOString();
      return { ok: true, payout };
    }

    // Vàng/Xanh: giải ngân ngay
    payout.events.push({ at, type: "COSIGN_APPROVED", actorId: input.memberId, note: input.note });
    releaseFunds(s, payout);
    return { ok: true, payout };
  });

  if (!result.ok) {
    const status = result.error === "ALREADY_RESOLVED" ? 409 : 400;
    return NextResponse.json({ error: result.error, state }, { status });
  }

  return NextResponse.json({ payout: result.payout, state });
}
