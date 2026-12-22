import { useMemo, useState } from "react";
import type { CartLine, Fair, Item } from "../types";
import { AmountField, Button, Chip, SearchField, Sheet } from "../components/ui";
import { CheckIcon, ImageIcon, MinusIcon, PlusIcon, TrashIcon } from "../icons";
import { TYPE_ORDER, money, parseMoney, shortMoney } from "../lib/format";

type Props = {
  fair: Fair;
  items: Item[];
  cart: CartLine[];
  setCart: (c: CartLine[]) => void;
  cartOpen: boolean;
  setCartOpen: (o: boolean) => void;
  onCheckout: () => void;
  notify: (msg: string) => void;
};

const PRICE_REASONS = ["Damaged", "Misprint", "Friend / regular", "Bundle deal", "Other"];

const leftLabel = (i: Item) => (i.qtyLeft == null ? "In stock" : i.qtyLeft <= 0 ? "Sold out" : `${i.qtyLeft} left`);
const priceLabel = (i: Item) => (i.price == null ? (i.priceText && i.priceText !== "PWYW" ? i.priceText : "PWYW") : shortMoney(i.price));

export function SellScreen({ fair, items, cart, setCart, cartOpen, setCartOpen, onCheckout, notify }: Props) {
  const [query, setQuery] = useState("");
  const [type, setType] = useState("All");
  const [pwyw, setPwyw] = useState<Item | null>(null);
  const [editIdx, setEditIdx] = useState<number | null>(null);

  const types = useMemo(() => {
    const present = new Set(items.map((i) => i.type));
    return ["All", ...TYPE_ORDER.filter((t) => present.has(t))];
  }, [items]);

  const inCart = (code: string) => cart.filter((l) => l.item.code === code).reduce((a, l) => a + l.qty, 0);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = items.filter(
      (i) =>
        (type === "All" || i.type === type) &&
        (!q || i.name.toLowerCase().includes(q) || i.artist.toLowerCase().includes(q) || i.code.toLowerCase() === q),
    );
    // Sold-out items sink to the bottom; everything else keeps sheet order.
    return [...list.filter((i) => i.qtyLeft == null || i.qtyLeft > 0), ...list.filter((i) => i.qtyLeft != null && i.qtyLeft <= 0)];
  }, [items, query, type]);

  const count = cart.reduce((a, l) => a + l.qty, 0);
  const total = cart.reduce((a, l) => a + l.qty * l.price, 0);
  const fairTotal = fair.revenue;

  function add(item: Item) {
    if (item.qtyLeft != null && item.qtyLeft <= 0) return;
    if (item.qtyLeft != null && inCart(item.code) >= item.qtyLeft) {
      notify(`Only ${item.qtyLeft} of ${item.name} left`);
      return;
    }
    if (item.price == null) {
      setPwyw(item);
      return;
    }
    const idx = cart.findIndex((l) => l.item.code === item.code && l.price === item.price && !l.priceNote);
    if (idx >= 0) setCart(cart.map((l, i) => (i === idx ? { ...l, qty: l.qty + 1 } : l)));
    else setCart([...cart, { item, qty: 1, price: item.price }]);
  }

  function setQty(idx: number, qty: number) {
    const line = cart[idx];
    if (qty > line.qty && line.item.qtyLeft != null && inCart(line.item.code) >= line.item.qtyLeft) {
      notify(`Only ${line.item.qtyLeft} of ${line.item.name} left`);
      return;
    }
    const next = qty <= 0 ? cart.filter((_, i) => i !== idx) : cart.map((l, i) => (i === idx ? { ...l, qty } : l));
    setCart(next);
    if (!next.length) setCartOpen(false);
  }

  return (
    <>
      <header className="sell-head">
        <h1 className="t-title ellipsis" style={{ margin: 0 }}>{fair.name}</h1>
        <span className="pill-total">Today {shortMoney(Math.round(fairTotal * 100) / 100)}</span>
      </header>
      <div style={{ padding: "0 20px 12px" }}>
        <SearchField value={query} onChange={setQuery} placeholder="Search items or artists" />
      </div>
      <div style={{ padding: "0 20px 16px" }}>
        <div className="chips chips--scroll">
          {types.map((t) => (
            <Chip key={t} label={t} selected={type === t} onClick={() => setType(t)} />
          ))}
        </div>
      </div>

      <div className="grid">
        {visible.map((item) => {
          const q = inCart(item.code);
          const soldOut = item.qtyLeft != null && item.qtyLeft <= 0;
          return (
            <button
              key={item.code}
              className={`item${q ? " item--in-cart" : ""}${soldOut ? " item--sold-out" : ""}`}
              onClick={() => add(item)}
              disabled={soldOut}
              aria-label={`${item.name}, ${priceLabel(item)}${q ? `, ${q} in cart` : ""}`}
            >
              <div className="item__img">{item.imageUrl ? <img src={item.imageUrl} alt="" loading="lazy" /> : <ImageIcon />}</div>
              {q > 0 && (
                <span className="item__badge">
                  <CheckIcon />
                  {q}
                </span>
              )}
              <div className="item__body">
                <p className="item__name">{item.name}</p>
                <p className="t-caption c-secondary">
                  {item.artist} · {item.type}
                </p>
                <div className="item__meta">
                  <span className="item__price t-body-strong ellipsis" style={{ minWidth: 0 }}>{priceLabel(item)}</span>
                  <span className={`t-caption ${soldOut ? "c-danger" : "c-secondary"}`}>{leftLabel(item)}</span>
                </div>
              </div>
            </button>
          );
        })}
        {!visible.length && <p className="empty" style={{ gridColumn: "1 / -1" }}>No items match.</p>}
      </div>

      {count > 0 && !cartOpen && (
        <div className="bottom">
          <button className="checkout-bar" onClick={() => setCartOpen(true)}>
            <span className="checkout-bar__count">{count}</span>
            <span style={{ flex: 1 }}>Check out</span>
            <span>{money(total)}</span>
          </button>
        </div>
      )}

      {cartOpen && (
        <Sheet onClose={() => setCartOpen(false)} tight>
          <div className="row between" style={{ paddingBottom: 4 }}>
            <p className="t-heading">Cart · {count} {count === 1 ? "item" : "items"}</p>
            <Button
              variant="ghost"
              size="medium"
              onClick={() => {
                setCart([]);
                setCartOpen(false);
              }}
            >
              Clear cart
            </Button>
          </div>
          {cart.map((l, idx) => (
            <div className="cart-line" key={l.item.code + idx}>
              <div className="thumb">{l.item.imageUrl ? <img src={l.item.imageUrl} alt="" /> : <ImageIcon size={20} />}</div>
              <button className="stack-2" style={{ flex: 1, minWidth: 0 }} onClick={() => setEditIdx(idx)} aria-label={`Edit price of ${l.item.name}`}>
                <p className="t-small-strong">{l.item.name}</p>
                <p className="t-caption c-secondary">
                  {l.item.artist} · {shortMoney(l.price)} each
                  {l.priceNote && (
                    <>
                      {" · "}
                      {l.item.price != null && <span className="strike">{shortMoney(l.item.price)}</span>} {l.priceNote}
                    </>
                  )}
                </p>
                <p className="t-small-strong">{money(l.qty * l.price)}</p>
              </button>
              <div className="stepper">
                {l.qty === 1 ? (
                  <button className="trash" onClick={() => setQty(idx, 0)} aria-label="Remove">
                    <TrashIcon />
                  </button>
                ) : (
                  <button onClick={() => setQty(idx, l.qty - 1)} aria-label="Decrease">
                    <MinusIcon />
                  </button>
                )}
                <span>{l.qty}</span>
                <button onClick={() => setQty(idx, l.qty + 1)} aria-label="Increase">
                  <PlusIcon />
                </button>
              </div>
            </div>
          ))}
          <div className="total-row" style={{ padding: "16px 0" }}>
            <span>Total</span>
            <span>{money(total)}</span>
          </div>
          <Button onClick={onCheckout}>Check out · {money(total)}</Button>
        </Sheet>
      )}

      {pwyw && (
        <PwywSheet
          item={pwyw}
          onClose={() => setPwyw(null)}
          onAdd={(amount) => {
            setCart([...cart, { item: pwyw, qty: 1, price: amount, priceNote: "Pay what you want" }]);
            setPwyw(null);
          }}
        />
      )}

      {editIdx != null && cart[editIdx] && (
        <EditPriceSheet
          line={cart[editIdx]}
          onClose={() => setEditIdx(null)}
          onSave={(price, note) => {
            setCart(cart.map((l, i) => (i === editIdx ? { ...l, price, priceNote: note } : l)));
            setEditIdx(null);
          }}
        />
      )}
    </>
  );
}

function PwywSheet({ item, onClose, onAdd }: { item: Item; onClose: () => void; onAdd: (n: number) => void }) {
  const suggested = [3, 5, 10, 15];
  const [value, setValue] = useState("$5.00");
  const amount = parseMoney(value);
  return (
    <Sheet onClose={onClose}>
      <div className="stack-2">
        <p className="t-heading">{item.name}</p>
        <p className="t-small c-secondary">
          {item.artist} · {item.type} · Pay what you want
        </p>
      </div>
      <AmountField label="Amount" value={value} onChange={setValue} />
      <p className="t-small-strong">Suggested</p>
      <div className="chips">
        {suggested.map((n) => (
          <Chip key={n} label={`$${n}`} selected={amount === n} onClick={() => setValue(money(n))} />
        ))}
      </div>
      <Button disabled={amount == null} onClick={() => amount != null && onAdd(amount)}>
        Add to cart · {money(amount ?? 0)}
      </Button>
      <Button variant="ghost" onClick={onClose}>Cancel</Button>
    </Sheet>
  );
}

function EditPriceSheet({ line, onClose, onSave }: { line: CartLine; onClose: () => void; onSave: (price: number, note?: string) => void }) {
  const [value, setValue] = useState(money(line.price));
  const [reason, setReason] = useState(line.priceNote && PRICE_REASONS.includes(line.priceNote) ? line.priceNote : "");
  const amount = parseMoney(value);
  const list = line.item.price;
  const changed = amount != null && amount !== list;
  return (
    <Sheet onClose={onClose}>
      <div className="stack-2">
        <p className="t-heading">Edit price</p>
        <p className="t-small c-secondary">
          {line.item.name} · {line.item.artist} · Qty {line.qty}
        </p>
      </div>
      <AmountField
        label="New price each"
        value={value}
        onChange={setValue}
        autoFocus
        hint={`${list != null ? `Was ${money(list)} each · ` : ""}line total now ${money((amount ?? 0) * line.qty)}`}
      />
      <p className="t-small-strong">Reason</p>
      <div className="chips">
        {PRICE_REASONS.map((r) => (
          <Chip key={r} label={r} selected={reason === r} onClick={() => setReason(r)} />
        ))}
      </div>
      <Button disabled={amount == null || (changed && !reason)} onClick={() => amount != null && onSave(amount, changed ? reason : undefined)}>
        Save price
      </Button>
      {list != null && (
        <Button variant="ghost" onClick={() => onSave(list, undefined)}>
          Reset to {money(list)}
        </Button>
      )}
    </Sheet>
  );
}
