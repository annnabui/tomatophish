export type Method = "Zelle" | "Venmo" | "Cash";
export const METHODS: Method[] = ["Zelle", "Venmo", "Cash"];

export type FairStatus = "Upcoming" | "Open" | "Closed";

export interface Fair {
  id: string;
  name: string;
  date: string; // YYYY-MM-DD
  location?: string;
  status: FairStatus;
  startingCash: number;
  countedCash: number | null;
  revenue: number;
  salesCount: number;
}

export interface Item {
  code: string; // kept internally to tie sales back to the sheet; staff never type it
  artist: string;
  name: string;
  type: string; // normalized category, e.g. "Prints"
  price: number | null; // null = pay what you want
  priceText?: string; // what the sheet says when the price isn't a plain number
  qtyLeft: number | null; // null = not counted
  notes?: string;
  imageUrl?: string;
}

export interface SaleLine {
  code: string;
  artist: string;
  name: string;
  qty: number;
  listPrice: number | null;
  price: number; // price charged, each
  priceNote?: string;
}

export interface Sale {
  id: string;
  fairId: string;
  time: string; // ISO
  customer: string;
  method: Method;
  total: number;
  status: "Completed" | "Voided";
  voidReason?: string;
  cashReceived?: number | null;
  changeGiven?: number | null;
  lines: SaleLine[];
  pending?: boolean; // saved on this phone, not yet in the sheet
}

export interface FairData {
  fair: Fair;
  items: Item[];
  sales: Sale[];
}

export interface CartLine {
  item: Item;
  qty: number;
  price: number; // each
  priceNote?: string;
}
