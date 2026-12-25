/* 💶 Expenses logic now lives in ng/src/app/lib/expenses.ts (one copy for the old and the new app).
   The old page still shows Ukrainian names, so they are added here. */
import { VIG, vigLen, type VigType } from '../../../ng/src/app/lib/expenses';
export { netOf, vrDef, vigEnd, VIGK } from '../../../ng/src/app/lib/expenses';

const COUNTRY: Record<string, string> = { AT: 'Австрія', CZ: 'Чехія', SK: 'Словаччина', HU: 'Угорщина', SI: 'Словенія', CH: 'Швейцарія', BG: 'Болгарія', RO: 'Румунія', MD: 'Молдова' };
const LEN: Record<string, string> = { d1: '1 день', d7: '7 днів', d10: '10 днів', d15: '15 днів', d30: '30 днів', d90: '90 днів', d365: 'Рік (365 днів)', m1: 'Місяць', m2: '2 місяці', m3: '3 місяці', m6: '6 місяців', m12: 'Рік (12 місяців)', cal: 'Рік (до 31.01)' };
const label = (cc: string, t: VigType): string => (cc === 'RO' && t[0] === 'y' ? '12 місяців' : LEN[vigLen(t)]);
/** the old page's table: country → [name, [code, name][]] */
export const VIGC: Record<string, [string, [string, string][]]> = Object.fromEntries(Object.keys(VIG).map((cc) => [cc, [COUNTRY[cc], VIG[cc].map((t) => [t[0], label(cc, t)] as [string, string])]]));
