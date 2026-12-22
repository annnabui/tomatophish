import type { Fair } from "../types";
import { ArrowIcon, ChevronRightIcon } from "../icons";
import { dateLabel, money } from "../lib/format";

type Props = {
  today: Fair | null;
  past: Fair[];
  upcoming: Fair[];
  todayItemCount: number | null;
  onStart: () => void;
  onOpenPast: (fair: Fair) => void;
};

export function FairsScreen({ today, past, upcoming, todayItemCount, onStart, onOpenPast }: Props) {
  return (
    <main className="screen">
      <header className="stack-4">
        <h1 className="t-title" style={{ margin: 0 }}>Fairs</h1>
        <p className="t-small c-secondary">{today ? "Tap today's fair to start selling." : "No fair today."}</p>
      </header>

      {today && (
        <button className="fair-today" onClick={onStart}>
          <span className="tag tag--accent">Today</span>
          <p className="t-heading">{today.name}</p>
          <p className="t-small c-secondary">
            Today{todayItemCount != null ? ` · ${todayItemCount} items to sell` : ""}
            {today.salesCount ? ` · ${today.salesCount} sales so far` : ""}
          </p>
          <span className="row c-accent" style={{ gap: 6, paddingTop: 4 }}>
            <span className="t-label">Start selling</span>
            <ArrowIcon />
          </span>
        </button>
      )}

      {upcoming.length > 0 && (
        <>
          <p className="t-small-strong c-secondary">Coming up</p>
          <div className="stack-4" style={{ gap: 8 }}>
            {upcoming.map((f) => (
              <div key={f.id} className="fair-past">
                <div className="stack-2" style={{ flex: 1, minWidth: 0 }}>
                  <p className="t-body-strong">{f.name}</p>
                  <p className="t-caption c-secondary">{f.date ? dateLabel(f.date) : "Date to be set"}</p>
                </div>
              </div>
            ))}
          </div>
        </>
      )}

      <p className="t-small-strong c-secondary">Past fairs</p>
      <div className="stack-4" style={{ gap: 8 }}>
        {past.length === 0 && <p className="t-small c-secondary">None yet.</p>}
        {past.map((f) => (
          <button key={f.id} className="fair-past" onClick={() => onOpenPast(f)}>
            <div className="stack-2" style={{ flex: 1, minWidth: 0 }}>
              <p className="t-body-strong">{f.name}</p>
              <p className="t-caption c-secondary">{f.date ? dateLabel(f.date) : ""}</p>
            </div>
            <div className="stack-2" style={{ alignItems: "flex-end" }}>
              <p className="t-body-strong nowrap">{money(f.revenue)}</p>
              <p className="t-caption c-secondary nowrap">{f.salesCount} {f.salesCount === 1 ? "sale" : "sales"}</p>
            </div>
            <ChevronRightIcon className="c-secondary" />
          </button>
        ))}
      </div>

      <p className="t-caption c-secondary">A fair shows up here when you add a tab for it in the inventory sheet.</p>
    </main>
  );
}
