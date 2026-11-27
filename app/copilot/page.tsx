"use client";

import * as React from "react";
import {
  ArrowRight,
  CircleCheck,
  Coins,
  Image as ImageIcon,
  ScanLine,
  Sparkles,
  Upload,
  Users,
  WandSparkles,
} from "lucide-react";
import { useApp } from "@/components/providers";
import {
  Avatar,
  Badge,
  Button,
  Chip,
  EmptyState,
  Panel,
  Progress,
  Segmented,
  Textarea,
} from "@/components/ui";
import { CategoryIcon } from "@/components/category";
import { cn } from "@/lib/utils";
import { compactVND, formatVND } from "@/lib/format";
import { localizedMemberName } from "@/lib/i18n";
import { SAMPLE_RECEIPTS, type SampleReceipt } from "@/lib/data/seed";
import type { AppState, BudgetPlan, ReceiptResult } from "@/lib/types";
import type { DictKey } from "@/lib/i18n";

type Tab = "budget" | "receipt";

const SAMPLE_BUDGETS: DictKey[] = [
  "copilot.sampleBudget1",
  "copilot.sampleBudget2",
  "copilot.sampleBudget3",
];

export default function CopilotPage() {
  const { t } = useApp();
  const [tab, setTab] = React.useState<Tab>("budget");

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <Badge tone="brand" dot className="mb-2">
            Flow A
          </Badge>
          <h1 className="font-display text-2xl font-bold tracking-tight text-frost lg:text-3xl">
            {t("copilot.title")}
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-mist">{t("copilot.subtitle")}</p>
        </div>
        <Segmented<Tab>
          value={tab}
          onChange={setTab}
          options={[
            {
              value: "budget",
              label: t("copilot.tabBudget"),
              icon: <Sparkles className="size-3.5" />,
            },
            {
              value: "receipt",
              label: t("copilot.tabReceipt"),
              icon: <ScanLine className="size-3.5" />,
            },
          ]}
        />
      </header>

      {tab === "budget" ? <BudgetPlanner /> : <ReceiptScanner />}
    </div>
  );
}

/* ==================================================================
   Budget planner — natural language → budget categories
   ================================================================== */

function BudgetPlanner() {
  const { t, lang, toast, applyState } = useApp();
  const [prompt, setPrompt] = React.useState("");
  const [plan, setPlan] = React.useState<BudgetPlan | null>(null);
  const [loading, setLoading] = React.useState(false);
  const [applying, setApplying] = React.useState(false);

  const generate = async (text: string) => {
    const value = text.trim();
    if (!value) return;
    setLoading(true);
    setPlan(null);
    try {
      const res = await fetch("/api/budget", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt: value, lang }),
      });
      const json = (await res.json()) as { plan?: BudgetPlan };
      if (!res.ok || !json.plan) throw new Error("failed");
      setPlan(json.plan);
    } catch {
      toast(t("toast.error"), "danger");
    } finally {
      setLoading(false);
    }
  };

  const apply = async () => {
    if (!plan) return;
    setApplying(true);
    try {
      const res = await fetch("/api/budget", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt, lang, commit: true }),
      });
      const json = (await res.json()) as { state?: AppState };
      if (!res.ok || !json.state) throw new Error("failed");
      applyState(json.state);
      toast(t("toast.budgetApplied"), "safe");
    } catch {
      toast(t("toast.error"), "danger");
    } finally {
      setApplying(false);
    }
  };

  const totalPlanned = plan?.categories.reduce((s, c) => s + c.planned, 0) ?? 0;

  return (
    <div className="grid gap-5 lg:grid-cols-5">
      <div className="lg:col-span-2">
        <Panel
          title={t("copilot.budgetPromptLabel")}
          icon={<WandSparkles className="size-4" />}
        >
          <div className="flex flex-col gap-4">
            <Textarea
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder={t("copilot.budgetPromptPlaceholder")}
              className="min-h-32"
            />
            <div className="flex flex-col gap-2">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-faint">
                {t("guard.samplesTitle")}
              </span>
              <div className="flex flex-wrap gap-2">
                {SAMPLE_BUDGETS.map((key) => {
                  const text = t(key);
                  return (
                    <Chip
                      key={key}
                      icon={<Sparkles className="size-3" />}
                      active={prompt === text}
                      onClick={() => {
                        setPrompt(text);
                        void generate(text);
                      }}
                    >
                      {text.length > 40 ? `${text.slice(0, 40)}…` : text}
                    </Chip>
                  );
                })}
              </div>
            </div>
            <Button
              block
              loading={loading}
              icon={<Sparkles className="size-4" />}
              onClick={() => void generate(prompt)}
            >
              {loading ? t("copilot.generating") : t("copilot.generate")}
            </Button>
          </div>
        </Panel>
      </div>

      <div className="lg:col-span-3">
        {!plan ? (
          <Panel title={t("copilot.planCategories")} icon={<Coins className="size-4" />}>
            <EmptyState
              icon={<WandSparkles className="size-6" />}
              title={lang === "vi" ? "Chưa có kế hoạch nào" : "No plan yet"}
              hint={
                lang === "vi"
                  ? "Mô tả kế hoạch của bạn hoặc bấm một mẫu để AI tạo phân bổ ngân sách."
                  : "Describe your plan or tap a sample and AI will allocate the budget."
              }
            />
          </Panel>
        ) : (
          <Panel
            title={t("copilot.planCategories")}
            subtitle={plan.goal}
            icon={<Coins className="size-4" />}
            action={
              <Badge tone={plan.engine === "gemini" ? "brand" : "neutral"}>
                {plan.engine === "gemini" ? "Gemini" : "Simulation"}
              </Badge>
            }
            bodyClassName="flex flex-col gap-5"
          >
            <div className="flex items-center justify-between rounded-xl border border-brand-500/25 bg-brand-500/10 px-4 py-3">
              <span className="text-xs font-semibold uppercase tracking-wider text-brand-300">
                {t("copilot.planTotal")}
              </span>
              <span className="font-display text-xl font-bold text-frost tnum">
                {formatVND(plan.total, { lang })}
              </span>
            </div>

            <div className="flex flex-col gap-4">
              {plan.categories.map((c) => {
                const pct = Math.round((c.planned / Math.max(totalPlanned, 1)) * 100);
                return (
                  <div key={c.id} className="flex flex-col gap-2">
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5">
                        <span className="grid size-8 place-items-center rounded-lg border border-line bg-ink-800/70 text-brand-300">
                          <CategoryIcon name={c.icon} className="size-4" />
                        </span>
                        <div>
                          <p className="text-sm font-semibold text-frost">{c.name}</p>
                          {c.note && <p className="text-[11px] text-faint">{c.note}</p>}
                        </div>
                      </div>
                      <div className="text-right">
                        <p className="font-mono text-sm font-semibold text-frost tnum">
                          {formatVND(c.planned, { lang })}
                        </p>
                        <p className="font-mono text-[11px] text-faint tnum">{pct}%</p>
                      </div>
                    </div>
                    <Progress value={c.planned} max={totalPlanned} tone="brand" />
                  </div>
                );
              })}
            </div>

            <Button
              block
              loading={applying}
              icon={<CircleCheck className="size-4" />}
              onClick={() => void apply()}
            >
              {t("copilot.applyToFund")}
            </Button>
          </Panel>
        )}
      </div>
    </div>
  );
}

/* ==================================================================
   Receipt scanner — multimodal OCR → items → split
   ================================================================== */

function ReceiptScanner() {
  const { t, lang, state, currentMemberId, toast, applyState } = useApp();
  const members = state?.members ?? [];

  const [result, setResult] = React.useState<ReceiptResult | null>(null);
  const [loading, setLoading] = React.useState(false);
  const [committing, setCommitting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [image, setImage] = React.useState<string | null>(null);
  const [drag, setDrag] = React.useState(false);
  const [participants, setParticipants] = React.useState<string[]>([]);
  const [sampleId, setSampleId] = React.useState<string | undefined>(undefined);
  const fileRef = React.useRef<HTMLInputElement>(null);

  React.useEffect(() => {
    if (members.length && participants.length === 0) {
      setParticipants(members.map((m) => m.id));
    }
  }, [members, participants.length]);

  const analyze = React.useCallback(
    async (opts: { sampleId?: string; imageBase64?: string; imageMimeType?: string }) => {
      setLoading(true);
      setError(null);
      setResult(null);
      try {
        const res = await fetch("/api/analyze-receipt", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ...opts, lang, participantIds: participants }),
        });
        const json = (await res.json()) as { result?: ReceiptResult };
        if (!res.ok || !json.result) {
          setError(t("copilot.ocrUnavailable"));
          return;
        }
        setResult(json.result);
      } catch {
        setError(t("copilot.ocrUnavailable"));
      } finally {
        setLoading(false);
      }
    },
    [lang, participants, t],
  );

  const readFile = (file: File) => {
    if (!file.type.startsWith("image/")) return;
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result);
      setImage(dataUrl);
      setSampleId(undefined);
      void analyze({ imageBase64: dataUrl, imageMimeType: file.type });
    };
    reader.readAsDataURL(file);
  };

  const commit = async () => {
    if (!result) return;
    setCommitting(true);
    try {
      const res = await fetch("/api/analyze-receipt", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          lang,
          sampleId,
          commit: true,
          memberId: currentMemberId,
          participantIds: participants,
          categoryId: result.categoryId,
        }),
      });
      const json = (await res.json()) as { state?: AppState };
      if (!res.ok || !json.state) throw new Error("failed");
      applyState(json.state);
      toast(t("toast.receiptCommitted"), "safe");
    } catch {
      toast(t("toast.error"), "danger");
    } finally {
      setCommitting(false);
    }
  };

  const reset = () => {
    setResult(null);
    setError(null);
    setImage(null);
    setSampleId(undefined);
  };

  const toggleParticipant = (id: string) => {
    setParticipants((prev) =>
      prev.includes(id) ? prev.filter((p) => p !== id) : [...prev, id],
    );
  };

  const samples = Object.values(SAMPLE_RECEIPTS) as SampleReceipt[];
  const activeMembers = members.filter((m) => participants.includes(m.id));

  return (
    <div className="grid gap-5 lg:grid-cols-5">
      {/* ------ left: input ------ */}
      <div className="flex flex-col gap-5 lg:col-span-2">
        <Panel title={t("copilot.tabReceipt")} icon={<ScanLine className="size-4" />}>
          <div className="flex flex-col gap-4">
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDrag(true);
              }}
              onDragLeave={() => setDrag(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDrag(false);
                const f = e.dataTransfer.files?.[0];
                if (f) readFile(f);
              }}
              onClick={() => fileRef.current?.click()}
              className={cn(
                "ring-focus flex cursor-pointer flex-col items-center justify-center gap-3 rounded-2xl border-2 border-dashed px-4 py-8 text-center transition-colors",
                drag
                  ? "border-brand-500/60 bg-brand-500/10"
                  : "border-line bg-ink-900/40 hover:border-ink-600",
              )}
            >
              <input
                ref={fileRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) readFile(f);
                  e.target.value = "";
                }}
              />
              {image ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={image}
                  alt="receipt"
                  className="max-h-44 rounded-xl border border-line object-contain"
                />
              ) : (
                <span className="grid size-12 place-items-center rounded-2xl border border-line bg-ink-850 text-brand-300">
                  <Upload className="size-5" />
                </span>
              )}
              <div>
                <p className="text-sm font-semibold text-frost">{t("copilot.receiptDrop")}</p>
                <p className="mt-1 text-[11px] text-mist">{t("copilot.receiptDropHint")}</p>
              </div>
              <span className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-ink-800 px-3 py-1.5 text-xs font-medium text-frost">
                <ImageIcon className="size-3.5" />
                {t("copilot.receiptBrowse")}
              </span>
            </div>

            <div className="flex flex-col gap-2">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-faint">
                {t("copilot.receiptOr")}
              </span>
              <div className="flex flex-wrap gap-2">
                {samples.map((s) => (
                  <Chip
                    key={s.id}
                    icon={<ScanLine className="size-3" />}
                    active={sampleId === s.id}
                    onClick={() => {
                      setSampleId(s.id);
                      setImage(null);
                      void analyze({ sampleId: s.id });
                    }}
                  >
                    {lang === "vi" ? s.labelVi : s.labelEn}
                  </Chip>
                ))}
              </div>
            </div>
          </div>
        </Panel>

        <Panel title={t("copilot.splitAmong")} icon={<Users className="size-4" />}>
          <div className="flex flex-wrap gap-2">
            {members.map((m) => {
              const active = participants.includes(m.id);
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => toggleParticipant(m.id)}
                  className={cn(
                    "ring-focus inline-flex items-center gap-2 rounded-full border py-1 pl-1 pr-3 text-xs font-medium transition-colors",
                    active
                      ? "border-brand-500/50 bg-brand-500/10 text-frost"
                      : "border-line bg-ink-900/60 text-mist hover:border-ink-600",
                  )}
                >
                  <Avatar initials={m.initials} accent={m.accent} size={24} />
                  {localizedMemberName(m.name, lang)}
                  {active && <CircleCheck className="size-3.5 text-brand-400" />}
                </button>
              );
            })}
          </div>
          <p className="mt-3 text-[11px] text-faint">
            {lang === "vi"
              ? `${activeMembers.length} người cùng chia hoá đơn này.`
              : `${activeMembers.length} people share this bill.`}
          </p>
        </Panel>
      </div>

      {/* ------ right: result ------ */}
      <div className="lg:col-span-3">
        {loading ? (
          <Panel title={t("copilot.scanning")} icon={<ScanLine className="size-4" />}>
            <div className="flex flex-col gap-3">
              {[0, 1, 2, 3, 4].map((i) => (
                <div key={i} className="skeleton h-8 rounded-lg" />
              ))}
            </div>
          </Panel>
        ) : error ? (
          <Panel title={t("copilot.tabReceipt")} icon={<ScanLine className="size-4" />}>
            <EmptyState
              icon={<ScanLine className="size-6" />}
              title={error}
              action={
                <Button size="sm" variant="subtle" onClick={reset}>
                  {t("common.retry")}
                </Button>
              }
            />
          </Panel>
        ) : !result ? (
          <Panel title={t("copilot.items")} icon={<ScanLine className="size-4" />}>
            <EmptyState
              icon={<ScanLine className="size-6" />}
              title={
                lang === "vi" ? "Chưa có hoá đơn nào được quét" : "No receipt scanned yet"
              }
              hint={
                lang === "vi"
                  ? "Tải ảnh hoá đơn hoặc chọn một mẫu để AI bóc tách từng món."
                  : "Upload a receipt image or pick a sample so AI can extract the items."
              }
            />
          </Panel>
        ) : (
          <Panel
            title={result.merchant}
            subtitle={result.note}
            icon={<CategoryIcon name={result.categoryId} className="size-4" />}
            action={
              <Badge tone={result.engine === "gemini" ? "brand" : "neutral"}>
                {result.engine === "gemini" ? "Gemini Vision" : "Simulation"}
              </Badge>
            }
            bodyClassName="flex flex-col gap-5"
          >
            <div className="overflow-x-auto rounded-xl border border-line">
              <table className="w-full min-w-[420px] text-sm">
                <thead>
                  <tr className="bg-ink-900/70 text-[11px] uppercase tracking-wider text-faint">
                    <th className="px-3 py-2 text-left font-semibold">{t("copilot.items")}</th>
                    <th className="px-3 py-2 text-right font-semibold">
                      {lang === "vi" ? "SL" : "Qty"}
                    </th>
                    <th className="px-3 py-2 text-right font-semibold">
                      {lang === "vi" ? "Đơn giá" : "Unit"}
                    </th>
                    <th className="px-3 py-2 text-right font-semibold">{t("common.amount")}</th>
                  </tr>
                </thead>
                <tbody>
                  {result.items.map((it, i) => (
                    <tr key={i} className="border-t border-line/60">
                      <td className="px-3 py-2 text-frost">{it.name}</td>
                      <td className="px-3 py-2 text-right font-mono text-mist tnum">{it.qty}</td>
                      <td className="px-3 py-2 text-right font-mono text-mist tnum">
                        {compactVND(it.unitPrice, lang)}
                      </td>
                      <td className="px-3 py-2 text-right font-mono font-semibold text-frost tnum">
                        {compactVND(it.amount, lang)}
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot className="bg-ink-900/50">
                  <TotalRow label={t("copilot.subtotal")} value={result.subtotal} lang={lang} />
                  {result.tax > 0 && <TotalRow label={t("copilot.tax")} value={result.tax} lang={lang} />}
                  {result.serviceFee > 0 && (
                    <TotalRow label={t("copilot.serviceFee")} value={result.serviceFee} lang={lang} />
                  )}
                  <tr className="border-t border-line">
                    <td className="px-3 py-2 font-semibold text-brand-300" colSpan={3}>
                      {t("copilot.total")}
                    </td>
                    <td className="px-3 py-2 text-right font-display text-base font-bold text-brand-300 tnum">
                      {formatVND(result.total, { lang })}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>

            <div className="flex flex-col gap-3">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-faint">
                {t("copilot.splitEqual")}
              </span>
              <ul className="flex flex-col gap-2">
                {result.split.map((s) => {
                  const m = members.find((x) => x.id === s.memberId);
                  if (!m) return null;
                  return (
                    <li
                      key={s.memberId}
                      className="flex items-center gap-3 rounded-xl border border-line bg-ink-900/50 px-3 py-2"
                    >
                      <Avatar initials={m.initials} accent={m.accent} size={30} />
                      <span className="flex-1 text-sm text-frost">
                        {localizedMemberName(m.name, lang)}
                      </span>
                      <span className="font-mono text-sm font-semibold text-brand-300 tnum">
                        {formatVND(s.share, { lang })}
                      </span>
                    </li>
                  );
                })}
              </ul>
            </div>

            <div className="flex flex-col gap-2 sm:flex-row">
              <Button
                block
                loading={committing}
                onClick={() => void commit()}
                icon={<ArrowRight className="size-4" />}
              >
                {t("copilot.commit")}
              </Button>
              <Button variant="outline" onClick={reset}>
                {t("copilot.scanAnother")}
              </Button>
            </div>
          </Panel>
        )}
      </div>
    </div>
  );
}

function TotalRow({ label, value, lang }: { label: string; value: number; lang: "vi" | "en" }) {
  return (
    <tr className="border-t border-line/60">
      <td className="px-3 py-2 text-mist" colSpan={3}>
        {label}
      </td>
      <td className="px-3 py-2 text-right font-mono text-mist tnum">{formatVND(value, { lang })}</td>
    </tr>
  );
}
