/* 🌐 Texts in 8 languages. Every text has a key (expenses.form.title); the words live in src/i18n/<lang>.json.
   The language is the person's choice (tb_lang); without one the language of the phone or browser, and English
   when it is none of the 8 (the demo: Ukrainian, except on the logists' page). */
import { Injectable, inject, signal } from '@angular/core';
import { Meta } from '@angular/platform-browser';
import { environment } from '../../environments/environment';
import { KEYS, LocalSettings } from './storage';

export const LANGS = [
  ['en', 'English'],
  ['de', 'Deutsch'],
  ['fr', 'Français'],
  ['pl', 'Polski'],
  ['es', 'Español'],
  ['cs', 'Čeština'],
  ['sk', 'Slovenčina'],
  ['uk', 'Українська'], // i18n-ok: each language in its own words
] as const;
export type Lang = (typeof LANGS)[number][0];
const LOCALES: Record<Lang, string> = {
  en: 'en-GB',
  de: 'de-AT',
  fr: 'fr-FR',
  pl: 'pl-PL',
  es: 'es-ES',
  cs: 'cs-CZ',
  sk: 'sk-SK',
  uk: 'uk-UA',
};
type Dict = Record<string, string>;
export type Params = Record<string, string | number>;

@Injectable({ providedIn: 'root' })
export class I18n {
  private readonly settings = inject(LocalSettings);
  /** the version of the app (stamped by the build) */
  private readonly version = inject(Meta).getTag('name="tb-version"')?.content ?? 'dev';
  readonly lang: Lang = pickLang(this.settings.get(KEYS.lang));
  /** for Intl number and date formats */
  readonly locale = LOCALES[this.lang];
  private readonly dict = signal<Dict>({});

  /** loads the words before the first screen is drawn. With the version in the address: a phone must not take the
      words of the previous version from its cache (new texts then showed as «cad.title») */
  async load(): Promise<void> {
    const r = await fetch('lang/' + this.lang + '.json?v=' + this.version);
    if (r.ok) this.dict.set((await r.json()) as Dict);
    document.documentElement.lang = this.lang;
  }

  /** the text of a key with {placeholders} filled in; the key itself when a word is missing (CI checks that none is) */
  t(key: string, params?: Params): string {
    const s = this.dict()[key] ?? key;
    return params ? s.replace(/\{(\w+)\}/g, (all, k: string) => String(params[k] ?? all)) : s;
  }

  setLang(lang: Lang): void {
    this.settings.set(KEYS.lang, lang);
    location.reload(); /* every screen and number format follows the new language */
  }
}

function pickLang(saved: string | null): Lang {
  const ok = (l: string | null): Lang | undefined => LANGS.find((x) => x[0] === l)?.[0];
  return ok(saved) ?? visitorLang(ok) ?? ok(environment.defaultLang) ?? 'en';
}

/** without a choice: the language of the phone or browser (Russian → Ukrainian) */
function visitorLang(ok: (l: string | null) => Lang | undefined): Lang | undefined {
  if (environment.demo && !location.hash.startsWith('#/view')) return undefined;
  const list = navigator.languages?.length ? navigator.languages : [navigator.language || ''];
  for (const l of list) {
    const c = l.slice(0, 2).toLowerCase();
    const hit = ok(c === 'ru' ? 'uk' : c);
    if (hit) return hit;
  }
  return undefined;
}
