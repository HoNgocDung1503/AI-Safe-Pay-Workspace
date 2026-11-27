import type {
  AnalyzeReceiptInput,
  AppState,
  BudgetPlan,
  EvaluatePayoutInput,
  Lang,
  ReceiptResult,
  RiskAnalysis,
  RiskCheck,
  RiskLevel,
} from "@/lib/types";
import { SAMPLE_RECEIPTS } from "@/lib/data/seed";
import { clamp } from "@/lib/utils";

/* ============================================================
   Deterministic rule-based engine (mock fallback).
   Runs when no GEMINI_API_KEY is configured, so the live demo
   is always fully functional.
   ============================================================ */

/** strip Vietnamese diacritics + lowercase for robust keyword matching */
export function norm(s: string) {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d");
}

interface ScamGroup {
  key: string;
  weight: number;
  vi: string;
  en: string;
  kws: string[];
}

const SCAM_GROUPS: ScamGroup[] = [
  {
    key: "authority",
    weight: 26,
    vi: "Giả danh cơ quan chức năng (công an / thuế / điện lực / ngân hàng)",
    en: "Impersonates an authority (police / tax / utility / bank)",
    kws: [
      "cong an", "canh sat", "co quan dieu tra", "vien kiem sat", "toa an",
      "phong canh sat", "pc02", "cuc thue", "thue", "dien luc", "evn",
      "bao hiem xa hoi", "hai quan", "chung khoan nha nuoc", "toa an nhan dan",
    ],
  },
  {
    key: "threat",
    weight: 20,
    vi: "Đe doạ / gây áp lực (phong toả tài khoản, khởi tố, cắt điện, phạt)",
    en: "Threats & pressure (account freeze, prosecution, power cut, fines)",
    kws: [
      "phong toa", "khoi to", "bat giu", "cat dien", "khoa tai khoan",
      "phat", "rua tien", "vi pham", "truy to", "mất số dư", "mat so du",
    ],
  },
  {
    key: "urgency",
    weight: 18,
    vi: "Tạo cảm giác khẩn cấp, ép chuyển tiền ngay",
    en: "Manufactured urgency, forcing an immediate transfer",
    kws: [
      "gap", "khan cap", "ngay lap tuc", "trong 30 phut", "trong vong 30 phut",
      "trong 12 gio", "trong 1 gio", "hom nay", "nhanh tay", "chi con",
    ],
  },
  {
    key: "secrecy",
    weight: 16,
    vi: "Yêu cầu giữ bí mật, không cho người thân biết",
    en: "Demands secrecy, tells you not to inform family",
    kws: [
      "khong duoc thong bao", "khong thong bao", "bi mat", "tuyet doi khong",
      "dung noi", "khong lien he", "khong hoi nguoi than",
    ],
  },
  {
    key: "investment",
    weight: 24,
    vi: "Hứa hẹn đầu tư sinh lời cao, lợi nhuận \"chắc chắn\"",
    en: "Promises high-return \"guaranteed\" investment",
    kws: [
      "dau tu", "sinh loi", "loi nhuan", "lai suat cao", "cam ket loi nhuan",
      "chac chan", "gap nhieu lan", "%/ngay", "%/thang", "andromeda",
    ],
  },
  {
    key: "job_task",
    weight: 20,
    vi: "Chiêu trò \"cộng tác viên làm nhiệm vụ\" / chốt đơn ảo",
    en: "\"Task-based job\" / fake order scam",
    kws: [
      "cong tac vien", "ctv", "nhiem vu", "don hang ao", "chot don",
      "dat coc", "lam tai nha", "thu nhap", "san tmd t",
    ],
  },
  {
    key: "reward",
    weight: 14,
    vi: "Bẫy trúng thưởng / hoàn tiền / quà tặng bất ngờ",
    en: "Prize / refund / unexpected-gift bait",
    kws: [
      "trung thuong", "hoa hong", "hoan tien", "phan thuong", "qua tang",
      "thuong", "trung giai",
    ],
  },
];

const SUSPICIOUS_TLDS = [
  ".xyz", ".top", ".tk", ".ml", ".ga", ".cf", ".gq", ".buzz", ".click",
  ".work", ".country", ".rest", ".cam",
];

const SHORTENERS = ["bit.ly", "tinyurl.com", "t.co", "cutt.ly", "is.gd", "rebrand.ly"];

const BRANDS = [
  "vietcombank", "techcombank", "agribank", "bidv", "vpbank", "momo",
  "vietinbank", "acb", "sacombank", "tpbank", "mb bank", "mbbank", "zalopay",
];

function extractUrls(hay: string) {
  const re = /(https?:\/\/[^\s)"']+|(?:[a-z0-9-]+\.)+(?:xyz|top|tk|ml|ga|cf|gq|buzz|click|work|country|com|vn|net|info|io)(?:\/[^\s)"']*)?)/gi;
  return Array.from(new Set(hay.match(re) ?? []));
}

interface Triggered {
  key: string;
  vi: string;
  en: string;
  weight: number;
  hits: string[];
}

function scanGroups(hay: string): Triggered[] {
  const n = norm(hay);
  const out: Triggered[] = [];
  for (const g of SCAM_GROUPS) {
    const hits = g.kws.filter((k) => n.includes(norm(k)));
    if (hits.length) {
      out.push({
        key: g.key,
        vi: g.vi,
        en: g.en,
        weight: g.weight,
        hits: hits.slice(0, 4),
      });
    }
  }
  return out;
}

function scanUrls(urls: string[], lang: Lang) {
  const flags: string[] = [];
  let weight = 0;
  for (const url of urls) {
    const host = url.replace(/^https?:\/\//i, "").split("/")[0] ?? "";
    const h = norm(host);
    if (SUSPICIOUS_TLDS.some((t) => h.endsWith(t.slice(1)))) {
      weight += 18;
      flags.push(
        lang === "vi"
          ? `Tên miền đuôi lạ, thường dùng cho lừa đảo: ${host}`
          : `Suspicious top-level domain often used in scams: ${host}`,
      );
    }
    if (SHORTENERS.some((s) => h.includes(s))) {
      weight += 12;
      flags.push(
        lang === "vi"
          ? `Link rút gọn che giấu đích thật: ${host}`
          : `Shortened link hides its real destination: ${host}`,
      );
    }
    const brand = BRANDS.find((b) => h.replace(/[^a-z0-9]/g, "").includes(b.replace(/\s/g, "")));
    if (brand) {
      const legitDomain = brand.replace(/\s/g, "") + ".com.vn";
      const looksOfficial = h.includes(legitDomain) || h.endsWith(brand.replace(/\s/g, "") + ".com");
      if (!looksOfficial) {
        weight += 22;
        flags.push(
          lang === "vi"
            ? `Mạo danh thương hiệu "${brand}" bằng tên miền không chính thức: ${host}`
            : `Impersonates "${brand}" with a non-official domain: ${host}`,
        );
      }
    }
    if (/\b(?:\d{1,3}\.){3}\d{1,3}\b/.test(host)) {
      weight += 16;
      flags.push(
        lang === "vi"
          ? `Địa chỉ IP thay vì tên miền chính thức: ${host}`
          : `Raw IP address instead of an official domain: ${host}`,
      );
    }
    if (/(verify|login|secure|xac-thuc|dang-nhap|mo-khoa)/i.test(url)) {
      weight += 10;
      flags.push(
        lang === "vi"
          ? `Đường dẫn chứa từ khoá "xác thực/đăng nhập" đáng ngờ: ${host}`
          : `URL contains suspicious "verify/login" wording: ${host}`,
      );
    }
  }
  return { weight: Math.min(weight, 60), flags };
}

const level = (score: number): RiskLevel =>
  score >= 60 ? "danger" : score >= 25 ? "suspicious" : "safe";

/* ------------------------------------------------------------------ */

export function evaluatePayoutHeuristic(
  input: EvaluatePayoutInput,
  state: AppState,
): RiskAnalysis {
  const lang: Lang = input.lang ?? "vi";
  const t = <T,>(vi: T, en: T) => (lang === "vi" ? vi : en);

  const hay = [input.reason, input.evidenceText, input.evidenceUrl, input.recipientName]
    .filter(Boolean)
    .join(" \n ");

  /* ---- Layer 1: behaviour & anomaly ---- */
  const behaviorFindings: string[] = [];
  const behaviorFlags: string[] = [];
  let behavior = 0;

  const ratio = input.amount / Math.max(state.fund.balance, 1);
  if (ratio >= 0.25) {
    behavior += 22;
    behaviorFlags.push(
      t(
        `Rút ${(ratio * 100).toFixed(0)}% toàn bộ quỹ trong một lệnh chi`,
        `Withdraws ${(ratio * 100).toFixed(0)}% of the entire fund in one request`,
      ),
    );
  } else if (ratio >= 0.12) {
    behavior += 12;
    behaviorFlags.push(
      t(
        `Số tiền chiếm ${(ratio * 100).toFixed(0)}% quỹ — cao hơn mức thông thường`,
        `Amount equals ${(ratio * 100).toFixed(0)}% of the fund — above normal`,
      ),
    );
  } else if (ratio >= 0.06) {
    behavior += 5;
    behaviorFlags.push(
      t(`Số tiền khá lớn so với số dư quỹ`, `Relatively large vs. fund balance`),
    );
  }

  const hour = new Date().getHours();
  if (hour >= 23 || hour < 5) {
    behavior += 10;
    behaviorFlags.push(
      t(`Thực hiện lúc ${hour}h — khung giờ bất thường`, `Initiated at ${hour}:00 — unusual hour`),
    );
  }

  const known = state.payouts
    .filter((p) => p.status === "SETTLED" || p.status === "APPROVED")
    .map((p) => norm(p.recipientAccount));
  const isNewRecipient = !known.includes(norm(input.recipientAccount));
  if (isNewRecipient) {
    behavior += 12;
    behaviorFlags.push(
      t(
        `Tài khoản nhận chưa từng giao dịch với quỹ (${input.bank})`,
        `Recipient account has never transacted with the fund (${input.bank})`,
      ),
    );
  } else {
    behaviorFindings.push(
      t(`Tài khoản nhận là người quen, đã giao dịch trước đó`, `Recipient is a known, prior payee`),
    );
  }

  const digits = input.recipientAccount.replace(/\D/g, "");
  if (digits.length < 8 || digits.length > 19) {
    behavior += 8;
    behaviorFlags.push(
      t(`Số tài khoản không đúng định dạng ngân hàng`, `Account number has an invalid format`),
    );
  }

  const member = state.members.find((m) => m.id === input.memberId);
  if (member && !member.isGuardian) {
    behavior += 8;
    behaviorFlags.push(
      t(
        `Người tạo lệnh thuộc nhóm cần được bảo vệ (không có quyền đồng duyệt)`,
        `Requester is in a protected group (no co-sign authority)`,
      ),
    );
  }

  if (behaviorFlags.length === 0) {
    behaviorFindings.push(
      t(
        `Số tiền, thời điểm và tài khoản nhận đều nằm trong ngưỡng an toàn`,
        `Amount, timing and payee are all within safe thresholds`,
      ),
    );
  }
  behavior = Math.min(behavior, 45);

  /* ---- Layer 2: context & social engineering ---- */
  const contextFlags: string[] = [];
  const groups = scanGroups(hay);
  let context = 0;
  for (const g of groups) {
    context += g.weight;
    contextFlags.push(
      lang === "vi"
        ? `${g.vi} (từ khoá: ${g.hits.map((h) => `"${h}"`).join(", ")})`
        : `${g.en} (keywords: ${g.hits.map((h) => `"${h}"`).join(", ")})`,
    );
  }
  const urls = extractUrls([input.evidenceUrl, input.evidenceText].filter(Boolean).join(" "));
  const urlScan = scanUrls(urls, lang);
  context += urlScan.weight;
  contextFlags.push(...urlScan.flags);
  context = Math.min(context, 70);

  const contextFindings =
    contextFlags.length > 0
      ? contextFlags
      : [t(`Không phát hiện mẫu kịch bản lừa đảo phổ biến`, `No common scam pattern detected`)];

  /* ---- Layer 3: decision & scoring ---- */
  const score = clamp(Math.round(behavior + context), 0, 100);
  const lvl = level(score);
  const decision: RiskAnalysis["decision"] = lvl === "safe" ? "APPROVED" : "FROZEN_FOR_REVIEW";

  const checks: RiskCheck[] = [
    {
      key: "behavior",
      score: Math.round((behavior / 45) * 100),
      status: level(behavior * 2),
      findings: behaviorFlags.length ? behaviorFlags : behaviorFindings,
    },
    {
      key: "context",
      score: Math.round((context / 70) * 100),
      status: level(context),
      findings: contextFindings,
    },
    {
      key: "decision",
      score,
      status: lvl,
      findings:
        decision === "APPROVED"
          ? [t(`Đủ điều kiện giải ngân tự động`, `Eligible for automatic release`)]
          : [
              t(
                `Điểm rủi ro ${score}/100 → tự động đóng băng và chuyển sang đồng duyệt nhóm`,
                `Risk score ${score}/100 → auto-frozen and escalated for group co-signing`,
              ),
            ],
    },
  ];

  const redFlags = [...behaviorFlags, ...contextFlags];

  const summary =
    decision === "APPROVED"
      ? t(
          `Lệnh chi khớp với thói quen chi tiêu của quỹ, người nhận đã từng giao dịch và không có dấu hiệu thao túng tâm lý. Điểm rủi ro ${score}/100 — an toàn để giải ngân.`,
          `This payout matches the fund's spending pattern, the payee is known and no coercion signals were found. Risk score ${score}/100 — safe to release.`,
        )
      : t(
          `Phát hiện ${redFlags.length} dấu hiệu rủi ro. ${contextFlags[0] ?? ""} Lệnh chi đã được đóng băng tạm thời; cần thành viên khác xem bằng chứng và đồng duyệt trước khi tiền rời quỹ.`,
          `${redFlags.length} risk signals detected. ${contextFlags[0] ?? ""} The payout is temporarily frozen; another member must review the evidence and co-sign before funds leave the vault.`,
        );

  return {
    score,
    level: lvl,
    decision,
    summary,
    redFlags,
    checks,
    recommendation:
      decision === "APPROVED"
        ? t(
            `Có thể cho phép giải ngân. Hệ thống vẫn lưu lại nhật ký để đối chiếu sau.`,
            `Safe to release. The system still records an audit trail for later review.`,
          )
        : t(
            `KHÔNG nên chuyển tiền. Hãy gọi điện trực tiếp cho người nhận bằng số đã lưu, tuyệt đối không chuyển theo hướng dẫn của người lạ.`,
            `Do NOT transfer. Call the recipient directly using a saved number; never follow a stranger's instructions.`,
          ),
    engine: "heuristic",
  };
}

/* ------------------------------------------------------------------ */

export function analyzeReceiptHeuristic(
  input: AnalyzeReceiptInput,
  state: AppState,
): ReceiptResult {
  const sample = input.sampleId ? SAMPLE_RECEIPTS[input.sampleId] : undefined;
  if (!sample) {
    throw new Error("RECEIPT_OCR_UNAVAILABLE");
  }
  const participants = state.members.filter((m) =>
    input.participantIds?.length ? input.participantIds.includes(m.id) : true,
  );
  const subtotal = sample.items.reduce((s, i) => s + i.amount, 0);
  const total = subtotal + sample.tax + sample.serviceFee;
  const perHead = Math.round(total / Math.max(participants.length, 1));
  const split = participants.map((m, idx) => ({
    memberId: m.id,
    share: idx === participants.length - 1 ? total - perHead * (participants.length - 1) : perHead,
  }));

  return {
    merchant: sample.merchant,
    date: new Date().toISOString().slice(0, 10),
    items: sample.items,
    subtotal,
    tax: sample.tax,
    serviceFee: sample.serviceFee,
    total,
    categoryId: input.categoryId ?? sample.categoryId,
    engine: "heuristic",
    split,
  };
}

/* ------------------------------------------------------------------ */

interface CatRule {
  id: string;
  nameVi: string;
  nameEn: string;
  icon: string;
  kws: string[];
}

const BUDGET_CATS: CatRule[] = [
  { id: "cat_food", nameVi: "Ăn uống", nameEn: "Food & Dining", icon: "utensils", kws: ["an uong", "an", "nha hang", "do an", "bua an", "food"] },
  { id: "cat_hotel", nameVi: "Khách sạn / Lưu trú", nameEn: "Hotel & Stay", icon: "hotel", kws: ["khach san", "luu tru", "homestay", "resort", "o", "hotel"] },
  { id: "cat_travel", nameVi: "Di chuyển", nameEn: "Transport", icon: "car", kws: ["di chuyen", "xang", "ve may bay", "tau", "xe", "taxi", "travel"] },
  { id: "cat_fun", nameVi: "Vé & Hoạt động", nameEn: "Tickets & Activities", icon: "ticket", kws: ["ve", "tham quan", "hoat dong", "vui choi", "giai tri", "activity"] },
  { id: "cat_shop", nameVi: "Mua sắm", nameEn: "Shopping", icon: "shopping-bag", kws: ["mua sam", "qua", "souvenir", "shopping"] },
  { id: "cat_health", nameVi: "Y tế", nameEn: "Healthcare", icon: "heart-pulse", kws: ["y te", "thuoc", "benh vien", "suc khoe", "health"] },
  { id: "cat_bills", nameVi: "Hóa đơn & Phí", nameEn: "Bills & Fees", icon: "receipt", kws: ["hoa don", "phi", "dien", "nuoc", "internet", "bill"] },
];

export function planBudgetHeuristic(
  prompt: string,
  lang: Lang,
  state: AppState,
): BudgetPlan {
  const t = <T,>(vi: T, en: T) => (lang === "vi" ? vi : en);
  const n = norm(prompt);

  // total budget: "12 triệu", "12tr", "12tr5", "500k", "5.000.000"
  let total = 0;
  const trieu = n.match(/(\d+(?:[.,]\d+)?)\s*(trieu|tr|m)\b/);
  const nghin = n.match(/(\d+(?:[.,]\d+)?)\s*(nghin|ngan|k)\b/);
  const plain = n.match(/\b(\d{1,3}(?:[.\s]\d{3})+|\d{6,})\b/);
  if (trieu) total = parseFloat(trieu[1].replace(",", ".")) * 1_000_000;
  else if (nghin) total = parseFloat(nghin[1].replace(",", ".")) * 1_000;
  else if (plain) total = parseFloat(plain[1].replace(/[.\s]/g, ""));
  if (!total || Number.isNaN(total)) total = state.fund.monthlyTarget;

  const people = Number((n.match(/(\d+)\s*(nguoi|thanh vien|nguoi trong nho m|ban|nguoi cho)/) ?? [])[1] ?? 0) || 0;
  const days = Number((n.match(/(\d+)\s*(ngay|dem)/) ?? [])[1] ?? 0) || 0;

  const matched = BUDGET_CATS.filter((c) => c.kws.some((k) => n.includes(norm(k))));
  const chosen = matched.length ? matched : BUDGET_CATS.slice(0, 5);

  // weight profile
  const baseWeight: Record<string, number> = {
    cat_food: 34,
    cat_hotel: 28,
    cat_travel: 18,
    cat_fun: 10,
    cat_shop: 6,
    cat_health: 8,
    cat_bills: 12,
  };
  const weights = chosen.map((c) => baseWeight[c.id] ?? 10);
  const sum = weights.reduce((a, b) => a + b, 0);

  let allocated = 0;
  const categories = chosen.map((c, idx) => {
    const isLast = idx === chosen.length - 1;
    const planned = isLast
      ? total - allocated
      : Math.round((total * weights[idx]) / sum / 1000) * 1000;
    allocated += planned;
    return {
      id: c.id,
      name: lang === "vi" ? c.nameVi : c.nameEn,
      planned,
      icon: c.icon,
      note:
        isLast && chosen.length < 5
          ? t("Dự phòng phát sinh", "Contingency buffer")
          : undefined,
    };
  });

  const scope =
    people && days
      ? t(`${days} ngày cho ${people} người`, `${days} days for ${people} people`)
      : people
        ? t(`cho ${people} người`, `for ${people} people`)
        : t("", "");

  return {
    goal: t(
      `Kế hoạch ngân sách ${scope}: ${(total / 1_000_000).toFixed(total % 1_000_000 === 0 ? 0 : 1)} triệu`,
      `Budget plan ${scope}: ${(total / 1_000_000).toFixed(1)}M VND`,
    ),
    total,
    categories,
    engine: "heuristic",
  };
}
