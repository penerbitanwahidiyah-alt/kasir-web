// Pemformat manual (tanpa Intl) supaya hasilnya sama di semua perangkat Android/iOS,
// karena data locale Intl di Hermes bisa berbeda antarperangkat.

/** 15000 -> "15.000" */
export function number(n: number): string {
  const sign = n < 0 ? '-' : '';
  return sign + Math.round(Math.abs(n)).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

/** 15000 -> "Rp 15.000", -500 -> "-Rp 500" */
export function rupiah(n: number): string {
  const sign = n < 0 ? '-' : '';
  return `${sign}Rp ${number(Math.abs(n))}`;
}

const BULAN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
const dua = (n: number) => String(n).padStart(2, '0');

/** ISO -> "27 Nov 2026 14:05" (zona waktu perangkat) */
export function tanggal(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '-';
  return `${d.getDate()} ${BULAN[d.getMonth()]} ${d.getFullYear()} ${dua(d.getHours())}:${dua(d.getMinutes())}`;
}
