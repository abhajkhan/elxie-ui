"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { X } from "lucide-react";
import { IconButton } from "./primitives";

export function Modal({ title, onClose, children, fullscreen = false }: { title: string; onClose: () => void; children: ReactNode; fullscreen?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    if (dialog && !dialog.open) dialog.showModal();
    return () => { if (dialog?.open) dialog.close(); };
  }, []);
  return <dialog ref={ref} className="elxie-theme elxie-modal" data-fullscreen={fullscreen || undefined} aria-label={title} onCancel={event => { event.preventDefault(); onClose(); }}>
    <div className="elxie-stack">
      <div className="elxie-modal-heading">
        <h2 className="elxie-section-title">{title}</h2>
        <IconButton label="Close" icon={<X />} onClick={onClose} />
      </div>
      {children}
    </div>
  </dialog>;
}
