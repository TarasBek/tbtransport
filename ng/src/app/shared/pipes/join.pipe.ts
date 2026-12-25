/* 🔗 Parts of a line without the empty ones: [shop, price, date] | join: ' · ' */
import { Pipe, type PipeTransform } from '@angular/core';

@Pipe({ name: 'join' })
export class JoinPipe implements PipeTransform {
  transform(parts: readonly (string | null | undefined | false)[], sep = ', '): string {
    return parts.filter(Boolean).join(sep);
  }
}
