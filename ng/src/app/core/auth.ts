/* 👤 Who is signed in. Screens read `user()` and call sign-in / sign-out; they never touch Supabase. */
import { Injectable, inject, signal, type Signal } from '@angular/core';
import { SUPABASE } from './supabase';

export interface User {
  id: string;
  email: string;
}

export abstract class Auth {
  /** undefined while the saved session is being read, null when nobody is signed in */
  abstract readonly user: Signal<User | null | undefined>;
  abstract signInWithPassword(email: string, password: string): Promise<void>;
  abstract signInWithGoogle(): Promise<void>;
  abstract signOut(): Promise<void>;
}

@Injectable()
export class SupabaseAuth extends Auth {
  private readonly sb = inject(SUPABASE);
  private readonly current = signal<User | null | undefined>(undefined);
  readonly user = this.current.asReadonly();

  constructor() {
    super();
    void this.sb.auth.getSession().then(({ data }) => this.current.set(toUser(data.session?.user)));
    this.sb.auth.onAuthStateChange((_event, session) => this.current.set(toUser(session?.user)));
  }

  async signInWithPassword(email: string, password: string): Promise<void> {
    const { error } = await this.sb.auth.signInWithPassword({ email, password });
    if (error) throw error;
  }

  async signInWithGoogle(): Promise<void> {
    const { error } = await this.sb.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: location.href },
    });
    if (error) throw error;
  }

  async signOut(): Promise<void> {
    await this.sb.auth.signOut();
  }
}

function toUser(u: { id: string; email?: string } | undefined): User | null {
  return u ? { id: u.id, email: u.email ?? '' } : null;
}
