/* 🧪 Demo blocks: one blocked firm, in memory. */
import { Injectable } from '@angular/core';
import { Blocks, type BlockedPerson } from './blocks';

@Injectable()
export class DemoBlocks extends Blocks {
  private people: BlockedPerson[] = [{ id: 'p1', name: 'Fake Cargo' }];

  override async block(load: string): Promise<void> {
    this.people = [...this.people, { id: load, name: 'Spedition XY' }];
  }
  override async unblock(id: string): Promise<void> {
    this.people = this.people.filter((p) => p.id !== id);
  }
  override async list(): Promise<BlockedPerson[]> {
    return this.people;
  }
}
