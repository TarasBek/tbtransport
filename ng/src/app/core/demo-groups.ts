/* 🧪 Demo of «Friends on the road»: one group with two friends near Vienna; everything stays in memory. */
import { Injectable } from '@angular/core';
import { type Loc, type Member } from '../lib/convoy';
import { Groups, type Group, type GroupView, type Joined } from './groups';
import { MyPlace } from './my-place';

const ME = 'demo-user';
const MIN = 60_000;
const ago = (min: number): string => new Date(Date.now() - min * MIN).toISOString();

@Injectable()
export class DemoGroups extends Groups {
  private list: Group[] = [{ id: 'g1', name: 'Наші на трасі', code: '7KXY2A', owner: ME }]; // i18n-ok: sample data
  private members: Member[] = [
    { user_id: ME, name: 'Demo Driver', joined_at: '2026-01-01' },
    { user_id: 'f1', name: 'Misha', joined_at: '2026-02-01' },
    { user_id: 'f2', name: 'Oleh', joined_at: '2026-03-01' },
  ];
  private locs: Loc[] = [
    { user_id: ME, lat: 48.18, lng: 16.38, updated_at: ago(1) },
    { user_id: 'f1', lat: 48.31, lng: 16.05, speed: 22, updated_at: ago(3) },
    { user_id: 'f2', lat: 47.81, lng: 16.24, updated_at: ago(20), still_since: ago(50) },
  ];

  override uid(): string {
    return ME;
  }
  override async load(curId: string | null, hidden: boolean): Promise<GroupView> {
    const cur = this.list.find((g) => g.id === curId) ?? this.list[0] ?? null;
    const locs = new Map(
      this.locs.filter((l) => !hidden || l.user_id === ME).map((l) => [l.user_id, l]),
    );
    const v: GroupView = {
      groups: [...this.list],
      cur,
      members: cur ? [...this.members] : [],
      bans: [],
      wa: new Map([['f1', '436601234567']]),
      locs: cur ? locs : new Map(),
      blind: hidden,
    };
    this.view.set(v);
    return v;
  }
  override async create(name: string): Promise<string> {
    const g = { id: 'g' + (this.list.length + 1), name, code: 'AB12CD', owner: ME };
    this.list = [...this.list, g];
    return g.id;
  }
  override async join(code: string): Promise<Joined> {
    return code === '7KXY2A' ? { id: 'g1', name: this.list[0]?.name ?? '' } : null;
  }
  override async leave(gid: string): Promise<void> {
    this.list = this.list.filter((g) => g.id !== gid);
  }
  override async remove(gid: string): Promise<boolean> {
    await this.leave(gid);
    return true;
  }
  override async kick(_gid: string, user: string): Promise<void> {
    this.members = this.members.filter((m) => m.user_id !== user);
  }
  override async unban(): Promise<void> {
    /* demo: nobody is blocked */
  }
  override async rename(name: string): Promise<void> {
    this.members = this.members.map((m) => (m.user_id === ME ? { ...m, name } : m));
  }
  override async setWhatsApp(): Promise<void> {
    /* demo: kept nowhere */
  }
  override listen(): () => void {
    return () => undefined;
  }
}

@Injectable()
export class DemoPlace extends MyPlace {
  override async send(): Promise<[number, number] | null> {
    return [48.18, 16.38];
  }
  override async mode(): Promise<void> {
    /* demo: the map stays as it is */
  }
  override async forget(): Promise<void> {
    /* demo: nothing stored */
  }
}
