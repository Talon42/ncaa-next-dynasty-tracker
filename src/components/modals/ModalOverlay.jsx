import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";

export default function ModalOverlay({ children, onBackdropClick, onCancel, ariaLabel }) {
  const dialog = useRef(null);

  useEffect(() => {
    const element = dialog.current;
    const previousFocus = document.activeElement;
    element.showModal();
    return () => {
      if (element.open) element.close();
      if (previousFocus?.isConnected) previousFocus.focus({ preventScroll: true });
    };
  }, []);

  return createPortal(
    <dialog
      ref={dialog}
      className="modalOverlay"
      aria-label={ariaLabel}
      onCancel={(event) => {
        event.preventDefault();
        if (onCancel) event.currentTarget.close();
        onCancel?.();
      }}
      onClick={(event) => {
        if (event.target !== event.currentTarget || !onBackdropClick) return;
        const surface = event.currentTarget.firstElementChild;
        const bounds = surface?.getBoundingClientRect();
        if (!bounds || event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) {
          event.currentTarget.close();
          onBackdropClick();
        }
      }}
    >
      {children}
    </dialog>,
    document.body,
  );
}
