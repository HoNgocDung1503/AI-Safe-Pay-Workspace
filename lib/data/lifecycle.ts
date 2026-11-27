import type { AppState, Transaction } from "@/lib/types";
import { FROZEN_TTL_HOURS } from "@/lib/types";
import { uid } from "@/lib/utils";

/* ============================================================
   Máy trạng thái lệnh chi — các chuyển trạng thái tự động:

   • FROZEN  → EXPIRED                 khi quá 24h chưa ai đồng duyệt
   • APPROVED_BY_GUARDIAN → PAID       khi hết 30 phút chờ an toàn (mức Đỏ)

   Hàm chạy mỗi lần đọc state để lệnh chi luôn phản ánh đúng vòng đời.
   Trả về true nếu có thay đổi (để tầng lưu ghi lại).
   ============================================================ */

export function applyLifecycle(state: AppState): boolean {
  const now = Date.now();
  let changed = false;

  for (const p of state.payouts) {
    // 24h — lệnh Vàng bị bỏ quên thì tự hết hạn
    if (
      p.status === "FROZEN" &&
      now - new Date(p.createdAt).getTime() >= FROZEN_TTL_HOURS * 3600_000
    ) {
      p.status = "EXPIRED";
      p.events.push({ at: new Date().toISOString(), type: "EXPIRED" });
      changed = true;
    }

    // 30 phút chờ an toàn sau khi Guardian duyệt lệnh mức Đỏ → giải ngân
    if (
      p.status === "APPROVED_BY_GUARDIAN" &&
      p.releaseAfter &&
      now >= new Date(p.releaseAfter).getTime()
    ) {
      releaseFunds(state, p);
      changed = true;
    }
  }

  return changed;
}

/** Trừ số dư quỹ, ghi nhật ký giao dịch và chuyển lệnh chi sang PAID. */
export function releaseFunds(state: AppState, payout: AppState["payouts"][number]) {
  const at = new Date().toISOString();
  payout.status = "PAID";
  state.fund.balance = Math.max(0, state.fund.balance - payout.amount);
  const txn: Transaction = {
    id: uid("tx"),
    kind: "payout",
    amount: payout.amount,
    memberId: payout.memberId,
    categoryId: "cat_bills",
    description: `Giải ngân cho ${payout.recipientName} (${payout.bank || "—"})`,
    createdAt: at,
    status: "settled",
  };
  state.transactions.unshift(txn);
  payout.events.push({ at, type: "RELEASED" });
}
