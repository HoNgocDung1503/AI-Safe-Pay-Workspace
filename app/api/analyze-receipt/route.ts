import { NextResponse } from "next/server";
import { analyzeReceipt } from "@/lib/ai/engine";
import { getState, mutate } from "@/lib/data/store";
import { uid } from "@/lib/utils";
import type {
  AnalyzeReceiptInput,
  Lang,
  ReceiptResult,
  Transaction,
} from "@/lib/types";

/* ============================================================
   Flow A (part 2) — POST /api/analyze-receipt
   Multimodal receipt OCR: image (or sample) → line items,
   totals, category and a per-member split. With `commit: true`
   the expense is written into the fund ledger + budget.
   ============================================================ */

export async function POST(request: Request) {
  let input: AnalyzeReceiptInput;
  try {
    input = (await request.json()) as AnalyzeReceiptInput;
  } catch {
    return NextResponse.json({ error: "BAD_REQUEST" }, { status: 400 });
  }

  const state = await getState();

  let result: ReceiptResult;
  try {
    result = await analyzeReceipt(input, state);
  } catch {
    return NextResponse.json({ error: "OCR_UNAVAILABLE" }, { status: 422 });
  }

  if (!input.commit) {
    return NextResponse.json({ result, state });
  }

  const lang: Lang = input.lang ?? "vi";
  const payerId = input.memberId ?? state.members[0]?.id ?? "m_hung";

  const { state: next } = await mutate((s) => {
    const category = s.budgets.find((b) => b.id === result.categoryId);
    if (category) category.spent += result.total;
    s.fund.balance = Math.max(0, s.fund.balance - result.total);

    const txn: Transaction = {
      id: uid("tx"),
      kind: "expense",
      amount: result.total,
      memberId: payerId,
      categoryId: result.categoryId,
      description:
        lang === "vi"
          ? `${result.merchant} — chia ${result.split.length} người`
          : `${result.merchant} — split across ${result.split.length} people`,
      createdAt: new Date().toISOString(),
      status: "settled",
    };
    s.transactions.unshift(txn);
    return txn;
  });

  return NextResponse.json({ result, state: next });
}
