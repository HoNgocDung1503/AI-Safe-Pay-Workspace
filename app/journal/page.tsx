"use client";

import * as React from "react";
import Link from "next/link";
import {
  Ban,
  ChevronDown,
  Clock,
  Coins,
  Fingerprint,
  Gauge,
  Landmark,
  ScrollText,
  ShieldCheck,
  ShieldX,
  Snowflake,
  UserRoundCheck,
  Wallet,
} from "lucide-react";
import { useApp } from "@/components/providers";
import {
  Badge,
  EmptyState,
  Panel,
  Segmented,
  Skeleton,
  Stat,
} from "@/components/ui";
import { localizedMemberName } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import {
  formatDateTime,
  formatVND,
  isReleasedStatus,
  maskAccount,
  payoutLevel,
  riskTone,
  statusToneFor,
} from "@/lib/format";
import type { PayoutRequest, PayoutStatus, RiskLevel } from "@/lib/types";
import type { DictKey } from "@/lib/i18n";

type LevelFilter = "all" | RiskLevel;

const LEVEL_META: Record<RiskLevel, { key: DictKey; dot: string }> = {
  safe: { key: "dash.riskSafe", dot: "bg-safe" },
  suspicious: { key: "dash.riskSuspicious", dot: "bg-warn" },
  danger: { key: "dash.riskDanger", dot: "bg-danger" },
};

const BLOCKED: PayoutStatus[] = ["REJECTED", "CANCELLED", "EXPIRED"];

function statusIcon(status: PayoutStatus): React.ReactNode {
  switch (status) {
    case "FROZEN":
      return <Snowflake className="size-4" />;
    case "APPROVED_BY_GUARDIAN":
      return <Fingerprint className="size-4" />;
    case "REJECTED":
    case "CANCELLED":
    case "EXPIRED":
      return <ShieldX className="size-4" />;
    default:
      return <ShieldCheck className="size-4" />;
  }
}

export default function JournalPage() {
  const { state, t, lang, loading } = useApp();
  const [filter, setFilter] = React.useState<LevelFilter>("all");
  const [openId, setOpenId] = React.useState<string | null>(null);

  if (!state && loading) {
    return (
      <div className="flex flex-col gap-6">
        <Skeleton className="h-24 w-full" />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-24" />
          ))}
        </div>
        <Skeleton className="h-96 w-full" />
      </div>
    );
  }

  const payouts = [...(state?.payouts ?? [])].sort(
    (a, b) => +new Date(b.createdAt) - +new Date(a.createdAt),
  );

  const frozenCount = payouts.filter((p) => p.status === "FROZEN").length;
  const releasedCount = payouts.filter((p) => isReleasedStatus(p.status)).length;
  const blockedCount = payouts.filter((p) => BLOCKED.includes(p.status)).length;

  const visible = filter === "all" ? payouts : payouts.filter((p) => payoutLevel(p) === filter);

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-2">
          <Badge tone="violet" dot className="w-fit">
            Audit
          </Badge>
          <h1 className="font-display text-2xl font-bold tracking-tight text-frost lg:text-3xl">
            {t("journal.title")}
          </h1>
          <p className="max-w-3xl text-sm text-mist">{t("journal.subtitle")}</p>
        </div>
        <Badge tone="neutral">
          {payouts.length} {t("journal.count")}
        </Badge>
      </header>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat
          label={t("journal.total")}
          value={payouts.length}
          tone="brand"
          icon={<ScrollText className="size-4" />}
        />
        <Stat
          label={t("journal.frozenStat")}
          value={frozenCount}
          tone="warn"
          icon={<Snowflake className="size-4" />}
        />
        <Stat
          label={t("journal.releasedStat")}
          value={releasedCount}
          tone="safe"
          icon={<ShieldCheck className="size-4" />}
        />
        <Stat
          label={t("journal.blockedStat")}
          value={blockedCount}
          tone="danger"
          icon={<ShieldX className="size-4" />}
        />
      </div>

      <Panel
        title={t("journal.title")}
        icon={<ScrollText className="size-4" />}
        action={
          <Segmented<LevelFilter>
            size="sm"
            value={filter}
            onChange={setFilter}
            options={[
              { value: "all", label: t("journal.allLevels") },
              { value: "safe", label: t("dash.riskSafe") },
              { value: "suspicious", label: t("dash.riskSuspicious") },
              { value: "danger", label: t("dash.riskDanger") },
            ]}
          />
        }
        bodyClassName="px-3 py-3"
      >
        {visible.length ? (
          <ul className="flex flex-col gap-2">
            {visible.map((p) => (
              <JournalRow
                key={p.id}
                payout={p}
                open={openId === p.id}
                onToggle={() => setOpenId((cur) => (cur === p.id ? null : p.id))}
                lang={lang}
              />
            ))}
          </ul>
        ) : (
          <EmptyState icon={<ScrollText className="size-5" />} title={t("journal.empty")} />
        )}
      </Panel>
    </div>
  );
}

function JournalRow({
  payout,
  open,
  onToggle,
  lang,
}: {
  payout: PayoutRequest;
  open: boolean;
  onToggle: () => void;
  lang: "vi" | "en";
}) {
  const { t, state } = useApp();
  const members = state?.members ?? [];
  const requester = members.find((m) => m.id === payout.memberId);

  const level = payoutLevel(payout);
  const rTone = riskTone[level];
  const sTone = statusToneFor(payout.status);
  const analysis = payout.analysis;
  const supplements = payout.supplements ?? [];

  return (
    <li className={cn("rounded-xl border transition-colors", open ? "border-brand-500/40 bg-ink-900/60" : "border-line/70 bg-ink-900/40")}>
      <button
        type="button"
        onClick={onToggle}
        className="ring-focus flex w-full items-center gap-3 rounded-xl p-3 text-left"
      >
        <span
          className={cn(
            "grid size-9 shrink-0 place-items-center rounded-xl border",
            sTone.border,
            sTone.bg,
            sTone.text,
          )}
        >
          {statusIcon(payout.status)}
        </span>

        <div className="min-w-0 flex-1">
          <p className="flex flex-wrap items-center gap-2 truncate text-sm font-semibold text-frost">
            {payout.recipientName}
            <span className={cn("flex items-center gap-1 text-[11px] font-semibold", rTone.text)}>
              <span className={cn("size-1.5 rounded-full", LEVEL_META[level].dot)} />
              {t(LEVEL_META[level].key)}
            </span>
            <Badge tone={payout.status === "FROZEN" ? "warn" : payout.status === "APPROVED_BY_GUARDIAN" ? "brand" : BLOCKED.includes(payout.status) ? "danger" : "safe"}>
              {t(`status.${payout.status}` as DictKey)}
            </Badge>
          </p>
          <p className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-faint">
            <span className="flex items-center gap-1">
              <UserRoundCheck className="size-3" />
              {localizedMemberName(requester?.name, lang) ?? "—"}
            </span>
            <span className="flex items-center gap-1">
              <Clock className="size-3" />
              {formatDateTime(payout.createdAt, lang)}
            </span>
            {analysis && (
              <span className="flex items-center gap-1">
                <Gauge className="size-3" />
                {analysis.engine === "gemini" ? "Gemini" : "Heuristic"}
              </span>
            )}
          </p>
        </div>

        <span className={cn("font-display text-sm font-bold tnum", rTone.text)}>
          {formatVND(payout.amount, { compact: true, lang })}
        </span>
        <ChevronDown className={cn("size-4 shrink-0 text-faint transition-transform", open && "rotate-180")} />
      </button>

      {open && (
        <div className="flex flex-col gap-4 border-t border-line/60 px-3 py-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <DetailRow icon={<Coins className="size-4" />} label={t("cosign.requestAmount")}>
              <span className="tnum">{formatVND(payout.amount, { lang })}</span>
            </DetailRow>
            <DetailRow icon={<Wallet className="size-4" />} label={t("guard.recipientAccount")}>
              <span className="tnum">{maskAccount(payout.recipientAccount)}</span>
            </DetailRow>
            <DetailRow icon={<Landmark className="size-4" />} label={t("guard.bank")}>
              {payout.bank || "—"}
            </DetailRow>
            <DetailRow icon={<Gauge className="size-4" />} label={t("guard.riskScore")}>
              {analysis ? `${Math.round(analysis.score)} / 100` : "—"}
            </DetailRow>
          </div>

          <div className="rounded-xl border border-line/70 bg-ink-900/40 px-3 py-2.5">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-faint">{t("guard.reason")}</p>
            <p className="mt-1 text-sm leading-relaxed text-frost">{payout.reason}</p>
          </div>

          {analysis?.audit.degraded && (
            <p className="flex items-center gap-2 rounded-xl border border-warn/30 bg-warn/10 px-3 py-2.5 text-xs text-warn">
              <Ban className="size-4 shrink-0" />
              {t("journal.degraded")}
            </p>
          )}

          {analysis && (
            <div className="flex flex-wrap items-center gap-2 text-[11px]">
              <Badge tone="neutral">
                <Gauge className="size-3" />
                {t("journal.engine")}: {analysis.audit.model}
              </Badge>
              <Badge tone="neutral">prompt {analysis.audit.promptVersion}</Badge>
              <Badge tone="neutral">{analysis.audit.latencyMs} ms</Badge>
              {analysis.redFlags.length > 0 && (
                <Badge tone="danger">
                  {analysis.redFlags.length} {t("journal.redFlagsCount")}
                </Badge>
              )}
              {supplements.length > 0 && (
                <Badge tone="info">
                  {supplements.length} {t("journal.supplements")}
                </Badge>
              )}
            </div>
          )}

          {analysis && analysis.redFlags.length > 0 && (
            <ul className="flex flex-col gap-1.5">
              {analysis.redFlags.map((f, i) => (
                <li
                  key={i}
                  className="flex flex-col gap-1 rounded-xl border border-danger/25 bg-danger/8 px-3 py-2 text-xs leading-relaxed text-frost"
                >
                  <span className="flex items-start gap-2">
                    <Ban className="mt-0.5 size-3.5 shrink-0 text-danger" />
                    <span className="font-semibold">{f.code}</span>
                  </span>
                  {f.quote && (
                    <span className="ml-5 border-l-2 border-danger/40 pl-2 italic text-faint">
                      &ldquo;{f.quote}&rdquo;
                    </span>
                  )}
                </li>
              ))}
            </ul>
          )}

          {payout.events.length > 0 && (
            <div className="flex flex-col gap-2">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-faint">
                {t("journal.events")}
              </p>
              <ol className="relative flex flex-col gap-3 pl-5">
                <span className="absolute bottom-1.5 left-[5px] top-1.5 w-px bg-line/70" aria-hidden />
                {payout.events.map((e, i) => {
                  const last = i === payout.events.length - 1;
                  return (
                    <li key={i} className="relative">
                      <span
                        className={cn(
                          "absolute -left-5 top-1 size-2.5 rounded-full border-2 border-ink-900",
                          last ? "border-brand-500 bg-brand-500" : "border-line bg-ink-800",
                        )}
                        aria-hidden
                      />
                      <p className="text-xs font-semibold text-frost">{t(`event.${e.type}` as DictKey)}</p>
                      <p className="text-[11px] text-faint">{formatDateTime(e.at, lang)}</p>
                      {e.note && <p className="mt-0.5 text-[11px] leading-relaxed text-mist">{e.note}</p>}
                    </li>
                  );
                })}
              </ol>
            </div>
          )}

          <Link
            href="/cosign"
            className="ring-focus w-fit text-xs font-semibold text-brand-300 hover:text-brand-200"
          >
            {t("guard.goCosign")} →
          </Link>
        </div>
      )}
    </li>
  );
}

function DetailRow({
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
