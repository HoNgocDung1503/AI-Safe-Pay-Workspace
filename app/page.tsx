"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import {
  Activity,
  ArrowDownLeft,
  ArrowRight,
  ArrowUpRight,
  CircleCheck,
  Gauge,
  LayoutDashboard,
  PiggyBank,
  Receipt,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  UserRoundCheck,
  Users,
  Vault,
} from "lucide-react";
import { useApp } from "@/components/providers";
import {
  Avatar,
  Badge,
  Button,
  EmptyState,
  Panel,
  Progress,
  Skeleton,
  Stat,
} from "@/components/ui";
import { CategoryIcon } from "@/components/category";
import {
  localizedCategoryName,
  localizedFundName,
  localizedMemberName,
} from "@/lib/i18n";
import { TRANSACTION_DESCRIPTIONS_EN } from "@/lib/data/seed";
import { cn } from "@/lib/utils";
import {
  budgetTone,
  compactVND,
  formatVND,
  payoutLevel,
  relativeTime,
  statusToneFor,
} from "@/lib/format";
import type { RiskLevel } from "@/lib/types";

const RISK_META: Record<
  RiskLevel,
  { key: "dash.riskSafe" | "dash.riskSuspicious" | "dash.riskDanger"; bar: string; text: string }
> = {
  safe: { key: "dash.riskSafe", bar: "bg-safe", text: "text-safe" },
  suspicious: { key: "dash.riskSuspicious", bar: "bg-warn", text: "text-warn" },
  danger: { key: "dash.riskDanger", bar: "bg-danger", text: "text-danger" },
};

export default function DashboardPage() {
  const { state, loading, t, lang, currentMemberId, setCurrentMemberId, reset, toast } =
    useApp();

  if (!state) {
    return (
      <div className="flex flex-col gap-6">
        <Skeleton className="h-24 w-full" />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-28" />
          ))}
        </div>
        <Skeleton className="h-80 w-full" />
      </div>
    );
  }

  const { fund, members, budgets, payouts, transactions } = state;

  const spentThisMonth = budgets.reduce((s, b) => s + b.spent, 0);
  const contributed = members.reduce((s, m) => s + m.contributed, 0);
  const frozen = payouts.filter((p) => p.status === "FROZEN");
  const health = Math.round((fund.balance / Math.max(fund.monthlyTarget, 1)) * 100);

  const riskCounts: Record<RiskLevel, number> = { safe: 0, suspicious: 0, danger: 0 };
  for (const p of payouts) riskCounts[payoutLevel(p)] += 1;
  const totalRisk = Math.max(payouts.length, 1);

  const feed = [...transactions].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
  );

  const onReset = async () => {
    await reset();
    toast(t("toast.reset"), "info");
  };

  return (
    <div className="flex flex-col gap-6">
      {/* ---------------- header ---------------- */}
      <header className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <div className="mb-2 flex items-center gap-2">
            <Badge tone="brand" dot>
              {localizedFundName(fund.id, fund.name, lang)}
            </Badge>
          </div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-frost lg:text-3xl">
            {t("dash.title")}
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-mist">{t("dash.subtitle")}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" size="md" icon={<RefreshCw className="size-4" />} onClick={onReset}>
            {t("common.reset")}
          </Button>
          <Link href="/guard">
            <Button size="md" icon={<ShieldCheck className="size-4" />}>
              {t("guard.formTitle")}
            </Button>
          </Link>
        </div>
      </header>

      {/* ---------------- stats ---------------- */}
      <div className="stagger grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat
          label={t("dash.balance")}
          value={formatVND(fund.balance, { lang })}
          hint={`${health}% ${t("dash.monthlyTarget").toLowerCase()}`}
          icon={<Vault className="size-4" />}
          tone="brand"
        />
        <Stat
          label={t("dash.releasedThisMonth")}
          value={formatVND(spentThisMonth, { lang })}
          hint={`${t("dash.monthlyTarget")}: ${compactVND(fund.monthlyTarget, lang)}`}
          icon={<TrendingUp className="size-4" />}
          tone="info"
        />
        <Stat
          label={t("dash.contributions")}
          value={formatVND(contributed, { lang })}
          hint={`${members.length} ${lang === "vi" ? "thành viên" : "members"}`}
          icon={<PiggyBank className="size-4" />}
          tone="safe"
        />
        <Stat
          label={t("dash.frozen")}
          value={String(frozen.length)}
          hint={frozen.length ? t("dash.pendingSubtitle") : t("dash.pendingEmpty")}
          icon={<ShieldCheck className="size-4" />}
          tone={frozen.length ? "warn" : "safe"}
        />
      </div>

      <div className="grid gap-5 lg:grid-cols-3">
        {/* ---------------- left column ---------------- */}
        <div className="flex flex-col gap-5 lg:col-span-2">
          <Panel
            title={t("dash.budgetTitle")}
            subtitle={t("dash.budgetSubtitle")}
            icon={<Gauge className="size-4" />}
            action={
              <Link href="/copilot">
                <Button variant="ghost" size="sm" icon={<Sparkles className="size-3.5" />}>
                  {t("dash.flowCopilotCta")}
                </Button>
              </Link>
            }
          >
            <div className="flex flex-col gap-5">
              {budgets.map((b) => {
                const tone = budgetTone(b.spent, b.planned);
                const pct = Math.round((b.spent / Math.max(b.planned, 1)) * 100);
                return (
                  <div key={b.id} className="flex flex-col gap-2">
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5">
                        <span className="grid size-8 place-items-center rounded-lg border border-line bg-ink-800/70 text-mist">
                          <CategoryIcon name={b.icon} className="size-4" />
                        </span>
                        <span className="text-sm font-semibold text-frost">
                          {localizedCategoryName(b.id, b.name, lang)}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 text-xs">
                        <span className="font-mono text-mist tnum">
                          {compactVND(b.spent, lang)}
                          <span className="text-faint"> / {compactVND(b.planned, lang)}</span>
                        </span>
                        <span
                          className={cn(
                            "font-mono font-semibold tnum",
                            tone === "danger" && "text-danger",
                            tone === "warn" && "text-warn",
                            tone === "safe" && "text-safe",
                          )}
                        >
                          {pct}%
                        </span>
                      </div>
                    </div>
                    <Progress value={b.spent} max={b.planned} tone={tone} />
                    {tone !== "safe" && (
                      <span
                        className={cn(
                          "text-[11px] font-medium",
                          tone === "danger" ? "text-danger" : "text-warn",
                        )}
                      >
                        {tone === "danger" ? t("dash.budgetOver") : t("dash.budgetNear")}
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          </Panel>

          <Panel
            title={t("dash.activityTitle")}
            subtitle={t("dash.activitySubtitle")}
            icon={<Activity className="size-4" />}
          >
            <ul className="flex flex-col">
              {feed.map((tx) => {
                const member = members.find((m) => m.id === tx.memberId);
                const inflow = tx.kind === "contribution";
                return (
                  <li
                    key={tx.id}
                    className="flex items-center gap-3 border-b border-line/60 py-3 last:border-0"
                  >
                    <span
                      className={cn(
                        "grid size-9 shrink-0 place-items-center rounded-xl border",
                        inflow
                          ? "border-safe/30 bg-safe/10 text-safe"
                          : "border-line bg-ink-800/70 text-mist",
                      )}
                    >
                      {inflow ? (
                        <ArrowDownLeft className="size-4" />
                      ) : (
                        <ArrowUpRight className="size-4" />
                      )}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm text-frost">
                        {lang === "en"
                          ? TRANSACTION_DESCRIPTIONS_EN[tx.id] ?? tx.description
                          : tx.description}
                      </p>
                      <p className="text-[11px] text-faint">
                        {localizedMemberName(member?.name, lang) ?? "—"} · {relativeTime(tx.createdAt, lang)}
                      </p>
                    </div>
                    <span
                      className={cn(
                        "shrink-0 font-mono text-sm font-semibold tnum",
                        inflow ? "text-safe" : "text-frost",
                      )}
                    >
                      {inflow ? "+" : "−"}
                      {compactVND(tx.amount, lang)}
                    </span>
                  </li>
                );
              })}
            </ul>
          </Panel>
        </div>

        {/* ---------------- right column ---------------- */}
        <div className="flex flex-col gap-5">
          <Panel
            title={t("dash.riskTitle")}
            subtitle={t("dash.riskSubtitle")}
            icon={<LayoutDashboard className="size-4" />}
          >
            <div className="flex h-3 w-full overflow-hidden rounded-full bg-ink-800">
              {(["safe", "suspicious", "danger"] as RiskLevel[]).map((lvl) =>
                riskCounts[lvl] ? (
                  <span
                    key={lvl}
                    className={cn("h-full", RISK_META[lvl].bar)}
                    style={{ width: `${(riskCounts[lvl] / totalRisk) * 100}%` }}
                  />
                ) : null,
              )}
            </div>
            <ul className="mt-4 flex flex-col gap-3">
              {(["safe", "suspicious", "danger"] as RiskLevel[]).map((lvl) => (
                <li key={lvl} className="flex items-center gap-3">
                  <span className={cn("size-2.5 rounded-full", RISK_META[lvl].bar)} />
                  <span className="flex-1 text-sm text-mist">{t(RISK_META[lvl].key)}</span>
                  <span className={cn("font-mono text-sm font-bold tnum", RISK_META[lvl].text)}>
                    {riskCounts[lvl]}
                  </span>
                  <span className="w-10 text-right font-mono text-xs text-faint tnum">
                    {Math.round((riskCounts[lvl] / totalRisk) * 100)}%
                  </span>
                </li>
              ))}
            </ul>
            <p className="mt-4 border-t border-line/60 pt-3 text-[11px] text-faint">
              {lang === "vi"
                ? "Mỗi lệnh chi đi qua Safe-Pay Guard đều được phân loại và lưu vết."
                : "Every payout that passes Safe-Pay Guard is classified and logged."}
            </p>
          </Panel>

          <Panel
            title={t("dash.pendingTitle")}
            subtitle={t("dash.pendingSubtitle")}
            icon={<ShieldCheck className="size-4" />}
            action={
              frozen.length ? (
                <Link href="/cosign">
                  <Button size="sm" variant="warn">
                    {t("dash.reviewNow")}
                  </Button>
                </Link>
              ) : undefined
            }
          >
            {frozen.length === 0 ? (
              <EmptyState
                icon={<CircleCheck className="size-6" />}
                title={t("dash.pendingEmpty")}
              />
            ) : (
              <ul className="flex flex-col gap-3">
                {frozen.slice(0, 3).map((p) => {
                  const requester = members.find((m) => m.id === p.memberId);
                  return (
                    <li key={p.id}>
                      <Link
                        href="/cosign"
                        className="ring-focus flex items-center gap-3 rounded-xl border border-warn/25 bg-warn/5 p-3 transition-colors hover:border-warn/50"
                      >
                        <span className="grid size-9 shrink-0 place-items-center rounded-xl border border-warn/30 bg-warn/10 text-warn">
                          <ShieldCheck className="size-4" />
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-semibold text-frost">
                            {formatVND(p.amount, { lang })} → {p.recipientName}
                          </p>
                          <p className="truncate text-[11px] text-mist">
                            {localizedMemberName(requester?.name, lang)} · {p.bank}
                          </p>
                        </div>
                        <ArrowRight className="size-4 shrink-0 text-warn" />
                      </Link>
                    </li>
                  );
                })}
              </ul>
            )}
          </Panel>

          <Panel
            title={t("dash.membersTitle")}
            icon={<Users className="size-4" />}
          >
            <ul className="flex flex-col gap-2">
              {members.map((m) => {
                const active = m.id === currentMemberId;
                return (
                  <li key={m.id}>
                    <button
                      type="button"
                      onClick={() => setCurrentMemberId(m.id)}
                      className={cn(
                        "ring-focus flex w-full items-center gap-3 rounded-xl border p-2.5 text-left transition-colors",
                        active
                          ? "border-brand-500/45 bg-brand-500/8"
                          : "border-line hover:border-ink-600 hover:bg-ink-800/50",
                      )}
                    >
                      <Avatar
                        initials={m.initials}
                        accent={m.accent}
                        name={localizedMemberName(m.name, lang)}
                        size={34}
                      />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold text-frost">
                          {localizedMemberName(m.name, lang)}
                        </p>
                        <p className="truncate text-[11px] text-faint">
                          {formatVND(m.contributed, { compact: true, lang })}
                        </p>
                      </div>
                      {m.isGuardian ? (
                        <Badge tone="brand">
                          <UserRoundCheck className="size-3" />
                          {lang === "vi" ? "Quản trị" : "Guardian"}
                        </Badge>
                      ) : (
                        <Badge tone="neutral">{lang === "vi" ? "Thành viên" : "Member"}</Badge>
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>
          </Panel>
        </div>
      </div>

      {/* ---------------- quick start ---------------- */}
      <section className="flex flex-col gap-4">
        <div>
          <h2 className="font-display text-lg font-bold tracking-tight text-frost">
            {t("dash.quickTitle")}
          </h2>
          <p className="text-sm text-mist">{t("dash.quickSubtitle")}</p>
        </div>
        <div className="stagger grid gap-4 md:grid-cols-3">
          <FlowCard
            href="/copilot"
            icon={<Sparkles className="size-5" />}
            tone="brand"
            title={t("copilot.title")}
            desc={t("dash.flowCopilotDesc")}
            cta={t("dash.flowCopilotCta")}
          />
          <FlowCard
            href="/guard"
            icon={<ShieldCheck className="size-5" />}
            tone="warn"
            title={t("guard.title")}
            desc={t("dash.flowGuardDesc")}
            cta={t("dash.flowGuardCta")}
          />
          <FlowCard
            href="/cosign"
            icon={<Users className="size-5" />}
            tone="violet"
            title={t("cosign.title")}
            desc={t("dash.flowCosignDesc")}
            cta={t("dash.flowCosignCta")}
            badge={frozen.length}
          />
        </div>
      </section>

      {/* ---------------- seed ledgers preview ---------------- */}
      <Panel
        title={t("guard.resultTitle")}
        subtitle={lang === "vi" ? "Các lệnh chi gần đây và kết luận của AI." : "Recent payouts and the AI verdict."}
        icon={<Receipt className="size-4" />}
      >
        <ul className="flex flex-col gap-2">
          {payouts.slice(0, 4).map((p) => {
            const tone = statusToneFor(p.status);
            const lvl = payoutLevel(p);
            return (
              <li
                key={p.id}
                className="flex flex-wrap items-center gap-3 rounded-xl border border-line bg-ink-900/50 p-3"
              >
                <span className={cn("size-2.5 shrink-0 rounded-full", RISK_META[lvl].bar)} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-frost">
                    {p.recipientName} · <span className="font-mono tnum">{formatVND(p.amount, { lang })}</span>
                  </p>
                  <p className="truncate text-[11px] text-faint">
                    {p.bank} · {relativeTime(p.createdAt, lang)}
                  </p>
                </div>
                {p.analysis && (
                  <span className="font-mono text-xs text-faint tnum">
                    {p.analysis.score}/100
                  </span>
                )}
                <span
                  className={cn(
                    "rounded-full border px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wide",
                    tone.text,
                    tone.bg,
                    tone.border,
                  )}
                >
                  {p.status}
                </span>
              </li>
            );
          })}
        </ul>
      </Panel>

      {loading && (
        <p className="text-center text-xs text-faint">{t("common.loading")}</p>
      )}
    </div>
  );
}

function FlowCard({
  href,
  icon,
  title,
  desc,
  cta,
  tone,
  badge,
}: {
  href: string;
  icon: ReactNode;
  title: string;
  desc: string;
  cta: string;
  tone: "brand" | "warn" | "violet";
  badge?: number;
}) {
  const tones = {
    brand: "border-brand-500/30 text-brand-300 bg-brand-500/8",
    warn: "border-warn/30 text-warn bg-warn/8",
    violet: "border-violet/30 text-violet bg-violet/8",
  };
  return (
    <Link
      href={href}
      className="panel group relative flex flex-col gap-4 p-5 transition-all duration-300 hover:border-brand-500/40 hover:shadow-[0_20px_50px_-30px] hover:shadow-brand-500/40"
    >
      <span className={cn("grid size-11 place-items-center rounded-xl border", tones[tone])}>
        {icon}
      </span>
      <div className="flex-1">
        <h3 className="flex items-center gap-2 font-display text-base font-bold tracking-tight text-frost">
          {title}
          {badge ? (
            <span className="grid size-[18px] place-items-center rounded-full bg-danger px-1 text-[10px] font-bold text-ink-950">
              {badge}
            </span>
          ) : null}
        </h3>
        <p className="mt-1.5 text-sm leading-relaxed text-mist">{desc}</p>
      </div>
      <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand-300">
        {cta}
        <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" />
      </span>
    </Link>
  );
}
