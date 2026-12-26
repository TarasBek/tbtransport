/* What a failed sign-in says (translation key); a cancelled Google picker says nothing. */
export function loginError(e: unknown): string {
  const c = String(
    (e as { message?: string; code?: string })?.message ?? (e as { code?: string })?.code ?? e,
  );
  if (/cancel/i.test(c)) return '';
  if (/old_apk/.test(c)) return 'login.oldApk';
  if (/Invalid login credentials/i.test(c)) return 'login.failed';
  if (/network|fetch/i.test(c)) return 'login.offline';
  if (/not confirmed/i.test(c)) return 'login.notConfirmed';
  return 'login.error';
}
