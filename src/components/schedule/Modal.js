"use client";

import { useEffect, useRef } from "react";

/** Native <dialog>: focus trapping and Esc come for free. */
export default function Modal({ onClose, label, className = "", children }) {
  const ref = useRef(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog.open) dialog.showModal();
  }, []);

  return (
    <dialog
      ref={ref}
      aria-label={label}
      onCancel={(e) => { e.preventDefault(); onClose(); }}
      onMouseDown={(e) => e.target === ref.current && onClose()}
      className={`bg-white p-0 text-ink shadow-2xl backdrop:bg-ink/40 backdrop:backdrop-blur-sm ${className}`}
    >
      {children}
    </dialog>
  );
}
