import { useEffect } from 'react';
import Lenis from 'lenis';

// Smooth scroll untuk halaman utama. Elemen yang punya scroll sendiri (modal, sidebar)
// diberi atribut data-lenis-prevent supaya scroll di dalamnya tetap native.
export function useSmoothScroll() {
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const lenis = new Lenis({ autoRaf: true });
    return () => lenis.destroy();
  }, []);
}
