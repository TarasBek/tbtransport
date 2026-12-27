/* 🤖 A receipt photo read by the AI on the server (Edge Function read-receipt; the key and the daily limit are there). */
import { Injectable, inject } from '@angular/core';
import { environment } from '../../environments/environment';
import { type AiReceipt } from '../lib/receipt/ai';
import { SUPABASE } from './supabase';

const TIMEOUT_MS = 35_000;

@Injectable({ providedIn: 'root' })
export class ReceiptAi {
  private readonly sb = inject(SUPABASE);
  readonly available = !environment.demo;

  /** null when it cannot answer now (no internet, limit reached): the phone then reads the text itself */
  async read(dataUrl: string): Promise<AiReceipt | null> {
    if (!this.available || navigator.onLine === false) return null;
    const image = dataUrl.slice(dataUrl.indexOf(',') + 1);
    const { data, error } = await this.sb.functions.invoke<{ receipt?: AiReceipt }>(
      'read-receipt',
      { body: { image }, timeout: TIMEOUT_MS },
    );
    if (error) console.warn('receipt AI', error);
    return (!error && data?.receipt) || null;
  }
}
