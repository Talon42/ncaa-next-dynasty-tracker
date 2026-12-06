import { createPortal } from "react-dom";

export default function ModalOverlay({ children, onBackdropClick }) {
  return createPortal(
    <div className="modalOverlay" onClick={(event) => {
      if (event.target === event.currentTarget) onBackdropClick?.();
    }}>
      {children}
    </div>,
    document.body,
  );
}
