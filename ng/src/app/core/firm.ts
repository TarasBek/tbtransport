/* 🏢 The user's firm: what goes on transport orders and invoices (tb_firm_set), bank details (docs «_profile/bank»),
   document dates (tb_dates_set), the UID check in the EU database (tb_firm_apply) and the CMR policy file. */
import { Injectable, inject } from '@angular/core';
import { DocsStore } from './docs-store';
import { MeService, type Me } from './me';
import { SUPABASE } from './supabase';

export interface Bank {
  iban?: string;
  bic?: string;
  /** the name of the bank */
  bank?: string;
  /** small business: invoices without VAT */
  small?: boolean;
}
export interface FirmFields {
  company: string;
  addr: string;
  zip: string;
  city: string;
  country: string;
  email: string;
  gisa: string;
  ins_company: string;
  ins_until: string;
}
const POLL_MS = 2000;
const POLL_TIMES = 12;
/* waiting for the EU database between two questions is the point here, not a workaround */
const pause = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));

@Injectable({ providedIn: 'root' })
export class Firm {
  private readonly sb = inject(SUPABASE);
  private readonly docs = inject(DocsStore);
  private readonly me = inject(MeService);

  bank(): Bank {
    return (
      (this.docs
        .list('_profile')
        .rows()
        ?.find((r) => r.id === 'bank')?.data as Bank | undefined) ?? {}
    );
  }
  async saveBank(b: Bank): Promise<void> {
    await this.docs.put('_profile', 'bank', b);
  }

  async refresh(): Promise<Me | null> {
    const { data, error } = await this.sb.rpc('tb_me');
    if (error) throw error;
    this.me.me.set((data as Me) ?? null);
    return this.me.me();
  }

  async save(f: FirmFields): Promise<Me> {
    const { data, error } = await this.sb.rpc('tb_firm_set', { p: f });
    if (error) throw error;
    this.me.me.set(data as Me);
    return data as Me;
  }

  async dates(lic: string | null, dl: string | null): Promise<void> {
    const { error } = await this.sb.rpc('tb_dates_set', { p_lic: lic, p_dl: dl });
    if (error) throw error;
  }

  /** sends the UID to the check and waits up to half a minute for the EU database; → the fresh profile */
  async applyVat(vat: string, company: string, name: string, phone: string): Promise<Me | null> {
    const { error } = await this.sb.rpc('tb_firm_apply', {
      p_vat: vat,
      p_company: company,
      p_name: name,
      p_phone: phone,
    });
    if (error) throw error;
    let me = await this.refresh();
    for (let i = 0; i < POLL_TIMES && me?.vat_status === 'pending'; i++) {
      await pause(POLL_MS);
      me = await this.refresh();
    }
    return me;
  }

  /** the CMR policy file (on the user's own Drive, shared by link) */
  async insuranceFile(file: { url: string; type: string; name: string }): Promise<Me> {
    const { data, error } = await this.sb.rpc('tb_ins_file', { p: file });
    if (error) throw error;
    this.me.me.set(data as Me);
    return data as Me;
  }
}
