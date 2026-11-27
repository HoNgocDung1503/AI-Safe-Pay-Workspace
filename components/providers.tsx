"use client";

import * as React from "react";
import type { AppState, Lang, Member } from "@/lib/types";
import { makeT, type T } from "@/lib/i18n";
import type { BadgeTone } from "@/components/ui";

/* ============================================================
   App-wide client store: fund state, language, active role,
   toast notifications and the engine status badge.
   ============================================================ */

export interface EngineStatus {
  gemini: boolean;
  model: string;
}

export interface Toast {
  id: string;
  message: string;
  tone: BadgeTone;
}

interface AppContextValue {
  state: AppState | null;
  loading: boolean;
  error: string | null;
  engine: EngineStatus | null;
  lang: Lang;
  setLang: (l: Lang) => void;
  t: T;
  currentMemberId: string;
  setCurrentMemberId: (id: string) => void;
  currentMember: Member | null;
  refresh: () => Promise<void>;
  applyState: (s: AppState) => void;
  reset: () => Promise<void>;
  toasts: Toast[];
  toast: (message: string, tone?: BadgeTone) => void;
  dismissToast: (id: string) => void;
}

const AppContext = React.createContext<AppContextValue | null>(null);

const LS_LANG = "asp.lang";
const LS_MEMBER = "asp.member";

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = React.useState<AppState | null>(null);
  const [engine, setEngine] = React.useState<EngineStatus | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [lang, setLangState] = React.useState<Lang>("vi");
  const [currentMemberId, setMemberState] = React.useState<string>("m_hung");
  const [toasts, setToasts] = React.useState<Toast[]>([]);

  /* hydrate persisted preferences */
  React.useEffect(() => {
    try {
      const l = window.localStorage.getItem(LS_LANG);
      if (l === "vi" || l === "en") {
        setLangState(l);
        document.documentElement.lang = l;
      }
      const m = window.localStorage.getItem(LS_MEMBER);
      if (m) setMemberState(m);
    } catch {
      /* ignore */
    }
  }, []);

  const refresh = React.useCallback(async () => {
    try {
      setLoading(true);
      const res = await fetch("/api/state", { cache: "no-store" });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = (await res.json()) as { state: AppState; engine: EngineStatus };
      setState(json.state);
      setEngine(json.engine);
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "unknown");
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    void refresh();
  }, [refresh]);

  /* keep the active role valid whenever members change */
  React.useEffect(() => {
    if (!state) return;
    if (!state.members.some((m) => m.id === currentMemberId) && state.members[0]) {
      setMemberState(state.members[0].id);
    }
  }, [state, currentMemberId]);

  const setLang = React.useCallback((l: Lang) => {
    setLangState(l);
    try {
      window.localStorage.setItem(LS_LANG, l);
    } catch {
      /* ignore */
    }
    document.documentElement.lang = l;
  }, []);

  const setCurrentMemberId = React.useCallback((id: string) => {
    setMemberState(id);
    try {
      window.localStorage.setItem(LS_MEMBER, id);
    } catch {
      /* ignore */
    }
  }, []);

  const applyState = React.useCallback((s: AppState) => {
    setState(s);
  }, []);

  const reset = React.useCallback(async () => {
    try {
      setLoading(true);
      const res = await fetch("/api/state", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "reset" }),
      });
      const json = (await res.json()) as { state: AppState; engine: EngineStatus };
      setState(json.state);
      setEngine(json.engine);
    } catch {
      setError("reset_failed");
    } finally {
      setLoading(false);
    }
  }, []);

  const dismissToast = React.useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const toast = React.useCallback(
    (message: string, tone: BadgeTone = "brand") => {
      const id = `t_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev, { id, message, tone }].slice(-4));
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 4200);
    },
    [],
  );

  const t = React.useMemo<T>(() => makeT(lang), [lang]);

  const currentMember = React.useMemo<Member | null>(
    () => state?.members.find((m) => m.id === currentMemberId) ?? null,
    [state, currentMemberId],
  );

  const value = React.useMemo<AppContextValue>(
    () => ({
      state,
      loading,
      error,
      engine,
      lang,
      setLang,
      t,
      currentMemberId,
      setCurrentMemberId,
      currentMember,
      refresh,
      applyState,
      reset,
      toasts,
      toast,
      dismissToast,
    }),
    [
      state,
      loading,
      error,
      engine,
      lang,
      setLang,
      t,
      currentMemberId,
      setCurrentMemberId,
      currentMember,
      refresh,
      applyState,
      reset,
      toasts,
      toast,
      dismissToast,
    ],
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const ctx = React.useContext(AppContext);
  if (!ctx) throw new Error("useApp must be used inside <AppProvider>");
  return ctx;
}
