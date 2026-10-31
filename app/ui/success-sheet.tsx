"use client";
import { useEffect, useRef } from "react";
import { Check } from "lucide-react";

export default function SuccessSheet({ onClose }: { onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    const timer = setTimeout(onClose, 2600);
    return () => { clearTimeout(timer); element?.close(); };
  }, [onClose]);
  return <dialog ref={dialog} className="resolution-sheet success-sheet" aria-labelledby="success-title" aria-describedby="success-description"
    onCancel={event => { event.preventDefault(); onClose(); }}
    onClick={event => { if (event.target === event.currentTarget) onClose(); }}>
    <div className="success-content">
      <span className="success-seal" aria-hidden="true"><Check size={42} strokeWidth={3}/></span>
      <h2 id="success-title">Çözüm iletildi.</h2>
      <p id="success-description">Müşterinin takip ekranı güncellendi.</p>
      <button type="button" onClick={onClose}>Tamam</button>
    </div>
  </dialog>;
}
