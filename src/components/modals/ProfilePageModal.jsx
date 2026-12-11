import { useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import BackButton from "../BackButton";
import CardActionLink from "../CardActionLink";
import ModalScrollArea from "./ModalScrollArea";

function focusProfileBack(content) {
  content.closest("dialog")?.querySelector(".profilePageModalBack")?.focus({ preventScroll: true });
}

export default function ProfilePageModal({ children, title, size = "expanded", closeLabel = "Close profile", onClose, onBack, backTitle, layers, pageAction }) {
  const dialog = useRef(null);
  const navigate = useNavigate();

  useEffect(() => {
    const element = dialog.current;
    const previousFocus = document.activeElement;
    element.showModal();
    return () => {
      if (element.open) element.close();
      if (previousFocus?.isConnected) previousFocus.focus({ preventScroll: true });
    };
  }, []);

  function close() {
    if (dialog.current?.open) dialog.current.close();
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

  return (
    <dialog className="profilePageModal" data-size={size} ref={dialog} aria-label={title}
      onCancel={(event) => { event.preventDefault(); close(); }} onClick={closeOnBackdrop}>
      <div className="profilePageModalToolbar">
        <button type="button" className="modalIconClose profilePageModalClose" onClick={close} aria-label={closeLabel} />
      </div>
      {pageAction ? <div className="profilePageModalActions">
        {onBack && <BackButton className="profilePageModalBack" title={backTitle} onClick={onBack} />}
        <CardActionLink to={pageAction.to} replace>{pageAction.label}</CardActionLink>
      </div> : onBack && <BackButton className="profilePageModalBack" title={backTitle} onClick={onBack} />}
      {layers ? layers.map(({ key, content }, index) => (
        <ModalScrollArea key={key} className="profilePageModalContent" active={index === layers.length - 1}
          restoreScroll focusFallback={layers.length > 1 ? focusProfileBack : undefined}>{content}</ModalScrollArea>
      )) : <ModalScrollArea className="profilePageModalContent">{children}</ModalScrollArea>}
    </dialog>
  );
}
