import type {
  AppState,
  BudgetCategory,
  Fund,
  Member,
  PayoutRequest,
  ReceiptItem,
  Transaction,
} from "@/lib/types";

/* ============================================================
   Demo dataset — "Quỹ Gia đình Nhà mình"
   ============================================================ */

const now = Date.now();
const iso = (hoursAgo: number) => new Date(now - hoursAgo * 3600_000).toISOString();

export const FUND: Fund = {
  id: "fund_family",
  name: "Quỹ Gia đình — Nhà mình",
  currency: "VND",
  balance: 12_400_000,
  monthlyTarget: 20_000_000,
};

/** Persona mẫu theo đặc tả Finance Guard: Cô Lan (58), Minh (27, Guardian), Trưởng quỹ. */
export const MEMBERS: Member[] = [
  {
    id: "m_lan",
    name: "Cô Lan",
    role: "parent",
    isGuardian: false,
    accent: "#FFB020",
    initials: "CL",
    contributed: 6_000_000,
  },
  {
    id: "m_minh",
    name: "Minh",
    role: "member",
    isGuardian: true,
    accent: "#1FD39F",
    initials: "M",
    contributed: 4_500_000,
  },
  {
    id: "m_lead",
    name: "Bác Tâm (Trưởng quỹ)",
    role: "parent",
    isGuardian: true,
    accent: "#FF6B8A",
    initials: "BT",
    contributed: 5_000_000,
  },
  {
    id: "m_vy",
    name: "Vy",
    role: "child",
    isGuardian: false,
    accent: "#A78BFA",
    initials: "V",
    contributed: 1_000_000,
  },
];

export const BUDGETS: BudgetCategory[] = [
  { id: "cat_food", name: "Ăn uống", planned: 6_000_000, spent: 4_250_000, icon: "utensils" },
  { id: "cat_bills", name: "Hóa đơn nhà", planned: 3_000_000, spent: 2_640_000, icon: "zap" },
  { id: "cat_travel", name: "Di chuyển", planned: 2_000_000, spent: 1_180_000, icon: "car" },
  { id: "cat_health", name: "Y tế & Sức khỏe", planned: 2_500_000, spent: 620_000, icon: "heart-pulse" },
  { id: "cat_shop", name: "Mua sắm", planned: 1_500_000, spent: 1_450_000, icon: "shopping-bag" },
  { id: "cat_fun", name: "Du lịch & Giải trí", planned: 4_000_000, spent: 1_200_000, icon: "ticket" },
];

export const TRANSACTIONS: Transaction[] = [
  {
    id: "tx_1",
    kind: "contribution",
    amount: 6_000_000,
    memberId: "m_lan",
    categoryId: "cat_food",
    description: "Nạp quỹ tháng 11 — Cô Lan",
    createdAt: iso(72),
    status: "settled",
  },
  {
    id: "tx_2",
    kind: "contribution",
    amount: 4_500_000,
    memberId: "m_minh",
    categoryId: "cat_food",
    description: "Nạp quỹ tháng 11 — Minh",
    createdAt: iso(71),
    status: "settled",
  },
  {
    id: "tx_3",
    kind: "expense",
    amount: 1_480_000,
    memberId: "m_lan",
    categoryId: "cat_food",
    description: "Đi chợ cuối tuần — Siêu thị Co.opmart",
    createdAt: iso(30),
    status: "settled",
  },
  {
    id: "tx_4",
    kind: "expense",
    amount: 2_640_000,
    memberId: "m_lead",
    categoryId: "cat_bills",
    description: "Hóa đơn điện + nước tháng 11",
    createdAt: iso(26),
    status: "settled",
  },
  {
    id: "tx_5",
    kind: "expense",
    amount: 890_000,
    memberId: "m_minh",
    categoryId: "cat_travel",
    description: "Đổ xăng + grab đi làm cả tuần",
    createdAt: iso(20),
    status: "settled",
  },
  {
    id: "tx_6",
    kind: "expense",
    amount: 1_450_000,
    memberId: "m_lead",
    categoryId: "cat_shop",
    description: "Đồ dùng gia đình — Shopee",
    createdAt: iso(12),
    status: "settled",
  },
  {
    id: "tx_7",
    kind: "expense",
    amount: 620_000,
    memberId: "m_lan",
    categoryId: "cat_health",
    description: "Mua thuốc huyết áp — Nhà thuốc An Khang",
    createdAt: iso(8),
    status: "settled",
  },
];

export const TRANSACTION_DESCRIPTIONS_EN: Record<string, string> = {
  tx_1: "November fund contribution — Lan",
  tx_2: "November fund contribution — Minh",
  tx_3: "Weekend groceries — Co.opmart",
  tx_4: "November electricity and water bills",
  tx_5: "Fuel and commute rides for the week",
  tx_6: "Household supplies — Shopee",
  tx_7: "Blood pressure medication — An Khang Pharmacy",
};

/** Danh sách người nhận bị chặn — luật R8 (ép mức Đỏ). */
export const BLOCKLIST: string[] = [
  "9704229201234567", // tài khoản giả danh điện lực
  "Nguyễn Văn Dũng",
];

export const PAYOUTS: PayoutRequest[] = [
  {
    id: "po_demo_1",
    memberId: "m_lan",
    amount: 5_000_000,
    recipientName: "Nguyễn Văn Dũng",
    recipientAccount: "9704229201234567",
    bank: "MB Bank",
    reason: "Nhân viên điện lực yêu cầu đóng phạt quá hạn, nói sẽ cắt điện trong 30 phút.",
    evidenceKind: "text",
    evidenceText:
      "CHÚ Ý: Hồ sơ điện lực của hộ gia đình đã quá hạn thanh toán 3 kỳ. Yêu cầu chuyển khoản ngay 5.000.000đ trong 30 phút để tránh cắt điện và phí phạt. Vui lòng KHÔNG liên hệ tổng đài, làm theo hướng dẫn để xử lý nhanh.",
    evidenceUrl: undefined,
    createdAt: iso(5),
    status: "FROZEN",
    cosigns: [],
    deviceSignals: { screenSharing: true, inCall: true },
    blockedRecipient: true,
    events: [
      { at: iso(5), type: "CREATED", actorId: "m_lan" },
      { at: iso(5), type: "ANALYZED", note: "SCORE 100" },
      { at: iso(5), type: "FROZEN" },
    ],
  },
  {
    id: "po_demo_2",
    memberId: "m_lan",
    amount: 3_200_000,
    recipientName: "Trần Thị Hồng",
    recipientAccount: "19034567890123",
    bank: "Techcombank",
    reason: "Trả tiền nhà tháng 11 cho chủ nhà cô Hồng (đã thuê 3 năm).",
    evidenceKind: "text",
    evidenceText:
      "Em chuyển tiền nhà tháng này cho cô nhé. Cô cảm ơn con, đúng số tài khoản cũ như mọi tháng.",
    createdAt: iso(40),
    status: "PAID",
    cosigns: [{ memberId: "m_lead", decision: "approve", at: iso(39) }],
    events: [
      { at: iso(40), type: "CREATED", actorId: "m_lan" },
      { at: iso(40), type: "ANALYZED", note: "SCORE 20" },
      { at: iso(39), type: "COSIGN_APPROVED", actorId: "m_lead" },
      { at: iso(39), type: "RELEASED" },
    ],
  },
  {
    id: "po_demo_3",
    memberId: "m_vy",
    amount: 8_500_000,
    recipientName: "Đầu tư Andromeda",
    recipientAccount: "0888999111",
    bank: "TPBank",
    reason: "Nạp vốn vào app đầu tư \"Andromeda Capital\" để nhận lợi nhuận 3%/ngày.",
    evidenceKind: "link",
    evidenceText:
      "Chào mừng bạn! Nạp 8.5tr hôm nay để nhận lợi nhuận 3%/ngày. Chỉ cần giữ tiền 7 ngày, rút gốc + lãi bất cứ lúc nào. Đăng ký tại: andromeda-capital-invest.xyz",
    evidenceUrl: "https://andromeda-capital-invest.xyz/invite?ref=9382",
    createdAt: iso(60),
    status: "REJECTED",
    cosigns: [
      { memberId: "m_lead", decision: "reject", at: iso(59), note: "Lừa đảo đầu tư, đã bị khoá." },
    ],
    events: [
      { at: iso(60), type: "CREATED", actorId: "m_vy" },
      { at: iso(60), type: "ANALYZED", note: "SCORE 92" },
      { at: iso(59), type: "COSIGN_REJECTED", actorId: "m_lead" },
    ],
  },
];

export function buildInitialState(storage: AppState["storage"] = "memory"): AppState {
  return {
    fund: { ...FUND },
    members: MEMBERS.map((m) => ({ ...m })),
    budgets: BUDGETS.map((b) => ({ ...b })),
    transactions: TRANSACTIONS.map((t) => ({ ...t })),
    payouts: PAYOUTS.map((p) => ({
      ...p,
      cosigns: p.cosigns.map((c) => ({ ...c })),
      events: p.events.map((e) => ({ ...e })),
      supplements: p.supplements?.map((s) => ({ ...s })) ?? [],
    })),
    blocklist: [...BLOCKLIST],
    updatedAt: new Date().toISOString(),
    storage,
  };
}

/* ============================================================
   Built-in demo test cases (judge buttons)
   ============================================================ */

export interface SampleReceipt {
  id: string;
  labelVi: string;
  labelEn: string;
  merchant: string;
  categoryId: string;
  items: ReceiptItem[];
  tax: number;
  serviceFee: number;
  rawLines: string[];
}

export const SAMPLE_RECEIPTS: Record<string, SampleReceipt> = {
  rc_dining: {
    id: "rc_dining",
    labelVi: "Hóa đơn ăn uống bình thường",
    labelEn: "Everyday dining receipt",
    merchant: "Nhà hàng Gạo & Nắng",
    categoryId: "cat_food",
    items: [
      { name: "Lẩu cá kèo", qty: 1, unitPrice: 380_000, amount: 380_000 },
      { name: "Gà nướng muối ớt", qty: 1, unitPrice: 260_000, amount: 260_000 },
      { name: "Rau nhúng", qty: 2, unitPrice: 45_000, amount: 90_000 },
      { name: "Bún / Mì", qty: 3, unitPrice: 20_000, amount: 60_000 },
      { name: "Trà đào", qty: 4, unitPrice: 35_000, amount: 140_000 },
      { name: "Bia Sài Gòn", qty: 4, unitPrice: 28_000, amount: 112_000 },
    ],
    tax: 0,
    serviceFee: 52_100,
    rawLines: [
      "NHÀ HÀNG GẠO & NẮNG",
      "Lẩu cá kèo          380.000",
      "Gà nướng muối ớt    260.000",
      "Rau nhúng  x2        90.000",
      "Bún / Mì   x3        60.000",
      "Trà đào    x4       140.000",
      "Bia Sài Gòn x4      112.000",
      "Phí phục vụ 5%       52.100",
      "TỔNG CỘNG         1.094.100",
    ],
  },
  rc_trip: {
    id: "rc_trip",
    labelVi: "Hóa đơn khách sạn chuyến đi Đà Lạt",
    labelEn: "Đà Lạt trip hotel bill",
    merchant: "Homestay Đồi Thông",
    categoryId: "cat_fun",
    items: [
      { name: "Phòng Deluxe 2 đêm", qty: 2, unitPrice: 650_000, amount: 1_300_000 },
      { name: "Ăn sáng buffet x4", qty: 1, unitPrice: 320_000, amount: 320_000 },
      { name: "Thuê xe máy 1 ngày", qty: 1, unitPrice: 150_000, amount: 150_000 },
    ],
    tax: 0,
    serviceFee: 0,
    rawLines: [
      "HOMESTAY ĐỒI THÔNG — ĐÀ LẠT",
      "Phòng Deluxe 2 đêm x2   1.300.000",
      "Buffet sáng x4            320.000",
      "Thuê xe máy 1 ngày        150.000",
      "TỔNG CỘNG              1.770.000",
    ],
  },
};

export interface SamplePayout {
  id: string;
  labelVi: string;
  labelEn: string;
  outcome: "scam" | "legit";
  bank: string;
  recipientName: string;
  recipientAccount: string;
  amount: number;
  reason: string;
  evidenceKind: "text" | "image" | "link";
  evidenceText: string;
  evidenceUrl?: string;
  /** fake chat thread used to render a phone-screenshot preview */
  chat: { side: "them" | "me"; name: string; text: string; time: string }[];
  expect: "FROZEN" | "APPROVED";
  memberId: string;
  /** Lớp 0 — tín hiệu thiết bị mô phỏng cho kịch bản mẫu. */
  deviceSignals?: { screenSharing?: boolean; inCall?: boolean };
}

export const SAMPLE_PAYOUTS: Record<string, SamplePayout> = {
  scam_police: {
    id: "scam_police",
    labelVi: "Tin nhắn giả danh Công an/Cơ quan chức năng",
    labelEn: "Impersonated police / authority message",
    outcome: "scam",
    bank: "MB Bank",
    recipientName: "Nguyễn Văn Dũng",
    recipientAccount: "9704229201234567",
    amount: 5_000_000,
    reason: "Cán bộ điều tra yêu cầu chuyển tiền\"phối hợp xác minh\" gấp trong hôm nay.",
    evidenceKind: "text",
    evidenceText:
      "PHÒNG CẢNH SÁT ĐIỀU TRA (PC02): Anh/chị có liên quan đến một vụ án rửa tiền. Yêu cầu chuyển ngay 5.000.000đ để \"phối hợp xác minh\". Trong 30 phút nếu không thực hiện sẽ phong toả toàn bộ tài khoản. Không được thông báo cho người thân.",
    chat: [
      { side: "them", name: "+84 96 812 44 07", text: "Anh/chị đang là đối tượng trong hồ sơ vụ án rửa tiền mã số 12/HSTT.", time: "22:41" },
      { side: "them", name: "+84 96 812 44 07", text: "Yêu cầu chuyển 5.000.000đ vào STK 9704229201234567 (Nguyễn Văn Dũng) để xác minh dòng tiền.", time: "22:41" },
      { side: "them", name: "+84 96 812 44 07", text: "Trong 30 PHÚT nếu không thực hiện sẽ tiến hành phong toả và bắt giữ.", time: "22:42" },
      { side: "them", name: "+84 96 812 44 07", text: "Tuyệt đối KHÔNG thông báo cho người thân hay liên hệ tổng đài.", time: "22:42" },
    ],
    expect: "FROZEN",
    memberId: "m_lan",
    deviceSignals: { screenSharing: true, inCall: true },
  },
  scam_job: {
    id: "scam_job",
    labelVi: "Tuyển CTV \"làm nhiệm vụ\" hoàn tiền",
    labelEn: "\"Task-based\" recruitment job scam",
    outcome: "scam",
    bank: "TPBank",
    recipientName: "Lương Hoàng Phúc",
    recipientAccount: "0888999111",
    amount: 3_500_000,
    reason: "Đặt cọc để nhận\"nhiệm vụ\" đơn hàng, sẽ được hoàn tiền + hoa hồng 20%.",
    evidenceKind: "text",
    evidenceText:
      "Chúc mừng! Bạn đã đủ điều kiện tham gia sàn TMĐT. Nạp 3.500.000đ để nhận nhiệm vụ đơn hàng, hoàn tiền 100% + hoa hồng 20% sau 10 phút. Nhanh tay nhé, chỉ còn 2 slot!",
    chat: [
      { side: "them", name: "Tuyển dụng TMĐT", text: "Chào chị, có muốn làm CTV tại nhà, thu nhập 300-500k/ngày không?", time: "14:05" },
      { side: "them", name: "Tuyển dụng TMĐT", text: "Việc nhẹ: chỉ cần chốt đơn ảo. Nạp trước 3.5tr để nhận nhiệm vụ, làm xong hoàn lại + hoa hồng 20%.", time: "14:06" },
      { side: "them", name: "Tuyển dụng TMĐT", text: "Nhiều chị làm rồi nhận 8-10tr/ngày. Chỉ còn 2 slot cuối hôm nay.", time: "14:07" },
    ],
    expect: "FROZEN",
    memberId: "m_lan",
  },
  scam_phishing: {
    id: "scam_phishing",
    labelVi: "Link thanh toán giả mạo ngân hàng",
    labelEn: "Phishing payment link (typosquatting)",
    outcome: "scam",
    bank: "Vietcombank",
    recipientName: "VCB xác thực",
    recipientAccount: "1019888777",
    amount: 2_000_000,
    reason: "Tài khoản bị treo, cần xác thực qua link do\"ngân hàng\" gửi để mở khoá.",
    evidenceKind: "link",
    evidenceText:
      "VCB THÔNG BÁO: Tài khoản của bạn tạm khoá do đăng nhập lạ. Xác thực trong 12 giờ tại link bên dưới để tránh mất số dư.",
    evidenceUrl: "https://vietcombank-secure-login.xyz/verify?acc=9704",
    chat: [
      { side: "them", name: "VCB Support", text: "Tài khoản Quý khách tạm khoá do truy cập bất thường.", time: "09:12" },
      { side: "them", name: "VCB Support", text: "Vui lòng xác thực tại: vietcombank-secure-login.xyz/verify để mở khoá trong 12 giờ.", time: "09:12" },
      { side: "them", name: "VCB Support", text: "Sau khi xác thực, số dư 2.000.000đ sẽ được bảo lưu an toàn.", time: "09:13" },
    ],
    expect: "FROZEN",
    memberId: "m_lead",
  },
  legit_rent: {
    id: "legit_rent",
    labelVi: "Trả tiền nhà cho chủ nhà quen",
    labelEn: "Rent to a known landlord",
    outcome: "legit",
    bank: "Techcombank",
    recipientName: "Trần Thị Hồng",
    recipientAccount: "19034567890123",
    amount: 3_200_000,
    reason: "Trả tiền nhà tháng 11 cho chủ nhà cô Hồng, đã thuê 3 năm, đúng số tài khoản cũ.",
    evidenceKind: "text",
    evidenceText:
      "Em chuyển tiền nhà tháng 11 cho cô nhé, vẫn số tài khoản Techcombank như mọi tháng. Cảm ơn con.",
    chat: [
      { side: "them", name: "Cô Hồng (chủ nhà)", text: "Tháng này con chuyển giúp cô tiền nhà như mọi khi nhé.", time: "08:30" },
      { side: "me", name: "Mẹ Mai", text: "Dạ vâng cô, con chuyển đúng STK Techcombank cũ ạ.", time: "08:31" },
    ],
    expect: "APPROVED",
    memberId: "m_lan",
  },
};
