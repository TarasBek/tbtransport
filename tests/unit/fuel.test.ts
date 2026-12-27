/* The official price lists as the ministries send them → short stations along a road (supabase/functions/fuel-prices). */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { along, france, spain } from '../../supabase/functions/fuel-prices/stations.ts';

test('Spain: numbers with a comma; stations only for members and without diesel are left out', () => {
  const row = { Latitud: '41,650000', 'Longitud (WGS84)': '-0,880000', 'Precio Gasoleo A': '1,299', 'Rótulo': 'BALLENOIL', Municipio: 'Zaragoza', 'Tipo Venta': 'P' };
  const got = spain({ ListaEESSPrecio: [row, { ...row, 'Tipo Venta': 'R' }, { ...row, 'Precio Gasoleo A': '' }] });
  assert.deepEqual(got, [[41.65, -0.88, 1.299, 'BALLENOIL', 'Zaragoza', '']]);
  assert.deepEqual(spain({}), []);
});
test('France: price as a number or text, the day of the price', () => {
  const row = { geom: { lat: 43.773, lon: -0.567 }, adresse: 'Rue A', ville: 'Dax', gazole_prix: '1.969', gazole_maj: '2026-12-11T10:48:16+01:00' };
  assert.deepEqual(france([row, { ...row, geom: null }]), [[43.773, -0.567, 1.969, 'Rue A', 'Dax', '2026-12-11']]);
});
test('only stations within a few km of the road', () => {
  const s = (lat: number, lon: number) => [lat, lon, 1.5, '', '', ''] as [number, number, number, string, string, string];
  const line: [number, number][] = [[41, 0], [41, 1], [42, 1]];
  const got = along(line, [s(41.03, 0.5), s(41.2, 0.5), s(41.5, 1.05), s(41.5, 1.2), s(43, 1)], 5);
  assert.deepEqual(got.map((x) => [x[0], x[1]]), [[41.03, 0.5], [41.5, 1.05]]);
});
