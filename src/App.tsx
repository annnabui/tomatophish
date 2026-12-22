import { useCallback, useEffect, useMemo, useState } from "react";
import type { CartLine, Fair, FairData, Method, Sale } from "./types";
import { NavBar, Toast, Button, type Tab } from "./components/ui";
import { FairsScreen } from "./screens/Fairs";
import { SellScreen } from "./screens/Sell";
import { CustomerScreen, StaffScreen, cartTotal } from "./screens/Checkout";
import { CloseOutScreen, SalesLogScreen } from "./screens/SalesLog";
import * as api from "./lib/api";
import { todayISO } from "./lib/format";

type Flow = null | "customer" | "staff" | "closeout";

export default function App() {
  const [authed, setAuthed] = useState<boolean | null>(api.IS_DEMO ? true : null);
  const [fairs, setFairs] = useState<Fair[]>([]);
  const [tab, setTab] = useState<Tab>("fairs");
  const [flow, setFlow] = useState<Flow>(null);
  const [sellData, setSellData] = useState<FairData | null>(null);
  const [logFairId, setLogFairId] = useState<string | null>(null);
  const [logData, setLogData] = useState<FairData | null>(null);
  const [cart, setCart] = useState<CartLine[]>([]);
  const [cartOpen, setCartOpen] = useState(false);
  const [customer, setCustomer] = useState("");
  const [method, setMethod] = useState<Method>("Zelle");
  const [toast, setToast] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(api.pendingCount());
  const [busy, setBusy] = useState(false);

  const today = todayISO();
  const todayFair = useMemo(
    () => fairs.find((f) => f.status !== "Closed" && f.date === today) || fairs.find((f) => f.status === "Open") || null,
    [fairs, today],
  );
  const past = useMemo(
    () => fairs.filter((f) => f !== todayFair && (f.status === "Closed" || (f.date && f.date < today))).sort((a, b) => b.date.localeCompare(a.date)),
    [fairs, todayFair, today],
  );
  const upcoming = useMemo(
    () => fairs.filter((f) => f !== todayFair && f.status !== "Closed" && (!f.date || f.date > today)).sort((a, b) => a.date.localeCompare(b.date)),
    [fairs, todayFair, today],
  );

  const notify = useCallback((m: string) => setToast(m), []);

  const refreshFairs = useCallback(async () => {
    try {
      setFairs(await api.listFairs());
      setError(null);
    } catch (e) {
      if (e instanceof api.AuthError) setAuthed(false);
      else setError("Can't reach the sheet. Sales are saved on this phone and will send when you're back online.");
    }
  }, []);

  const loadFair = useCallback(async (id: string) => {
    try {
      const d = await api.getFair(id);
      setError(null);
      return d;
    } catch (e) {
      if (e instanceof api.AuthError) setAuthed(false);
      else setError("Can't reach the sheet right now.");
      return null;
    }
  }, []);

  // PIN check on start (Sheets mode only)
  useEffect(() => {
    if (authed !== null) return;
    if (!api.getPin()) return setAuthed(false);
    api.checkPin().then(setAuthed).catch(() => setAuthed(true)); // offline: let them sell
  }, [authed]);

  useEffect(() => {
    if (authed) refreshFairs();
  }, [authed, refreshFairs]);

  // Keep today's fair loaded for selling
  useEffect(() => {
    if (!todayFair) return setSellData(null);
    loadFair(todayFair.id).then((d) => d && setSellData(d));
  }, [todayFair?.id, loadFair]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const id = logFairId || todayFair?.id;
    if (!id) return setLogData(null);
    if (sellData && id === sellData.fair.id) return setLogData(sellData);
    loadFair(id).then((d) => d && setLogData(d));
  }, [logFairId, todayFair?.id, sellData, loadFair]);

  // Retry the outbox every 20s and whenever the phone comes back online.
  const reloadAfterFlush = useCallback(async () => {
    const before = api.pendingCount();
    await api.flushOutbox().catch(() => undefined);
    const after = api.pendingCount();
    setPending(after);
    if (before !== after && todayFair) {
      const d = await loadFair(todayFair.id);
      if (d) setSellData(d);
      refreshFairs();
    }
  }, [todayFair, loadFair, refreshFairs]);
  useEffect(() => {
    const t = setInterval(reloadAfterFlush, 20000);
    window.addEventListener("online", reloadAfterFlush);
    return () => {
      clearInterval(t);
      window.removeEventListener("online", reloadAfterFlush);
    };
  }, [reloadAfterFlush]);

  if (authed === false) return <PinGate onDone={() => setAuthed(true)} />;
  if (authed === null) return <div className="app" />;

  const resetSale = () => {
    setCart([]);
    setCustomer("");
    setMethod("Zelle");
    setCartOpen(false);
  };

  async function logSale(cash: { received: number | null; change: number | null }) {
    if (!sellData) return;
    const fair = sellData.fair;
    const sale: Sale = {
      id: api.newSaleId(fair.id),
      fairId: fair.id,
      time: new Date().toISOString(),
      customer: customer.trim(),
      method,
      total: Math.round(cartTotal(cart) * 100) / 100,
      status: "Completed",
      cashReceived: cash.received,
      changeGiven: cash.change,
      lines: cart.map((l) => ({
        code: l.item.code,
        artist: l.item.artist,
        name: l.item.name,
        qty: l.qty,
        listPrice: l.item.price,
        price: l.price,
        priceNote: l.priceNote,
      })),
    };
    const who = sale.customer ? `${sale.customer}'s sale` : "Sale";
    resetSale();
    setFlow(null);
    setTab("sell");
    await api.queueSale(sale);
    setPending(api.pendingCount());
    const d = await api.getFair(fair.id).catch(() => null);
    if (d) {
      setSellData(d);
      setFairs((fs) => fs.map((f) => (f.id === d.fair.id ? d.fair : f)));
    }
    notify(api.pendingCount() ? `${who} saved on this phone · will send when online` : `${who} has been logged`);
  }

  async function voidSale(sale: Sale, reason: string) {
    await api.queueVoid(sale.fairId, sale.id, reason);
    setPending(api.pendingCount());
    const d = await api.getFair(sale.fairId).catch(() => null);
    if (d) {
      if (sellData && d.fair.id === sellData.fair.id) setSellData(d);
      setLogData(d);
      setFairs((fs) => fs.map((f) => (f.id === d.fair.id ? d.fair : f)));
    }
    notify(`${sale.customer ? `${sale.customer}'s sale` : "The sale"} has been voided`);
  }

  async function closeFair(counted: number) {
    if (!logData) return;
    setBusy(true);
    try {
      await api.closeFair(logData.fair.id, counted);
      setFlow(null);
      setLogFairId(null);
      setTab("fairs");
      await refreshFairs();
      notify(`${logData.fair.name} has been closed`);
    } catch {
      notify("Couldn't close the fair. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  // Full-screen flows (no nav bar)
  if (flow === "customer" && cart.length)
    return (
      <div className="app">
        <CustomerScreen cart={cart} customer={customer} setCustomer={setCustomer} method={method} setMethod={setMethod} onHandBack={() => setFlow("staff")} />
      </div>
    );
  if (flow === "staff" && cart.length)
    return (
      <div className="app">
        <StaffScreen
          cart={cart}
          customer={customer}
          method={method}
          setMethod={setMethod}
          onLog={logSale}
          onBack={() => {
            setFlow(null);
            setTab("sell");
            setCartOpen(true);
          }}
          onCancel={() => {
            resetSale();
            setFlow(null);
            setTab("sell");
          }}
        />
        {toast && <Toast message={toast} onDone={() => setToast(null)} />}
      </div>
    );
  if (flow === "closeout" && logData)
    return (
      <div className="app">
        <CloseOutScreen data={logData} busy={busy} onClose={closeFair} onBack={() => setFlow(null)} />
        {toast && <Toast message={toast} onDone={() => setToast(null)} />}
      </div>
    );

  return (
    <div className="app">
      {(error || pending > 0 || api.IS_DEMO) && (
        <div style={{ paddingTop: 12 }}>
          {error && <p className="banner">{error}</p>}
          {!error && pending > 0 && <p className="banner">{pending} change{pending === 1 ? "" : "s"} saved on this phone, sending when online…</p>}
          {api.IS_DEMO && !error && !pending && (
            <p className="banner">
              Demo mode: sample items, nothing goes to the sheet.{" "}
              <button style={{ textDecoration: "underline" }} onClick={() => { api.resetDemo(); location.reload(); }}>Reset demo</button>
            </p>
          )}
        </div>
      )}

      {tab === "fairs" && (
        <FairsScreen
          today={todayFair}
          past={past}
          upcoming={upcoming}
          todayItemCount={sellData ? sellData.items.length : null}
          onStart={() => {
            setLogFairId(null);
            setTab("sell");
          }}
          onOpenPast={(f) => {
            setLogFairId(f.id);
            setLogData(null);
            setTab("log");
          }}
        />
      )}

      {tab === "sell" &&
        (sellData ? (
          <SellScreen
            fair={sellData.fair}
            items={sellData.items}
            cart={cart}
            setCart={setCart}
            cartOpen={cartOpen}
            setCartOpen={setCartOpen}
            notify={notify}
            onCheckout={() => {
              setCartOpen(false);
              setFlow("customer");
              window.scrollTo(0, 0);
            }}
          />
        ) : (
          <main className="screen">
            <p className="empty">{todayFair ? "Loading items…" : "There's no fair today. Pick one on the Fairs tab."}</p>
          </main>
        ))}

      {tab === "log" &&
        (logData ? (
          <SalesLogScreen data={logData} onVoid={voidSale} onCloseOut={() => setFlow("closeout")} />
        ) : (
          <main className="screen">
            <p className="empty">{logFairId || todayFair ? "Loading sales…" : "No fair today. Open a past fair from the Fairs tab."}</p>
          </main>
        ))}

      {toast && <Toast message={toast} onDone={() => setToast(null)} />}
      <NavBar
        tab={tab}
        sellDisabled={!todayFair}
        onTab={(t) => {
          if (t === "log" && tab !== "log") setLogFairId(null); // Sales log tab = today's fair
          setTab(t);
          window.scrollTo(0, 0);
        }}
      />
    </div>
  );
}

function PinGate({ onDone }: { onDone: () => void }) {
  const [pin, setPinValue] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <div className="app">
      <main className="screen screen--flow" style={{ justifyContent: "center" }}>
        <h1 className="t-title" style={{ margin: 0 }}>tomatophish POS</h1>
        <label className="field">
          <span className="field__label">Collective PIN</span>
          <input className="field__input" inputMode="numeric" type="password" value={pin} onChange={(e) => setPinValue(e.target.value)} autoFocus />
          <span className="field__hint" style={err ? { color: "var(--color-text-danger)" } : undefined}>{err || "Get the PIN from whoever runs the booth. This phone remembers it."}</span>
        </label>
        <Button
          disabled={!pin || busy}
          onClick={async () => {
            setBusy(true);
            api.setPin(pin);
            try {
              if (await api.checkPin()) onDone();
              else setErr("That PIN didn't work.");
            } catch {
              setErr("Can't reach the sheet. Check your connection.");
            } finally {
              setBusy(false);
            }
          }}
        >
          {busy ? "Checking…" : "Continue"}
        </Button>
      </main>
    </div>
  );
}
