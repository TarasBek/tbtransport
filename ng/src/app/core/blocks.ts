/* 🚫 Whom I blocked (tb_block, tb_unblock, tb_blocks_list in supabase/blocks.sql). Both sides then see no loads
   of each other and cannot write. The database itself checks it. */
import { Injectable, inject } from '@angular/core';
import { SUPABASE } from './supabase';

export interface BlockedPerson {
  id: string;
  name: string;
}

@Injectable({ providedIn: 'root' })
export class Blocks {
  private readonly sb = inject(SUPABASE);

  /** the other side of this load; a dispatcher also says which driver */
  async block(load: string, driver: string | null): Promise<void> {
    const { error } = await this.sb.rpc('tb_block', { p_load: load, p_driver: driver });
    if (error) throw error;
  }
  async unblock(id: string): Promise<void> {
    const { error } = await this.sb.rpc('tb_unblock', { p_user: id });
    if (error) throw error;
  }
  async list(): Promise<BlockedPerson[]> {
    const { data, error } = await this.sb.rpc('tb_blocks_list');
    if (error) throw error;
    return (data ?? []) as BlockedPerson[];
  }
}
