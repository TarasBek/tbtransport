/* 👤 Who is signed in. Screens read `user()` and call sign-in / sign-out; they never touch Supabase. */
import { Injectable, inject, signal, type Signal } from '@angular/core';
import { oauthOf, type MailLink } from '../lib/app-links';
import { GoogleNative } from '../platform/google';
import { APP_CONFIG } from './config';
import { SUPABASE } from './supabase';

/** index.html keeps a sign-in that came in the address here, before the router reads the address */
const OAUTH_KEY = 'tb_oauth';

export interface User {
  id: string;
  email: string;
}

export abstract class Auth {
  /** undefined while the saved session is being read, null when nobody is signed in */
  abstract readonly user: Signal<User | null | undefined>;
  abstract signInWithPassword(email: string, password: string): Promise<void>;
  /** role: for a new account (driver or dispatcher) */
  abstract signInWithGoogle(role?: Role): Promise<void>;
  abstract signUp(email: string, password: string, role: Role): Promise<SignUp>;
  abstract resetPassword(email: string): Promise<void>;
  /** signs in with what an e-mail link brought; false when the link is used up */
  abstract openMailLink(link: MailLink): Promise<boolean>;
  abstract setPassword(password: string): Promise<void>;
  abstract signOut(): Promise<void>;
}
export type Role = 'driver' | 'logist';
/** signed in at once, a confirmation e-mail was sent, or the e-mail has an account already */
export type SignUp = 'in' | 'confirm' | 'exists';
/** the public Web client of Google Cloud (the same as the old app) */
const GOOGLE_WEB_ID = '670388610607-bsv7mosfbivedkvj1qsohtt2rhphbo7q.apps.googleusercontent.com';
const HEX = 16;
const NONCE_BYTES = 16;
const hex = (b: ArrayBuffer | Uint8Array): string =>
  Array.from(new Uint8Array(b), (x) => x.toString(HEX).padStart(2, '0')).join('');

@Injectable()
export class SupabaseAuth extends Auth {
  private readonly sb = inject(SUPABASE);
  private readonly google = inject(GoogleNative);
  private readonly cfg = inject(APP_CONFIG);
  private readonly current = signal<User | null | undefined>(undefined);
  readonly user = this.current.asReadonly();

  constructor() {
    super();
    void this.start();
    this.sb.auth.onAuthStateChange((_event, session) => {
      /* «nobody» counts only after the start: a sign-in from the address may still be on its way */
      if (session || this.current() !== undefined) this.current.set(toUser(session?.user));
    });
  }

  private async start(): Promise<void> {
    const t = oauthOf(sessionStorage.getItem(OAUTH_KEY));
    sessionStorage.removeItem(OAUTH_KEY);
    if (t) await this.sb.auth.setSession(t).catch(() => null);
    const { data } = await this.sb.auth.getSession();
    this.current.set(toUser(data.session?.user));
  }

  async signInWithPassword(email: string, password: string): Promise<void> {
    const { error } = await this.sb.auth.signInWithPassword({ email, password });
    if (error) throw error;
  }

  async signInWithGoogle(role?: Role): Promise<void> {
    if (this.google.inApp) return this.googleInApp(role);
    const { error } = await this.sb.auth.signInWithOAuth({
      provider: 'google',
      /* the same return address as the old app (allowed in Supabase): status.html stores the sign-in and opens the app */
      options: {
        redirectTo: location.origin + location.pathname.replace(/[^/]*$/, '') + 'status.html?tbg=1',
      },
    });
    if (error) throw error;
  }

  /** the phone's account picker gives an ID token; Supabase checks it with a one-time number */
  private async googleInApp(role?: Role): Promise<void> {
    if (!this.google.available) throw new Error('old_apk');
    const raw = hex(crypto.getRandomValues(new Uint8Array(NONCE_BYTES)));
    const hashed = hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(raw)));
    const token = await this.google.idToken(GOOGLE_WEB_ID, hashed);
    const { data, error } = await this.sb.auth.signInWithIdToken({
      provider: 'google',
      token,
      nonce: raw,
    });
    if (error) throw error;
    if (role && data.user && !data.user.user_metadata?.['tb_role'])
      await this.sb.auth.updateUser({ data: { tb_role: role } }).catch(() => null);
  }

  /** the confirmation link opens reset.html («e-mail confirmed»), as in the old app */
  async signUp(email: string, password: string, role: Role): Promise<SignUp> {
    const { data, error } = await this.sb.auth.signUp({
      email,
      password,
      options: { emailRedirectTo: this.base() + '/reset.html', data: { tb_role: role } },
    });
    if (error) throw error;
    /* the e-mail has an account already (also one made with Google): no error, but no new identity */
    if (data.user && Array.isArray(data.user.identities) && !data.user.identities.length)
      return 'exists';
    return data.session ? 'in' : 'confirm';
  }

  async openMailLink(link: MailLink): Promise<boolean> {
    if (link.error) return false;
    const r = link.tokens
      ? await this.sb.auth.setSession(link.tokens)
      : link.code
        ? await this.sb.auth.exchangeCodeForSession(link.code)
        : null;
    return !!r && !r.error;
  }

  async setPassword(password: string): Promise<void> {
    const { error } = await this.sb.auth.updateUser({ password });
    if (error) throw error;
  }

  async resetPassword(email: string): Promise<void> {
    const { error } = await this.sb.auth.resetPasswordForEmail(email, {
      redirectTo: this.base() + '/reset.html',
    });
    if (error) throw error;
  }

  /** the website's address (pages like reset.html live there) */
  private base(): string {
    return (
      this.cfg.publicBaseUrl || location.origin + location.pathname.replace(/\/[^/]*$/, '')
    ).replace(/\/$/, '');
  }

  async signOut(): Promise<void> {
    await this.sb.auth.signOut();
  }
}

function toUser(u: { id: string; email?: string } | undefined): User | null {
  return u ? { id: u.id, email: u.email ?? '' } : null;
}
