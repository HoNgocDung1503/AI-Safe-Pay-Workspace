# AI Safe-Pay Workspace

> **Nền tảng quản lý quỹ chung thông minh, tích hợp AI phân tích ngữ cảnh và cơ chế đồng duyệt chống lừa đảo trực tuyến.**

Ứng dụng web full-stack dành cho **gia đình đa thế hệ, nhóm bạn và team nhỏ** cùng quản lý một quỹ chung. Điểm khác biệt: **mọi lệnh chi tiền đều bị AI "soi" 3 lớp trước khi rời quỹ** — nếu phát hiện dấu hiệu lừa đảo (giả danh công an/thuế/điện lực, link phishing, chiêu trò "cộng tác viên làm nhiệm vụ", thao túng cảm xúc…), giao dịch sẽ **tự động bị đóng băng** và chuyển cho một thành viên khác **đồng duyệt (human-in-the-loop)**.

Dự án được xây dựng cho **MoMo TechDay**.

---

## Mục lục

- [Vấn đề & Giải pháp](#vấn-đề--giải-pháp)
- [Ba luồng nghiệp vụ cốt lõi](#ba-luồng-nghiệp-vụ-cốt-lõi)
- [Tính năng nổi bật](#tính-năng-nổi-bật)
- [Kiến trúc hệ thống](#kiến-trúc-hệ-thống)
- [Công nghệ sử dụng](#công-nghệ-sử-dụng)
- [Cài đặt & chạy dự án](#cài-đặt--chạy-dự-án)
- [Biến môi trường](#biến-môi-trường)
- [Tài liệu API](#tài-liệu-api)
- [Mô hình dữ liệu](#mô-hình-dữ-liệu)
- [Bộ máy AI & cơ chế dự phòng](#bộ-máy-ai--cơ-chế-dự-phòng)
- [Kịch bản demo cho ban giám khảo](#kịch-bản-demo-cho-ban-giám-khảo)
- [Cấu trúc thư mục](#cấu-trúc-thư-mục)
- [Hướng phát triển tiếp theo](#hướng-phát-triển-tiếp-theo)

---

## Vấn đề & Giải pháp

### Vấn đề

Các quỹ chung (quỹ gia đình, quỹ nhóm, quỹ tiết kiệm) rất dễ bị tổn thất vì **lừa đảo chuyển tiền trực tuyến**. Nạn nhân thường là người lớn tuổi hoặc thành viên ít kinh nghiệm công nghệ. Kẻ gian dùng nhiều chiêu thức tinh vi:

- Giả danh **công an / viện kiểm sát / cục thuế / điện lực / ngân hàng**.
- Tạo **cảm giác khẩn cấp** ("trong 30 phút sẽ phong toả tài khoản").
- Yêu cầu **giữ bí mật**, không cho người thân biết.
- Gửi **link phishing / typosquatting** (ví dụ `vietcombank-secure-login.xyz`).
- Chiêu trò **"cộng tác viên làm nhiệm vụ"**, chốt đơn ảo, đặt cọc rồi hoàn tiền.
- Hứa hẹn **đầu tư sinh lời cao "chắc chắn"** (3%/ngày…).

Các công cụ chuyển tiền truyền thống chỉ hỏi "bạn có chắc không?" — không hề đọc hiểu *ngữ cảnh* của giao dịch.

### Giải pháp

**AI Safe-Pay Workspace** đặt một "người gác cổng AI" ngay trước bước chuyển tiền:

1. Mọi lệnh chi đều phải kèm **bằng chứng ngữ cảnh** (tin nhắn, link, ảnh chụp màn hình).
2. AI phân tích **3 lớp**: hành vi & định mức → ngữ cảnh & thao túng tâm lý → chấm điểm & ra quyết định.
3. Kết quả: **Xanh** (giải ngân ngay) hoặc **Vàng/Đỏ** (đóng băng).
4. Lệnh bị đóng băng sẽ chờ **một thành viên khác có quyền đồng duyệt** xác nhận an toàn hoặc từ chối.
5. Mọi kết luận đều **giải thích được (Explainable AI)** bằng ngôn ngữ tự nhiên, dễ hiểu với cả người không rành công nghệ.

---

## Ba luồng nghiệp vụ cốt lõi

### Luồng A — AI Financial Copilot (`/copilot`)

Trợ lý tài chính giúp quản lý quỹ thông minh hơn.

**1. Lập ngân sách bằng ngôn ngữ tự nhiên**

- Người dùng gõ câu mô tả, ví dụ: *"Cả nhà 4 người đi Đà Lạt 3 ngày, tổng ngân sách 12 triệu, ưu tiên ăn uống và khách sạn."*
- AI bóc tách **tổng ngân sách, số người, số ngày**, và tạo **phân bổ theo từng hạng mục** (ăn uống, khách sạn, di chuyển, vé, mua sắm…).
- Bấm **"Áp dụng vào quỹ"** để ghi kế hoạch thành hạn mức ngân sách thật.

**2. OCR hoá đơn đa phương thức (multimodal)**

- Kéo–thả ảnh hoá đơn (hoặc dùng dữ liệu mẫu).
- AI đọc ảnh, **bóc tách từng món** (tên món, số lượng, đơn giá, thành tiền), tạm tính, thuế, phí phục vụ, tổng cộng.
- **Chia tiền theo người**: chọn các thành viên tham gia, hệ thống tính phần mỗi người (chia đều, làm tròn để tổng khớp tuyệt đối).
- **Ghi vào quỹ**: tự động trừ số dư, cộng vào hạng mục ngân sách tương ứng, ghi nhật ký giao dịch.

### Luồng B — Pre-Transfer Scam Guard (`/guard`)

"Trạm gác" trước mọi giao dịch chuyển tiền.

- Form tạo **Lệnh chi (Payout Request)**: số tiền, tên người nhận, số tài khoản/ví, ngân hàng, lý do.
- **Bằng chứng ngữ cảnh**: tin nhắn/nội dung, đường link, hoặc ảnh chụp màn hình.
- **Nút "Dùng thử dữ liệu mẫu"**: 4 kịch bản có sẵn (giả công an, CTV làm nhiệm vụ, link phishing, tiền nhà hợp lệ) kèm **preview đoạn chat giả lập** — bấm một nút là điền sẵn toàn bộ form.
- AI chạy **3 lớp phân tích** và trả về:
  - **Điểm rủi ro** (0–100) hiển thị bằng đồng hồ đo trực quan.
  - **Quyết định**: `ĐỦ ĐIỀU KIỆN — giải ngân ngay` hoặc `ĐÓNG BĂNG — cần đồng duyệt`.
  - **Danh sách cờ đỏ** phát hiện được.
  - **3 panel lớp** giải thích chi tiết từng phát hiện.
  - **Khuyến nghị an toàn** bằng ngôn ngữ tự nhiên.

### Luồng C — Human-in-the-Loop Co-Signing (`/cosign`)

Con người là người quyết định cuối cùng.

- **Hàng chờ đồng duyệt**: danh sách các lệnh chi đang bị đóng băng.
- Chọn một lệnh để xem **toàn bộ bằng chứng gốc** + **tóm tắt rủi ro từ AI** (điểm, cờ đỏ, 3 lớp, khuyến nghị).
- Hai hành động:
  - **Xác nhận an toàn & giải ngân** → trừ quỹ, ghi nhật ký.
  - **Từ chối lệnh chi** → kèm lý do (tuỳ chọn), bảo vệ quỹ.
- **Quy tắc an toàn kép**: chỉ thành viên có quyền `isGuardian` mới đồng duyệt được, và **không ai được tự đồng duyệt lệnh chi do chính mình tạo**.
- **Lịch sử đã xử lý**: nhật ký các lệnh đã giải ngân/từ chối.

### Dashboard (`/`)

Trung tâm điều hành quỹ: số dư, sức khoẻ quỹ, tiến độ ngân sách theo hạng mục (progress bars có ngưỡng cảnh báo), biểu đồ phân bổ mức rủi ro, hàng đợi cần đồng duyệt, dòng hoạt động gần đây, danh sách thành viên và bộ **Quick Role Switcher**.

---

## Tính năng nổi bật

- **Explainable AI**: mọi kết luận đều minh bạch, giải thích bằng tiếng Việt/Anh dễ hiểu.
- **Quick Role Switcher**: đổi vai người dùng trong 1 cú click để minh hoạ luồng đồng duyệt (kèm ràng buộc "không tự duyệt lệnh của mình").
- **Song ngữ Việt – Anh** toàn bộ giao diện (i18n thuần client, lưu lựa chọn vào `localStorage`).
- **Nút "Dùng thử dữ liệu mẫu"** ở cả Luồng A và Luồng B → demo tức thì, không cần nhập liệu.
- **UI Fintech hiện đại**: design system "Vault" tối màu, glass panel, đồng hồ đo rủi ro SVG, thanh tiến độ, toast, skeleton loading.
- **Bền bỉ khi demo**: AI thật (Gemini) + engine rule-based dự phòng; lưu trữ 3 tầng; timeout chống treo.

---

## Kiến trúc hệ thống

```
┌──────────────────────────────────────────────────────────────┐
│                        Trình duyệt                            │
│  Dashboard · Copilot (A) · Safe-Pay Guard (B) · Co-Sign (C)  │
│         Next.js App Router (React 19) + Tailwind v4          │
│         AppProvider (state, i18n, role, toast)               │
└───────────────────────────┬──────────────────────────────────┘
                            │ fetch (JSON)
┌───────────────────────────▼──────────────────────────────────┐
│                  Next.js API Routes (server)                  │
│  /api/state   /api/budget   /api/analyze-receipt              │
│  /api/evaluate-payout   /api/cosign                          │
└───────────────────────────┬──────────────────────────────────┘
                            │
        ┌───────────────────┼───────────────────┐
        ▼                   ▼                   ▼
┌───────────────┐   ┌───────────────┐   ┌───────────────┐
│  AI Engine    │   │  Persistence  │   │  Seed data    │
│ Gemini (thật) │   │ 1. Supabase   │   │  quỹ + thành  │
│      ↓        │   │ 2. file JSON  │   │  viên + kịch  │
│ Heuristic     │   │ 3. memory     │   │  bản mẫu      │
│  (dự phòng)   │   │               │   │               │
└───────────────┘   └───────────────┘   └───────────────┘
```

---

## Công nghệ sử dụng

| Lớp | Công nghệ |
|---|---|
| Framework | **Next.js 16.4.6** (App Router, Turbopack, Cache Components) |
| UI | **React 19.3.0**, **Tailwind CSS v4.3.3**, `lucide-react` |
| Ngôn ngữ | **TypeScript 5** |
| AI | **Google Gemini** (`gemini-2.5-flash`) qua REST API + structured JSON output |
| CSDL | **Supabase (PostgreSQL)** — tùy chọn; fallback file JSON / in-memory |
| Font | Plus Jakarta Sans, Be Vietnam Pro, JetBrains Mono (subset `vietnamese`) |

---

## Cài đặt & chạy dự án

**Yêu cầu:** Node.js ≥ 20.

```bash
# 1. Cài dependencies
npm install

# 2. (Tuỳ chọn) Cấu hình biến môi trường — xem mục dưới
cp .env.example .env.local   # rồi điền khoá

# 3. Chạy môi trường phát triển
npm run dev
# → http://localhost:3000

# 4. Build production
npm run build && npm start
```

> **Không cần API key vẫn chạy được đầy đủ:** nếu thiếu `GEMINI_API_KEY`, hệ thống tự động chuyển sang **engine rule-based dự phòng** và toàn bộ demo vẫn hoạt động.

---

## Biến môi trường

Tạo file `.env.local` ở thư mục gốc:

```bash
# ---------- AI (tuỳ chọn) ----------
GEMINI_API_KEY=your_gemini_api_key        # có key → dùng Gemini thật; thiếu → chạy rule-based
GEMINI_MODEL=gemini-2.5-flash             # tuỳ chọn, mặc định gemini-2.5-flash

# ---------- Lưu trữ (tuỳ chọn) ----------
SUPABASE_URL=https://xxxx.supabase.co
SUPABASE_SERVICE_ROLE_KEY=your_service_role_key
# (hoặc) SUPABASE_ANON_KEY=... / NEXT_PUBLIC_SUPABASE_ANON_KEY=...
```

Khi bật Supabase, cần tạo bảng:

```sql
create table fund_state (
  id text primary key,
  data jsonb not null,
  updated_at timestamptz default now()
);
```

Toàn bộ trạng thái quỹ được lưu dưới dạng **một document JSON duy nhất** (row `id = 'default'`) để bản demo chỉ cần một bảng nhỏ.

---

## Tài liệu API

Tất cả endpoint trả về JSON. Sau mỗi thao tác ghi, server trả kèm `state` mới để client cập nhật giao diện tức thì.

### `GET /api/state`

Lấy ảnh chụp trạng thái quỹ + trạng thái engine.

```json
{ "state": { "...": "..." }, "engine": { "gemini": false, "model": "gemini-2.5-flash" } }
```

### `POST /api/state`

Reset về dữ liệu mẫu.

```json
{ "action": "reset" }
```

### `POST /api/budget` — Luồng A

Sinh kế hoạch ngân sách từ ngôn ngữ tự nhiên.

| Trường | Kiểu | Bắt buộc | Mô tả |
|---|---|---|---|
| `prompt` | string | ✅ | Câu mô tả kế hoạch |
| `lang` | `"vi"` \| `"en"` | | Ngôn ngữ |
| `commit` | boolean | | `true` = ghi kế hoạch vào quỹ |

```json
{ "plan": { "total": 12000000, "categories": [ "..." ], "engine": "gemini" }, "state": { "...": "..." } }
```

Lỗi: `400 EMPTY_PROMPT`.

### `POST /api/analyze-receipt` — Luồng A

Bóc tách hoá đơn (OCR multimodal) + chia tiền.

| Trường | Kiểu | Mô tả |
|---|---|---|
| `imageBase64` | string | Ảnh dạng data URL (đường multimodal) |
| `imageMimeType` | string | `image/png`, `image/jpeg`… |
| `sampleId` | string | Dùng kịch bản mẫu (`rc_dining`, `rc_trip`) |
| `participantIds` | string[] | Danh sách thành viên chia tiền |
| `categoryId` | string | Ghi đè hạng mục |
| `commit` | boolean | `true` = ghi khoản chi vào quỹ |
| `memberId` | string | Người quét/trả hoá đơn |
| `lang` | `"vi"` \| `"en"` | Ngôn ngữ |

```json
{ "result": { "merchant": "…", "items": [ "..." ], "total": 1094100, "split": [ "..." ], "engine": "gemini" }, "state": { "...": "..." } }
```

Lỗi: `422 OCR_UNAVAILABLE` (không có ảnh lẫn mẫu).

### `POST /api/evaluate-payout` — Luồng B

Chạy Safe-Pay Guard 3 lớp và lưu lệnh chi.

| Trường | Kiểu | Bắt buộc | Mô tả |
|---|---|---|---|
| `amount` | number | ✅ | Số tiền |
| `recipientName` | string | ✅ | Tên người nhận |
| `reason` | string | ✅ | Lý do chuyển tiền |
| `memberId` | string | ✅ | Người tạo lệnh |
| `recipientAccount`, `bank` | string | | Thông tin nhận tiền |
| `evidenceKind` | `"text"` \| `"link"` \| `"image"` | ✅ | Loại bằng chứng |
| `evidenceText`, `evidenceUrl`, `evidenceImage` | string | | Nội dung bằng chứng |
| `sampleId` | string | | Kịch bản mẫu |
| `lang` | `"vi"` \| `"en"` | | Ngôn ngữ |

```json
{
  "analysis": { "score": 100, "level": "danger", "decision": "FROZEN_FOR_REVIEW", "redFlags": [ "..." ], "checks": [ "..." ], "recommendation": "…" },
  "payout": { "id": "po_…", "status": "FROZEN", "..." : "..." },
  "state": { "...": "..." }
}
```

Hành vi: `decision === "APPROVED"` → lệnh chi `SETTLED` và trừ quỹ ngay; ngược lại `FROZEN`.

Lỗi: `400 MISSING_FIELDS`.

### `POST /api/cosign` — Luồng C

Đồng duyệt một lệnh chi bị đóng băng.

```json
{ "payoutId": "po_…", "memberId": "m_hung", "decision": "approve", "note": "đã gọi xác minh" }
```

- `decision: "approve"` → lệnh `SETTLED`, trừ quỹ, ghi nhật ký.
- `decision: "reject"` → lệnh `REJECTED`.

Lỗi (HTTP 400, kèm `state`): `NOT_FOUND`, `ALREADY_RESOLVED`, `NOT_GUARDIAN`, `SELF_COSIGN`.

---

## Mô hình dữ liệu

Định nghĩa đầy đủ trong [`lib/types.ts`](lib/types.ts). Các thực thể chính:

```ts
interface AppState {
  fund: Fund;                 // số dư, mục tiêu tháng, đơn vị tiền tệ
  members: Member[];          // thành viên (role, isGuardian, contributed…)
  budgets: BudgetCategory[];  // hạng mục: planned / spent
  transactions: Transaction[];// nhật ký: contribution | expense | payout
  payouts: PayoutRequest[];   // lệnh chi + phân tích rủi ro + các chữ ký đồng duyệt
  updatedAt: string;
  storage: "supabase" | "file" | "memory";
}

interface RiskAnalysis {
  score: number;              // 0–100
  level: "safe" | "suspicious" | "danger";
  decision: "APPROVED" | "FROZEN_FOR_REVIEW";
  summary: string;            // giải thích ngôn ngữ tự nhiên
  redFlags: string[];         // các cờ đỏ
  checks: RiskCheck[];        // 3 lớp: behavior / context / decision
  recommendation: string;
  engine: "gemini" | "heuristic";
}
```

---

## Bộ máy AI & cơ chế dự phòng

### Lớp 1 — Hành vi & định mức (Behavior & Anomaly)

- Tỷ lệ số tiền / số dư quỹ (rút quá nhiều trong một lệnh).
- Khung giờ bất thường (23h–5h).
- Người nhận **chưa từng giao dịch** với quỹ.
- Định dạng số tài khoản bất thường.
- Người tạo lệnh thuộc **nhóm cần bảo vệ** (không có quyền đồng duyệt).

### Lớp 2 — Ngữ cảnh & thao túng tâm lý (Context & Social Engineering)

Nhận diện 7 nhóm kịch bản lừa đảo phổ biến (có trọng số) + phân tích URL:

| Nhóm | Ví dụ từ khoá |
|---|---|
| Giả danh cơ quan chức năng | công an, cảnh sát, cục thuế, điện lực, EVN |
| Đe doạ / gây áp lực | phong toả, khởi tố, cắt điện, khoá tài khoản |
| Tạo cảm giác khẩn cấp | gấp, trong 30 phút, ngay lập tức, chỉ còn… |
| Yêu cầu giữ bí mật | không được thông báo, tuyệt đối không |
| Đầu tư sinh lời cao | lợi nhuận, %/ngày, chắc chắn |
| "CTV làm nhiệm vụ" | cộng tác viên, nhiệm vụ, đặt cọc, chốt đơn |
| Bẫy trúng thưởng/hoàn tiền | trúng thưởng, hoàn tiền, hoa hồng |

Phân tích link: **TLD đáng ngờ** (`.xyz`, `.top`, `.tk`…), **link rút gọn**, **mạo danh thương hiệu** (typosquatting), **địa chỉ IP trần**, từ khoá `verify/login/xác thực/đăng nhập`.

### Lớp 3 — Chấm điểm & quyết định (Scoring & Decision)

- `score = behavior + context`, chuẩn hoá 0–100.
- Ngưỡng: `< 25` → **Xanh (giải ngân ngay)** · `25–59` → **Vàng (đóng băng)** · `≥ 60` → **Đỏ (đóng băng, rủi ro cao)**.
- Sinh `summary`, `redFlags`, `recommendation` bằng **ngôn ngữ tự nhiên**.

### Cơ chế dự phòng (đảm bảo demo không bao giờ "chết")

- Nếu có `GEMINI_API_KEY` → gọi Gemini thật (structured JSON output, temperature thấp, schema chặt).
- Nếu **thiếu key** hoặc **Gemini lỗi/timeout (30s)** → tự động rơi về **engine rule-based** kết quả vẫn đầy đủ và nhất quán.
- Lưu trữ 3 tầng: **Supabase → file JSON → in-memory**.
- Ghi dữ liệu qua hàng đợi tuần tự (read-modify-write) để tránh ghi đè khi nhiều request đồng thời.

---

## Kịch bản demo cho ban giám khảo

**Chuẩn bị:** mở `http://localhost:3000`, dùng Quick Role Switcher ở góc phải header.

### 1. Luồng A — Copilot tài chính

1. Vào **Copilot → Lập ngân sách**, bấm một mẫu *"Cả nhà 4 người đi Đà Lạt 3 ngày, ngân sách 12 triệu"* → xem phân bổ hạng mục → **Áp dụng vào quỹ**.
2. Chuyển sang tab **Quét hoá đơn**, chọn mẫu **hoá đơn ăn uống**, chọn người chia tiền → **Ghi vào quỹ**. Quay lại Dashboard thấy số dư và tiến độ ngân sách đã cập nhật.

### 2. Luồng B — Bắt lừa đảo

1. Vào **Safe-Pay Guard**, bấm mẫu **"Tin nhắn giả danh Công an"** → form tự điền + hiện preview đoạn chat.
2. Bấm **Kiểm tra bằng AI** → điểm rủi ro ~100, **ĐÓNG BĂNG**, hàng loạt cờ đỏ (giả danh, đe doạ, khẩn cấp, giữ bí mật) và đủ 3 lớp giải thích.
3. Bấm thử mẫu **"Trả tiền nhà cho chủ nhà quen"** → điểm thấp, **giải ngân ngay**.

### 3. Luồng C — Đồng duyệt con người

1. Với lệnh chi vừa bị đóng băng, bấm **"Chuyển sang đồng duyệt"**.
2. Ở trang **Co-Signing**, chọn lệnh trong hàng chờ → xem bằng chứng + tóm tắt AI.
3. Thử **tự duyệt lệnh của chính mình** → hệ thống chặn với thông báo `SELF_COSIGN`. Đổi sang vai **Bố Hùng** (guardian) → **Từ chối** với lý do, hoặc một lệnh khác → **Xác nhận an toàn & giải ngân**.

---

## Cấu trúc thư mục

```
ai-safe-pay-workspace/
├── app/
│   ├── page.tsx                  # Dashboard — trung tâm điều hành quỹ
│   ├── layout.tsx                # Root layout + font + AppProvider + AppShell
│   ├── globals.css               # Design system "Vault" + Tailwind v4 theme
│   ├── copilot/page.tsx          # Luồng A — AI Financial Copilot
│   ├── guard/page.tsx            # Luồng B — Safe-Pay Guard
│   ├── cosign/page.tsx           # Luồng C — Human-in-the-Loop Co-Signing
│   └── api/
│       ├── state/route.ts            # GET snapshot · POST reset
│       ├── budget/route.ts           # POST kế hoạch ngân sách
│       ├── analyze-receipt/route.ts  # POST OCR hoá đơn + chia tiền
│       ├── evaluate-payout/route.ts  # POST Safe-Pay Guard 3 lớp
│       └── cosign/route.ts           # POST đồng duyệt
├── components/
│   ├── providers.tsx             # Store trung tâm (state, i18n, role, toast)
│   ├── app-shell.tsx             # Header, nav, RoleSwitcher, toast, engine badge
│   ├── ui.tsx                    # UI kit (Button, Panel, RiskGauge, Progress…)
│   └── category.tsx              # Resolve icon hạng mục
├── lib/
│   ├── types.ts                  # Mô hình dữ liệu + payload API
│   ├── i18n.ts                   # Từ điển song ngữ VI/EN
│   ├── format.ts                 # Định dạng tiền tệ, thời gian, tone
│   ├── utils.ts                  # Tiện ích (cn, uid, clamp…)
│   ├── ai/
│   │   ├── engine.ts             # Điều phối AI + fallback
│   │   ├── gemini.ts             # Gọi Gemini REST (structured JSON)
│   │   └── heuristics.ts         # Engine rule-based dự phòng
│   └── data/
│       ├── seed.ts               # Dữ liệu mẫu + kịch bản test case
│       └── store.ts              # Lưu trữ 3 tầng + hàng đợi mutate
└── ...
```

---

## Hướng phát triển tiếp theo

- Đăng nhập & phân quyền thật (OTP, xác thực 2 lớp).
- Đồng duyệt đa chữ ký (n-of-m) cho giao dịch lớn.
- Học từ lịch sử chi tiêu để cá nhân hoá ngưỡng bất thường theo từng quỹ.
- Cảnh báo thời gian thực qua notification (Web Push / email / Zalo).
- Liên kết API ngân hàng/ví thật để giải ngân thực tế.
- Lưu trữ danh sách đen tài khoản/kịch bản lừa đảo dùng chung giữa các quỹ.

---

<p align="center">Xây dựng cho <strong>MoMo TechDay</strong> · Next.js 16 · React 19 · Gemini · Supabase</p>
