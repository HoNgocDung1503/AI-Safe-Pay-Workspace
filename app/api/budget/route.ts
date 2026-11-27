import { NextResponse } from "next/server";
import { planBudget } from "@/lib/ai/engine";
import { getState, mutate } from "@/lib/data/store";
import type { BudgetPlanInput, Lang } from "@/lib/types";

/* ============================================================
   Flow A (part 1) — POST /api/budget
   Natural-language → budget plan. With `commit: true` the plan
   replaces the fund's budget categories and monthly target.
   ============================================================ */

export async function POST(request: Request) {
  let input: BudgetPlanInput;
  try {
    input = (await request.json()) as BudgetPlanInput;
  } catch {
    return NextResponse.json({ error: "BAD_REQUEST" }, { status: 400 });
  }

  if (!input.prompt || !input.prompt.trim()) {
    return NextResponse.json({ error: "EMPTY_PROMPT" }, { status: 400 });
  }

  const lang: Lang = input.lang ?? "vi";
  const state = await getState();
  const plan = await planBudget(input.prompt, lang, state);

  if (!input.commit) {
    return NextResponse.json({ plan, state });
  }

  const { state: next } = await mutate((s) => {
    s.budgets = plan.categories.map((c) => {
      const existing = s.budgets.find((b) => b.id === c.id);
      return {
        id: c.id,
        name: c.name,
        planned: c.planned,
        spent: existing?.spent ?? 0,
        icon: c.icon,
      };
    });
    s.fund.monthlyTarget = plan.total;
    return plan;
  });

  return NextResponse.json({ plan, state: next });
}
