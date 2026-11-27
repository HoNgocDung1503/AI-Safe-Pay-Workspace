import type {
  AnalyzeReceiptInput,
  AppState,
  BudgetPlan,
  Confidence,
  DeviceSignal,
  EvaluatePayoutInput,
  Lang,
  PayoutRequest,
  ReceiptResult,
  RedFlag,
  RiskAnalysis,
  RiskCheck,
  RiskLevel,
  RiskRule,
  ScamType,
  Tactic,
} from "@/lib/types";
import { RISK_THRESHOLDS } from "@/lib/types";
import { SAMPLE_RECEIPTS } from "@/lib/data/seed";
import { clamp } from "@/lib/utils";

/* ============================================================
   Bộ máy luật xác định (mock fallback) — chạy khi không có
   GEMINI_API_KEY, hoặc khi model lỗi/quá hạn để hạ về mức Vàng.

   Kiến trúc 3 lớp theo đặc tả Finance Guard:
     Lớp 0 — tín hiệu thiết bị (D1 ghi/chia sẻ màn hình, D2 đang gọi)
     Lớp 1 — luật R1…R8 (rule_score)
     Lớp 2 — AI ngữ cảnh (context_score) — ở đây mô phỏng bằng từ khoá
     Lớp 3 — công thức: min(100, max(rule, context) + (10 nếu cả hai ≥30))
   ============================================================ */

export const HEURISTIC_MODEL = "rules+r8";
export const PROMPT_VERSION = "guard-v2";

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
  scamType: ScamType;
  tactics: Tactic[];
  vi: string;
  en: string;
  kws: string[];
}

const SCAM_GROUPS: ScamGroup[] = [
  {
    key: "authority",
    weight: 26,
    scamType: "IMPERSONATE_AUTHORITY",
    tactics: ["AUTHORITY", "THREAT"],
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
    scamType: "IMPERSONATE_AUTHORITY",
    tactics: ["THREAT"],
    vi: "Đe doạ / gây áp lực (phong toả tài khoản, khởi tố, cắt điện, phạt)",
    en: "Threats & pressure (account freeze, prosecution, power cut, fines)",
    kws: [
      "phong toa", "khoi to", "bat giu", "cat dien", "khoa tai khoan",
      "phat", "rua tien", "vi pham", "truy to", "mat so du",
    ],
  },
  {
    key: "urgency",
    weight: 18,
    scamType: "OTHER",
    tactics: ["URGENCY"],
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
    scamType: "OTHER",
    tactics: ["SECRECY"],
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
    scamType: "INVESTMENT",
    tactics: ["REWARD"],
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
    scamType: "TASK_JOB",
    tactics: ["REWARD", "URGENCY"],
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
    scamType: "PRIZE",
    tactics: ["REWARD"],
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
  scamType: ScamType;
  tactics: Tactic[];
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
        scamType: g.scamType,
        tactics: g.tactics,
        weight: g.weight,
        hits: hits.slice(0, 4),
      });
    }
  }
  return out;
}

/** Trích câu chứa từ khoá để làm câu trích (quote) khớp bằng chứng gốc. */
function quoteAround(hay: string, needle: string): string {
  const n = norm(hay);
  const idx = n.indexOf(norm(needle));
  if (idx < 0) return needle;
  const start = Math.max(0, hay.lastIndexOf("\n", idx) + 1);
  const endIdx = hay.indexOf("\n", idx);
  const end = endIdx < 0 ? hay.length : endIdx;
  return hay.slice(start, end).trim().slice(0, 160);
}

interface UrlScan {
  weight: number;
  flags: RedFlag[];
}

function scanUrls(urls: string[], lang: Lang): UrlScan {
  const flags: RedFlag[] = [];
  let weight = 0;
  for (const url of urls) {
    const host = url.replace(/^https?:\/\//i, "").split("/")[0] ?? "";
    const h = norm(host);
    if (SUSPICIOUS_TLDS.some((t) => h.endsWith(t.slice(1)))) {
      weight += 18;
      flags.push({
        code: "URL_TLD",
        quote: url,
        why:
          lang === "vi"
            ? `Tên miền đuôi lạ, thường dùng cho lừa đảo: ${host}`
            : `Suspicious top-level domain often used in scams: ${host}`,
      });
    }
    if (SHORTENERS.some((s) => h.includes(s))) {
      weight += 12;
      flags.push({
        code: "URL_SHORTENER",
        quote: url,
        why:
          lang === "vi"
            ? `Link rút gọn che giấu đích thật: ${host}`
            : `Shortened link hides its real destination: ${host}`,
      });
    }
    const brand = BRANDS.find((b) => h.replace(/[^a-z0-9]/g, "").includes(b.replace(/\s/g, "")));
    if (brand) {
      const legitDomain = brand.replace(/\s/g, "") + ".com.vn";
      const looksOfficial = h.includes(legitDomain) || h.endsWith(brand.replace(/\s/g, "") + ".com");
      if (!looksOfficial) {
        weight += 22;
        flags.push({
          code: "URL_BRAND",
          quote: url,
          why:
            lang === "vi"
              ? `Mạo danh thương hiệu "${brand}" bằng tên miền không chính thức: ${host}`
              : `Impersonates "${brand}" with a non-official domain: ${host}`,
        });
      }
    }
    if (/\b(?:\d{1,3}\.){3}\d{1,3}\b/.test(host)) {
      weight += 16;
      flags.push({
        code: "URL_IP",
        quote: url,
        why:
          lang === "vi"
            ? `Địa chỉ IP thay vì tên miền chính thức: ${host}`
            : `Raw IP address instead of an official domain: ${host}`,
      });
    }
    if (/(verify|login|secure|xac-thuc|dang-nhap|mo-khoa)/i.test(url)) {
      weight += 10;
      flags.push({
        code: "URL_VERIFY",
        quote: url,
        why:
          lang === "vi"
            ? `Đường dẫn chứa từ khoá "xác thực/đăng nhập" đáng ngờ: ${host}`
            : `URL contains suspicious "verify/login" wording: ${host}`,
      });
    }
  }
  return { weight: Math.min(weight, 60), flags };
}

/** Lớp 3 — ngưỡng mức rủi ro: Xanh 0–29 · Vàng 30–69 · Đỏ 70–100 */
export function levelForScore(score: number): RiskLevel {
  if (score <= RISK_THRESHOLDS.green) return "safe";
  if (score <= RISK_THRESHOLDS.yellow) return "suspicious";
  return "danger";
}

function median(nums: number[]): number {
  if (!nums.length) return 0;
  const sorted = [...nums].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

/** Lớp 0 — tín hiệu thiết bị. */
export function buildDeviceSignals(input: EvaluatePayoutInput): DeviceSignal[] {
  const s = input.deviceSignals ?? {};
  return [
    {
      code: "D1",
      label: "Đang ghi / chia sẻ màn hình",
      points: 25,
      active: Boolean(s.screenSharing),
    },
    { code: "D2", label: "Đang trong cuộc gọi", points: 15, active: Boolean(s.inCall) },
  ];
}

/** Lớp 1 — luật R1…R8. */
export function buildRules(input: EvaluatePayoutInput, state: AppState, lang: Lang): RiskRule[] {
  const t = <T,>(vi: T, en: T) => (lang === "vi" ? vi : en);
  const balance = Math.max(state.fund.balance, 1);
  const ratio = input.amount / balance;
  const hour = new Date().getHours();

  const resolved = state.payouts.filter(
    (p) => p.status !== "DRAFT" && p.status !== "ANALYZING",
  );
  const knownAccounts = resolved
    .filter((p) => p.status === "PAID" || p.status === "APPROVED_AUTO" || p.status === "APPROVED_BY_GUARDIAN")
    .map((p) => norm(p.recipientAccount));
  const isNewRecipient = !knownAccounts.includes(norm(input.recipientAccount));

  const med = median(resolved.map((p) => p.amount));
  const recent = resolved.filter(
    (p) => Date.now() - new Date(p.createdAt).getTime() <= 60 * 60 * 1000,
  );
  const spentTotal = state.budgets.reduce((s, b) => s + b.spent, 0);
  const headroom = state.fund.monthlyTarget - spentTotal;

  const blocked = state.blocklist.some(
    (b) => norm(b) && (norm(input.recipientName).includes(norm(b)) || norm(input.recipientAccount).includes(norm(b))),
  );

  const r1 = ratio >= 0.6 ? 30 : ratio >= 0.3 ? 20 : 0;
  const r2 = isNewRecipient ? 15 : 0;
  const r3 = hour >= 22 || hour < 6 ? 10 : 0;
  const r4 = med > 0 && input.amount > med * 3 ? 15 : 0;
  const r5 = input.amount > headroom && headroom >= 0 ? 10 : 0;
  const r6 = recent.length >= 3 ? 10 : 0;
  const noEvidence =
    !input.evidenceText?.trim() && !input.evidenceUrl?.trim() && !input.evidenceImage;
  const r7 = input.amount >= 2_000_000 && noEvidence ? 15 : 0;
  const r8 = blocked ? 100 : 0;

  return [
    {
      code: "R1",
      label: t("Số tiền chiếm tỷ lệ lớn của quỹ", "Large share of the fund balance"),
      points: r1,
      hit: r1 > 0,
      evidence: t(
        `${(ratio * 100).toFixed(0)}% số dư quỹ`,
        `${(ratio * 100).toFixed(0)}% of fund balance`,
      ),
    },
    {
      code: "R2",
      label: t("Người nhận chưa từng giao dịch", "Recipient has never transacted"),
      points: r2,
      hit: r2 > 0,
      evidence: input.recipientName || input.recipientAccount,
    },
    {
      code: "R3",
      label: t("Khung giờ 22:00–06:00", "Initiated between 22:00–06:00"),
      points: r3,
      hit: r3 > 0,
      evidence: `${hour}h`,
    },
    {
      code: "R4",
      label: t("Vượt 3× trung vị lệnh chi trước đó", "More than 3× the median past payout"),
      points: r4,
      hit: r4 > 0,
      evidence: med ? t(`trung vị ${Math.round(med).toLocaleString("vi-VN")}đ`, `median ${Math.round(med).toLocaleString("en-US")}đ`) : undefined,
    },
    {
      code: "R5",
      label: t("Vượt ngân sách hạng mục còn lại", "Exceeds remaining category budget"),
      points: r5,
      hit: r5 > 0,
      evidence: t(`còn ${Math.max(headroom, 0).toLocaleString("vi-VN")}đ`, `${Math.max(headroom, 0).toLocaleString("en-US")}đ left`),
    },
    {
      code: "R6",
      label: t("Từ 3 lệnh chi / 60 phút", "3+ payouts within 60 minutes"),
      points: r6,
      hit: r6 > 0,
      evidence: `${recent.length}`,
    },
    {
      code: "R7",
      label: t("≥2.000.000đ nhưng không có bằng chứng", "≥2,000,000đ with no evidence attached"),
      points: r7,
      hit: r7 > 0,
    },
    {
      code: "R8",
      label: t("Người nhận trong danh sách chặn", "Recipient is on the blocklist"),
      points: r8,
      hit: r8 > 0,
      evidence: blocked ? input.recipientName : undefined,
    },
  ];
}

/** Chống bịa: chỉ giữ cờ đỏ có câu trích khớp bằng chứng gốc. */
export function applyQuoteGuard(flags: RedFlag[], hay: string): { flags: RedFlag[]; dropped: number } {
  const n = norm(hay);
  const kept = flags.filter((f) => {
    const q = norm(f.quote).trim();
    if (!q) return false;
    // khớp tương đối: 60% đầu câu trích phải xuất hiện trong bằng chứng
    const probe = q.slice(0, Math.max(8, Math.min(q.length, 24)));
    return n.includes(probe) || n.includes(q);
  });
  return { flags: kept, dropped: flags.length - kept.length };
}

function pickScamType(groups: Triggered[], urlScan: UrlScan, flags: RedFlag[]): ScamType {
  if (urlScan.weight >= 18) return "PHISHING_LINK";
  if (!groups.length) return flags.length ? "OTHER" : "NONE";
  return [...groups].sort((a, b) => b.weight - a.weight)[0].scamType;
}

function pickTactics(groups: Triggered[]): Tactic[] {
  const set = new Set<Tactic>();
  for (const g of groups) g.tactics.forEach((x) => set.add(x));
  return Array.from(set);
}

function confidenceFor(score: number, flags: number, degraded = false): Confidence {
  if (degraded) return "LOW";
  if (score >= 70 || (score <= 10 && flags === 0)) return "HIGH";
  if (flags >= 2) return "HIGH";
  return "MEDIUM";
}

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

  /* ---- Lớp 0: tín hiệu thiết bị ---- */
  const deviceSignals = buildDeviceSignals(input);
  const devicePoints = deviceSignals.reduce((s, d) => s + (d.active ? d.points : 0), 0);
  const forcedRed = Boolean(
    deviceSignals.find((d) => d.code === "D1")?.active &&
      deviceSignals.find((d) => d.code === "D2")?.active,
  );

  /* ---- Lớp 1: luật R1–R8 ---- */
  const rules = buildRules(input, state, lang);
  const ruleHits = rules.filter((r) => r.hit);
  const ruleScore = Math.min(100, ruleHits.reduce((s, r) => s + r.points, 0) + devicePoints);
  const blockedRecipient = Boolean(rules.find((r) => r.code === "R8")?.hit);

  /* ---- Lớp 2: ngữ cảnh (mô phỏng AI) ---- */
  const groups = scanGroups(hay);
  const urls = extractUrls([input.evidenceUrl, input.evidenceText].filter(Boolean).join(" "));
  const urlScan = scanUrls(urls, lang);

  const contextFlags: RedFlag[] = [];
  for (const g of groups) {
    contextFlags.push({
      code: `CTX_${g.key.toUpperCase()}`,
      quote: quoteAround(hay, g.hits[0]),
      why: lang === "vi" ? g.vi : g.en,
    });
  }
  contextFlags.push(...urlScan.flags);
  const contextScore = clamp(
    Math.round(groups.reduce((s, g) => s + g.weight, 0) + urlScan.weight),
    0,
    100,
  );

  /* ---- hàng rào chống bịa: quote matching ---- */
  const guard = applyQuoteGuard(contextFlags, hay);

  /* ---- Lớp 3: công thức ---- */
  let score = Math.min(
    100,
    Math.max(ruleScore, contextScore) + (ruleScore >= 30 && contextScore >= 30 ? 10 : 0),
  );
  if (forcedRed || blockedRecipient) score = 100;
  const level = levelForScore(score);
  const decision: RiskAnalysis["decision"] = level === "safe" ? "APPROVED" : "FROZEN_FOR_REVIEW";

  /* ---- cờ đỏ tổng hợp (luật + ngữ cảnh) ---- */
  const redFlags: RedFlag[] = [
    ...ruleHits
      .filter((r) => r.code !== "R8")
      .map<RedFlag>((r) => ({
        code: r.code,
        quote: r.evidence ? quoteAround(hay, r.evidence) : "",
        why: r.label,
      })),
    ...(blockedRecipient
      ? [
          {
            code: "R8",
            quote: input.recipientName,
            why: t("Người nhận nằm trong danh sách chặn của quỹ", "Recipient is on the fund blocklist"),
          } satisfies RedFlag,
        ]
      : []),
    ...(forcedRed
      ? [
          {
            code: "D1+D2",
            quote: t("Thiết bị đang ghi màn hình và trong cuộc gọi", "Device is screen-sharing during a call"),
            why: t(
              "Kẻ lừa đảo thường hướng dẫn nạn nhân chia sẻ màn hình trong lúc gọi điện",
              "Scammers commonly walk victims through screen sharing while on a call",
            ),
          } satisfies RedFlag,
        ]
      : []),
    ...guard.flags,
  ];

  /* ---- 3 thẻ lớp để hiển thị ---- */
  const behaviorFindings = [
    ...deviceSignals.filter((d) => d.active).map((d) => `${d.code} · ${d.label} (+${d.points})`),
    ...ruleHits.map((r) => `${r.code} · ${r.label} (+${r.points})${r.evidence ? ` — ${r.evidence}` : ""}`),
  ];
  const contextFindings = guard.flags.length
    ? guard.flags.map((f) => f.why)
    : [t("Không phát hiện mẫu kịch bản lừa đảo phổ biến", "No common scam pattern detected")];

  const checks: RiskCheck[] = [
    {
      key: "behavior",
      score: clamp(ruleScore, 0, 100),
      status: levelForScore(ruleScore),
      findings: behaviorFindings.length
        ? behaviorFindings
        : [t("Không luật định mức nào bị vi phạm", "No deterministic rule was triggered")],
    },
    {
      key: "context",
      score: contextScore,
      status: levelForScore(contextScore),
      findings: contextFindings,
    },
    {
      key: "decision",
      score,
      status: level,
      findings:
        decision === "APPROVED"
          ? [t(`Điểm rủi ro ${score}/100 — giải ngân ngay`, `Risk score ${score}/100 — release immediately`)]
          : [
              t(
                `Điểm rủi ro ${score}/100 → đóng băng, chuyển Guardian đồng duyệt`,
                `Risk score ${score}/100 → frozen, escalated to a Guardian`,
              ),
            ],
    },
  ];

  const scamType = pickScamType(groups, urlScan, guard.flags);
  const tactics = pickTactics(groups);

  const summary =
    decision === "APPROVED"
      ? t(
          `Lệnh chi khớp thói quen chi tiêu của quỹ, người nhận quen và không có dấu hiệu thao túng tâm lý. Điểm rủi ro ${score}/100 — an toàn để giải ngân.`,
          `This payout matches the fund's spending pattern, the payee is known and no coercion signals were found. Risk score ${score}/100 — safe to release.`,
        )
      : t(
          `Phát hiện ${redFlags.length} dấu hiệu rủi ro (luật ${ruleScore} điểm, ngữ cảnh ${contextScore} điểm). Lệnh chi đã được đóng băng; cần Guardian xem bằng chứng và đồng duyệt.`,
          `${redFlags.length} risk signals detected (rules ${ruleScore}, context ${contextScore}). The payout is frozen; a Guardian must review the evidence and co-sign.`,
        );

  return {
    score,
    ruleScore,
    contextScore,
    level,
    decision,
    scamType,
    tactics,
    confidence: confidenceFor(score, redFlags.length),
    redFlags,
    rules,
    deviceSignals,
    checks,
    summary,
    summaryRequester:
      decision === "APPROVED"
        ? t("Lệnh chi hợp lệ, hệ thống giải ngân ngay.", "Valid payout — released right away.")
        : t(
            "Lệnh chi đang bị tạm giữ. Đừng chuyển tiền cho tới khi có người thân đồng duyệt.",
            "This payout is on hold. Do not transfer until a family member co-signs.",
          ),
    summaryGuardian:
      decision === "APPROVED"
        ? t("Không cần can thiệp.", "No action needed.")
        : t(
            "Hãy gọi trực tiếp cho người tạo lệnh bằng số đã lưu; tuyệt đối không làm theo hướng dẫn của người lạ.",
            "Call the requester directly on their saved number; never follow a stranger's instructions.",
          ),
    recommendation:
      decision === "APPROVED"
        ? t(
            "Có thể cho phép giải ngân. Hệ thống vẫn lưu nhật ký để đối chiếu sau.",
            "Safe to release. The system still records an audit trail for later review.",
          )
        : t(
            "KHÔNG nên chuyển tiền. Hãy gọi điện xác minh trực tiếp bằng số đã lưu.",
            "Do NOT transfer. Verify by calling the saved number directly.",
          ),
    audit: {
      model: HEURISTIC_MODEL,
      promptVersion: PROMPT_VERSION,
      latencyMs: 0,
      degraded: false,
      quoteGuard: { checked: contextFlags.length, dropped: guard.dropped },
    },
    engine: "heuristic",
  };
}

/**
 * Hàng rào chống lỗi hạ tầng: khi model lỗi / quá hạn (>15s),
 * hạ về tối thiểu mức Vàng — không bao giờ tự động cho Xanh.
 */
export function buildDegradedAnalysis(
  input: EvaluatePayoutInput,
  state: AppState,
  opts: { model: string; latencyMs: number },
): RiskAnalysis {
  const base = evaluatePayoutHeuristic(input, state);
  const lang: Lang = input.lang ?? "vi";
  const score = Math.max(base.score, RISK_THRESHOLDS.green + 1);
  const level = levelForScore(Math.max(score, 30));
  return {
    ...base,
    score: Math.max(score, 30),
    level,
    decision: "FROZEN_FOR_REVIEW",
    confidence: "LOW",
    redFlags: [
      ...base.redFlags,
      {
        code: "ENGINE_DEGRADED",
        quote: "",
        why:
          lang === "vi"
            ? `Bộ máy AI không phản hồi trong 15 giây — tạm xếp mức Vàng để an toàn.`
            : `The AI engine did not respond within 15 seconds — defaulted to Yellow for safety.`,
      },
    ],
    checks: base.checks.map((c) =>
      c.key === "decision"
        ? {
            ...c,
            score: Math.max(score, 30),
            status: level,
            findings: [
              lang === "vi"
                ? `AI không phản hồi trong 15s → mặc định mức Vàng (không bao giờ tự Xanh).`
                : `AI timed out after 15s → defaulted to Yellow (never auto-Green).`,
            ],
          }
        : c,
    ),
    summary:
      lang === "vi"
        ? `Không nhận được kết quả AI trong 15 giây. Để an toàn, lệnh chi được xếp tối thiểu mức Vàng và chuyển Guardian đồng duyệt.`
        : `No AI result within 15 seconds. To stay safe, the payout is set to at least Yellow and escalated to a Guardian.`,
    audit: {
      model: opts.model,
      promptVersion: PROMPT_VERSION,
      latencyMs: opts.latencyMs,
      degraded: true,
      quoteGuard: { checked: 0, dropped: 0 },
    },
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

/** Tiện ích cho UI: có phải lệnh chi đang chờ con người xử lý không. */
export function isPayoutPending(p: PayoutRequest) {
  return p.status === "FROZEN";
}
