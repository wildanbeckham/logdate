import React, { useEffect, useRef } from 'react';
import { X } from 'lucide-react';

export const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
export const formatDate = (value, short = false) => new Date(`${value}T12:00:00`).toLocaleDateString('id-ID', { day: 'numeric', month: short ? 'short' : 'long', year: 'numeric' });
export function Dialog({ children, onClose, className = '', title }) {
  const ref = useRef(null);
  useEffect(() => { const el = ref.current; el.showModal(); const previous = document.body.style.overflow; document.body.style.overflow = 'hidden'; return () => { document.body.style.overflow = previous; }; }, []);
  return <dialog ref={ref} className={`dialog ${className}`} aria-label={title} onCancel={e => { e.preventDefault(); onClose(); }} onClick={e => { if (e.target === ref.current) onClose(); }}><button className="icon-button dialog-close" onClick={onClose} aria-label="Tutup"><X size={20} /></button>{children}</dialog>;
}
export function EmptyState({ icon: Icon, title, text }) { return <div className="empty-state"><Icon size={30} strokeWidth={1.25} /><h3>{title}</h3><p>{text}</p></div>; }
export function PageHeading({ eyebrow, title, description }) { return <section className="page-heading"><p className="eyebrow"><span className="small-star">✧</span> {eyebrow}</p><h1>{title}</h1><p>{description}</p></section>; }
