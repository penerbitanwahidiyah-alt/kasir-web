import type { ReactNode } from 'react';

// Semua ikon 16px, garis 1.5, warna dari parent lewat currentColor.
export const icon = (d: ReactNode) => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{d}</svg>
);

export const storeGlyph = icon(<><path d="M3 9l2-5h14l2 5" /><path d="M3 9a3 3 0 006 0 3 3 0 006 0 3 3 0 006 0" /><path d="M5 12v7a2 2 0 002 2h10a2 2 0 002-2v-7" /></>);
export const menuGlyph = icon(<path d="M3 6h18M3 12h18M3 18h18" />);
export const plusGlyph = icon(<path d="M12 5v14M5 12h14" />);
export const minusGlyph = icon(<path d="M5 12h14" />);
export const closeGlyph = icon(<path d="M18 6L6 18M6 6l12 12" />);
export const checkGlyph = icon(<path d="M20 6L9 17l-5-5" />);
export const arrowGlyph = icon(<path d="M5 12h14M13 6l6 6-6 6" />);
export const trendGlyph = icon(<path d="M22 7l-8.5 8.5-5-5L2 17M16 7h6v6" />);
export const gridGlyph = icon(<><rect x="3" y="3" width="7" height="7" /><rect x="14" y="3" width="7" height="7" /><rect x="14" y="14" width="7" height="7" /><rect x="3" y="14" width="7" height="7" /></>);
export const bagGlyph = icon(<><path d="M6 2L3 6v14a2 2 0 002 2h14a2 2 0 002-2V6l-3-4z" /><path d="M3 6h18" /><path d="M16 10a4 4 0 01-8 0" /></>);
export const boxGlyph = icon(<path d="M21 16V8a2 2 0 00-1-1.73l-7-4a2 2 0 00-2 0l-7 4A2 2 0 003 8v8a2 2 0 001 1.73l7 4a2 2 0 002 0l7-4A2 2 0 0021 16z" />);
export const receiptGlyph = icon(<><path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z" /><path d="M14 2v6h6M16 13H8M16 17H8" /></>);
export const infoGlyph = icon(<><circle cx="12" cy="12" r="10" /><path d="M12 16v-4M12 8h.01" /></>);
export const lockGlyph = icon(<><rect x="3" y="11" width="18" height="11" rx="2" /><path d="M7 11V7a5 5 0 0110 0v4" /></>);
