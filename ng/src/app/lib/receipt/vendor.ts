/* Who sold it and which category it is: a known brand, else the first row that looks like a name. */
import { words } from './text';

const BRANDS: Record<string, string[]> = {
  Diesel:
    'OMV,Shell,BP,Aral,Eni,Agip,JET,Avia,Avanti,Turmöl,Genol,Diskont,Orlen,Lotos,Moya,Amic,Circle K,Esso,TotalEnergies,Total,Galp,Repsol,Cepsa,Moeve,Ballenoil,Plenoil,Petroprix,MOL,Slovnaft,Benzina,EuroOil,Tank ONO,Robin Oil,Lukoil,Q8,Tamoil,IP,Petrol,INA,Tifon,Socar,Rompetrol,Gulf,Star,Westfalen,HEM,Raiffeisen,BayWa,Hoyer,Intermarché,Prio,Doil'.split(
      ',',
    ),
  'Maut/Vignette':
    'ASFINAG,Via Verde,Autostrade,Brisa,Ascendi,Sanef,Vinci,APRR,Abertis,Autopistas,Toll Collect,DARS,edalnice,e-TOLL'.split(
      ',',
    ),
  Unterkunft: ['Ibis', 'B&B Hotel', 'Motel One', 'Hotel'],
  'Spesen/Essen':
    "McDonald's,McDonalds,Burger King,KFC,Subway,Nordsee,Autogrill,Rosenberger,Landzeit,Tank & Rast,Lidl,Hofer,Aldi,Billa,Spar,Eurospar,Interspar,Penny,Rewe,Edeka,Netto,Kaufland,Biedronka,Mercadona,Pingo Doce,Continente,Carrefour,Tesco,Albert".split(
      ',',
    ),
  'Service/Reparatur': ['ATU', 'Forstinger', 'Birner', 'Bosch Service', 'Norauto', 'Autodoc'],
};
const CAT_WORDS: [RegExp, string][] = [
  [
    words('w[äa]sche|waschanlage|autow[äa]sche|car ?wash|lavagem|lavado|myjnia|my[čc]ka'),
    'Waschen',
  ],
  [
    words(
      '(?:strecken)?maut|(?:jahres|monats|tages)?vignette|peaje|portagem|p[ée]age|pedaggio|autostrada|myto|m[ýy]tn[ée]|d[áa]lni[čc]n[íi]',
    ),
    'Maut/Vignette',
  ],
  [
    words('hotel|pension|[üu]bernachtung|zimmer|alojamento|hostel|motel|nocleg|ortstaxe'),
    'Unterkunft',
  ],
  [
    words(
      'parken|parkhaus|parkgeb[üu]hr|parkschein|parking|estacionamento|parkovi[šs]t[ěe]|parcheggio',
    ),
    'Parken',
  ],
  [
    words(
      'restaurant|restaurante|ristorante|caf[eé]|imbiss|b[äa]ckerei|speisen|getr[äa]nke|kaffee|coffee|sandwich',
    ),
    'Spesen/Essen',
  ],
];
const FUEL_WORD = words(
  'diesel|gas[oó]leo|gasolio|gazole|nafta|adblue|motorov[áa] nafta|zapfs[äa]ule|s[äa]ule|olej nap[ęe]dowy|eurosuper|benzin',
);
/** printed in capitals on Polish and Austrian receipts («on» is also an English word) */
const FUEL_CODE = words('ON|DK|B7', 'u');
const COMPANY = words(
  'gmbh|ges\\.?m\\.?b\\.?h|ag|kg|og|e\\.?u|sp\\. ?z ?o\\. ?o|s\\.?r\\.?[ol]|s\\.?a|s\\.?p\\.?a|lda|s\\.?l|kft|d\\.?o\\.?o|ltd|sarl|sas|a\\.?s',
);
const NOT_NAME = words(
  'rechnung|kassenbon|kassabon|beleg|quittung|bon|willkommen|herzlich|danke|vielen dank|kopie|duplikat|receipt|invoice|factura|fatura|faktura|paragon|fiskalny|recibo|scontrino|ticket|da[ňn]ov[ýy]|doklad|uid|atu|tel|telefon|datum|kundenbeleg|h[äa]ndlerbeleg',
);
/** the shop's name is printed at the top */
const HEAD = 8;
const MAX_NAME = 40;

const TOTAL_ROW = /\d|pagar|payer|betrag|ttc/i;
const escape = (s: string): string => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const LIST = Object.entries(BRANDS)
  .flatMap(([cat, names]) =>
    names.map((name) => ({ name, cat, re: words(escape(name).replace(/O/g, '[O0]')) })),
  )
  .sort((a, b) => b.name.length - a.name.length); /* «TotalEnergies» before «Total» */

function brandOf(rows: string[]): { name: string; cat: string } | undefined {
  const hit = (row: string) =>
    LIST.find(
      (b) =>
        b.re.test(row) &&
        !(b.name === 'Total' && TOTAL_ROW.test(row)) &&
        !(b.name === 'Netto' && /\d/.test(row)),
    );
  for (const row of rows.slice(0, HEAD)) {
    const b = hit(row);
    if (b) return b;
  }
  /* further down only long names: short ones are ordinary words there */
  return LIST.find(
    (b) => b.name.length > 5 && b.cat !== 'Spesen/Essen' && rows.some((r) => b.re.test(r)),
  );
}

function firstName(rows: string[]): string | undefined {
  const names = rows
    .slice(0, HEAD)
    .filter((r) => /\p{L}{3,}/u.test(r) && !/\d{3,}/.test(r) && !NOT_NAME.test(r));
  const best = names.find((r) => COMPANY.test(r)) ?? names[0];
  return best?.trim().slice(0, MAX_NAME);
}

export function findVendor(
  rows: string[],
  all: string,
  liters: boolean,
): { vendor?: string; cat?: string } {
  const brand = brandOf(rows);
  const word = CAT_WORDS.find(([re]) => re.test(all))?.[1];
  const fuel = liters || FUEL_WORD.test(all) || FUEL_CODE.test(all);
  let cat = brand?.cat;
  /* a petrol station also sells food, vignettes and car washes */
  if (cat === 'Diesel' && !fuel && word) cat = word;
  /* a supermarket or an unknown name with litres is a petrol station */
  if ((!cat || cat === 'Spesen/Essen') && liters && FUEL_WORD.test(all)) cat = 'Diesel';
  cat ??= fuel && word !== 'Maut/Vignette' ? 'Diesel' : word;
  return { vendor: brand?.name ?? firstName(rows), cat };
}
