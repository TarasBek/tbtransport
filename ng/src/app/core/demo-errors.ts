/* 🧪 Demo: one made-up error; nothing is sent anywhere. */
import { Injectable } from '@angular/core';
import { type AppError } from '../lib/error-report';
import { ErrorReports } from './error-reports';

@Injectable()
export class DemoErrors extends ErrorReports {
  private errors: AppError[] = [
    {
      sig: 'e1',
      msg: "TypeError: Cannot read properties of undefined (reading 'km')",
      page: '/trips',
      stack: 'at TripsPage.save (main.js:120:14)',
      n: 7,
      first_at: new Date().toISOString(),
      last_at: new Date().toISOString(),
      ver: '72affb1',
      device: 'Android 14 · app · Chrome 130',
      who: ['yaro@example.com', 'misha@example.com'],
    },
  ];
  override add(): void {
    /* the demo keeps its errors to itself */
  }
  override async list(): Promise<AppError[]> {
    return [...this.errors];
  }
  override async fixed(sig: string): Promise<void> {
    this.errors = this.errors.filter((x) => x.sig !== sig);
  }
}
