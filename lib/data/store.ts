import { promises as fs } from "node:fs";
import path from "node:path";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { AppState, PayoutStatus } from "@/lib/types";
import { buildInitialState } from "./seed";
import { applyLifecycle } from "./lifecycle";

/* ============================================================
   Persistence layer.

   Priority:
     1. Supabase (PostgreSQL)  — when env keys are present
     2. Local JSON file        — local dev, survives restarts
     3. In-memory singleton    — serverless without Supabase
   The whole fund state is stored as a single JSON document so a
   demo deployment works with one tiny table.
   ============================================================ */

const TABLE = "fund_state";
const ROW_ID = "default";
const FILE_PATH = path.join(process.cwd(), ".data", "state.json");

let client: SupabaseClient | null = null;
let clientReady = false;

function supabase(): SupabaseClient | null {
  if (clientReady) return client;
  clientReady = true;
  const url = process.env.SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key =
    process.env.SUPABASE_SERVICE_ROLE_KEY ??
    process.env.SUPABASE_ANON_KEY ??
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (url && key && /^https?:\/\//.test(url)) {
    try {
      client = createClient(url, key, { auth: { persistSession: false } });
    } catch {
      client = null;
    }
  }
  return client;
}

function canUseFile() {
  return !process.env.VERCEL && !supabase();
}

let memoryState: AppState | null = null;

const delay = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function readFileState(): Promise<AppState | null> {
  try {
    const raw = await fs.readFile(FILE_PATH, "utf8");
    return JSON.parse(raw) as AppState;
  } catch {
    return null;
  }
}

async function writeFileState(state: AppState) {
  try {
    await fs.mkdir(path.dirname(FILE_PATH), { recursive: true });
    await fs.writeFile(FILE_PATH, JSON.stringify(state, null, 2), "utf8");
  } catch {
    /* read-only FS (serverless) — silently ignore */
  }
}

async function loadState(): Promise<AppState> {
  const sb = supabase();
  if (sb) {
    try {
      const { data, error } = await sb
        .from(TABLE)
        .select("data")
        .eq("id", ROW_ID)
        .maybeSingle();
      if (!error && data?.data) {
        return { ...(data.data as AppState), storage: "supabase" };
      }
      const seeded = buildInitialState("supabase");
      await sb.from(TABLE).upsert({ id: ROW_ID, data: seeded, updated_at: new Date().toISOString() });
      return seeded;
    } catch {
      /* fall through to local strategies */
    }
  }

  if (canUseFile()) {
    const fromFile = await readFileState();
    if (fromFile) return { ...fromFile, storage: "file" };
    const seeded = buildInitialState("file");
    await writeFileState(seeded);
    return seeded;
  }

  if (!memoryState) memoryState = buildInitialState("memory");
  return memoryState;
}

/** Đọc state và áp máy trạng thái (hết hạn 24h / giải ngân sau 30 phút). */
export async function getState(): Promise<AppState> {
  const state = await loadState();
  const normalized = normalizeLegacyState(state);
  const changed = normalized || applyLifecycle(state);
  if (changed) return saveState(state);
  return state;
}

/**
 * Chuyển các trạng thái lệnh chi legacy (vd "SETTLED" từ seed cũ) sang giá trị
 * hợp lệ của PayoutStatus hiện tại. Trả true nếu có thay đổi.
 */
function normalizeLegacyState(state: AppState): boolean {
  let changed = false;
  const LEGACY: Record<string, PayoutStatus> = {
    SETTLED: "PAID",
  };
  for (const p of state.payouts) {
    const mapped = LEGACY[p.status];
    if (mapped && mapped !== p.status) {
      p.status = mapped;
      changed = true;
    }
  }
  return changed;
}

export async function saveState(state: AppState): Promise<AppState> {
  const next: AppState = { ...state, updatedAt: new Date().toISOString() };
  const sb = supabase();
  if (sb) {
    try {
      await sb
        .from(TABLE)
        .upsert({ id: ROW_ID, data: next, updated_at: next.updatedAt });
      return { ...next, storage: "supabase" };
    } catch {
      /* fall through */
    }
  }
  if (canUseFile()) {
    await writeFileState(next);
    return { ...next, storage: "file" };
  }
  memoryState = next;
  return next;
}

/** Serialised read-modify-write so concurrent API calls don't clobber each other. */
let queue: Promise<unknown> = Promise.resolve();

export function mutate<T>(fn: (state: AppState) => T | Promise<T>): Promise<{ state: AppState; result: T }> {
  const run = async () => {
    // small jitter to reduce optimistic-write collisions on Supabase
    await delay(0);
    const state = await getState();
    const result = await fn(state);
    const saved = await saveState(state);
    return { state: saved, result };
  };
  const chained = queue.then(run, run);
  queue = chained.catch(() => undefined);
  return chained;
}

export async function resetState(): Promise<AppState> {
  const fresh = buildInitialState(supabase() ? "supabase" : canUseFile() ? "file" : "memory");
  return saveState(fresh);
}
