"use client";

import * as React from "react";
import { LoaderCircle } from "lucide-react";
import { cn } from "@/lib/utils";
import type { RiskLevel } from "@/lib/types";

/* ============================================================
   "Security Paper" UI kit — engraved-ink primitives on ivory stock.
   Mọi màu đi qua token trong globals.css để theme đảo được 1 chỗ.
   ============================================================ */

/* ----------------------------- Button ----------------------------- */

type ButtonVariant =
  | "primary"
  | "outline"
  | "ghost"
  | "subtle"
  | "danger"
  | "warn";

type ButtonSize = "sm" | "md" | "lg";

const buttonVariants: Record<ButtonVariant, string> = {
  primary:
    "bg-brand-500 text-ink-950 hover:bg-brand-600 border border-brand-400/40 shadow-[0_10px_30px_-12px] shadow-brand-500/60 font-semibold",
  outline:
    "bg-transparent text-frost border border-line hover:border-brand-500/50 hover:bg-brand-500/5",
  ghost: "bg-transparent text-mist hover:text-frost hover:bg-ink-800/70 border border-transparent",
  subtle: "bg-ink-800 text-frost border border-line hover:bg-ink-750",
  danger:
    "bg-danger/12 text-danger border border-danger/35 hover:bg-danger/20 font-semibold",
  warn: "bg-warn/12 text-warn border border-warn/35 hover:bg-warn/20 font-semibold",
};

const buttonSizes: Record<ButtonSize, string> = {
  sm: "h-8 px-3 text-xs gap-1.5 rounded-lg",
  md: "h-10 px-4 text-sm gap-2 rounded-xl",
  lg: "h-12 px-6 text-[15px] gap-2.5 rounded-xl",
};

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  icon?: React.ReactNode;
  block?: boolean;
}

export function Button({
  variant = "primary",
  size = "md",
  loading,
  icon,
  block,
  className,
  children,
  disabled,
  ...rest
}: ButtonProps) {
  return (
    <button
      {...rest}
      disabled={disabled || loading}
      className={cn(
        "ring-focus inline-flex select-none items-center justify-center whitespace-nowrap font-medium tracking-tight transition-all duration-200",
        "disabled:cursor-not-allowed disabled:opacity-45",
        buttonSizes[size],
        buttonVariants[variant],
        block && "w-full",
        className,
      )}
    >
      {loading ? (
        <LoaderCircle className="size-4 animate-spin" />
      ) : (
        icon
      )}
      {children}
    </button>
  );
}

/* ----------------------------- Badge ----------------------------- */

export type BadgeTone =
  | "neutral"
  | "brand"
  | "safe"
  | "warn"
  | "danger"
  | "info"
  | "violet";

const badgeTones: Record<BadgeTone, string> = {
  neutral: "bg-ink-800 text-mist border-line",
  brand: "bg-brand-500/12 text-brand-300 border-brand-500/30",
  safe: "bg-safe/12 text-safe border-safe/30",
  warn: "bg-warn/12 text-warn border-warn/30",
  danger: "bg-danger/12 text-danger border-danger/30",
  info: "bg-info/12 text-info border-info/30",
  violet: "bg-violet/12 text-violet border-violet/30",
};

export function Badge({
  tone = "neutral",
  className,
  children,
  dot,
}: {
  tone?: BadgeTone;
  className?: string;
  children: React.ReactNode;
  dot?: boolean;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wide",
        badgeTones[tone],
        className,
      )}
    >
      {dot && <span className="size-1.5 rounded-full bg-current" />}
      {children}
    </span>
  );
}

/* ----------------------------- Panel ----------------------------- */

export function Panel({
  title,
  subtitle,
  icon,
  action,
  children,
  className,
  bodyClassName,
}: {
  title?: React.ReactNode;
  subtitle?: React.ReactNode;
  icon?: React.ReactNode;
  action?: React.ReactNode;
  children?: React.ReactNode;
  className?: string;
  bodyClassName?: string;
}) {
  return (
    <section className={cn("panel flex flex-col overflow-hidden", className)}>
      {(title || action) && (
        <header className="flex items-start justify-between gap-4 border-b border-line/70 px-5 py-4">
          <div className="flex items-start gap-3">
            {icon && (
              <span className="mt-0.5 grid size-9 shrink-0 place-items-center rounded-xl border border-line bg-ink-800/80 text-brand-300">
                {icon}
              </span>
            )}
            <div>
              {title && (
                <h3 className="font-display text-[15px] font-semibold tracking-tight text-frost">
                  {title}
                </h3>
              )}
              {subtitle && (
                <p className="mt-0.5 text-xs leading-relaxed text-mist">{subtitle}</p>
              )}
            </div>
          </div>
          {action && <div className="shrink-0">{action}</div>}
        </header>
      )}
      <div className={cn("flex-1 px-5 py-4", bodyClassName)}>{children}</div>
    </section>
  );
}

/* --------------------------- Progress --------------------------- */

export function Progress({
  value,
  max = 100,
  tone = "brand",
  className,
  showTrack = true,
}: {
  value: number;
  max?: number;
  tone?: "brand" | "safe" | "warn" | "danger" | "info";
  className?: string;
  showTrack?: boolean;
}) {
  const pct = Math.max(0, Math.min(100, (value / Math.max(max, 1)) * 100));
  const tones: Record<string, string> = {
    brand: "bg-brand-500",
    safe: "bg-safe",
    warn: "bg-warn",
    danger: "bg-danger",
    info: "bg-info",
  };
  return (
    <div
      className={cn(
        "h-2 w-full overflow-hidden rounded-full",
        showTrack && "bg-ink-800",
        className,
      )}
      role="progressbar"
      aria-valuenow={Math.round(pct)}
      aria-valuemin={0}
      aria-valuemax={100}
    >
      <div
        className={cn("h-full rounded-full transition-[width] duration-700 ease-out", tones[tone])}
        style={{ width: `${pct}%` }}
      />
    </div>
  );
}

/* ----------------------------- Stat ----------------------------- */

export function Stat({
  label,
  value,
  hint,
  icon,
  tone = "neutral",
  className,
}: {
  label: string;
  value: React.ReactNode;
  hint?: React.ReactNode;
  icon?: React.ReactNode;
  tone?: BadgeTone;
  className?: string;
}) {
  const iconTones: Record<string, string> = {
    neutral: "text-mist",
    brand: "text-brand-300",
    safe: "text-safe",
    warn: "text-warn",
    danger: "text-danger",
    info: "text-info",
    violet: "text-violet",
  };
  return (
    <div className={cn("panel-flat flex flex-col gap-2 p-4", className)}>
      <div className="flex items-center justify-between">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-faint">
          {label}
        </span>
        {icon && <span className={cn(iconTones[tone])}>{icon}</span>}
      </div>
      <div className="font-display text-2xl font-bold tracking-tight text-frost tnum">
        {value}
      </div>
      {hint && <div className="text-xs text-mist">{hint}</div>}
    </div>
  );
}

/* --------------------------- Form fields --------------------------- */

export function Field({
  label,
  hint,
  children,
  className,
}: {
  label: string;
  hint?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <label className={cn("flex flex-col gap-1.5", className)}>
      <span className="text-xs font-semibold uppercase tracking-wider text-faint">
        {label}
      </span>
      {children}
      {hint && <span className="text-xs text-mist">{hint}</span>}
    </label>
  );
}

const controlBase =
  "ring-focus w-full rounded-xl border border-line bg-ink-900/80 px-3.5 py-2.5 text-sm text-frost placeholder:text-faint transition-colors hover:border-ink-600 focus:border-brand-500/60 focus:bg-ink-900";

export const Input = React.forwardRef<
  HTMLInputElement,
  React.InputHTMLAttributes<HTMLInputElement>
>(function Input({ className, ...rest }, ref) {
  return <input ref={ref} {...rest} className={cn(controlBase, className)} />;
});

export const Textarea = React.forwardRef<
  HTMLTextAreaElement,
  React.TextareaHTMLAttributes<HTMLTextAreaElement>
>(function Textarea({ className, ...rest }, ref) {
  return (
    <textarea
      ref={ref}
      {...rest}
      className={cn(controlBase, "min-h-24 resize-y leading-relaxed", className)}
    />
  );
});

export const Select = React.forwardRef<
  HTMLSelectElement,
  React.SelectHTMLAttributes<HTMLSelectElement>
>(function Select({ className, children, ...rest }, ref) {
  return (
    <select
      ref={ref}
      {...rest}
      className={cn(controlBase, "cursor-pointer appearance-none pr-9", className)}
    >
      {children}
    </select>
  );
});

/* ----------------------------- Avatar ----------------------------- */

export function Avatar({
  name,
  initials,
  accent,
  size = 36,
  className,
}: {
  name?: string;
  initials?: string;
  accent?: string;
  size?: number;
  className?: string;
}) {
  const label = initials ?? (name ? name.slice(0, 2).toUpperCase() : "?");
  return (
    <span
      title={name}
      style={{
        width: size,
        height: size,
        // accent là màu sáng (vàng/hồng/lục/tím) → chỉ dùng làm sắc độ nền+viền,
        // còn chữ pha về mực đậm để giữ tương phản trên nền giấy.
        ...(accent
          ? {
              background: `color-mix(in oklab, ${accent} 20%, #fffefb)`,
              borderColor: `color-mix(in oklab, ${accent} 46%, var(--color-line))`,
              color: `color-mix(in oklab, ${accent} 34%, #121a30)`,
            }
          : null),
      }}
      className={cn(
        "grid shrink-0 place-items-center rounded-full border border-line bg-ink-850 font-display text-xs font-bold",
        className,
      )}
    >
      {label}
    </span>
  );
}

/* --------------------------- Segmented --------------------------- */

export function Segmented<T extends string>({
  value,
  onChange,
  options,
  className,
  size = "md",
}: {
  value: T;
  onChange: (v: T) => void;
  options: { value: T; label: string; icon?: React.ReactNode }[];
  className?: string;
  size?: "sm" | "md";
}) {
  return (
    <div
      className={cn(
        "inline-flex items-center gap-1 rounded-xl border border-line bg-ink-900/70 p-1",
        className,
      )}
    >
      {options.map((o) => {
        const active = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            onClick={() => onChange(o.value)}
            className={cn(
              "ring-focus inline-flex items-center gap-1.5 rounded-lg font-medium transition-all duration-200",
              size === "sm" ? "px-2.5 py-1 text-xs" : "px-3.5 py-1.5 text-sm",
              active
                ? "bg-brand-500/15 text-brand-300 shadow-[inset_0_0_0_1px] shadow-brand-500/30"
                : "text-mist hover:text-frost",
            )}
          >
            {o.icon}
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

/* --------------------------- Risk gauge --------------------------- */

const gaugeColor: Record<RiskLevel, string> = {
  safe: "var(--color-safe)",
  suspicious: "var(--color-warn)",
  danger: "var(--color-danger)",
};

export function RiskGauge({
  score,
  level,
  size = 148,
  label,
}: {
  score: number;
  level: RiskLevel;
  size?: number;
  label?: React.ReactNode;
}) {
  const stroke = 10;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const pct = Math.max(0, Math.min(100, score));
  const dash = (pct / 100) * c;
  return (
    <div className="relative grid place-items-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="var(--color-ink-800)"
          strokeWidth={stroke}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={gaugeColor[level]}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={`${dash} ${c}`}
          className="transition-[stroke-dasharray] duration-1000 ease-out"
        />
      </svg>
      <div className="absolute inset-0 grid place-items-center">
        <div className="text-center">
          <div
            className="font-display text-4xl font-extrabold tracking-tight tnum"
            style={{ color: gaugeColor[level] }}
          >
            {Math.round(score)}
          </div>
          {label && (
            <div className="mt-0.5 text-[10px] font-semibold uppercase tracking-widest text-faint">
              {label}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export function RiskDot({ level }: { level: RiskLevel }) {
  return (
    <span
      className={cn(
        "inline-block size-2 rounded-full",
        level === "safe" && "bg-safe",
        level === "suspicious" && "bg-warn",
        level === "danger" && "bg-danger",
      )}
    />
  );
}

/* --------------------------- Misc --------------------------- */

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn("skeleton rounded-xl", className)} />;
}

export function Chip({
  active,
  onClick,
  children,
  icon,
  tone = "neutral",
  className,
}: {
  active?: boolean;
  onClick?: () => void;
  children: React.ReactNode;
  icon?: React.ReactNode;
  tone?: BadgeTone;
  className?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "ring-focus inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-all duration-200",
        active
          ? "border-brand-500/50 bg-brand-500/12 text-brand-200"
          : "border-line bg-ink-900/60 text-mist hover:border-ink-600 hover:text-frost",
        tone === "danger" && !active && "hover:border-danger/40 hover:text-danger",
        className,
      )}
    >
      {icon}
      {children}
    </button>
  );
}

export function EmptyState({
  icon,
  title,
  hint,
  action,
}: {
  icon?: React.ReactNode;
  title: string;
  hint?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 py-10 text-center">
      {icon && (
        <span className="grid size-12 place-items-center rounded-2xl border border-line bg-ink-850 text-faint">
          {icon}
        </span>
      )}
      <div>
        <p className="text-sm font-semibold text-frost">{title}</p>
        {hint && <p className="mt-1 text-xs text-mist">{hint}</p>}
      </div>
      {action}
    </div>
  );
}

export function IconTile({
  tone = "neutral",
  children,
  className,
}: {
  tone?: BadgeTone;
  children: React.ReactNode;
  className?: string;
}) {
  const tones: Record<BadgeTone, string> = {
    neutral: "text-mist",
    brand: "text-brand-300",
    safe: "text-safe",
    warn: "text-warn",
    danger: "text-danger",
    info: "text-info",
    violet: "text-violet",
  };
  return (
    <span
      className={cn(
        "grid size-10 shrink-0 place-items-center rounded-xl border border-line bg-ink-800/80",
        tones[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}
