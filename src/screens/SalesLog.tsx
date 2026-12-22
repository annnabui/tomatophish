import { useMemo, useState } from "react";
import type { FairData, Method, Sale } from "../types";
import { METHODS } from "../types";
import { Button, Chip, SearchField, Sheet, Stat } from "../components/ui";
import { ChevronDownIcon, ChevronUpIcon } from "../icons";
import { money, parseMoney, timeLabel } from "../lib/format";

export function summarize(data: FairData) {
  const done = data.sales.filter((s) => s.status === "Completed");
  const byMethod = Object.fromEntries(METHODS.map((m) => [m, { total: 0, count: 0 }])) as Record<Method, { total: number; count: number }>;
  const byArtist = new Map<string, number>();
  let items = 0;
  for (const s of done) {
    byMethod[s.method].total += s.total;
    byMethod[s.method].count += 1;
    for (const l of s.lines) {
      items += l.qty;
      byArtist.set(l.artist, (byArtist.get(l.artist) || 0) + l.qty * l.price);
    }
  }
  // Every artist with stock at this fair shows up, even with no sales.
  for (const i of data.items) if (!byArtist.has(i.artist)) byArtist.set(i.artist, 0);
  return {
    revenue: done.reduce((a, s) => a + s.total, 0),
    salesCount: done.length,
    items,
    byMethod,
    // Highest earner first; no rank numbers shown.
    artists: [...byArtist.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])),
  };
}

const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? "" : "s"}`;

type Props = { data: FairData; onVoid: (sale: Sale, reason: string) => void; onCloseOut: () => void };

export function SalesLogScreen({ data, onVoid, onCloseOut }: Props) {
  const [openId, setOpenId] = useState<string | null>(null);
  const [voiding, setVoiding] = useState<Sale | null>(null);
  const [artistQuery, setArtistQuery] = useState("");
  const sum = useMemo(() => summarize(data), [data]);
  const closed = data.fair.status === "Closed";
  const artists = sum.artists.filter(([a]) => a.toLowerCase().includes(artistQuery.trim().toLowerCase()));

  return (
    <main className="screen">
      <header className="stack-4">
        <h1 className="t-title" style={{ margin: 0 }}>{data.fair.name}</h1>
        {closed && <span className="tag tag--muted">Closed</span>}
      </header>

      <section className="card card--pad stack-2">
        <p className="t-small c-secondary">Total revenue</p>
        <p className="t-display">{money(sum.revenue)}</p>
        <div style={{ height: 12 }} />
        <div className="stats" style={{ borderTop: "1px solid var(--color-border-default)", paddingTop: 14 }}>
          {METHODS.map((m) => (
            <Stat key={m} label={m} value={money(sum.byMethod[m].total)} detail={plural(sum.byMethod[m].count, "sale")} />
          ))}
        </div>
      </section>

      <section className="card" style={{ overflow: "hidden" }}>
        <div className="stats" style={{ padding: "14px 16px", borderBottom: "1px solid var(--color-border-default)" }}>
          <Stat label="Sales" value={String(sum.salesCount)} large />
          <Stat label="Items sold" value={String(sum.items)} large />
        </div>
        <div className="sales-cols t-caption-strong c-secondary">
          <span style={{ flex: 1 }}>Customer · time</span>
          <span className="col-paid">Paid by</span>
          <span className="col-total">Total</span>
          <span className="col-chev" />
        </div>
        {!data.sales.length && <p className="empty">No sales yet.</p>}
        {data.sales.map((s) => {
          const open = openId === s.id;
          const voided = s.status === "Voided";
          return (
            <div key={s.id} className={`sale-row${open ? " sale-row--open" : ""}${voided ? " sale-row--voided" : ""}`}>
              <button className="sale-row__head" onClick={() => setOpenId(open ? null : s.id)} aria-expanded={open}>
                <div className="stack-2" style={{ flex: 1, minWidth: 0 }}>
                  <p className={`t-body-strong ellipsis ${voided ? "c-secondary" : "c-primary"}`}>{s.customer || "No name"}</p>
                  <p className="t-caption">
                    {timeLabel(s.time)}
                    {s.pending ? " · saving…" : ""}
                  </p>
                  {voided && <span className="tag tag--muted">Voided</span>}
                </div>
                <span className="col-paid t-small">{s.method}</span>
                <span className={`col-total t-body-strong ${voided ? "strike c-secondary" : "c-primary"}`}>{money(s.total)}</span>
                {open ? <ChevronUpIcon className="col-chev" /> : <ChevronDownIcon className="col-chev" />}
              </button>
              {open && (
                <>
                  <div style={{ padding: "0 16px 12px" }}>
                    {s.lines.map((l, i) => (
                      <div className="sale-line" key={i}>
                        <div className="stack-2" style={{ flex: 1, minWidth: 0 }}>
                          <p className="t-small">
                            {l.qty} × {l.name}
                          </p>
                          <p className="t-caption c-secondary">
                            {l.artist}
                            {l.priceNote ? ` · ${l.priceNote}` : ""}
                          </p>
                        </div>
                        <p className="t-small nowrap">{money(l.qty * l.price)}</p>
                      </div>
                    ))}
                    {s.method === "Cash" && s.cashReceived != null && (
                      <p className="t-caption c-secondary" style={{ paddingTop: 6 }}>
                        Cash {money(s.cashReceived)} · change {money(s.changeGiven || 0)}
                      </p>
                    )}
                    {voided && s.voidReason && <p className="t-caption c-secondary" style={{ paddingTop: 6 }}>Voided: {s.voidReason}</p>}
                  </div>
                  {!voided && !closed && (
                    <div className="row" style={{ justifyContent: "flex-end", padding: "0 16px 12px" }}>
                      <button className="btn btn--small-danger" onClick={() => setVoiding(s)}>Void sale</button>
                    </div>
                  )}
                </>
              )}
            </div>
          );
        })}
      </section>

      <section className="card" style={{ padding: "16px 16px 8px" }}>
        <div className="row between" style={{ paddingBottom: 12 }}>
          <p className="t-heading">Earned by artist</p>
          <p className="t-caption c-secondary">{plural(sum.artists.length, "artist")}</p>
        </div>
        <SearchField value={artistQuery} onChange={setArtistQuery} placeholder="Search artists" />
        <div style={{ height: 8 }} />
        {artists.map(([artist, amt]) => (
          <div className="artist-row" key={artist}>
            <p className="t-small-strong" style={{ flex: 1 }}>{artist}</p>
            {amt > 0 ? <p className="t-body-strong">{money(amt)}</p> : <p className="t-small c-secondary">No sales</p>}
          </div>
        ))}
      </section>

      {!closed && (
        <div className="stack-4" style={{ gap: 6, alignItems: "center" }}>
          <Button variant="secondary" onClick={onCloseOut}>Close out fair</Button>
          <p className="t-caption c-secondary">Count the cash box and lock this log at the end of the day.</p>
        </div>
      )}

      {voiding && (
        <VoidSheet
          sale={voiding}
          onClose={() => setVoiding(null)}
          onConfirm={(reason) => {
            onVoid(voiding, reason);
            setVoiding(null);
            setOpenId(null);
          }}
        />
      )}
    </main>
  );
}

const VOID_REASONS = ["Rang up wrong", "Customer changed mind", "Logged twice", "Other"];

function VoidSheet({ sale, onClose, onConfirm }: { sale: Sale; onClose: () => void; onConfirm: (reason: string) => void }) {
  const [reason, setReason] = useState(VOID_REASONS[0]);
  const n = sale.lines.reduce((a, l) => a + l.qty, 0);
  const who = sale.customer ? `${sale.customer}'s` : "this";
  return (
    <Sheet onClose={onClose} handle={false}>
      <div style={{ height: 10 }} />
      <p className="t-heading">Void {who} sale?</p>
      <p className="t-small c-secondary">
        {money(sale.total)} · {sale.method} · {timeLabel(sale.time)} · {plural(n, "item")}
      </p>
      <p className="t-small-strong">Reason</p>
      <div className="chips">
        {VOID_REASONS.map((r) => (
          <Chip key={r} label={r} selected={reason === r} onClick={() => setReason(r)} />
        ))}
      </div>
      <div className="note-warn">
        The {plural(n, "item")} go back into stock and the sale stops counting toward totals.{" "}
        {sale.method === "Cash" ? `If they paid, give back ${money(sale.total)} from the cash box.` : `If they paid, refund ${money(sale.total)} from the collective's ${sale.method} yourself.`}
      </div>
      <Button onClick={() => onConfirm(reason)}>Void sale · {money(sale.total)}</Button>
      <Button variant="ghost" onClick={onClose}>Keep sale</Button>
    </Sheet>
  );
}

/** 06 Close out fair */
export function CloseOutScreen({ data, onClose, onBack, busy }: { data: FairData; onClose: (counted: number) => void; onBack: () => void; busy: boolean }) {
  const sum = summarize(data);
  const float = data.fair.startingCash || 0;
  const expected = float + sum.byMethod.Cash.total;
  const [counted, setCounted] = useState("");
  const c = parseMoney(counted);
  const diff = c != null ? c - expected : null;

  return (
    <main className="screen screen--flow" style={{ paddingTop: 24 }}>
      <header className="stack-4">
        <h1 className="t-title" style={{ margin: 0 }}>Close out</h1>
        <p className="t-small c-secondary">
          {data.fair.name} · {plural(sum.salesCount, "sale")} · {money(sum.revenue)}
        </p>
      </header>
      <section className="card card--pad" style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        <p className="t-heading">Cash box</p>
        <div className="kv"><span>Starting cash (float)</span><span>{money(float)}</span></div>
        <div className="kv"><span>Cash sales</span><span>{money(sum.byMethod.Cash.total)}</span></div>
        <div className="total-row" style={{ borderTop: "1px solid var(--color-border-default)", paddingTop: 8 }}>
          <span>Should be in the box</span>
          <span>{money(expected)}</span>
        </div>
        <label className="field">
          <span className="field__label">Counted in the box</span>
          <input className="field__input" inputMode="decimal" value={counted} placeholder="$0.00" onChange={(e) => setCounted(e.target.value)} />
        </label>
        {diff != null && (
          <div className={Math.abs(diff) < 0.005 ? "callout-ok" : "callout-warn"} style={{ padding: "10px 14px", borderRadius: 10 }}>
            <span className="t-small-strong">Difference</span>
            <span className="t-small-strong">
              {Math.abs(diff) < 0.005 ? "$0.00 · matches" : `${diff > 0 ? "+" : "−"}${money(Math.abs(diff))} · ${diff > 0 ? "over" : "short"}`}
            </span>
          </div>
        )}
      </section>
      <section className="card card--pad" style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        <p className="t-heading">Collective account</p>
        <div className="kv"><span>Zelle ({plural(sum.byMethod.Zelle.count, "sale")})</span><span>{money(sum.byMethod.Zelle.total)}</span></div>
        <div className="kv"><span>Venmo ({plural(sum.byMethod.Venmo.count, "sale")})</span><span>{money(sum.byMethod.Venmo.total)}</span></div>
        <p className="t-caption c-secondary">Check these against the Zelle and Venmo apps. Each artist's share is in Earned by artist on the sales log.</p>
      </section>
      <div className="stack-4" style={{ gap: 8, alignItems: "center" }}>
        <Button disabled={c == null || busy} onClick={() => c != null && onClose(c)}>{busy ? "Closing…" : "Close fair"}</Button>
        <Button variant="ghost" onClick={onBack}>Back to sales log</Button>
        <p className="t-caption c-secondary" style={{ textAlign: "center" }}>Closing locks the sales log and moves this fair to Past fairs.</p>
      </div>
    </main>
  );
}
