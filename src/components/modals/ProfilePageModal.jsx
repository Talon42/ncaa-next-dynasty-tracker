import { useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";

export default function ProfilePageModal({ children, title, size = "expanded", onClose, closeButtonPlacement = "toolbar" }) {
  const dialog = useRef(null);
  const navigate = useNavigate();

  useEffect(() => {
    const element = dialog.current;
    element.showModal();
    return () => element.close();
  }, []);

  function close() {
    if (onClose) onClose();
    else navigate(-1);
  }

  function closeOnBackdrop(event) {
    if (event.target !== dialog.current) return;
    const bounds = dialog.current.getBoundingClientRect();
    if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) {
      close();
    }
  }

  const closeButtonInHeader = closeButtonPlacement === "header";
  const closeButton = (
    <button
      type="button"
      className={`modalIconClose ${closeButtonInHeader ? "playerProfileHeaderCloseButton" : "profilePageModalClose"}`}
      onClick={close}
      aria-label="Close profile"
    />
  );
  const content = typeof children === "function" ? children({ closeButton }) : children;

  return (
    <dialog className="profilePageModal" data-size={size} ref={dialog} aria-label={title}
      onCancel={(event) => { event.preventDefault(); close(); }} onClick={closeOnBackdrop}>
      {closeButtonInHeader ? null : <div className="profilePageModalToolbar">{closeButton}</div>}
      <div className="profilePageModalContent">{content}</div>
    </dialog>
  );
}
