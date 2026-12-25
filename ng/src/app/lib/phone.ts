/* 📞 A phone number as stored: digits with the country code, no «+» («+43 676 1234567» → «436761234567»). */

/** null when it has no country code or is too short / long */
export const phoneOf = (s: string): string | null => {
  const n = String(s)
    .replace(/\(0\)/g, '')
    .replace(/[^\d+]/g, '')
    .replace(/^00/, '+');
  return /^\+[1-9]\d{7,14}$/.test(n) ? n.slice(1) : null;
};
