/* 🛠 What the app owner sees (database functions tb_admin_stats, tb_firms; table feedback). No money of other people. */
export interface OwnerTotals {
  users: number;
  new7: number;
  new30: number;
  act1: number;
  act7: number;
  act30: number;
  confirmed: number;
  u_push: number;
  u_trips: number;
  u_exp: number;
  u_status: number;
  u_groups: number;
  u_loads: number;
  drivers: number;
  logists: number;
  trips?: number;
  km?: number;
  expenses?: number;
}
export interface OwnerPerson {
  name?: string;
  email: string;
  company?: string;
  role?: string;
  admin?: boolean;
  active?: string | null;
  created?: string;
  trips?: number;
  km?: number;
  expenses?: number;
  posted?: number;
  driven?: number;
  groups?: number;
  status?: boolean;
  build?: number | null;
  push?: boolean;
  lang?: string | null;
  confirmed?: boolean;
}
export interface OwnerStats {
  at: string;
  totals: OwnerTotals;
  loads: {
    total: number;
    open: number;
    active: number;
    delivered: number;
    cancelled: number;
    bids: number;
    ratings: number;
    stars?: number | null;
  };
  people?: OwnerPerson[];
  activity?: { d: string; users: number; edits: number }[];
  signups?: { w: string; n: number }[];
  builds?: { b: number | null; n: number }[];
  langs?: { l: string; n: number }[];
  groups: number;
  ideas: { total: number; open: number };
}
export interface Idea {
  id: number;
  email?: string | null;
  text: string;
  page?: string | null;
  created_at: string;
  done: boolean;
}
export interface FirmCheck {
  id: string;
  role?: 'driver' | 'logist';
  company?: string;
  vat?: string | null;
  status: string;
  note?: string | null;
  address?: string | null;
  firm?: { addr?: string; zip?: string; city?: string; country?: string; gisa?: string };
  ins_company?: string | null;
  ins_until?: string | null;
  ins_url?: string | null;
  name?: string;
  phone?: string;
  email?: string;
  loads: number;
  stars?: { n: number; avg: number } | null;
}
