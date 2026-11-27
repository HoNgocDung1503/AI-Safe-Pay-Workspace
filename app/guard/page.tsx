"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Ban,
  CircleCheck,
  CircleExclamationPoint,
  CircleX,
  ClipboardCheck,
  Clock,
  Coins,
  Cpu,
  Crosshair,
  ExternalLink,
  Fingerprint,
  Gauge,
  Hash,
  ImagePlus,
  Landmark,
  Layers,
  Link2,
  ListChecks,
  LoaderCircle,
  MessageSquareText,
  Radar,
  Scale,
  ScrollText,
  Send,
  ShieldAlert,
  ShieldCheck,
  Siren,
  Snowflake,
  Tag,
  UserRoundCheck,
  Wallet,
  WandSparkles,
} from "lucide-react";
import { useApp } from "@/components/providers";
import { localizedMemberName } from "@/lib/i18n";
import {
  Avatar,
  Badge,
  Button,
  Field,
  Input,
  Panel,
  Progress,
  RiskGauge,
  Segmented,
  Textarea,
} from "@/components/ui";
import { cn } from "@/lib/utils";
import {
  formatDateTime,
  formatVND,
  isReleasedStatus,
  maskAccount,
  riskTone,
  statusToneFor,
} from "@/lib/format";
import { SAMPLE_PAYOUTS, type SamplePayout } from "@/lib/data/seed";
import type {
  AppState,
  EvaluatePayoutInput,
  PayoutRequest,
  RedFlag,
  RiskAnalysis,
  RiskCheck,
} from "@/lib/types";
import { MAX_EVIDENCE_SUPPLEMENTS } from "@/lib/types";
import type { DictKey } from "@/lib/i18n";

type EvidenceKind = "text" | "image" | "link";

interface FormState {
  amount: string;
  recipientName: string;
  recipientAccount: string;
  bank: string;
  reason: string;
  evidenceKind: EvidenceKind;
  evidenceText: string;
  evidenceUrl: string;
}

const EMPTY_FORM: FormState = {
  amount: "",
  recipientName: "",
  recipientAccount: "",
  bank: "",
  reason: "",
  evidenceKind: "text",
  evidenceText: "",
  evidenceUrl: "",
};

const LAYER_META: Record<RiskCheck["key"], { key: DictKey; icon: React.ReactNode }> = {
  behavior: { key: "guard.layerBehavior", icon: <Scale className="size-4" /> },
  context: { key: "guard.layerContext", icon: <MessageSquareText className="size-4" /> },
  decision: { key: "guard.layerDecision", icon: <Crosshair className="size-4" /> },
};

export default function GuardPage() {
  const { t, lang, currentMemberId, toast, applyState } = useApp();

  const [form, setForm] = React.useState<FormState>(EMPTY_FORM);
  const [image, setImage] = React.useState<{ base64: string; mime: string; name: string } | null>(
    null,
  );
  const [activeSample, setActiveSample] = React.useState<string | null>(null);
  const [analyzing, setAnalyzing] = React.useState(false);
  const [hint, setHint] = React.useState(false);
  const [result, setResult] = React.useState<{ analysis: RiskAnalysis; payout: PayoutRequest } | null>(
    null,
  );

  const fileRef = React.useRef<HTMLInputElement>(null);

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) =>
    setForm((prev) => ({ ...prev, [key]: value }));

  const applySample = (s: SamplePayout) => {
    setActiveSample(s.id);
    setImage(null);
    setHint(false);
    setForm({
      amount: String(s.amount),
      recipientName: s.recipientName,
      recipientAccount: s.recipientAccount,
      bank: s.bank,
      reason: s.reason,
      evidenceKind: s.evidenceKind,
      evidenceText: s.evidenceText,
      evidenceUrl: s.evidenceUrl ?? "",
    });
  };

  const onFile = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      const url = String(reader.result);
      const base64 = url.includes(",") ? url.slice(url.indexOf(",") + 1) : url;
      setImage({ base64, mime: file.type || "image/png", name: file.name });
      set("evidenceKind", "image");
      setActiveSample(null);
    };
    reader.readAsDataURL(file);
  };

  const submit = async () => {
    const amount = Number(form.amount);
    if (!amount || !form.recipientName.trim() || !form.reason.trim()) {
      setHint(true);
      return;
    }
    setHint(false);
    setAnalyzing(true);
    setResult(null);
    try {
      const input: EvaluatePayoutInput = {
        lang,
        memberId: currentMemberId,
        amount,
        recipientName: form.recipientName.trim(),
        recipientAccount: form.recipientAccount.trim(),
        bank: form.bank.trim(),
        reason: form.reason.trim(),
        evidenceKind: form.evidenceKind,
        evidenceText: form.evidenceText.trim() || undefined,
        evidenceUrl: form.evidenceUrl.trim() || undefined,
        evidenceImage: image?.base64,
        sampleId: activeSample ?? undefined,
      };
      const res = await fetch("/api/evaluate-payout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(input),
      });
      const json = (await res.json()) as {
        analysis?: RiskAnalysis;
        payout?: PayoutRequest;
        state?: AppState;
      };
      if (!res.ok || !json.analysis || !json.payout || !json.state) throw new Error("failed");
      applyState(json.state);
      setResult({ analysis: json.analysis, payout: json.payout });
      const released = isReleasedStatus(json.payout.status);
      toast(
        released ? t("toast.payoutApproved") : t("toast.payoutFrozen"),
        released ? "safe" : "warn",
      );
    } catch {
      toast(t("toast.error"), "danger");
    } finally {
      setAnalyzing(false);
    }
  };

  const newRequest = () => {
    setForm(EMPTY_FORM);
    setImage(null);
    setActiveSample(null);
    setResult(null);
    setHint(false);
  };

  const sampleChat = activeSample ? SAMPLE_PAYOUTS[activeSample]?.chat : undefined;

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-col gap-2">
        <Badge tone="warn" dot className="w-fit">
          Flow B
        </Badge>
        <h1 className="font-display text-2xl font-bold tracking-tight text-frost lg:text-3xl">
          {t("guard.title")}
        </h1>
        <p className="max-w-3xl text-sm text-mist">{t("guard.subtitle")}</p>
      </header>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
        {/* ------------------------------ left: form ------------------------------ */}
        <div className="flex flex-col gap-6">
          <Panel
            title={t("guard.formTitle")}
            subtitle={t("guard.subtitle")}
            icon={<Send className="size-4" />}
            action={
              <Button variant="ghost" size="sm" icon={<WandSparkles className="size-4" />} onClick={newRequest}>
                {t("guard.newRequest")}
              </Button>
            }
          >
            <div className="flex flex-col gap-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label={t("common.amount")}>
                  <div className="relative">
                    <Coins className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-faint" />
                    <Input
                      type="number"
                      inputMode="numeric"
                      min={0}
                      placeholder="0"
                      value={form.amount}
                      onChange={(e) => set("amount", e.target.value)}
                      className="pl-9 tnum"
                    />
                  </div>
                  {Number(form.amount) > 0 && (
                    <span className="text-xs text-brand-300">{formatVND(Number(form.amount), { lang })}</span>
                  )}
                </Field>

                <Field label={t("guard.bank")}>
                  <div className="relative">
                    <Landmark className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-faint" />
                    <Input
                      placeholder="MB Bank"
                      value={form.bank}
                      onChange={(e) => set("bank", e.target.value)}
                      className="pl-9"
                    />
                  </div>
                </Field>

                <Field label={t("guard.recipientName")}>
                  <div className="relative">
                    <UserRoundCheck className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-faint" />
                    <Input
                      placeholder={lang === "vi" ? "Nguyễn Văn A" : "Alex Morgan"}
                      value={form.recipientName}
                      onChange={(e) => set("recipientName", e.target.value)}
                      className="pl-9"
                    />
                  </div>
                </Field>

                <Field label={t("guard.recipientAccount")}>
                  <div className="relative">
                    <Hash className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-faint" />
                    <Input
                      placeholder="9704…"
                      value={form.recipientAccount}
                      onChange={(e) => set("recipientAccount", e.target.value)}
                      className="pl-9 tnum"
                    />
                  </div>
                </Field>
              </div>

              <Field label={t("guard.reason")}>
                <Textarea
                  placeholder={t("guard.reasonPlaceholder")}
                  value={form.reason}
                  onChange={(e) => set("reason", e.target.value)}
                  className="min-h-20"
                />
              </Field>

              <div className="flex flex-col gap-3 rounded-2xl border border-line/70 bg-ink-900/40 p-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <span className="text-xs font-semibold uppercase tracking-wider text-faint">
                    {t("guard.evidenceKind")}
                  </span>
                  <Segmented<EvidenceKind>
                    size="sm"
                    value={form.evidenceKind}
                    onChange={(v) => set("evidenceKind", v)}
                    options={[
                      {
                        value: "text",
                        label: t("guard.kindText"),
                        icon: <MessageSquareText className="size-3.5" />,
                      },
                      { value: "link", label: t("guard.kindLink"), icon: <Link2 className="size-3.5" /> },
                      {
                        value: "image",
                        label: t("guard.kindImage"),
                        icon: <ImagePlus className="size-3.5" />,
                      },
                    ]}
                  />
                </div>

                {form.evidenceKind === "text" && (
                  <Textarea
                    placeholder={t("guard.evidenceTextPlaceholder")}
                    value={form.evidenceText}
                    onChange={(e) => set("evidenceText", e.target.value)}
                  />
                )}

                {form.evidenceKind === "link" && (
                  <div className="flex flex-col gap-3">
                    <div className="relative">
                      <Link2 className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-faint" />
                      <Input
                        placeholder="https://…"
                        value={form.evidenceUrl}
                        onChange={(e) => set("evidenceUrl", e.target.value)}
                        className="pl-9"
                      />
                    </div>
                    <Textarea
                      placeholder={t("guard.evidenceTextPlaceholder")}
                      value={form.evidenceText}
                      onChange={(e) => set("evidenceText", e.target.value)}
                      className="min-h-20"
                    />
                  </div>
                )}

                {form.evidenceKind === "image" && (
                  <div className="flex flex-col gap-3">
                    <input
                      ref={fileRef}
                      type="file"
                      accept="image/*"
                      hidden
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) onFile(f);
                      }}
                    />
                    {image ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={`data:${image.mime};base64,${image.base64}`}
                        alt={image.name}
                        className="max-h-56 w-full rounded-xl border border-line object-contain"
                      />
                    ) : (
                      <button
                        type="button"
                        onClick={() => fileRef.current?.click()}
                        className="ring-focus flex flex-col items-center gap-2 rounded-xl border border-dashed border-line bg-ink-900/50 px-4 py-8 text-mist transition-colors hover:border-brand-500/40 hover:text-frost"
                      >
                        <ImagePlus className="size-6" />
                        <span className="text-sm font-medium">{t("guard.uploadShot")}</span>
                      </button>
                    )}
                    <Textarea
                      placeholder={t("guard.evidenceTextPlaceholder")}
                      value={form.evidenceText}
                      onChange={(e) => set("evidenceText", e.target.value)}
                      className="min-h-16"
                    />
                  </div>
                )}
              </div>

              {sampleChat && sampleChat.length > 0 && (
                <div className="flex flex-col gap-2 rounded-2xl border border-line/70 bg-ink-900/40 p-4">
                  <span className="text-xs font-semibold uppercase tracking-wider text-faint">
                    {t("guard.evidence")}
                  </span>
                  <div className="flex flex-col gap-2">
                    {sampleChat.map((m, i) => (
                      <div
                        key={i}
                        className={cn(
                          "flex max-w-[85%] flex-col gap-1 rounded-2xl border px-3 py-2 text-xs",
                          m.side === "them"
                            ? "self-start border-line/70 bg-ink-850 text-mist"
                            : "self-end border-brand-500/25 bg-brand-500/10 text-frost",
                        )}
                      >
                        <span className="flex items-center justify-between gap-4 text-[10px] font-semibold uppercase tracking-wide text-faint">
                          <span>{localizedMemberName(m.name, lang)}</span>
                          <span>{m.time}</span>
                        </span>
                        <span className="leading-relaxed">{m.text}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {hint && (
                <p className="flex items-center gap-2 rounded-xl border border-warn/30 bg-warn/10 px-3 py-2 text-xs text-warn">
                  <CircleExclamationPoint className="size-4 shrink-0" />
                  {t("guard.requiredHint")}
                </p>
              )}

              <Button
                size="lg"
                block
                loading={analyzing}
                icon={<Radar className="size-4" />}
                onClick={submit}
                disabled={analyzing}
              >
                {analyzing ? t("guard.evaluating") : t("guard.submit")}
              </Button>
            </div>
          </Panel>

          <Panel
            title={t("guard.samplesTitle")}
            subtitle={t("guard.samplesHint")}
            icon={<ClipboardCheck className="size-4" />}
          >
            <div className="grid gap-3 sm:grid-cols-2">
              {Object.values(SAMPLE_PAYOUTS).map((s) => {
                const active = activeSample === s.id;
                const scam = s.outcome === "scam";
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => applySample(s)}
                    className={cn(
                      "ring-focus flex flex-col gap-2 rounded-xl border p-3 text-left transition-all duration-200",
                      active
                        ? "border-brand-500/50 bg-brand-500/10"
                        : "border-line/70 bg-ink-900/50 hover:border-ink-600",
                    )}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="grid size-7 place-items-center rounded-lg border border-line bg-ink-800">
                        {scam ? (
                          <Siren className="size-3.5 text-danger" />
                        ) : (
                          <ShieldCheck className="size-3.5 text-safe" />
                        )}
                      </span>
                      <Badge tone={scam ? "danger" : "safe"}>
                        {scam ? "Risk" : "Legit"}
                      </Badge>
                    </div>
                    <span className="text-xs font-semibold leading-snug text-frost">
                      {lang === "vi" ? s.labelVi : s.labelEn}
                    </span>
                    <span className="text-[11px] text-mist tnum">{formatVND(s.amount, { compact: true, lang })}</span>
                  </button>
                );
              })}
            </div>
          </Panel>
        </div>

        {/* ------------------------------ right: result ------------------------------ */}
        <div className="flex flex-col gap-6">
          {result ? (
            <GuardResult
              analysis={result.analysis}
              payout={result.payout}
              lang={lang}
              onReset={newRequest}
            />
          ) : (
            <Panel title={t("guard.resultTitle")} icon={<Radar className="size-4" />} className="min-h-96">
              <div className="flex h-full flex-col items-center justify-center gap-4 py-10 text-center">
                <span className="grid size-14 place-items-center rounded-2xl border border-line bg-ink-850 text-faint">
                  {analyzing ? (
                    <LoaderCircle className="size-6 animate-spin text-brand-300" />
                  ) : (
                    <Layers className="size-6" />
                  )}
                </span>
                <p className="max-w-xs text-sm text-mist">
                  {analyzing ? t("guard.evaluating") : t("guard.samplesHint")}
                </p>
                <div className="flex flex-wrap justify-center gap-2">
                  <Badge tone="warn" dot>
                    {t("guard.layerBehavior")}
                  </Badge>
                  <Badge tone="danger" dot>
                    {t("guard.layerContext")}
                  </Badge>
                  <Badge tone="brand" dot>
                    {t("guard.layerDecision")}
                  </Badge>
                </div>
              </div>
            </Panel>
          )}
        </div>
      </div>
    </div>
  );
}

/* ==================================================================
   Result — gauge, decision, 3-layer explainability
   ================================================================== */

function GuardResult({
  analysis,
  payout,
  lang,
  onReset,
}: {
  analysis: RiskAnalysis;
  payout: PayoutRequest;
  lang: "vi" | "en";
  onReset: () => void;
}) {
  const { t, state, currentMemberId, applyState, toast } = useApp();
  const router = useRouter();
  const member = state?.members.find((m) => m.id === payout.memberId);

  /* luôn đọc bản mới nhất trong store để phản ánh thao tác huỷ / bổ sung */
  const live = state?.payouts.find((p) => p.id === payout.id) ?? payout;
  const a = live.analysis ?? analysis;
  const approved = isReleasedStatus(live.status);
  const tone = riskTone[a.level];

  const isOwner = live.memberId === currentMemberId;
  const used = live.supplements?.length ?? 0;
  const left = Math.max(0, MAX_EVIDENCE_SUPPLEMENTS - used);
  const canSupplement = isOwner && live.status === "FROZEN" && left > 0;
  const canAct = isOwner && (live.status === "FROZEN" || live.status === "APPROVED_BY_GUARDIAN");

  const [supplement, setSupplement] = React.useState("");
  const [busy, setBusy] = React.useState<"cancel" | "supplement" | null>(null);

  const act = async (action: "cancel" | "supplement") => {
    setBusy(action);
    try {
      const res = await fetch("/api/payout-action", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          lang,
          payoutId: live.id,
          memberId: currentMemberId,
          action,
          text: action === "supplement" ? supplement.trim() : undefined,
        }),
      });
      const json = (await res.json()) as { error?: string; state?: AppState };
      if (json.state) applyState(json.state);
      if (!res.ok) {
        toast(t("toast.error"), "danger");
        return;
      }
      if (action === "cancel") {
        toast(t("toast.payoutCancelled"), "info");
      } else {
        setSupplement("");
        toast(t("toast.evidenceAdded"), "brand");
      }
    } catch {
      toast(t("toast.error"), "danger");
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <Panel
        title={t("guard.resultTitle")}
        icon={<Gauge className="size-4" />}
        action={
          <Button variant="ghost" size="sm" icon={<WandSparkles className="size-4" />} onClick={onReset}>
            {t("guard.newRequest")}
          </Button>
        }
      >
        <div className="flex flex-col items-center gap-4">
          <RiskGauge score={a.score} level={a.level} label={t("guard.riskScore")} />

          {approved ? (
            <Badge tone="safe" dot>
              {t("guard.approved")}
            </Badge>
          ) : live.status === "APPROVED_BY_GUARDIAN" ? (
            <span className="stamp text-sm text-brand-300">
              <Clock className="size-4" />
              {t("cosign.waitingCooldown")}
            </span>
          ) : live.status === "FROZEN" ? (
            <span className="stamp text-sm text-danger">
              <Snowflake className="size-4" />
              {t("guard.frozen")}
            </span>
          ) : (
            <Badge tone="neutral" dot>
              {t(`status.${live.status}` as DictKey)}
            </Badge>
          )}

          <p
            className={cn(
              "flex items-start gap-2 rounded-xl border px-3 py-2.5 text-sm leading-relaxed",
              approved ? "border-safe/30 bg-safe/10 text-safe" : "border-danger/30 bg-danger/10 text-danger",
            )}
          >
            {approved ? (
              <CircleCheck className="mt-0.5 size-4 shrink-0" />
            ) : (
              <Snowflake className="mt-0.5 size-4 shrink-0" />
            )}
            <span>{approved ? t("guard.approvedNotice") : t("guard.frozenNotice")}</span>
          </p>

          <p className="text-center text-sm leading-relaxed text-mist">{a.summary}</p>

          {a.audit.degraded && (
            <p className="flex items-center gap-2 rounded-xl border border-warn/30 bg-warn/10 px-3 py-2 text-xs text-warn">
              <ShieldAlert className="size-4 shrink-0" />
              {t("guard.degraded")}
            </p>
          )}

          <div className="flex w-full flex-wrap items-center justify-between gap-2 rounded-xl border border-line/70 bg-ink-900/40 px-3 py-2.5">
            <span className="flex items-center gap-2 text-xs text-mist">
              <Avatar
                name={localizedMemberName(member?.name, lang)}
                initials={member?.initials}
                accent={member?.accent}
                size={26}
              />
              {localizedMemberName(member?.name, lang) ?? "—"}
            </span>
            <span className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-faint">
              <WandSparkles className="size-3.5" />
              {t("guard.engine")}: {a.engine === "gemini" ? "Gemini" : "Heuristic"}
            </span>
          </div>

          {live.status === "FROZEN" && (
            <Button
              block
              variant="warn"
              icon={<ArrowRight className="size-4" />}
              onClick={() => router.push("/cosign")}
            >
              {t("guard.goCosign")}
            </Button>
          )}
        </div>
      </Panel>

      {/* Lớp 0 · kịch bản · chiến thuật */}
      <DeviceAndScript analysis={a} />

      {/* red flags */}
      <Panel
        title={t("guard.redFlags")}
        icon={<Siren className="size-4" />}
        action={<Badge tone={a.redFlags.length ? "danger" : "safe"}>{a.redFlags.length}</Badge>}
      >
        {a.redFlags.length ? (
          <ul className="flex flex-col gap-2">
            {a.redFlags.map((flag, i) => (
              <RedFlagRow key={i} flag={flag} />
            ))}
          </ul>
        ) : (
          <p className="flex items-center gap-2 text-sm text-safe">
            <ShieldCheck className="size-4" />
            {t("guard.noRedFlags")}
          </p>
        )}
      </Panel>

      {/* three layers */}
      <div className="flex flex-col gap-4">
        {a.checks.map((check) => (
          <LayerCard key={check.key} check={check} />
        ))}
      </div>

      {/* luật định mức R1–R8 */}
      <Panel title={t("guard.rules")} icon={<ListChecks className="size-4" />}>
        <ul className="flex flex-col divide-y divide-line/60">
          {a.rules.map((r) => (
            <li key={r.code} className="flex items-center gap-3 py-2">
              <span
                className={cn(
                  "grid size-6 shrink-0 place-items-center rounded-md border font-mono text-[10px] font-bold",
                  r.hit ? "border-danger/40 bg-danger/10 text-danger" : "border-line bg-ink-850 text-faint",
                )}
              >
                {r.code}
              </span>
              <span className={cn("flex-1 text-xs", r.hit ? "text-frost" : "text-mist")}>
                {t(`rule.${r.code}` as DictKey)}
                {r.evidence && <span className="ml-1 text-faint">— {r.evidence}</span>}
              </span>
              <span
                className={cn(
                  "shrink-0 font-mono text-xs font-semibold tnum",
                  r.hit ? "text-danger" : "text-faint",
                )}
              >
                +{r.points}
              </span>
            </li>
          ))}
        </ul>
      </Panel>

      {/* recommendation */}
      <Panel title={t("guard.recommendation")} icon={<ShieldCheck className="size-4" />}>
        <div className="flex flex-col gap-3">
          <p className={cn("rounded-xl border px-3 py-2.5 text-sm leading-relaxed", tone.border, tone.bg, tone.text)}>
            {a.recommendation}
          </p>
          <div className="grid gap-2 sm:grid-cols-2">
            <div className="rounded-xl border border-line/70 bg-ink-900/40 px-3 py-2.5">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-faint">
                {t("cosign.requester")}
              </p>
              <p className="mt-1 text-xs leading-relaxed text-mist">{a.summaryRequester}</p>
            </div>
            <div className="rounded-xl border border-line/70 bg-ink-900/40 px-3 py-2.5">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-faint">
                {t("member.guardian")}
              </p>
              <p className="mt-1 text-xs leading-relaxed text-mist">{a.summaryGuardian}</p>
            </div>
          </div>
        </div>
      </Panel>

      {/* kiểm toán */}
      <Panel title={t("guard.audit")} icon={<ScrollText className="size-4" />}>
        <dl className="grid gap-2 text-xs sm:grid-cols-2">
          <AuditRow label={t("guard.auditModel")} value={a.audit.model} />
          <AuditRow label={t("guard.auditPrompt")} value={a.audit.promptVersion} />
          <AuditRow label={t("guard.auditLatency")} value={`${a.audit.latencyMs} ms`} />
          <AuditRow
            label={t("guard.auditDropped")}
            value={`${a.audit.quoteGuard.dropped} / ${a.audit.quoteGuard.checked}`}
          />
        </dl>
      </Panel>

      {/* evidence */}
      <Panel title={t("guard.evidence")} icon={<ScrollText className="size-4" />}>
        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-mist">
            <span className="flex items-center gap-1.5">
              <Badge tone="neutral">{live.evidenceKind}</Badge>
            </span>
            <span className={cn("font-semibold uppercase tracking-wide", statusToneFor(live.status).text)}>
              {t(`status.${live.status}` as DictKey)}
            </span>
          </div>
          <dl className="grid gap-2 text-xs">
            <div className="flex items-center justify-between gap-4">
              <dt className="text-faint">{t("guard.recipientName")}</dt>
              <dd className="font-medium text-frost">{live.recipientName}</dd>
            </div>
            <div className="flex items-center justify-between gap-4">
              <dt className="text-faint">{t("guard.recipientAccount")}</dt>
              <dd className="flex items-center gap-1.5 font-medium text-frost tnum">
                <Wallet className="size-3.5 text-faint" />
                {maskAccount(live.recipientAccount)}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-4">
              <dt className="text-faint">{t("guard.bank")}</dt>
              <dd className="font-medium text-frost">{live.bank || "—"}</dd>
            </div>
            <div className="flex items-center justify-between gap-4">
              <dt className="text-faint">{t("common.amount")}</dt>
              <dd className="font-semibold text-frost tnum">{formatVND(live.amount, { lang })}</dd>
            </div>
          </dl>
          {live.evidenceText && (
            <p className="rounded-xl border border-line/70 bg-ink-900/40 px-3 py-2.5 text-xs leading-relaxed text-mist">
              {live.evidenceText}
            </p>
          )}
          {live.evidenceUrl && (
            <a
              href={live.evidenceUrl}
              target="_blank"
              rel="noreferrer"
              className="flex items-center gap-2 break-all rounded-xl border border-line/70 bg-ink-900/40 px-3 py-2.5 text-xs text-info hover:border-info/40"
            >
              <ExternalLink className="size-3.5 shrink-0" />
              {live.evidenceUrl}
            </a>
          )}
          {live.supplements && live.supplements.length > 0 && (
            <div className="flex flex-col gap-2 rounded-xl border border-brand-500/25 bg-brand-500/5 px-3 py-2.5">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-brand-300">
                {t("guard.addEvidence")}
              </p>
              {live.supplements.map((s, i) => (
                <p key={i} className="text-xs leading-relaxed text-mist">
                  <span className="text-faint">{formatDateTime(s.at, lang)} · </span>
                  {s.text}
                </p>
              ))}
            </div>
          )}
        </div>
      </Panel>

      {/* thao tác của người tạo lệnh */}
      {canAct && (
        <Panel title={t("guard.addEvidence")} icon={<Fingerprint className="size-4" />} bodyClassName="px-5 py-4">
          <div className="flex flex-col gap-4">
            <div className="flex flex-col gap-1.5">
              <span className="text-xs font-semibold uppercase tracking-wider text-faint">
                {t("guard.supplementsLeft", { n: left })}
              </span>
              <Textarea
                placeholder={t("guard.supplementPlaceholder")}
                value={supplement}
                onChange={(e) => setSupplement(e.target.value)}
                className="min-h-16"
                disabled={!canSupplement}
              />
              {!canSupplement && live.status === "FROZEN" && (
                <span className="text-[11px] text-warn">{t("guard.supplementLimit")}</span>
              )}
            </div>
            <div className="flex flex-col gap-3 sm:flex-row">
              <Button
                variant="outline"
                size="lg"
                block
                disabled={busy !== null}
                loading={busy === "cancel"}
                icon={<CircleX className="size-4" />}
                onClick={() => act("cancel")}
              >
                {t("guard.cancelPayout")}
              </Button>
              <Button
                size="lg"
                block
                disabled={!canSupplement || busy !== null || !supplement.trim()}
                loading={busy === "supplement"}
                icon={<Fingerprint className="size-4" />}
                onClick={() => act("supplement")}
              >
                {t("guard.addEvidence")}
              </Button>
            </div>
          </div>
        </Panel>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */

function DeviceAndScript({ analysis }: { analysis: RiskAnalysis }) {
  const { t } = useApp();
  return (
    <Panel title={t("guard.layer0")} icon={<Cpu className="size-4" />}>
      <div className="flex flex-col gap-4">
        <div className="grid gap-2 sm:grid-cols-2">
          {analysis.deviceSignals.map((d) => (
            <div
              key={d.code}
              className={cn(
                "flex items-center justify-between gap-2 rounded-xl border px-3 py-2",
                d.active ? "border-danger/30 bg-danger/10" : "border-line/70 bg-ink-900/40",
              )}
            >
              <span className="flex items-center gap-2 text-xs">
                {d.active ? (
                  <ShieldAlert className="size-3.5 text-danger" />
                ) : (
                  <ShieldCheck className="size-3.5 text-safe" />
                )}
                <span className={d.active ? "text-frost" : "text-mist"}>
                  {d.code} · {t(`device.${d.code}` as DictKey)}
                </span>
              </span>
              <span
                className={cn(
                  "font-mono text-xs font-semibold tnum",
                  d.active ? "text-danger" : "text-faint",
                )}
              >
                {d.active ? `+${d.points}` : "—"}
              </span>
            </div>
          ))}
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          <div className="rounded-xl border border-line/70 bg-ink-900/40 px-3 py-2.5">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-faint">
              {t("guard.scamType")}
            </p>
            <p className="mt-1 text-sm font-medium text-frost">
              {t(`scamType.${analysis.scamType}` as DictKey)}
            </p>
          </div>
          <div className="rounded-xl border border-line/70 bg-ink-900/40 px-3 py-2.5">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-faint">
              {t("guard.confidence")}
            </p>
            <p className="mt-1 text-sm font-medium text-frost">
              {t(`confidence.${analysis.confidence}` as DictKey)}
            </p>
          </div>
          <div className="rounded-xl border border-line/70 bg-ink-900/40 px-3 py-2.5">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-faint">
              {t("guard.tactics")}
            </p>
            <div className="mt-1 flex flex-wrap gap-1">
              {analysis.tactics.length ? (
                analysis.tactics.map((x) => (
                  <span
                    key={x}
                    className="inline-flex items-center gap-1 rounded-full border border-violet/30 bg-violet/12 px-2 py-0.5 text-[10px] font-semibold text-violet"
                  >
                    <Tag className="size-2.5" />
                    {t(`tactic.${x}` as DictKey)}
                  </span>
                ))
              ) : (
                <span className="text-xs text-mist">—</span>
              )}
            </div>
          </div>
        </div>
      </div>
    </Panel>
  );
}

function RedFlagRow({ flag }: { flag: RedFlag }) {
  const { t } = useApp();
  return (
    <li className="flex flex-col gap-1.5 rounded-xl border border-danger/25 bg-danger/8 px-3 py-2 text-xs leading-relaxed text-frost">
      <span className="flex items-start gap-2">
        <Ban className="mt-0.5 size-3.5 shrink-0 text-danger" />
        <span className="flex flex-wrap items-center gap-1.5">
          <Badge tone="danger">{flag.code}</Badge>
          <span>{flag.why}</span>
        </span>
      </span>
      {flag.quote && (
        <span className="ml-5 border-l-2 border-danger/30 pl-2 italic text-mist">
          <span className="mr-1 not-italic font-semibold uppercase tracking-wide text-faint">
            {t("guard.quote")}:
          </span>
          “{flag.quote}”
        </span>
      )}
    </li>
  );
}

function AuditRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-xl border border-line/70 bg-ink-900/40 px-3 py-2">
      <dt className="text-faint">{label}</dt>
      <dd className="truncate font-mono text-xs text-frost tnum">{value}</dd>
    </div>
  );
}

function LayerCard({ check }: { check: RiskCheck }) {
  const { t } = useApp();
  const meta = LAYER_META[check.key];
  const tone = riskTone[check.status];
  return (
    <Panel
      title={t(meta.key)}
      icon={meta.icon}
      action={
        <span className={cn("flex items-center gap-2 text-xs font-semibold tnum", tone.text)}>
          <span className={cn("size-2 rounded-full", tone.dot)} />
          {Math.round(check.score)}
        </span>
      }
      bodyClassName="px-5 py-4"
    >
      <div className="mb-3">
        <Progress value={check.score} tone={check.status === "safe" ? "safe" : check.status === "suspicious" ? "warn" : "danger"} />
      </div>
      <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-faint">
        {t("guard.findings")}
      </p>
      <ul className="flex flex-col gap-1.5">
        {check.findings.map((f, i) => (
          <li key={i} className="flex items-start gap-2 text-xs leading-relaxed text-mist">
            <CircleCheck className={cn("mt-0.5 size-3.5 shrink-0", tone.text)} />
            <span>{f}</span>
          </li>
        ))}
      </ul>
    </Panel>
  );
}
