"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Check,
  ChevronDown,
  LayoutDashboard,
  ScrollText,
  ShieldCheck,
  Sparkles,
  Users,
  Vault,
  X,
  Zap,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useApp } from "@/components/providers";
import { localizedMemberName } from "@/lib/i18n";
import { Avatar, Segmented } from "@/components/ui";
import type { DictKey } from "@/lib/i18n";
import type { Lang } from "@/lib/types";

interface NavItem {
  href: string;
  key: DictKey;
  icon: React.ReactNode;
}

const NAV: NavItem[] = [
  { href: "/", key: "nav.dashboard", icon: <LayoutDashboard className="size-4" /> },
  { href: "/copilot", key: "nav.copilot", icon: <Sparkles className="size-4" /> },
  { href: "/guard", key: "nav.guard", icon: <ShieldCheck className="size-4" /> },
  { href: "/cosign", key: "nav.cosign", icon: <Users className="size-4" /> },
  { href: "/journal", key: "nav.journal", icon: <ScrollText className="size-4" /> },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const { t, state, lang, setLang, engine } = useApp();
  const pathname = usePathname();
  const frozen = state?.payouts.filter((p) => p.status === "FROZEN").length ?? 0;

  const isActive = (href: string) =>
    href === "/" ? pathname === "/" : pathname.startsWith(href);

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="sticky top-0 z-40 border-b border-line/70 bg-ink-950/85 backdrop-blur-xl">
        <div className="mx-auto w-full max-w-[1440px] px-4 lg:px-8">
          <div className="flex h-16 items-center gap-3">
            <Link href="/" className="ring-focus group flex items-center gap-3 rounded-xl">
              <span className="grid size-10 place-items-center rounded-xl border border-brand-500/40 bg-brand-500/12 text-brand-300 transition-colors group-hover:bg-brand-500/20">
                <Vault className="size-5" />
              </span>
              <span className="leading-tight">
                <span className="block font-display text-[15px] font-bold tracking-tight text-frost">
                  AI Safe-Pay
                  <span className="text-brand-400"> Workspace</span>
                </span>
                <span className="hidden text-[11px] text-mist sm:block">
                  {t("app.tagline")}
                </span>
              </span>
            </Link>

            <nav className="ml-4 hidden items-center gap-1 lg:flex">
              {NAV.map((item) => (
                <NavLink
                  key={item.href}
                  item={item}
                  active={isActive(item.href)}
                  label={t(item.key)}
                  badge={item.href === "/cosign" ? frozen : 0}
                />
              ))}
            </nav>

            <div className="ml-auto flex items-center gap-2">
              <EngineBadge on={Boolean(engine?.gemini)} label={t(engine?.gemini ? "shell.engineOn" : "shell.engineOff")} />
              <Segmented<Lang>
                size="sm"
                value={lang}
                onChange={setLang}
                className="hidden sm:inline-flex"
                options={[
                  { value: "vi", label: "VI" },
                  { value: "en", label: "EN" },
                ]}
              />
              <RoleSwitcher />
            </div>
          </div>

          {/* mobile nav */}
          <nav className="-mx-1 flex items-center gap-1 overflow-x-auto pb-2 lg:hidden">
            {NAV.map((item) => (
              <NavLink
                key={item.href}
                item={item}
                active={isActive(item.href)}
                label={t(item.key)}
                badge={item.href === "/cosign" ? frozen : 0}
                compact
              />
            ))}
            <div className="ml-auto pl-2 sm:hidden">
              <Segmented<Lang>
                size="sm"
                value={lang}
                onChange={setLang}
                options={[
                  { value: "vi", label: "VI" },
                  { value: "en", label: "EN" },
                ]}
              />
            </div>
          </nav>
        </div>
      </header>

      <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-6 lg:px-8 lg:py-8">
        {children}
      </main>

      <footer className="border-t border-line/70 px-4 py-5 lg:px-8">
        <div className="mx-auto flex w-full max-w-[1440px] flex-col gap-1 text-[11px] text-faint sm:flex-row sm:items-center sm:justify-between">
          <span>{t("app.name")} — MoMo TechDay</span>
          <span className="font-mono">
            AI Financial Copilot · Pre-Transfer Scam Guard · Human-in-the-Loop Co-Signing
          </span>
        </div>
      </footer>

      <Toasts />
    </div>
  );
}

/* ------------------------------------------------------------------ */

function NavLink({
  item,
  active,
  label,
  badge,
  compact,
}: {
  item: NavItem;
  active: boolean;
  label: string;
  badge?: number;
  compact?: boolean;
}) {
  return (
    <Link
      href={item.href}
      className={cn(
        "ring-focus relative inline-flex shrink-0 items-center gap-2 rounded-xl font-medium transition-all duration-200",
        compact ? "px-3 py-1.5 text-xs" : "px-3.5 py-2 text-sm",
        active
          ? "bg-brand-500/12 text-brand-300"
          : "text-mist hover:bg-ink-800/60 hover:text-frost",
      )}
    >
      {item.icon}
      {label}
      {badge ? (
        <span className="ml-0.5 grid size-[18px] min-w-[18px] place-items-center rounded-full bg-danger px-1 text-[10px] font-bold text-ink-950">
          {badge}
        </span>
      ) : null}
      {active && (
        <span className="absolute inset-x-3 -bottom-[9px] hidden h-[2px] rounded-full bg-brand-400 lg:block" />
      )}
    </Link>
  );
}

/* ------------------------------------------------------------------ */

function EngineBadge({ on, label }: { on: boolean; label: string }) {
  return (
    <span
      title={label}
      className={cn(
        "hidden items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold md:inline-flex",
        on
          ? "border-brand-500/30 bg-brand-500/10 text-brand-300"
          : "border-line bg-ink-900/70 text-mist",
      )}
    >
      <span className="relative flex size-1.5">
        {on && (
          <span className="absolute inline-flex size-full animate-ping rounded-full bg-brand-400 opacity-75" />
        )}
        <span className={cn("relative inline-flex size-1.5 rounded-full", on ? "bg-brand-400" : "bg-warn")} />
      </span>
      <Zap className="size-3" />
      <span className="hidden lg:inline">{label}</span>
    </span>
  );
}

/* ------------------------------------------------------------------ */

function RoleSwitcher() {
const { state, currentMemberId, currentMember, setCurrentMemberId, lang, t } = useApp();
  const [open, setOpen] = React.useState(false);
  const ref = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    if (!open) return;
    const onClick = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, [open]);

  if (!state || !currentMember) return null;

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className={cn(
          "ring-focus inline-flex items-center gap-2 rounded-xl border border-line bg-ink-900/70 py-1.5 pl-1.5 pr-2.5 transition-colors hover:border-ink-600",
          open && "border-brand-500/50",
        )}
      >
        <Avatar
          initials={currentMember.initials}
          accent={currentMember.accent}
          name={localizedMemberName(currentMember.name, lang)}
          size={28}
        />
        <span className="hidden text-left leading-tight sm:block">
          <span className="block text-[13px] font-semibold text-frost">
            {localizedMemberName(currentMember.name, lang)}
          </span>
          <span className="block text-[10px] uppercase tracking-wider text-faint">
            {t(currentMember.isGuardian ? "member.cosigner" : "member.member")}
          </span>
        </span>
        <ChevronDown className={cn("size-4 text-mist transition-transform", open && "rotate-180")} />
      </button>

      {open && (
        <div className="panel absolute right-0 top-[calc(100%+8px)] z-50 w-72 animate-[fade-up_0.2s_ease] p-2 shadow-[0_28px_60px_-26px_rgba(26,32,50,0.42),0_2px_6px_-2px_rgba(26,32,50,0.16)]">
          <p className="px-2 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-faint">
            {t("shell.roleLabel")}
          </p>
          <div className="flex flex-col gap-0.5">
            {state.members.map((m) => {
              const active = m.id === currentMemberId;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => {
                    setCurrentMemberId(m.id);
                    setOpen(false);
                  }}
                  className={cn(
                    "ring-focus flex items-center gap-3 rounded-xl px-2 py-2 text-left transition-colors",
                    active ? "bg-brand-500/10" : "hover:bg-ink-800/70",
                  )}
                >
                  <Avatar
                    initials={m.initials}
                    accent={m.accent}
                    name={localizedMemberName(m.name, lang)}
                    size={34}
                  />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold text-frost">
                      {localizedMemberName(m.name, lang)}
                    </span>
                    <span className="block truncate text-[11px] text-mist">
                      {t(m.isGuardian ? "member.guardian" : "member.member")}
                      {" · "}
                      {t(m.role === "child" ? "member.child" : m.role === "parent" ? "member.parent" : "member.member")}
                    </span>
                  </span>
                  {active && <Check className="size-4 shrink-0 text-brand-400" />}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */

function Toasts() {
  const { toasts, dismissToast } = useApp();
  if (!toasts.length) return null;
  const tones: Record<string, string> = {
    brand: "border-brand-500/40 bg-ink-900",
    safe: "border-safe/40 bg-ink-900",
    warn: "border-warn/40 bg-ink-900",
    danger: "border-danger/40 bg-ink-900",
    neutral: "border-line bg-ink-900",
    info: "border-info/40 bg-ink-900",
    violet: "border-violet/40 bg-ink-900",
  };
  return (
    <div className="pointer-events-none fixed bottom-5 right-5 z-[60] flex w-[min(92vw,360px)] flex-col gap-2">
      {toasts.map((toast) => (
        <div
          key={toast.id}
          className={cn(
            "pointer-events-auto flex items-start gap-3 rounded-xl border px-4 py-3 shadow-[0_26px_56px_-24px_rgba(26,32,50,0.4),0_2px_6px_-2px_rgba(26,32,50,0.14)] animate-[fade-up_0.25s_ease]",
            tones[toast.tone] ?? tones.neutral,
          )}
        >
          <span className={cn("mt-1 size-2 shrink-0 rounded-full", dotFor(toast.tone))} />
          <p className="flex-1 text-[13px] leading-relaxed text-frost">{toast.message}</p>
          <button
            type="button"
            onClick={() => dismissToast(toast.id)}
            className="ring-focus rounded-md p-0.5 text-faint transition-colors hover:text-frost"
            aria-label="dismiss"
          >
            <X className="size-3.5" />
          </button>
        </div>
      ))}
    </div>
  );
}

function dotFor(tone: string) {
  switch (tone) {
    case "safe":
      return "bg-safe";
    case "warn":
      return "bg-warn";
    case "danger":
      return "bg-danger";
    case "info":
      return "bg-info";
    case "violet":
      return "bg-violet";
    case "brand":
      return "bg-brand-400";
    default:
      return "bg-mist";
  }
}
