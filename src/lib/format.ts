export const money = (n: number) =>
  "$" + (Math.round(n * 100) / 100).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** "$10" for whole dollars, "$1.50" otherwise — matches the item cards. */
export const shortMoney = (n: number) => (Number.isInteger(n) ? "$" + n : money(n));

export const parseMoney = (s: string): number | null => {
  const n = parseFloat(s.replace(/[^0-9.]/g, ""));
  return Number.isFinite(n) ? Math.round(n * 100) / 100 : null;
};

export const timeLabel = (iso: string) =>
  new Date(iso).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" }).toLowerCase();

export const todayISO = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

export const dateLabel = (ymd: string, withYear = true) => {
  const [y, m, d] = ymd.split("-").map(Number);
  if (!y) return ymd;
  return new Date(y, m - 1, d).toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    ...(withYear ? { year: "numeric" } : {}),
  });
};

/** Lists artists as "EMMA and JAX" / "EMMA, JAX and REN". */
export const joinNames = (names: string[]) =>
  names.length <= 1 ? names.join("") : names.slice(0, -1).join(", ") + " and " + names[names.length - 1];

const TYPE_RULES: [RegExp, string][] = [
  [/button|pin\b|pins/i, "Buttons"],
  [/sticker/i, "Stickers"],
  [/postcard/i, "Postcards"],
  [/poster/i, "Posters"],
  [/zine|book/i, "Books & zines"],
  [/jewel|earring|necklace|ring\b|bracelet|charm/i, "Jewelry"],
  [/bag|tote|pouch|fabric|textile/i, "Bags & fabric"],
  [/print|riso|litho|etching|woodblock|inkjet|screen/i, "Prints"],
];
export const TYPE_ORDER = ["Prints", "Postcards", "Posters", "Buttons", "Stickers", "Books & zines", "Jewelry", "Bags & fabric", "Misc"];

/** Turns the sheet's free-text Item Type ("riso, prints") into a filter category. */
export const normalizeType = (raw: string) => {
  for (const [re, label] of TYPE_RULES) if (re.test(raw || "")) return label;
  return "Misc";
};
