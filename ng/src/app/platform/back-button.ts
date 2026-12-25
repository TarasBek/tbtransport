/* ◀️ The phone's back button: closes what is open, then goes back a screen, and only then leaves the app. */
import { DestroyRef, Injectable, inject } from '@angular/core';
import { Location } from '@angular/common';
import { App } from '@capacitor/app';
import { Device } from './device';

type Closer = () => boolean;

@Injectable({ providedIn: 'root' })
export class BackButton {
  private readonly closers: Closer[] = [];
  private readonly location = inject(Location);

  constructor() {
    if (!inject(Device).native) return;
    const handle = App.addListener('backButton', ({ canGoBack }) => this.back(canGoBack));
    inject(DestroyRef).onDestroy(() => void handle.then((h) => h.remove()));
  }

  /** an open window registers here; returns the function that unregisters it */
  onBack(close: Closer): () => void {
    this.closers.push(close);
    return () => this.closers.splice(this.closers.indexOf(close), 1);
  }

  private back(canGoBack: boolean): void {
    const top = this.closers[this.closers.length - 1];
    if (top?.()) return;
    if (canGoBack) this.location.back();
    else void App.minimizeApp();
  }
}
