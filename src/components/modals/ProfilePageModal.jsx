import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import BackButton from "../BackButton";
import CardActionLink from "../CardActionLink";

function ModalLayer({ active, nested, indicateScroll, children }) {
  const region = useRef(null);
  const body = useRef(null);
  const [overflow, setOverflow] = useState(false);
  const [moreBelow, setMoreBelow] = useState(false);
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

  function updateScrollHint() {
    const viewport = ref.current;
    const hasOverflow = viewport.scrollHeight > region.current.clientHeight + 1;
    setOverflow(hasOverflow);
    setMoreBelow(hasOverflow && viewport.scrollHeight - viewport.scrollTop - viewport.clientHeight > 2);
  }

  useLayoutEffect(() => {
    if (!active || !indicateScroll) return;
    const observer = new ResizeObserver(updateScrollHint);
    for (const element of [region.current, ref.current, body.current]) observer.observe(element);
    return () => observer.disconnect();
  }, [active, indicateScroll]);

  const content = <div className="profilePageModalContent" ref={ref} hidden={!active} tabIndex={active && overflow ? 0 : -1}
    aria-label={active && overflow ? "Scrollable profile details" : undefined}
    onScroll={(event) => {
      if (!active) return;
      scroll.current = [event.currentTarget.scrollLeft, event.currentTarget.scrollTop];
      if (indicateScroll) updateScrollHint();
    }} onFocusCapture={(event) => {
      if (event.target !== event.currentTarget) lastFocus.current = event.target;
    }}>{indicateScroll ? <div ref={body}>{children}</div> : children}</div>;

  if (!indicateScroll) return content;
  return <div className="profilePageModalScrollRegion" ref={region} hidden={!active}>
    {content}
    {overflow && <div className="profilePageModalScrollHint" aria-hidden="true">
      <span style={{ visibility: moreBelow ? "visible" : "hidden" }}>↓ Scroll for more</span>
    </div>}
  </div>;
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
      {layers ? layers.map(({ key, content, indicateScroll }, index) => (
        <ModalLayer key={key} active={index === layers.length - 1} nested={layers.length > 1} indicateScroll={indicateScroll}>{content}</ModalLayer>
      )) : <div className="profilePageModalContent">{children}</div>}
    </dialog>
  );
}
