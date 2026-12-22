import type { Fair, FairData, Item, Sale } from "../types";
import { TYPE_ORDER, normalizeType, todayISO } from "./format";
import demoItemsRaw from "../demoItems.json";
import demoSalesRaw from "../demoSales.json";

/**
 * Two backends behind one interface:
 *  - Sheets: the Apps Script web app on the master workbook (VITE_API_URL).
 *  - Demo: sample items kept in this browser, used when no URL is set.
 *
 * Sales and voids go through an outbox saved on the phone first, so a sale
 * is never lost when the fair's wifi drops. The outbox retries until the sheet
 * has it; sale IDs are made on the phone so a retry can't log a sale twice.
 */

const API_URL = (import.meta.env.VITE_API_URL as string | undefined)?.trim() || "";
// Demo mode: no sheet connected, or "?demo" in the address (for presenting).
const DEMO_PARAM = (() => {
  try {
    return new URLSearchParams(location.search).has("demo");
  } catch {
    return false;
  }
})();
export const IS_DEMO = !API_URL || DEMO_PARAM;

export class AuthError extends Error {}

type Op =
  | { op: "logSale"; sale: Sale }
  | { op: "voidSale"; fairId: string; saleId: string; reason: string };

// localStorage can be missing or throw (private mode, embedded previews); fall back to memory.
const mem = new Map<string, string>();
const store = {
  get: (k: string) => { try { return localStorage.getItem(k); } catch { return mem.get(k) ?? null; } },
  set: (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { mem.set(k, v); } },
  del: (k: string) => { try { localStorage.removeItem(k); } catch { mem.delete(k); } },
};

// Demo keeps its own queue so practice sales never reach the real sheet.
const OUTBOX_KEY = IS_DEMO ? "tp-demo-outbox" : "tp-outbox";
const PIN_KEY = "tp-pin";

export const getPin = () => store.get(PIN_KEY) || "";
export const setPin = (pin: string) => store.set(PIN_KEY, pin);

const readOutbox = (): Op[] => {
  try {
    return JSON.parse(store.get(OUTBOX_KEY) || "[]");
  } catch {
    return [];
  }
};
const writeOutbox = (ops: Op[]) => store.set(OUTBOX_KEY, JSON.stringify(ops));
export const pendingCount = () => readOutbox().length;

export const newSaleId = (fairId: string) =>
  `${fairId}-${Date.now().toString(36).slice(-5).toUpperCase()}${Math.floor(Math.random() * 36).toString(36).toUpperCase()}`;

/* ------------------------------------------------------------------ Sheets */

async function remoteGet<T>(params: Record<string, string>): Promise<T> {
  const qs = new URLSearchParams({ ...params, pin: getPin() }).toString();
  const res = await fetch(`${API_URL}?${qs}`, { redirect: "follow" });
  return unwrap<T>(res);
}

async function remotePost<T>(body: object): Promise<T> {
  // text/plain keeps this a "simple" request, so the browser skips the CORS
  // preflight that Apps Script can't answer.
  const res = await fetch(API_URL, {
    method: "POST",
    headers: { "Content-Type": "text/plain;charset=utf-8" },
    body: JSON.stringify({ ...body, pin: getPin() }),
    redirect: "follow",
  });
  return unwrap<T>(res);
}

async function unwrap<T>(res: Response): Promise<T> {
  if (!res.ok) throw new Error(`Sheet returned ${res.status}`);
  const json = await res.json();
  if (json.error === "unauthorized") throw new AuthError("Wrong PIN");
  if (json.error) throw new Error(json.error);
  return json.data as T;
}

/* -------------------------------------------------------------------- Demo */

/** "$2 or free with miffy purchase" → 2 */
const firstNumber = (s?: string | null) => {
  const m = String(s || "").match(/\d+(\.\d+)?/);
  return m ? Number(m[0]) : null;
};

type DemoDb = { fairs: Fair[]; items: Record<string, Item[]>; sales: Sale[] };
const DEMO_KEY = "tp-demo-v3";

function demoSeed(): DemoDb {
  const items: Item[] = (demoItemsRaw as any[]).map((r) => ({
    code: r.code,
    artist: r.artist,
    name: r.name,
    type: normalizeType(r.type),
    price: r.priceText === "PWYW" ? null : r.price ?? firstNumber(r.priceText),
    priceText: r.priceText === "PWYW" ? "PWYW" : undefined,
    qtyLeft: r.qty,
    imageUrl: r.imageUrl || undefined,
    notes: [r.notes, r.price == null && r.priceText && r.priceText !== "PWYW" ? r.priceText : ""].filter(Boolean).join(" · ") || undefined,
  }));
  // Mark one item sold out so the grid shows that state.
  const ew = items.find((i) => i.code === "EW-M");
  if (ew) ew.qtyLeft = 0;

  // Show Don't Tell's real receipts, replayed as today's sales. The receipts only
  // had the date, so times are spread across the afternoon in receipt order.
  const today = todayISO();
  const [y, m, d] = today.split("-").map(Number);
  const sales: Sale[] = (demoSalesRaw as any[]).map((r) => ({
    id: r.id,
    fairId: "SDT",
    time: new Date(y, m - 1, d, Math.floor(r.minutes / 60), r.minutes % 60).toISOString(),
    customer: r.customer,
    method: r.method,
    total: r.total,
    status: r.status,
    lines: r.lines.map((l: any) => ({ ...l, priceNote: l.priceNote || undefined })),
  }));
  for (const s of sales)
    if (s.status === "Completed")
      for (const l of s.lines) {
        const it = items.find((i) => i.code === l.code);
        if (it && it.qtyLeft != null) it.qtyLeft -= l.qty;
      }

  const fairs: Fair[] = [
    { id: "SDT", name: "Show Don't Tell", date: today, status: "Open", startingCash: 50, countedCash: null, revenue: 0, salesCount: 0 },
  ];
  return { fairs, items: { SDT: items }, sales };
}

const demoLoad = (): DemoDb => {
  try {
    const raw = store.get(DEMO_KEY);
    if (raw) return JSON.parse(raw);
  } catch {
    /* fall through */
  }
  const db = demoSeed();
  store.set(DEMO_KEY, JSON.stringify(db));
  return db;
};
const demoSave = (db: DemoDb) => store.set(DEMO_KEY, JSON.stringify(db));
export const resetDemo = () => store.del(DEMO_KEY);

function demoApply(op: Op) {
  const db = demoLoad();
  if (op.op === "logSale") {
    if (db.sales.some((s) => s.id === op.sale.id)) return;
    db.sales.push({ ...op.sale, pending: false });
    if (op.sale.status === "Completed") for (const l of op.sale.lines) {
      const it = db.items[op.sale.fairId]?.find((i) => i.code === l.code);
      if (it && it.qtyLeft != null) it.qtyLeft -= l.qty;
    }
  } else {
    const s = db.sales.find((x) => x.id === op.saleId);
    if (s && s.status !== "Voided") {
      s.status = "Voided";
      s.voidReason = op.reason;
      for (const l of s.lines) {
        const it = db.items[s.fairId]?.find((i) => i.code === l.code);
        if (it && it.qtyLeft != null) it.qtyLeft += l.qty;
      }
    }
  }
  demoSave(db);
}

/* ------------------------------------------------------------------ Public */

const withTotals = (fair: Fair, sales: Sale[]): Fair => {
  const done = sales.filter((s) => s.status === "Completed" && s.fairId === fair.id);
  if (!done.length) return fair;
  return { ...fair, revenue: done.reduce((a, s) => a + s.total, 0), salesCount: done.length };
};

export async function listFairs(): Promise<Fair[]> {
  if (IS_DEMO) {
    const db = demoLoad();
    return db.fairs.map((f) => withTotals(f, db.sales));
  }
  return remoteGet<Fair[]>({ action: "fairs" });
}

/** Overlays sales still waiting in the outbox, so the phone shows what it logged. */
function mergePending(data: FairData): FairData {
  const ops = readOutbox();
  let sales = [...data.sales];
  const items = data.items.map((i) => ({ ...i }));
  for (const op of ops) {
    if (op.op === "logSale" && op.sale.fairId === data.fair.id && !sales.some((s) => s.id === op.sale.id)) {
      sales.push({ ...op.sale, pending: true });
      if (op.sale.status === "Completed") for (const l of op.sale.lines) {
        const it = items.find((i) => i.code === l.code);
        if (it && it.qtyLeft != null) it.qtyLeft -= l.qty;
      }
    }
    if (op.op === "voidSale" && op.fairId === data.fair.id) {
      sales = sales.map((s) => (s.id === op.saleId && s.status !== "Voided" ? { ...s, status: "Voided", voidReason: op.reason, pending: true } : s));
      const s = data.sales.find((x) => x.id === op.saleId && x.status !== "Voided");
      if (s)
        for (const l of s.lines) {
          const it = items.find((i) => i.code === l.code);
          if (it && it.qtyLeft != null) it.qtyLeft += l.qty;
        }
    }
  }
  sales.sort((a, b) => b.time.localeCompare(a.time));
  return { fair: withTotals(data.fair, sales), items, sales };
}

export async function getFair(fairId: string): Promise<FairData> {
  let data: FairData;
  if (IS_DEMO) {
    const db = demoLoad();
    const fair = db.fairs.find((f) => f.id === fairId);
    if (!fair) throw new Error("Fair not found");
    data = { fair, items: db.items[fairId] || [], sales: db.sales.filter((s) => s.fairId === fairId) };
  } else {
    data = await remoteGet<FairData>({ action: "fair", id: fairId });
    // The sheet's Item Type is free text ("riso, prints"); turn it into a filter category.
    data.items = data.items.map((i) => ({ ...i, type: TYPE_ORDER.includes(i.type) ? i.type : normalizeType(i.type) }));
  }
  return mergePending(data);
}

let flushing: Promise<void> | null = null;
/** Sends everything in the outbox, oldest first. Stops at the first failure. */
export function flushOutbox(): Promise<void> {
  if (flushing) return flushing;
  const run = (async () => {
    let ops = readOutbox();
    while (ops.length) {
      const op = ops[0];
      if (IS_DEMO) demoApply(op);
      else await remotePost({ action: op.op, ...op });
      ops = readOutbox().slice(1);
      writeOutbox(ops);
    }
  })();
  // Cleared after the run settles; in demo mode the run can finish synchronously.
  flushing = run;
  run.then(
    () => { if (flushing === run) flushing = null; },
    () => { if (flushing === run) flushing = null; },
  );
  return run;
}

export function queueSale(sale: Sale) {
  writeOutbox([...readOutbox(), { op: "logSale", sale }]);
  return flushOutbox().catch(() => undefined);
}

export function queueVoid(fairId: string, saleId: string, reason: string) {
  // A sale that never reached the sheet can just be dropped from the outbox.
  const ops = readOutbox();
  const idx = ops.findIndex((o) => o.op === "logSale" && o.sale.id === saleId);
  if (idx >= 0) {
    const sale = (ops[idx] as { op: "logSale"; sale: Sale }).sale;
    ops[idx] = { op: "logSale", sale: { ...sale, status: "Voided", voidReason: reason } };
    writeOutbox(ops);
    return flushOutbox().catch(() => undefined);
  }
  writeOutbox([...ops, { op: "voidSale", fairId, saleId, reason }]);
  return flushOutbox().catch(() => undefined);
}

export async function closeFair(fairId: string, countedCash: number) {
  await flushOutbox(); // never close with sales still on the phone
  if (IS_DEMO) {
    const db = demoLoad();
    const f = db.fairs.find((x) => x.id === fairId);
    if (f) {
      f.status = "Closed";
      f.countedCash = countedCash;
    }
    demoSave(db);
    return;
  }
  await remotePost({ action: "closeFair", fairId, countedCash });
}

export async function checkPin(): Promise<boolean> {
  if (IS_DEMO) return true;
  try {
    await remoteGet({ action: "ping" });
    return true;
  } catch (e) {
    if (e instanceof AuthError) return false;
    throw e;
  }
}
