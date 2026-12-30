/* 📄 Documents of a load as plain data: transport order, invoice, e-CMR. Texts on them are German / English:
   that is what dispatchers and accountants read. */
export interface Party {
  company: string;
  name: string;
  phone: string;
  vat: string;
  email: string;
  addr: string;
  zip: string;
  city: string;
  country: string;
  vies: string;
  gisa: string;
}
interface DocPlace {
  label: string;
  addr: string;
  date?: string | null;
  time?: string | null;
}
interface DocStop {
  type: 'l' | 'u';
  label: string;
  addr?: string;
  date?: string;
  time?: string;
}
export interface OrderDoc {
  no: string;
  date: string;
  logist: Party;
  driver: Party;
  from: DocPlace;
  to: DocPlace;
  stops?: DocStop[];
  cargo: string[];
  km?: number | null;
  price: number;
  pay: number | string;
  note?: string;
  priv?: string;
  ok: { logist: string; driver: string | null };
}
interface InvoiceLine {
  text: string;
  net: number;
}
export interface InvoiceDoc {
  no: string;
  date: string;
  due: string;
  service: string;
  /** the last day, when the invoice covers several trips */
  serviceTo?: string;
  /** payable this many days after the client got the documents: then no exact day is printed */
  dueDays?: number;
  /** a discount on the whole invoice (quick payment): its %, the sum before it and what it takes off */
  cut?: { pct: number; gross: number; sum: number };
  ref?: string;
  seller: Party;
  buyer: Party;
  lines: InvoiceLine[];
  rate: number | string;
  note?: string;
  net: number;
  vat: number;
  total: number;
  /** name – the account holder, bank – the name of the bank */
  bank?: { iban?: string; bic?: string; name?: string; bank?: string };
}
/** a signature on the e-CMR: strokes are lines of points in a 1000 × 400 box */
export interface Signature {
  signed?: string | null;
  name?: string;
  company?: string;
  contact?: string;
  remarks?: string;
  geo?: { lat: number; lng: number } | null;
  dist?: number | null;
  same_device?: boolean;
  strokes?: [number, number][][];
}
export interface EcmrDoc {
  no: string;
  date: string;
  logist: Party;
  driver: Party;
  vehicle?: string;
  drv?: string;
  from: DocPlace;
  to: DocPlace;
  cargo: string[];
  note?: string;
  sigs: { sender?: Signature; receiver?: Signature };
}
export type AnyDoc =
  | { kind: 'order'; doc: OrderDoc }
  | { kind: 'invoice'; doc: InvoiceDoc }
  | { kind: 'bill'; doc: InvoiceDoc }
  | { kind: 'ecmr'; doc: EcmrDoc };
