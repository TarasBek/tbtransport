/* 🧮 Is a load worth it: diesel, € per km, what is left, compared with the driver's own minimum rate. One way only. */
export interface CalcIn {
  km: number;
  offer: number | null;
  rate: number | null;
  cons: number | null;
  diesel: number | null;
}
export interface CalcOut {
  liters: number | null;
  fuel: number | null;
  perKm: number | null;
  left: number | null;
  byRate: number | null;
  verdict: 'ok' | 'bad' | null;
  diff: number;
}

export function calc(x: CalcIn): CalcOut {
  const liters = x.cons ? (x.km * x.cons) / 100 : null;
  const fuel = liters !== null && x.diesel ? liters * x.diesel : null;
  const perKm = x.offer && x.km ? x.offer / x.km : null;
  const left = x.offer && fuel !== null ? x.offer - fuel : null;
  const byRate = x.rate ? x.km * x.rate : null;
  const verdict = x.offer && byRate !== null ? (x.offer >= byRate ? 'ok' : 'bad') : null;
  return {
    liters,
    fuel,
    perKm,
    left,
    byRate,
    verdict,
    diff: x.offer && byRate !== null ? Math.abs(x.offer - byRate) : 0,
  };
}
