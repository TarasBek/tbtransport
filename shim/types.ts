/* Shapes of the data the app works with – as the database functions (supabase/market.sql) return them.
   Only what the code reads; the database may send more. */

export type Iso = string; // '2026-12-24' or a full timestamp

export interface Firm { addr?: string; zip?: string; city?: string; country?: string; email?: string; gisa?: string; vies?: string; /** link to the CMR insurance policy file */ ins?: string }
export interface Stars { avg?: number; n: number }
/** why the other side can be trusted: checked company, insurance, done trips, payments, cancellations */
export interface Trust { verified?: boolean; ins_until?: Iso | null; done?: number; cancels?: number; pay?: { n: number; ontime: number; late?: number } | null }

/** a person in tb_people (driver or dispatcher) as tb_me / the other side of a load show it */
export interface Person {
  id?: string; user_id?: string; role?: 'driver' | 'logist';
  name?: string; company?: string; phone?: string; vehicle?: string | null;
  vat?: string | null; vat_status?: 'pending' | 'review' | 'ok' | 'no' | 'blocked' | null; vat_note?: string | null; vat_address?: string | null;
  firm?: Firm; ins_company?: string | null; ins_until?: Iso | null; admin?: boolean; stars?: Stars; trust?: Trust;
}

/** a party on a document: everything as plain text */
export interface Party { company: string; name: string; phone: string; vat: string; email: string; addr: string; zip: string; city: string; country: string; vies: string; gisa: string }

export interface Place { label: string; addr: string; date?: Iso | null; time?: string | null }
export interface Stop { type: 'l' | 'u'; label: string; addr?: string; date?: Iso; time?: string }

export interface OrderDoc {
  no: string; date: Iso; logist: Party; driver: Party; from: Place; to: Place; stops?: Stop[];
  cargo: string[]; km?: number | null; price: number; pay: number | string; note?: string; priv?: string;
  ok: { logist: Iso; driver: Iso | null };
}
export interface InvoiceLine { text: string; net: number }
export interface InvoiceDoc {
  no: string; date: Iso; due: Iso; service: Iso; ref?: string; seller: Party; buyer: Party; lines: InvoiceLine[];
  rate: number | string; note?: string; net: number; vat: number; total: number; bank?: { iban?: string; bic?: string; name?: string };
}
/** a signature on the e-CMR: strokes are lines of points in a 1000 × 400 box */
export interface Signature { signed?: Iso | null; name?: string; company?: string; contact?: string; remarks?: string; geo?: { lat: number; lng: number } | null; dist?: number | null; same_device?: boolean; strokes?: [number, number][][] }
export interface EcmrDoc {
  no: string; date: Iso; logist: Party; driver: Party; vehicle?: string; drv?: string; from: Place; to: Place;
  cargo: string[]; note?: string; sigs: { sender?: Signature; receiver?: Signature };
}

/** a load as tb_loads_mine / tb_loads_board give it */
export interface Load {
  id: string; status: 'open' | 'taken' | 'onway' | 'loaded' | 'delivered' | 'cancelled' | 'declined';
  from_label: string; to_label: string; from_addr?: string; to_addr?: string; from_lat: number; from_lng: number; to_lat: number; to_lng: number;
  load_date: Iso; load_time?: string; unload_date?: Iso; unload_time?: string; km?: number | null; weight?: number | null;
  price?: number | null; agreed?: number | null; created_at: Iso; own?: boolean; other?: Person | null;
}
