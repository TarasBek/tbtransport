/* Up to 4 photos of the van for the logists' page (kept inside the status, small JPEGs). */
import { ChangeDetectionStrategy, Component, inject, input, output, signal } from '@angular/core';
import { Photos } from '../../../platform/photo';
import { Card } from '../../../shared/card/card';
import { FilePick } from '../../../shared/file-pick/file-pick';
import { TPipe } from '../../../shared/pipes/t.pipe';

export const MAX_PHOTOS = 4;
const SIDE = 1200;
const QUALITY = 0.72;

@Component({
  selector: 'tb-photos-card',
  templateUrl: './photos-card.html',
  styleUrl: './photos-card.css',
  imports: [Card, FilePick, TPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PhotosCard {
  private readonly photos = inject(Photos);
  readonly list = input.required<readonly string[]>();
  readonly changed = output<string[]>();
  protected readonly busy = signal(false);
  protected readonly max = MAX_PHOTOS;

  protected async add(files: File[]): Promise<void> {
    this.busy.set(true);
    const next = [...this.list()];
    for (const f of files.slice(0, MAX_PHOTOS - next.length))
      next.push(await this.photos.toDataUrl(await this.photos.shrink(f, SIDE, QUALITY)));
    this.busy.set(false);
    this.changed.emit(next);
  }

  protected remove(i: number): void {
    this.changed.emit(this.list().filter((_p, k) => k !== i));
  }
}
