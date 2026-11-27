"use client";

import * as React from "react";
import {
  ArrowRight,
  Ban,
  CheckCheck,
  CircleCheck,
  CircleExclamationPoint,
  CircleX,
  Clock,
  Coins,
  Crosshair,
  ExternalLink,
  Gauge,
  Hash,
  Landmark,
  ListChecks,
  MessageSquareText,
  RotateCcw,
  Scale,
  ShieldCheck,
  ShieldX,
  Siren,
  Snowflake,
  UserRoundCheck,
  Wallet,
} from "lucide-react";
import { useApp } from "@/components/providers";
import { evaluatePayoutHeuristic } from "@/lib/ai/heuristics";
import { localizedMemberName } from "@/lib/i18n";
import {
  Avatar,
  Badge,
  Button,
  EmptyState,
  Panel,
  Progress,
  RiskGauge,
  Skeleton,
  Textarea,
} from "@/components/ui";
import { cn } from "@/lib/utils";
import {
  formatVND,
  maskAccount,
  payoutLevel,
  relativeTime,
  riskTone,
  statusTone,
} from "@/lib/format";
import type { AppState, PayoutRequest, RiskCheck } from "@/lib/types";
import type { DictKey } from "@/lib/i18n";

const LAYER_META: Record<RiskCheck["key"], { key: DictKey; icon: React.ReactNode }> = {
  behavior: { key: "guard.layerBehavior", icon: <Scale className="size-4" /> },
  context: { key: "guard.layerContext", icon: <MessageSquareText className="size-4" /> },
  decision: { key: "guard.layerDecision", icon: <Crosshair className="size-4" /> },
};

const ERROR_KEYS: Record<string, DictKey> = {
  NOT_GUARDIAN: "cosign.notGuardian",
  SELF_COSIGN: "cosign.selfCosign",
  ALREADY_RESOLVED: "cosign.alreadyResolved",
};

export default function CoSignPage() {
  const { state, t, lang, currentMemberId, currentMember, applyState, toast, loading } = useApp();

  const queue = React.useMemo(
    () => (state?.payouts ?? []).filter((p) => p.status === "FROZEN"),
    [state],
  );
  const history = React.useMemo(
    () =>
      (state?.payouts ?? [])
        .filter((p) => p.status !== "FROZEN")
        .sort((a, b) => +new Date(b.createdAt) - +new Date(a.createdAt)),
    [state],
  );

  const [selectedId, setSelectedId] = React.useState<string | null>(null);
  const [note, setNote] = React.useState("");
  const [busy, setBusy] = React.useState<"approve" | "reject" | null>(null);

  /* keep a valid selection as the queue changes */
  React.useEffect(() => {
    if (!queue.length) {
      if (selectedId) setSelectedId(null);
      return;
    }
    if (!selectedId || !queue.some((p) => p.id === selectedId)) {
      setSelectedId(queue[0].id);
    }
  }, [queue, selectedId]);

  const selected = queue.find((p) => p.id === selectedId) ?? null;
  const selfRequest = selected ? selected.memberId === currentMemberId : false;
  const canCoSign = Boolean(currentMember?.isGuardian) && !selfRequest;

  const decide = async (decision: "approve" | "reject") => {
    if (!selected) return;
    setBusy(decision);
    try {
      const res = await fetch("/api/cosign", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          lang,
          payoutId: selected.id,
          memberId: currentMemberId,
          decision,
          note: note.trim() || undefined,
        }),
      });
      const json = (await res.json()) as { error?: string; state?: AppState };
      if (json.state) applyState(json.state);
      if (!res.ok) {
        const key = ERROR_KEYS[json.error ?? ""] ?? "toast.error";
        toast(t(key), json.error === "ALREADY_RESOLVED" ? "warn" : "danger");
        return;
      }
      setNote("");
      if (decision === "approve") {
        toast(t("toast.payoutReleased"), "safe");
      } else {
        toast(t("toast.payoutRejected"), "info");
      }
    } catch {
      toast(t("toast.error"), "danger");
    } finally {
      setBusy(null);
    }
  };

  if (!state && loading) {
    return (
      <div className="flex flex-col gap-6">
        <Skeleton className="h-24 w-full" />
        <div className="grid gap-6 lg:grid-cols-[minmax(0,340px)_minmax(0,1fr)]">
          <Skeleton className="h-80" />
          <Skeleton className="h-80" />
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-col gap-2">
        <Badge tone="violet" dot className="w-fit">
          Flow C
        </Badge>
        <h1 className="font-display text-2xl font-bold tracking-tight text-frost lg:text-3xl">
          {t("cosign.title")}
        </h1>
        <p className="max-w-3xl text-sm text-mist">{t("cosign.subtitle")}</p>
      </header>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,360px)_minmax(0,1fr)]">
        {/* ------------------------------ queue ------------------------------ */}
        <Panel
          title={t("cosign.queue")}
          icon={<Snowflake className="size-4" />}
          action={<Badge tone={queue.length ? "warn" : "safe"}>{queue.length}</Badge>}
          bodyClassName="px-3 py-3"
          className="self-start"
        >
          {queue.length ? (
            <ul className="flex flex-col gap-2">
              {queue.map((p) => {
                const active = p.id === selectedId;
                const level = payoutLevel(p);
                const tone = riskTone[level];
                return (
                  <li key={p.id}>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedId(p.id);
                        setNote("");
                      }}
                      className={cn(
                        "ring-focus w-full rounded-xl border p-3 text-left transition-all duration-200",
                        active
                          ? "border-brand-500/50 bg-brand-500/10"
                          : "border-line/70 bg-ink-900/40 hover:border-ink-600",
                      )}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-display text-sm font-bold text-frost tnum">
                          {formatVND(p.amount, { compact: true, lang })}
                        </span>
                        <span className={cn("flex items-center gap-1.5 text-[11px] font-semibold", tone.text)}>
                          <span className={cn("size-2 rounded-full", tone.dot)} />
                          {Math.round(p.analysis?.score ?? 0)}
                        </span>
                      </div>
                      <p className="mt-1 truncate text-xs font-medium text-mist">{p.recipientName}</p>
                      <p className="mt-0.5 flex items-center gap-1 text-[11px] text-faint">
                        <Clock className="size-3" />
                        {relativeTime(p.createdAt, lang)}
                      </p>
                    </button>
                  </li>
                );
              })}
            </ul>
          ) : (
            <EmptyState
              icon={<ShieldCheck className="size-5" />}
              title={t("cosign.queueEmpty")}
              hint={t("dash.pendingEmpty")}
            />
          )}
        </Panel>

        {/* ------------------------------ detail ------------------------------ */}
        <div className="flex flex-col gap-6">
          {selected ? (
            <CoSignDetail
              payout={selected}
              note={note}
              onNote={setNote}
              busy={busy}
              canCoSign={canCoSign}
              selfRequest={selfRequest}
              onDecide={decide}
            />
          ) : (
            <Panel className="min-h-72">
              <EmptyState
                icon={<ListChecks className="size-5" />}
                title={t("cosign.queueEmpty")}
                hint={t("cosign.selectHint")}
              />
            </Panel>
          )}
        </div>
      </div>

      {/* ------------------------------ history ------------------------------ */}
      <Panel title={t("cosign.history")} icon={<RotateCcw className="size-4" />}>
        {history.length ? (
          <ul className="flex flex-col divide-y divide-line/60">
            {history.map((p) => {
              const level = payoutLevel(p);
              const tone = riskTone[level];
              const cosign = p.cosigns[p.cosigns.length - 1];
              const rejected = p.status === "REJECTED";
              return (
                <li key={p.id} className="flex flex-wrap items-center gap-3 py-3">
                  <span
                    className={cn(
                      "grid size-9 shrink-0 place-items-center rounded-xl border",
                      statusTone[p.status].border,
                      statusTone[p.status].bg,
                      statusTone[p.status].text,
                    )}
                  >
                    {rejected ? <ShieldX className="size-4" /> : <ShieldCheck className="size-4" />}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="flex items-center gap-2 truncate text-sm font-medium text-frost">
                      {p.recipientName}
                      <Badge tone={rejected ? "danger" : "safe"}>{p.status}</Badge>
                    </p>
                    <p className="mt-0.5 flex items-center gap-1.5 text-xs text-faint">
                      <span className={cn("size-1.5 rounded-full", tone.dot)} />
                      {cosign
                        ? `${rejected ? t("cosign.rejectedBy") : t("cosign.approvedBy")} · ${relativeTime(cosign.at, lang)}`
                        : relativeTime(p.createdAt, lang)}
                    </p>
                  </div>
                  <span className="font-display text-sm font-semibold text-frost tnum">
                    {formatVND(p.amount, { compact: true, lang })}
                  </span>
                </li>
              );
            })}
          </ul>
        ) : (
          <EmptyState icon={<RotateCcw className="size-5" />} title={t("cosign.historyEmpty")} />
        )}
      </Panel>
    </div>
  );
}

/* ==================================================================
   Detail — evidence + AI summary + co-sign actions
   ================================================================== */

function CoSignDetail({
  payout,
  note,
  onNote,
  busy,
  canCoSign,
  selfRequest,
  onDecide,
}: {
  payout: PayoutRequest;
  note: string;
  onNote: (v: string) => void;
  busy: "approve" | "reject" | null;
  canCoSign: boolean;
  selfRequest: boolean;
  onDecide: (d: "approve" | "reject") => void;
}) {
  const { t, lang, state, currentMemberId } = useApp();
  const members = state?.members ?? [];
  const requester = members.find((m) => m.id === payout.memberId);
  const analysis = payout.analysis;
  const localizedAnalysis = React.useMemo(() => {
    if (!analysis || analysis.engine !== "heuristic" || !state) return analysis;
    return evaluatePayoutHeuristic(
      {
        lang,
        memberId: payout.memberId,
        amount: payout.amount,
        recipientName: payout.recipientName,
        recipientAccount: payout.recipientAccount,
        bank: payout.bank,
        reason: payout.reason,
        evidenceKind: payout.evidenceKind,
        evidenceText: payout.evidenceText,
        evidenceUrl: payout.evidenceUrl,
      },
      state,
    );
  }, [analysis, lang, payout, state]);
  const level = payoutLevel(payout);
  const tone = riskTone[level];

  return (
    <div className="flex flex-col gap-6">
      <Panel
        title={t("cosign.requestAmount")}
        icon={<Coins className="size-4" />}
        action={
          <span className="stamp text-[11px] text-warn">
            <Snowflake className="size-3.5" />
            {t("guard.frozen")}
          </span>
        }
      >
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className={cn("font-display text-3xl font-extrabold tracking-tight tnum", tone.text)}>
              {formatVND(payout.amount, { lang })}
            </p>
            <p className="mt-1 flex items-center gap-1.5 text-xs text-mist">
              <Clock className="size-3.5" />
              {relativeTime(payout.createdAt, lang)}
            </p>
          </div>
          {localizedAnalysis && (
            <div className="flex items-center gap-4">
              <RiskGauge score={localizedAnalysis.score} level={localizedAnalysis.level} size={112} label={t("guard.riskScore")} />
            </div>
          )}
        </div>

        <div className="mt-5 grid gap-3 sm:grid-cols-2">
          <InfoRow icon={<UserRoundCheck className="size-4" />} label={t("cosign.requester")}>
            <span className="flex items-center gap-2">
              <Avatar
                name={localizedMemberName(requester?.name, lang)}
                initials={requester?.initials}
                accent={requester?.accent}
                size={24}
              />
              {localizedMemberName(requester?.name, lang) ?? "—"}
            </span>
          </InfoRow>
          <InfoRow icon={<Landmark className="size-4" />} label={t("cosign.recipient")}>
            {payout.recipientName}
          </InfoRow>
          <InfoRow icon={<Wallet className="size-4" />} label={t("guard.recipientAccount")}>
            <span className="tnum">{maskAccount(payout.recipientAccount)}</span>
          </InfoRow>
          <InfoRow icon={<Hash className="size-4" />} label={t("guard.bank")}>
            {payout.bank || "—"}
          </InfoRow>
        </div>

        <div className="mt-3 rounded-xl border border-line/70 bg-ink-900/40 px-3 py-2.5">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-faint">{t("guard.reason")}</p>
          <p className="mt-1 text-sm leading-relaxed text-frost">{payout.reason}</p>
        </div>
      </Panel>

      {/* AI risk summary */}
      {localizedAnalysis && (
        <Panel title={t("cosign.summary")} icon={<Siren className="size-4" />}>
          <div className="flex flex-col gap-4">
            <p className={cn("rounded-xl border px-3 py-2.5 text-sm leading-relaxed", tone.border, tone.bg, tone.text)}>
              {localizedAnalysis.summary}
            </p>

            {localizedAnalysis.redFlags.length > 0 && (
              <div className="flex flex-col gap-2">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-faint">
                  {t("guard.redFlags")}
                </p>
                <ul className="flex flex-col gap-1.5">
                  {localizedAnalysis.redFlags.map((f, i) => (
                    <li
                      key={i}
                      className="flex items-start gap-2 rounded-xl border border-danger/25 bg-danger/8 px-3 py-2 text-xs leading-relaxed text-frost"
                    >
                      <Ban className="mt-0.5 size-3.5 shrink-0 text-danger" />
                      <span>{f}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <div className="flex flex-col gap-3">
              {localizedAnalysis.checks.map((check) => (
                <div key={check.key} className="rounded-xl border border-line/70 bg-ink-900/40 p-3">
                  <div className="flex items-center justify-between gap-3">
                    <span className="flex items-center gap-2 text-xs font-semibold text-frost">
                      <span className={cn("grid size-6 place-items-center rounded-lg border border-line", riskTone[check.status].text)}>
                        {LAYER_META[check.key].icon}
                      </span>
                      {t(LAYER_META[check.key].key)}
                    </span>
                    <span className={cn("text-xs font-semibold tnum", riskTone[check.status].text)}>
                      {Math.round(check.score)}
                    </span>
                  </div>
                  <div className="mt-2">
                    <Progress
                      value={check.score}
                      tone={check.status === "safe" ? "safe" : check.status === "suspicious" ? "warn" : "danger"}
                    />
                  </div>
                  {check.findings.length > 0 && (
                    <ul className="mt-2 flex flex-col gap-1">
                      {check.findings.map((f, i) => (
                        <li key={i} className="flex items-start gap-2 text-[11px] leading-relaxed text-mist">
                          <CircleCheck className={cn("mt-0.5 size-3 shrink-0", riskTone[check.status].text)} />
                          <span>{f}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              ))}
            </div>

            {localizedAnalysis.recommendation && (
              <div className="rounded-xl border border-line/70 bg-ink-900/40 px-3 py-2.5">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-faint">
                  {t("guard.recommendation")}
                </p>
                <p className="mt-1 text-sm leading-relaxed text-mist">{localizedAnalysis.recommendation}</p>
              </div>
            )}
          </div>
        </Panel>
      )}

      {/* evidence */}
      <Panel title={t("guard.evidence")} icon={<MessageSquareText className="size-4" />}>
        <div className="flex flex-col gap-3">
          <div className="flex items-center gap-2">
            <Badge tone="neutral">{payout.evidenceKind}</Badge>
            {localizedAnalysis && (
              <Badge tone="violet">
                <Gauge className="size-3" />
                {localizedAnalysis.engine === "gemini" ? "Gemini" : "Heuristic"}
              </Badge>
            )}
          </div>
          {payout.evidenceText && (
            <p className="rounded-xl border border-line/70 bg-ink-900/40 px-3 py-2.5 text-xs leading-relaxed text-mist">
              {payout.evidenceText}
            </p>
          )}
          {payout.evidenceUrl && (
            <a
              href={payout.evidenceUrl}
              target="_blank"
              rel="noreferrer"
              className="flex items-center gap-2 break-all rounded-xl border border-line/70 bg-ink-900/40 px-3 py-2.5 text-xs text-info hover:border-info/40"
            >
              <ExternalLink className="size-3.5 shrink-0" />
              {payout.evidenceUrl}
            </a>
          )}
        </div>
      </Panel>

      {/* actions */}
      <Panel title={t("cosign.approve")} icon={<CheckCheck className="size-4" />} bodyClassName="px-5 py-4">
        <div className="flex flex-col gap-4">
          {!canCoSign && (
            <p
              className={cn(
                "flex items-center gap-2 rounded-xl border px-3 py-2.5 text-xs",
                selfRequest ? "border-warn/30 bg-warn/10 text-warn" : "border-danger/30 bg-danger/10 text-danger",
              )}
            >
              <CircleExclamationPoint className="size-4 shrink-0" />
              {selfRequest ? t("cosign.selfCosign") : t("cosign.notGuardian")}
            </p>
          )}

          <div className="flex flex-col gap-1.5">
            <span className="text-xs font-semibold uppercase tracking-wider text-faint">
              {t("cosign.rejectNote")}
            </span>
            <Textarea
              placeholder={t("cosign.rejectNotePlaceholder")}
              value={note}
              onChange={(e) => onNote(e.target.value)}
              className="min-h-16"
            />
          </div>

          <div className="flex flex-col gap-3 sm:flex-row">
            <Button
              variant="danger"
              size="lg"
              block
              disabled={!canCoSign || busy !== null}
              loading={busy === "reject"}
              icon={<CircleX className="size-4" />}
              onClick={() => onDecide("reject")}
            >
              {busy === "reject" ? t("cosign.processing") : t("cosign.reject")}
            </Button>
            <Button
              size="lg"
              block
              disabled={!canCoSign || busy !== null}
              loading={busy === "approve"}
              icon={busy === "approve" ? undefined : <ShieldCheck className="size-4" />}
              onClick={() => onDecide("approve")}
            >
              {busy === "approve" ? t("cosign.processing") : t("cosign.approve")}
            </Button>
          </div>

          <p className="flex items-center gap-1.5 text-[11px] text-faint">
            <ArrowRight className="size-3" />
            {currentMemberId}
          </p>
        </div>
      </Panel>
    </div>
  );
}

function InfoRow({
  icon,
  label,
  children,
}: {
  icon: React.ReactNode;
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-xl border border-line/70 bg-ink-900/40 px-3 py-2">
      <span className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-faint">
        <span className="text-mist">{icon}</span>
        {label}
      </span>
      <span className="truncate text-sm font-medium text-frost">{children}</span>
    </div>
  );
}
