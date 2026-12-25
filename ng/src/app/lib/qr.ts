/* ▦ A QR code as a grid of dark and light squares (error correction M, as in the old app). */
import qrcode from 'qrcode-generator';

export function qrGrid(text: string): boolean[][] {
  const q = qrcode(0, 'M');
  q.addData(text);
  q.make();
  const n = q.getModuleCount();
  return Array.from({ length: n }, (_, r) => Array.from({ length: n }, (_, c) => q.isDark(r, c)));
}
