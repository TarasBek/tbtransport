/* ⛽ The fuel gauge of a Doblò: F on the left, E on the right with the red end. The needle follows the finger;
   arrow keys work too. */
import { ChangeDetectionStrategy, Component, computed, input, model } from '@angular/core';

const W = 240;
const H = 150;
/** the knob the needle turns around */
const CX = 96;
const CY = 112;
const R = 88;
/** degrees from E (0, to the right) to F */
const SWEEP = 122;
const RED = 0.14;
const HALF = 1 / 2;
const QUARTER = HALF / 2;
const MARKS = [0, RED, HALF, 1];
const MINOR = [QUARTER, HALF + QUARTER];
const LONG = 12;
const SHORT = 7;
const HALF_TURN = 180;
const DEG = HALF_TURN / Math.PI;

const point = (f: number, r: number): string => {
  const a = (f * SWEEP) / DEG;
  return (CX + r * Math.cos(a)).toFixed(1) + ' ' + (CY - r * Math.sin(a)).toFixed(1);
};
const arc = (a: number, b: number): string => `M${point(a, R)} A${R} ${R} 0 0 0 ${point(b, R)}`;
const tick = (f: number, len: number): string => `M${point(f, R - len)} L${point(f, R)}`;

@Component({
  selector: 'tb-fuel-gauge',
  templateUrl: './fuel-gauge.html',
  styleUrl: './fuel-gauge.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FuelGauge {
  /** changes at once, so quick key presses all count */
  readonly value = model.required<number>();
  readonly size = input.required<number>();
  readonly label = input('');

  protected readonly box = `0 0 ${W} ${H}`;
  protected readonly cx = CX;
  protected readonly cy = CY;
  protected readonly white = arc(RED, 1);
  protected readonly red = arc(0, RED);
  protected readonly ticks = [
    ...MARKS.map((f) => ({ d: tick(f, LONG), red: f <= RED })),
    ...MINOR.map((f) => ({ d: tick(f, SHORT), red: false })),
  ];
  protected readonly turn = computed(
    () => `rotate(${-(this.value() / (this.size() || 1)) * SWEEP} ${CX} ${CY})`,
  );

  protected down(e: PointerEvent): void {
    (e.currentTarget as Element).setPointerCapture(e.pointerId);
    this.move(e);
  }
  protected move(e: PointerEvent): void {
    if (!e.buttons) return;
    const b = (e.currentTarget as Element).getBoundingClientRect();
    const x = ((e.clientX - b.left) / b.width) * W - CX,
      y = CY - ((e.clientY - b.top) / b.height) * H;
    let a = Math.atan2(y, x) * DEG;
    /* below the knob: the end that is closer */
    if (y < 0) a = x > 0 ? 0 : SWEEP;
    this.put((a / SWEEP) * this.size());
  }
  protected key(e: KeyboardEvent): void {
    const step = { ArrowLeft: 1, ArrowUp: 1, ArrowRight: -1, ArrowDown: -1 }[e.key];
    if (!step) return;
    e.preventDefault();
    this.put(this.value() + step);
  }
  private put(l: number): void {
    const v = Math.round(Math.min(this.size(), Math.max(0, l)));
    if (v !== this.value()) this.value.set(v);
  }
}
