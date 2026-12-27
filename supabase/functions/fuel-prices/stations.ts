// The official price lists → short stations, and which of them lie along a road. No network here: tests/unit/fuel.test.ts.
/** [lat, lon, € per litre, name, town, "YYYY-MM-DD" of the price or ""] */
export type Station = [number, number, number, string, string, string];
type Row = Record<string, unknown>;

const str = (v: unknown) => String(v ?? '').trim();
const dec = (v: unknown) => parseFloat(str(v).replace(',', '.')) || 0;
const sane = (s: Station) => s[2] > 0.5 && s[2] < 4 && s[0] > 27 && s[0] < 72 && s[1] > -19 && s[1] < 45;

/** Spain, ministry: numbers with a comma; "R" = only for members of a cooperative */
export function spain(j: { ListaEESSPrecio?: Row[] }): Station[] {
  return (j.ListaEESSPrecio ?? []).filter((x) => str(x['Tipo Venta']) !== 'R')
    .map((x): Station => [dec(x['Latitud']), dec(x['Longitud (WGS84)']), dec(x['Precio Gasoleo A']), str(x['Rótulo']), str(x['Municipio'] || x['Localidad']), ''])
    .filter(sane);
}
/** France, ministry: no brand, so the street stands for the name */
export function france(j: Row[]): Station[] {
  return j.map((x): Station => {
    const g = (x.geom ?? {}) as { lat?: number; lon?: number };
    return [dec(g.lat), dec(g.lon), dec(x.gazole_prix), str(x.adresse), str(x.ville), str(x.gazole_maj).slice(0, 10)];
  }).filter(sane);
}

const KM = 111.32;
/** stations at most <km> from the line (points a few km apart at most) */
export function along(line: [number, number][], all: Station[], km: number): Station[] {
  const la = line.map((p) => p[0]), lo = line.map((p) => p[1]), pad = km / KM, padLon = pad * 3;
  const box = [Math.min(...la) - pad, Math.max(...la) + pad, Math.min(...lo) - padLon, Math.max(...lo) + padLon];
  return all.filter((s) => {
    if (s[0] < box[0] || s[0] > box[1] || s[1] < box[2] || s[1] > box[3]) return false;
    const kx = KM * Math.cos((s[0] * Math.PI) / 180);
    for (let i = 1; i < line.length; i++) {
      const ax = (line[i - 1][1] - s[1]) * kx, ay = (line[i - 1][0] - s[0]) * KM, dx = (line[i][1] - s[1]) * kx - ax, dy = (line[i][0] - s[0]) * KM - ay;
      const t = Math.max(0, Math.min(1, -(ax * dx + ay * dy) / (dx * dx + dy * dy || 1)));
      if ((ax + t * dx) ** 2 + (ay + t * dy) ** 2 <= km * km) return true;
    }
    return false;
  });
}
