/* ⛽ Diesel prices along a road, from the server (Edge Function fuel-prices keeps the official lists for an hour). */
import { Injectable, inject } from '@angular/core';
import { type LatLng } from '../lib/km';
import { type RawStation, type Station, stationsOf } from '../lib/planner/fuel';
import { SUPABASE } from './supabase';

const TIMEOUT_MS = 60_000;
const DIGITS = 4;
const short = (n: number): number => Number(n.toFixed(DIGITS));

@Injectable({ providedIn: 'root' })
export class FuelPrices {
  private readonly sb = inject(SUPABASE);

  async along(line: LatLng[], cc: string[]): Promise<Station[]> {
    const { data, error } = await this.sb.functions.invoke<{ stations: RawStation[] }>(
      'fuel-prices',
      { body: { line: line.map((p) => p.map(short)), cc }, timeout: TIMEOUT_MS },
    );
    if (error) throw error;
    return stationsOf(data?.stations ?? [], Date.now());
  }
}
