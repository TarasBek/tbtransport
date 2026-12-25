/* 🧪 Demo chat: messages stay in memory. */
import { Injectable } from '@angular/core';
import { ChatStore, type ChatMsg, type QueuedMsg } from './chat';

@Injectable()
export class DemoChat extends ChatStore {
  private list: ChatMsg[] = [
    { id: 1, me: false, txt: 'Hallo! Wann bist du da?', at: new Date().toISOString() },
  ];
  override async messages(): Promise<ChatMsg[]> {
    return [...this.list];
  }
  override waiting(): QueuedMsg[] {
    return [];
  }
  override async send(_load: string, _driver: string, txt: string): Promise<'sent' | 'waiting'> {
    this.list = [
      ...this.list,
      { id: this.list.length + 1, me: true, txt, at: new Date().toISOString() },
    ];
    return 'sent';
  }
  override async flush(): Promise<void> {
    /* demo: nothing waits */
  }
}
