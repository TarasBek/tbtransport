/* 🧪 Demo diesel prices: made-up stations next to the calculated road. */
import { Injectable } from '@angular/core';
import { type LatLng } from '../lib/km';
import { type Station } from '../lib/planner/fuel';
import { FuelPrices } from './fuel-prices';

const EVERY = 0.05;
const PRICES = [1.72, 1.69, 1.75, 1.58, 1.71, 1.66, 1.74];
const OFF = 0.01;

@Injectable()
export class DemoFuel extends FuelPrices {
  override async along(line: LatLng[], cc: string[]): Promise<Station[]> {
    const out: Station[] = [];
    for (let f = EVERY; f < 1; f += EVERY) {
      const g = line[Math.floor(f * (line.length - 1))],
        i = out.length;
      out.push({
        cc: cc[0],
        g: [g[0] + OFF, g[1]],
        p: PRICES[i % PRICES.length],
        name: 'Demo ' + (i + 1),
        town: 'Ville ' + (i + 1),
      });
    }
    return out;
  }
}
