import { useLayoutEffect, useRef, useState } from "react";

export default function ModalScrollArea({ children, className, active = true, restoreScroll = false, focusFallback }) {
  const region = useRef(null);
  const viewport = useRef(null);
  const body = useRef(null);
  const position = useRef([0, 0]);
  const lastFocus = useRef(null);
  const [overflow, setOverflow] = useState(false);
  const [moreBelow, setMoreBelow] = useState(false);

  useLayoutEffect(() => {
    if (!active || !restoreScroll) return;
    const element = viewport.current;
    element.scrollTo(...position.current);
    if (lastFocus.current?.isConnected) lastFocus.current.focus({ preventScroll: true });
    else focusFallback?.(element);
  }, [active, restoreScroll, focusFallback]);

  function updateHint() {
    const el = viewport.current;
    // Measure against the complete region so the hint itself cannot create overflow.
    const overflows = el.scrollHeight > region.current.clientHeight + 1;
    setOverflow(overflows);
    setMoreBelow(overflows && el.scrollHeight - el.scrollTop - el.clientHeight > 2);
  }

  useLayoutEffect(() => {
    if (!active) return;
    const observer = new ResizeObserver(updateHint);
    for (const element of [region.current, viewport.current, body.current]) observer.observe(element);
    return () => observer.disconnect();
  }, [active]);

  const scrollable = active && overflow;
  return (
    <div className="modalScrollRegion" ref={region} hidden={!active}>
      <div className={`modalScrollViewport ${className}`} ref={viewport} hidden={!active}
        data-overflow={scrollable || undefined}
        tabIndex={scrollable ? 0 : -1} role={scrollable ? "region" : undefined}
        aria-label={scrollable ? "Scrollable popup content" : undefined}
        onScroll={(event) => {
          if (!active) return;
          if (restoreScroll) position.current = [event.currentTarget.scrollLeft, event.currentTarget.scrollTop];
          updateHint();
        }}
        onFocusCapture={restoreScroll ? (event) => {
          if (event.target !== event.currentTarget) lastFocus.current = event.target;
        } : undefined}>
        <div className="modalScrollBody" ref={body}>{children}</div>
      </div>
      {overflow && <div className="modalScrollHint" aria-hidden="true">
        <span style={{ visibility: moreBelow ? "visible" : "hidden" }}>↓ Scroll for more</span>
      </div>}
    </div>
  );
}
