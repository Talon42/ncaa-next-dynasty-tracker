import { useEffect, useLayoutEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";

function ModalLayer({ active, nested, children }) {
  const ref = useRef(null);
  const scroll = useRef([0, 0]);
  const lastFocus = useRef(null);
  useLayoutEffect(() => {
    if (!active) return;
    const content = ref.current;
    content.scrollTo(...scroll.current);
    if (lastFocus.current?.isConnected) lastFocus.current.focus({ preventScroll: true });
    else if (nested) content.closest("dialog")?.querySelector(".profilePageModalBack")?.focus({ preventScroll: true });
  }, [active, nested]);

  return <div className="profilePageModalContent" ref={ref} hidden={!active} tabIndex={-1}
    onScroll={(event) => {
      if (active) scroll.current = [event.currentTarget.scrollLeft, event.currentTarget.scrollTop];
    }} onFocusCapture={(event) => {
      if (event.target !== event.currentTarget) lastFocus.current = event.target;
    }}>{children}</div>;
}

export default function ProfilePageModal({ children, title, size = "expanded", closeLabel = "Close profile", onClose, onBack, backTitle, layers }) {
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
      {onBack && <button type="button" className="profilePageModalBack" title={backTitle} onClick={onBack}><span aria-hidden="true">←</span> Back</button>}
      {layers ? layers.map(({ key, content }, index) => (
        <ModalLayer key={key} active={index === layers.length - 1} nested={layers.length > 1}>{content}</ModalLayer>
      )) : <div className="profilePageModalContent">{children}</div>}
    </dialog>
  );
}
