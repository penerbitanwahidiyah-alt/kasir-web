import { number, rupiah, tanggal } from './format';

export type ReceiptItem = { name: string; qty: number; unitPrice: number; total: number };

export type ReceiptData = {
  storeName: string;
  id: string;
  createdAt: string;
  cashier: string | null;
  items: ReceiptItem[];
  total: number;
  paid: number;
  change: number;
};

/** Jumlah karakter per baris: kertas 58 mm = 32, kertas 80 mm = 48 (font standar). */
export type PaperWidth = 32 | 48;

// ── Teks ────────────────────────────────────────────────────────────────────

/** Printer termal murah hanya aman dengan ASCII: buang aksen, ganti karakter lain jadi "?". */
export function sanitize(text: string): string {
  return text
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[\r\n\t]+/g, ' ')
    .replace(/[^\x20-\x7e]/gu, '?');
}

/** Pecah teks menjadi baris selebar maksimal `width`; kata yang lebih panjang dipotong paksa. */
export function wrap(text: string, width: number): string[] {
  const words = sanitize(text).trim().split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let line = '';
  for (let word of words) {
    while (word.length > width) {
      if (line) { lines.push(line); line = ''; }
      lines.push(word.slice(0, width));
      word = word.slice(width);
    }
    if (!line) line = word;
    else if (line.length + 1 + word.length <= width) line += ' ' + word;
    else { lines.push(line); line = word; }
  }
  if (line) lines.push(line);
  return lines.length ? lines : [''];
}

/** Kiri dan kanan dalam satu baris selebar `width`; jika tidak muat, bagian kiri dipotong. */
export function twoCol(left: string, right: string, width: number): string {
  const l = sanitize(left);
  const r = sanitize(right);
  const room = width - r.length - 1;
  const cut = l.length > room ? l.slice(0, Math.max(room, 0)) : l;
  return cut + ' '.repeat(Math.max(width - cut.length - r.length, 1)) + r;
}

export const center = (text: string, width: number): string => {
  const t = sanitize(text);
  return ' '.repeat(Math.max(Math.floor((width - t.length) / 2), 0)) + t;
};

// ── Isi struk ───────────────────────────────────────────────────────────────

/** Struk sebagai teks biasa (dipakai untuk "Bagikan" dan sebagai acuan tata letak). */
export function receiptText(d: ReceiptData, width: PaperWidth = 32): string {
  const line = '-'.repeat(width);
  const out: string[] = [];
  out.push(...wrap(d.storeName, width).map(l => center(l, width)));
  out.push(center(tanggal(d.createdAt), width));
  out.push(center(`No: ${d.id.slice(0, 8).toUpperCase()}`, width));
  if (d.cashier) out.push(center(`Kasir: ${d.cashier}`, width));
  out.push(line);
  for (const it of d.items) {
    out.push(...wrap(it.name, width));
    out.push(twoCol(`  ${it.qty} x ${number(it.unitPrice)}`, number(it.total), width));
  }
  out.push(line);
  out.push(twoCol('TOTAL', rupiah(d.total), width));
  out.push(twoCol('BAYAR', rupiah(d.paid), width));
  out.push(twoCol('KEMBALI', rupiah(d.change), width));
  out.push(line);
  out.push(center('Terima kasih', width));
  return out.join('\n');
}

// ── Perintah ESC/POS ────────────────────────────────────────────────────────

const ESC = 0x1b;
const GS = 0x1d;
const LF = 0x0a;

const INIT = [ESC, 0x40];
const align = (n: 0 | 1 | 2) => [ESC, 0x61, n];
const bold = (on: boolean) => [ESC, 0x45, on ? 1 : 0];
/** GS ! n : 0x00 normal, 0x01 tinggi 2x, 0x10 lebar 2x, 0x11 keduanya. */
const size = (n: 0x00 | 0x01 | 0x10 | 0x11) => [GS, 0x21, n];
const feed = (n: number) => [ESC, 0x64, n];

class Builder {
  private bytes: number[] = [...INIT];
  raw(...cmd: number[][]) { for (const c of cmd) this.bytes.push(...c); return this; }
  text(t: string) {
    for (const ch of sanitize(t)) this.bytes.push(ch.charCodeAt(0));
    this.bytes.push(LF);
    return this;
  }
  build() { return Uint8Array.from(this.bytes); }
}

/** Byte siap kirim ke printer termal ESC/POS. Semua teks ASCII, tiap baris tidak melebihi `width`. */
export function buildReceipt(d: ReceiptData, width: PaperWidth = 32): Uint8Array {
  const b = new Builder();
  const line = '-'.repeat(width);

  b.raw(align(1), bold(true), size(0x11));
  for (const l of wrap(d.storeName, Math.floor(width / 2))) b.text(l);
  b.raw(size(0x00), bold(false));
  b.text(tanggal(d.createdAt));
  b.text(`No: ${d.id.slice(0, 8).toUpperCase()}`);
  if (d.cashier) b.text(`Kasir: ${d.cashier}`);

  b.raw(align(0));
  b.text(line);
  for (const it of d.items) {
    for (const l of wrap(it.name, width)) b.text(l);
    b.text(twoCol(`  ${it.qty} x ${number(it.unitPrice)}`, number(it.total), width));
  }
  b.text(line);
  b.raw(bold(true));
  b.text(twoCol('TOTAL', rupiah(d.total), width));
  b.raw(bold(false));
  b.text(twoCol('BAYAR', rupiah(d.paid), width));
  b.text(twoCol('KEMBALI', rupiah(d.change), width));
  b.text(line);

  b.raw(align(1));
  b.text('Terima kasih');
  b.raw(align(0), feed(4));
  return b.build();
}

/** Halaman tes: memastikan koneksi, lebar kertas, dan karakter tercetak benar. */
export function buildTestPage(width: PaperWidth = 32): Uint8Array {
  const b = new Builder();
  b.raw(align(1), bold(true));
  b.text('TES PRINTER');
  b.raw(bold(false));
  b.text(`Kertas ${width === 32 ? '58' : '80'} mm (${width} karakter)`);
  b.raw(align(0));
  b.text('-'.repeat(width));
  b.text('1234567890'.repeat(5).slice(0, width));
  b.text(twoCol('Kiri', 'Kanan', width));
  b.text(twoCol('Total', rupiah(15000), width));
  b.text('-'.repeat(width));
  b.raw(align(1));
  b.text('Printer siap dipakai');
  b.raw(align(0), feed(4));
  return b.build();
}
