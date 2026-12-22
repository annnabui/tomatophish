import { useState } from "react";
import type { CartLine, Method } from "../types";
import { METHODS } from "../types";
import { Button, Chip, Photo } from "../components/ui";
import { ChevronDownIcon, ChevronUpIcon, QrIcon } from "../icons";
import { joinNames, money, parseMoney } from "../lib/format";
import { CONFIG } from "../config";

const itemsSummary = (cart: CartLine[]) => {
  const n = cart.reduce((a, l) => a + l.qty, 0);
  const artists = [...new Set(cart.map((l) => l.item.artist))];
  return `${n} ${n === 1 ? "item" : "items"} from ${joinNames(artists)}`;
};
export const cartTotal = (cart: CartLine[]) => cart.reduce((a, l) => a + l.qty * l.price, 0);

/** OrderDetails: collapsed by default so the customer sees only the total. */
function OrderDetails({ cart, showNotes }: { cart: CartLine[]; showNotes?: boolean }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="order">
      <button className="order__toggle" onClick={() => setOpen(!open)} aria-expanded={open}>
        <span className="t-small c-secondary" style={{ flex: 1 }}>{itemsSummary(cart)}</span>
        <span className="t-small-strong c-accent">{open ? "Hide details" : "View details"}</span>
        {open ? <ChevronUpIcon className="c-accent" /> : <ChevronDownIcon className="c-accent" />}
      </button>
      {open && (
        <>
          <div className="order__items">
            {cart.map((l, i) => (
              <div className="cart-line" key={i}>
                <div className="thumb"><Photo src={l.item.imageUrl} size={20} /></div>
                <div className="stack-2" style={{ flex: 1, minWidth: 0 }}>
                  <p className="t-body-strong">{l.item.name}</p>
                  <p className="t-caption c-secondary">
                    {l.item.artist} · Qty {l.qty}
                    {l.priceNote ? ` · ${l.priceNote}` : ""}
                    {showNotes && l.item.notes ? ` · ${l.item.notes.replace(/^\*/, "")}` : ""}
                  </p>
                </div>
                <p className="t-body-strong nowrap">{money(l.qty * l.price)}</p>
              </div>
            ))}
          </div>
          <div className="total-row" style={{ padding: "14px 0" }}>
            <span>Total</span>
            <span>{money(cartTotal(cart))}</span>
          </div>
        </>
      )}
    </div>
  );
}

function QrImage({ method }: { method: "Zelle" | "Venmo" }) {
  const [failed, setFailed] = useState(false);
  return (
    <div className="qr">
      {!failed ? (
        <img src={CONFIG.qr[method]} alt={`Collective ${method} QR code`} onError={() => setFailed(true)} />
      ) : (
        <>
          <QrIcon />
          <p className="t-caption">Collective {method} QR</p>
        </>
      )}
    </div>
  );
}

type CustomerProps = {
  cart: CartLine[];
  customer: string;
  setCustomer: (v: string) => void;
  method: Method;
  setMethod: (m: Method) => void;
  onHandBack: () => void;
};

/** 03 Customer — review & pay. The only screen the customer sees. */
export function CustomerScreen({ cart, customer, setCustomer, method, setMethod, onHandBack }: CustomerProps) {
  const total = cartTotal(cart);
  return (
    <main className="screen screen--flow">
      <span className="tag tag--accent">Customer view</span>
      <div className="stack-2">
        <p className="t-body c-secondary">Total</p>
        <p className="t-display">{money(total)}</p>
      </div>
      <OrderDetails cart={cart} />
      <label className="field">
        <span className="field__label">Your name</span>
        <input
          className="field__input"
          value={customer}
          onChange={(e) => setCustomer(e.target.value)}
          placeholder="First name is fine"
          autoComplete="given-name"
          required
          aria-required
        />
        <span className="field__hint">So we can find your sale if anything goes wrong.</span>
      </label>
      <p className="t-small-strong">Pay with</p>
      <div className="pay">
        <div className="pay__tabs" role="tablist">
          {METHODS.map((m) => (
            <button key={m} className="pay__tab" role="tab" aria-selected={method === m} onClick={() => setMethod(m)}>
              {m}
            </button>
          ))}
        </div>
        <div className="pay__body">
          {method === "Cash" ? (
            <div className="qr" style={{ aspectRatio: "auto", padding: "40px 16px", gap: 8 }}>
              <p className="t-display c-primary">{money(total)}</p>
              <p className="t-small c-secondary" style={{ textAlign: "center" }}>Hand the cash to staff. We'll give you change.</p>
            </div>
          ) : (
            <QrImage method={method} />
          )}
        </div>
      </div>
      <div className="stack-4" style={{ gap: 8, alignItems: "center" }}>
        <Button variant="secondary" onClick={onHandBack} disabled={!customer.trim()}>
          {method === "Cash" ? "Hand back to staff" : "I've paid · hand back to staff"}
        </Button>
        <p className="t-small c-secondary" style={{ textAlign: "center" }}>
          {customer.trim() ? "Staff will check the payment and finish your order." : "Add your name above to continue."}
        </p>
      </div>
    </main>
  );
}

type StaffProps = {
  cart: CartLine[];
  customer: string;
  method: Method;
  setMethod: (m: Method) => void;
  onLog: (cash: { received: number | null; change: number | null }) => void;
  onBack: () => void;
  onCancel: () => void;
};

const quickAmounts = (total: number) => {
  const out = new Set<number>();
  for (const step of [5, 10, 20, 50, 100]) {
    const v = Math.ceil(total / step) * step;
    if (v > total) out.add(v);
  }
  return [...out].sort((a, b) => a - b).slice(0, 4);
};

/** 04 Staff — confirm & log. */
export function StaffScreen({ cart, customer, method, setMethod, onLog, onBack, onCancel }: StaffProps) {
  const total = cartTotal(cart);
  const n = cart.reduce((a, l) => a + l.qty, 0);
  const [received, setReceived] = useState("");
  const [confirmCancel, setConfirmCancel] = useState(false);
  const cash = parseMoney(received);
  const change = cash != null ? cash - total : null;
  const short = method === "Cash" && cash != null && cash < total;

  return (
    <main className="screen screen--flow">
      <span className="tag tag--inverse">Staff only</span>
      <div className="stack-2">
        <p className="t-body c-secondary">
          {customer.trim()} · {n} {n === 1 ? "item" : "items"}
        </p>
        <p className="t-display">{money(total)}</p>
      </div>
      <OrderDetails cart={cart} showNotes />
      <p className="t-small-strong">Paid with</p>
      <div className="chips">
        {METHODS.map((m) => (
          <Chip key={m} label={m} selected={method === m} onClick={() => setMethod(m)} />
        ))}
      </div>

      {method === "Cash" && (
        <div className="card card--pad" style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          <label className="field">
            <span className="field__label">Cash received</span>
            <input className="field__input" inputMode="decimal" value={received} placeholder={money(total)} onChange={(e) => setReceived(e.target.value)} />
          </label>
          <div className="chips">
            <Chip label="Exact" selected={cash === total} onClick={() => setReceived(money(total))} />
            {quickAmounts(total).map((v) => (
              <Chip key={v} label={`$${v}`} selected={cash === v} onClick={() => setReceived(money(v))} />
            ))}
          </div>
          {change != null && (
            <div className={short ? "callout-warn" : "callout-ok"} style={{ padding: "12px 16px" }}>
              <span className="t-body-strong">{short ? "Still owed" : "Change due"}</span>
              <span className="t-title">{money(Math.abs(change))}</span>
            </div>
          )}
        </div>
      )}

      <div className="spacer" />
      <div className="stack-4" style={{ gap: 8 }}>
        <Button disabled={short || !customer.trim()} onClick={() => onLog(method === "Cash" ? { received: cash ?? total, change: cash != null ? Math.max(0, cash - total) : 0 } : { received: null, change: null })}>
          Log sale · {money(total)}
        </Button>
        <Button variant="secondary" onClick={onBack}>Back to cart</Button>
        <Button variant="ghost" onClick={() => (confirmCancel ? onCancel() : setConfirmCancel(true))}>
          {confirmCancel ? "Tap again to empty the cart" : "Cancel sale"}
        </Button>
      </div>
      <p className="t-caption c-secondary" style={{ textAlign: "center" }}>After logging, you're back on Sell for the next customer.</p>
    </main>
  );
}
