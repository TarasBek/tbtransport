/* 📦 Shapes of loads as the database functions (supabase/market.sql) return them. Only what the code reads. */
export type Iso = string;

export interface Stars {
  avg?: number;
  n: number;
}
export interface Trust {
  verified?: boolean;
  ins_until?: Iso | null;
  done?: number;
  cancels?: number;
  pay?: { n: number; ontime: number; late?: number } | null;
}
export interface Person {
  id?: string;
  name?: string;
  vehicle?: string;
  company?: string;
  phone?: string;
  vat?: string | null;
  stars?: Stars;
  trust?: Trust;
  firm?: {
    ins?: string;
    addr?: string;
    zip?: string;
    city?: string;
    country?: string;
    email?: string;
    gisa?: string;
    vies?: string;
  };
}
export interface LoadStop {
  t: 'l' | 'u';
  label: string;
  date?: Iso;
  time?: string;
  lat?: number;
  lng?: number;
}
export interface LoadInfo {
  cargo?: string;
  qty?: number;
  pack?: string;
  l?: number;
  w?: number;
  h?: number;
  body?: string;
  temp?: string;
  req?: string[];
  pay?: number;
  stops?: LoadStop[];
  fm?: boolean;
  tm?: boolean;
}
export interface Bid {
  driver: string;
  price: number;
  name?: string;
  vehicle?: string;
  partner?: boolean;
  stars?: Stars;
  trust?: Trust;
  away?: number | null;
  busy?: boolean;
  counter?: number | null;
}
export interface Invoice {
  no: string;
  date?: Iso;
  total: number;
  net?: number;
  vat?: number;
  due: Iso;
  /** the invoice as it was made */
  doc?: import('./docs.model').InvoiceDoc;
}
export type LoadStatus =
  'open' | 'taken' | 'onway' | 'loaded' | 'delivered' | 'cancelled' | 'declined';
export interface Load {
  id: string;
  status: LoadStatus;
  from_label: string;
  to_label: string;
  from_addr?: string;
  to_addr?: string;
  from_lat: number;
  from_lng: number;
  to_lat: number;
  to_lng: number;
  load_date: Iso;
  load_time?: string;
  unload_date?: Iso;
  unload_time?: string;
  km?: number | null;
  weight?: number | null;
  price?: number | null;
  agreed?: number | null;
  created_at: Iso;
  own?: boolean;
  other?: Person | null;
  info?: LoadInfo;
  note?: string;
  priv?: string;
  stops_addr?: string[];
  company?: string;
  stars?: Stars;
  trust?: Trust;
  /** offered to this driver personally */
  direct?: boolean;
  /** first for the dispatcher's own drivers */
  first?: boolean;
  my_bid?: number | null;
  my_bid_no?: boolean;
  my_counter?: number | null;
  bids?: Bid[];
  order_ok_at?: Iso | null;
  at_from?: Iso | null;
  at_to?: Iso | null;
  pod?: { url: string }[];
  inv?: Invoice | null;
  paid_at?: Iso | null;
  pay_sent_at?: Iso | null;
  rated?: number;
  /** the load was handed to a driver of the user's fleet */
  crew?: boolean;
  crew_of?: { id: string; name?: string } | null;
  cancelled?: boolean;
  delivered_at?: Iso | null;
  /** where the driver was last seen (dispatcher's side) */
  pos_lat?: number | null;
  pos_lng?: number | null;
  pos_at?: Iso | null;
}
/** a driver as the dispatcher sees them: own («partners») or free right now */
export interface Driver {
  id: string;
  name?: string;
  company?: string;
  vehicle?: string;
  phone?: string;
  stars?: Stars;
  trust?: Trust;
  place?: string;
  updated_at?: Iso;
  busy?: boolean;
  free_at?: Iso | null;
  n?: number;
  last?: Iso | null;
  lat?: number;
  lng?: number;
}
export interface LogistStats {
  done: number;
  sum: number;
  km: number;
  posted: number;
  cancelled: number;
  open_sum: number;
  late?: number;
  months: { m: string; sum: number }[];
  drivers: { name: string; n: number; sum: number }[];
}
/** a driver's invoice in the dispatcher's list */
export interface DriverInvoice {
  id: string;
  inv: Invoice;
  company?: string;
  name?: string;
  vat?: string;
  from_label: string;
  to_label: string;
  load_date: Iso;
  paid_at?: Iso | null;
  pay_sent_at?: Iso | null;
}
