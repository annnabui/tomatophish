import { useEffect, useState, type ReactNode } from "react";
import { FairsIcon, ImageIcon, LogIcon, SearchIcon, SellIcon, ToastCheckIcon } from "../icons";

export type Tab = "fairs" | "sell" | "log";

export function NavBar({ tab, onTab, sellDisabled }: { tab: Tab; onTab: (t: Tab) => void; sellDisabled?: boolean }) {
  const items: { id: Tab; label: string; Icon: typeof FairsIcon }[] = [
    { id: "fairs", label: "Fairs", Icon: FairsIcon },
    { id: "sell", label: "Sell", Icon: SellIcon },
    { id: "log", label: "Sales log", Icon: LogIcon },
  ];
  return (
    <nav className="navbar">
      {items.map(({ id, label, Icon }) => (
        <button
          key={id}
          className="navbar__tab"
          aria-current={tab === id ? "page" : undefined}
          disabled={id === "sell" && sellDisabled}
          onClick={() => onTab(id)}
        >
          <Icon />
          <span className="t-caption-strong">{label}</span>
        </button>
      ))}
    </nav>
  );
}

type BtnProps = {
  children: ReactNode;
  variant?: "primary" | "secondary" | "ghost";
  size?: "large" | "medium";
  onClick?: () => void;
  disabled?: boolean;
};
export const Button = ({ children, variant = "primary", size = "large", onClick, disabled }: BtnProps) => (
  <button className={`btn btn--${variant}${size === "medium" ? " btn--medium" : ""}`} onClick={onClick} disabled={disabled}>
    {children}
  </button>
);

export const Chip = ({ label, selected, onClick }: { label: string; selected?: boolean; onClick?: () => void }) => (
  <button className="chip" aria-pressed={!!selected} onClick={onClick}>
    {label}
  </button>
);

export const SearchField = ({ value, onChange, placeholder }: { value: string; onChange: (v: string) => void; placeholder: string }) => (
  <label className="search">
    <SearchIcon />
    <input type="search" value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} enterKeyHint="search" />
  </label>
);

// Only the top sheet reacts to Escape when sheets are stacked (cart → edit price).
const sheetStack: symbol[] = [];

export function Sheet({ onClose, children, handle = true, tight }: { onClose: () => void; children: ReactNode; handle?: boolean; tight?: boolean }) {
  useEffect(() => {
    const me = Symbol();
    sheetStack.push(me);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && sheetStack[sheetStack.length - 1] === me && onClose();
    window.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      sheetStack.splice(sheetStack.indexOf(me), 1);
      window.removeEventListener("keydown", onKey);
      if (!sheetStack.length) document.body.style.overflow = "";
    };
  }, [onClose]);
  return (
    <>
      <div className="scrim" onClick={onClose} />
      <div className={`sheet${tight ? " sheet--tight" : ""}`} role="dialog" aria-modal>
        {handle && <div className="sheet__handle" style={tight ? { marginBottom: 12 } : undefined} />}
        {children}
      </div>
    </>
  );
}

export function Toast({ message, onDone }: { message: string; onDone: () => void }) {
  useEffect(() => {
    const t = setTimeout(onDone, 3000);
    return () => clearTimeout(t);
  }, [message, onDone]);
  return (
    <div className="toast" role="status">
      <span className="toast__icon">
        <ToastCheckIcon />
      </span>
      <span>{message}</span>
    </div>
  );
}

export const Stat = ({ label, value, detail, large }: { label: string; value: string; detail?: string; large?: boolean }) => (
  <div className="stack-2">
    <p className="t-caption c-secondary">{label}</p>
    <p className={large ? "t-display" : "t-heading"}>{value}</p>
    {detail && <p className="t-caption c-secondary">{detail}</p>}
  </div>
);

/** AmountField: big money input that opens the number keypad. */
export const AmountField = ({ label, value, onChange, hint, autoFocus }: { label: string; value: string; onChange: (v: string) => void; hint?: string; autoFocus?: boolean }) => (
  <div className="field">
    <span className="field__label">{label}</span>
    <input
      className="amount"
      inputMode="decimal"
      autoFocus={autoFocus}
      value={value}
      onChange={(e) => onChange(e.target.value.replace(/[^0-9.$]/g, ""))}
      onFocus={(e) => e.target.select()}
    />
    {hint && <span className="field__hint">{hint}</span>}
  </div>
);

/** Item photo, or the image placeholder when there's none or it won't load. */
export function Photo({ src, size = 28 }: { src?: string; size?: number }) {
  const [failed, setFailed] = useState(false);
  if (!src || failed) return <ImageIcon size={size} />;
  return <img src={src} alt="" loading="lazy" referrerPolicy="no-referrer" onError={() => setFailed(true)} />;
}
