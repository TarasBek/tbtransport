import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { I18n } from './i18n';

/** the language a person sees at the first start, with these languages on the phone */
function langOn(...phone: string[]): string {
  vi.spyOn(navigator, 'languages', 'get').mockReturnValue(phone);
  return TestBed.inject(I18n).lang;
}

describe('the language at the first start', () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => {
    vi.restoreAllMocks();
    localStorage.clear();
  });

  it('is the one of the phone', () => {
    expect(langOn('pl-PL', 'en-US')).toBe('pl');
  });

  it('is the next one the phone lists when the first is not among the 8', () => {
    expect(langOn('ro-RO', 'de-AT')).toBe('de');
  });

  it('is English when the app speaks none of them', () => {
    expect(langOn('ro-RO')).toBe('en');
  });

  it('stays the chosen one, whatever the phone speaks', () => {
    localStorage.setItem('tb_lang', 'uk');
    expect(langOn('pl-PL')).toBe('uk');
  });
});
