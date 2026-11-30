import { useEffect, useRef, type ReactNode } from 'react';
import { closeGlyph } from '../lib/icons';

type ModalProps = {
  open: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
};

// Pakai <dialog> native: fokus, tombol Esc, dan backdrop sudah ditangani browser.
export default function Modal({ open, title, onClose, children }: ModalProps) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      className="modal"
      aria-label={title}
      data-lenis-prevent
      onClose={onClose}
      onClick={e => { if (e.target === ref.current) onClose(); }}
    >
      {/* Anak hanya dirender saat terbuka, jadi state form selalu reset. */}
      {open && (
        <>
          <div className="modal-header">
            <h2>{title}</h2>
            <button type="button" className="btn btn-ghost btn-sm" onClick={onClose} aria-label="Tutup">{closeGlyph}</button>
          </div>
          <div className="modal-body">{children}</div>
        </>
      )}
    </dialog>
  );
}

type FooterProps = {
  saving: boolean;
  onCancel: () => void;
  variant?: 'primary' | 'success' | 'danger';
  label?: string;
};

export function ModalFooter({ saving, onCancel, variant = 'primary', label = 'Simpan' }: FooterProps) {
  return (
    <div className="modal-footer">
      <button type="button" className="btn btn-ghost" onClick={onCancel}>Batal</button>
      <button type="submit" disabled={saving} className={`btn btn-${variant}`}>{saving ? 'Menyimpan…' : label}</button>
    </div>
  );
}
