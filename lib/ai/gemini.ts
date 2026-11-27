import type {
  AnalyzeReceiptInput,
  AppState,
  BudgetPlan,
  EvaluatePayoutInput,
  Lang,
  ReceiptResult,
  RiskAnalysis,
} from "@/lib/types";

/* ============================================================
   Gemini multimodal engine (real AI path).
   Uses the public REST endpoint + structured JSON output so we
   avoid pulling in an SDK and stay version-proof.
   ============================================================ */

const MODEL = process.env.GEMINI_MODEL ?? "gemini-2.5-flash";
const ENDPOINT = "https://generativelanguage.googleapis.com/v1beta/models";

export function isGeminiConfigured() {
  return Boolean(process.env.GEMINI_API_KEY);
}

type Part = { text: string } | { inlineData: { mimeType: string; data: string } };

async function callGemini(
  parts: Part[],
  system: string,
  schema: Record<string, unknown>,
  timeoutMs = 30_000,
): Promise<unknown> {
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new Error("NO_API_KEY");

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(`${ENDPOINT}/${MODEL}:generateContent?key=${key}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: controller.signal,
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: system }] },
        contents: [{ role: "user", parts }],
        generationConfig: {
          temperature: 0.15,
          topP: 0.9,
          maxOutputTokens: 4096,
          responseMimeType: "application/json",
          responseSchema: schema,
        },
      }),
    });
    if (!res.ok) {
      const body = await res.text().catch(() => "");
      throw new Error(`GEMINI_HTTP_${res.status}: ${body.slice(0, 300)}`);
    }
    const json = (await res.json()) as {
      candidates?: { content?: { parts?: { text?: string }[] } }[];
    };
    const text = json.candidates?.[0]?.content?.parts?.map((p) => p.text ?? "").join("") ?? "";
    if (!text) throw new Error("GEMINI_EMPTY");
    return JSON.parse(text);
  } finally {
    clearTimeout(timer);
  }
}

function splitDataUrl(dataUrl?: string) {
  if (!dataUrl) return null;
  const m = dataUrl.match(/^data:(.*?);base64,(.*)$/);
  if (!m) return null;
  return { mimeType: m[1], data: m[2] };
}

/* ---------------------------- receipts ---------------------------- */

const RECEIPT_SCHEMA = {
  type: "object",
  properties: {
    merchant: { type: "string" },
    date: { type: "string" },
    items: {
      type: "array",
      items: {
        type: "object",
        properties: {
          name: { type: "string" },
          qty: { type: "number" },
          unitPrice: { type: "number" },
          amount: { type: "number" },
        },
        required: ["name", "qty", "unitPrice", "amount"],
      },
    },
    subtotal: { type: "number" },
    tax: { type: "number" },
    serviceFee: { type: "number" },
    total: { type: "number" },
    categoryId: {
      type: "string",
      enum: [
        "cat_food", "cat_bills", "cat_travel", "cat_health", "cat_shop",
        "cat_fun", "cat_hotel",
      ],
    },
    note: { type: "string" },
  },
  required: ["merchant", "items", "subtotal", "tax", "serviceFee", "total", "categoryId"],
} as const;

export async function geminiAnalyzeReceipt(
  input: AnalyzeReceiptInput,
  state: AppState,
): Promise<ReceiptResult> {
  const lang = input.lang ?? "vi";
  const image = splitDataUrl(input.imageBase64);
  const participants = state.members.filter((m) =>
    input.participantIds?.length ? input.participantIds.includes(m.id) : true,
  );
  const memberList = participants.map((m) => `${m.id}=${m.name}`).join(", ");

  const system =
    lang === "vi"
      ? "Bạn là trợ lý tài chính AI của ứng dụng quản lý quỹ chung AI Safe-Pay Workspace. Bạn đọc hóa đơn/biên lai (tiếng Việt hoặc tiếng Anh) và trích xuất dữ liệu chính xác. Chỉ trả về JSON đúng schema."
      : "You are the AI financial copilot of the AI Safe-Pay Workspace shared-fund app. You read receipts (Vietnamese or English) and extract structured data. Return JSON that matches the schema exactly.";

  const instruction =
    lang === "vi"
      ? `Đọc ảnh hóa đơn/biên lai đính kèm và trích xuất: tên cửa hàng, ngày, danh sách món (name, qty, unitPrice, amount), subtotal, thuế, phí phục vụ và tổng cộng (VND, số nguyên). Phân loại vào một categoryId phù hợp. Nếu ảnh mờ hoặc thiếu thông tin, hãy ước lượng hợp lý và ghi chú vào "note".`
      : `Read the attached receipt image and extract: merchant, date, line items (name, qty, unitPrice, amount), subtotal, tax, service fee and total (VND, integers). Classify into a suitable categoryId. If the image is unclear, estimate reasonably and explain in "note".`;

  const raw = (await callGemini(
    image
      ? [{ text: instruction }, { inlineData: image }]
      : [
          {
            text:
              instruction +
              (input.rawText
                ? (lang === "vi" ? "\n\nNỘI DUNG HÓA ĐƠN (OCR):\n" : "\n\nRECEIPT TEXT (OCR):\n") +
                  input.rawText
                : "\n(No image or text provided.)"),
          },
        ],
    system,
    RECEIPT_SCHEMA as unknown as Record<string, unknown>,
  )) as Omit<ReceiptResult, "split" | "engine">;

  const subtotal = raw.subtotal || raw.items.reduce((s, i) => s + i.amount, 0);
  const total = raw.total || subtotal + (raw.tax ?? 0) + (raw.serviceFee ?? 0);
  const perHead = Math.round(total / Math.max(participants.length, 1));
  const split = participants.map((m, idx) => ({
    memberId: m.id,
    share: idx === participants.length - 1 ? total - perHead * (participants.length - 1) : perHead,
  }));

  return {
    merchant: raw.merchant || "Hoá đơn",
    date: raw.date,
    items: raw.items ?? [],
    subtotal,
    tax: raw.tax ?? 0,
    serviceFee: raw.serviceFee ?? 0,
    total,
    categoryId: input.categoryId ?? raw.categoryId ?? "cat_food",
    note: raw.note,
    engine: "gemini",
    split,
  };
}

/* ---------------------------- payout risk ---------------------------- */

const PAYOUT_SCHEMA = {
  type: "object",
  properties: {
    score: { type: "number" },
    level: { type: "string", enum: ["safe", "suspicious", "danger"] },
    decision: { type: "string", enum: ["APPROVED", "FROZEN_FOR_REVIEW"] },
    summary: { type: "string" },
    redFlags: { type: "array", items: { type: "string" } },
    recommendation: { type: "string" },
    checks: {
      type: "array",
      items: {
        type: "object",
        properties: {
          key: { type: "string", enum: ["behavior", "context", "decision"] },
          score: { type: "number" },
          status: { type: "string", enum: ["safe", "suspicious", "danger"] },
          findings: { type: "array", items: { type: "string" } },
        },
        required: ["key", "score", "status", "findings"],
      },
    },
  },
  required: ["score", "level", "decision", "summary", "redFlags", "recommendation", "checks"],
} as const;

export async function geminiEvaluatePayout(
  input: EvaluatePayoutInput,
  state: AppState,
): Promise<RiskAnalysis> {
  const lang = input.lang ?? "vi";
  const image = splitDataUrl(input.evidenceImage);
  const member = state.members.find((m) => m.id === input.memberId);

  const system =
    lang === "vi"
      ? "Bạn là AI Agent chống lừa đảo (Scam Guard) của AI Safe-Pay Workspace. Bạn phân tích lệnh chi tiền từ quỹ chung trước khi tiền rời quỹ. Bạn chạy 3 lớp: (1) hành vi & định mức, (2) ngữ cảnh & thao túng tâm lý, (3) chấm điểm rủi ro. Trả về JSON đúng schema, nội dung giải thích bằng tiếng Việt, tuyệt đối không suy diễn ngoài dữ liệu được cung cấp."
      : "You are the Scam Guard AI Agent of AI Safe-Pay Workspace. You analyse payout requests before money leaves the shared fund. You run 3 layers: (1) behaviour & allowance, (2) context & social engineering, (3) risk scoring. Return JSON per schema. Write every generated explanation, red flag, recommendation, and finding in English, even when the source evidence is Vietnamese. Keep quoted source evidence verbatim and never invent facts.";

  const prompt =
    lang === "vi"
      ? `PHÂN TÍCH LỆNH CHI:
- Người tạo lệnh: ${member?.name ?? input.memberId} (${member?.role ?? "?"}, quyền đồng duyệt: ${member?.isGuardian ? "có" : "không"})
- Số tiền: ${input.amount.toLocaleString("vi-VN")} VND
- Số dư quỹ: ${state.fund.balance.toLocaleString("vi-VN")} VND
- Ngân sách tháng: ${state.fund.monthlyTarget.toLocaleString("vi-VN")} VND
- Người nhận: ${input.recipientName} — ${input.bank} — STK ${input.recipientAccount}
- Lý do: ${input.reason}
- Bằng chứng (${input.evidenceKind}): ${input.evidenceText ?? "(ảnh đính kèm)"}
- Link: ${input.evidenceUrl ?? "(không có)"}

Hãy trả về: score (0-100), level, decision (APPROVED nếu an toàn, FROZEN_FOR_REVIEW nếu nghi ngờ/nguy hiểm), summary giải thích dễ hiểu, redFlags[] (các cờ đỏ cụ thể), recommendation, và checks[] cho 3 lớp behavior/context/decision.`
      : `ANALYSE THIS PAYOUT REQUEST:
- Requested by: ${member?.name ?? input.memberId} (${member?.role ?? "?"}, co-sign authority: ${member?.isGuardian ? "yes" : "no"})
- Amount: ${input.amount} VND
- Fund balance: ${state.fund.balance} VND
- Monthly budget: ${state.fund.monthlyTarget} VND
- Payee: ${input.recipientName} — ${input.bank} — acct ${input.recipientAccount}
- Reason: ${input.reason}
- Evidence (${input.evidenceKind}): ${input.evidenceText ?? "(image attached)"}
- Link: ${input.evidenceUrl ?? "(none)"}

Return: score (0-100), level, decision (APPROVED if safe, FROZEN_FOR_REVIEW otherwise), a plain-language summary, redFlags[], recommendation, and checks[] for the 3 layers behaviour/context/decision.`;

  const parts: Part[] = [{ text: prompt }];
  if (image) parts.push({ inlineData: image });

  const raw = (await callGemini(
    parts,
    system,
    PAYOUT_SCHEMA as unknown as Record<string, unknown>,
  )) as RiskAnalysis;

  return { ...raw, engine: "gemini" };
}

/* ---------------------------- budget plan ---------------------------- */

const BUDGET_SCHEMA = {
  type: "object",
  properties: {
    goal: { type: "string" },
    total: { type: "number" },
    categories: {
      type: "array",
      items: {
        type: "object",
        properties: {
          id: { type: "string" },
          name: { type: "string" },
          planned: { type: "number" },
          icon: { type: "string" },
          note: { type: "string" },
        },
        required: ["id", "name", "planned", "icon"],
      },
    },
  },
  required: ["goal", "total", "categories"],
} as const;

export async function geminiPlanBudget(
  prompt: string,
  lang: Lang,
  state: AppState,
): Promise<BudgetPlan> {
  const system =
    lang === "vi"
      ? "Bạn là trợ lý tài chính AI. Từ yêu cầu bằng ngôn ngữ tự nhiên, hãy tạo kế hoạch ngân sách hợp lý cho quỹ chung. Tổng các hạng mục phải bằng đúng tổng ngân sách. icon chọn trong: utensils, hotel, car, ticket, shopping-bag, heart-pulse, receipt, zap, gift. Trả JSON đúng schema, tiếng Việt."
      : "You are an AI financial copilot. Turn a natural-language request into a sensible shared-fund budget plan. Category amounts must sum exactly to the total. icon ∈ {utensils, hotel, car, ticket, shopping-bag, heart-pulse, receipt, zap, gift}. Return JSON per schema, in English.";

  const raw = (await callGemini(
    [
      {
        text:
          (lang === "vi" ? "Yêu cầu: " : "Request: ") +
          prompt +
          (lang === "vi"
            ? `\nBối cảnh: quỹ "${state.fund.name}", ngân sách tháng ${state.fund.monthlyTarget.toLocaleString("vi-VN")} VND, ${state.members.length} thành viên.`
            : `\nContext: fund "${state.fund.name}", monthly budget ${state.fund.monthlyTarget} VND, ${state.members.length} members.`),
      },
    ],
    system,
    BUDGET_SCHEMA as unknown as Record<string, unknown>,
  )) as BudgetPlan;

  return { ...raw, engine: "gemini" };
}
