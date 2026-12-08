import { useEffect, useRef, useState } from "react";

const COMPACT_FILTER_QUERY = "(max-width: 1440px)";

export function useCompactFilters() {
  const [isCompact, setIsCompact] = useState(false);
  const [isOpen, setIsOpen] = useState(true);
  const menuRef = useRef(null);

  useEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") return;

    const mediaQuery = window.matchMedia(COMPACT_FILTER_QUERY);
    const sync = () => {
      const compact = Boolean(mediaQuery.matches);
      setIsCompact(compact);
      setIsOpen(!compact);
    };

    sync();
    if (typeof mediaQuery.addEventListener === "function") {
      mediaQuery.addEventListener("change", sync);
      return () => mediaQuery.removeEventListener("change", sync);
    }
    mediaQuery.addListener(sync);
    return () => mediaQuery.removeListener(sync);
  }, []);

  useEffect(() => {
    if (!isCompact || !isOpen) return;

    const onKeyDown = (event) => {
      if (event.key === "Escape") setIsOpen(false);
    };
    const onPointerDown = (event) => {
      const root = menuRef.current;
      if (root && !root.contains(event.target)) setIsOpen(false);
    };

    document.addEventListener("keydown", onKeyDown);
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("touchstart", onPointerDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("touchstart", onPointerDown);
    };
  }, [isCompact, isOpen]);

  return { isCompact, isOpen, setIsOpen, menuRef };
}

export default function CompactFilterMenu({
  isOpen,
  setIsOpen,
  menuRef,
  children,
  footer,
  className = "",
  contentClassName = "playerStatsFilters filterMenuContent",
  contentStyle,
  buttonLabel,
  announceExpanded = true,
  hasPopup = announceExpanded,
  showTitle = announceExpanded,
}) {
  const label = buttonLabel ?? (isOpen ? "Hide filters" : "Show filters");

  return (
    <div className={["filterMenuWrap", className].filter(Boolean).join(" ")} ref={menuRef}>
      <button
        type="button"
        className="filterMenuBtn"
        onClick={() => setIsOpen((open) => !open)}
        aria-label={label}
        aria-expanded={announceExpanded ? isOpen : undefined}
        aria-haspopup={hasPopup ? "dialog" : undefined}
        title={showTitle ? (announceExpanded ? label : "Filters") : undefined}
      >
        <span />
        <span />
        <span />
      </button>
      {isOpen ? (
        <div className="filterMenuPopover" role="dialog" aria-label="Filters">
          <div className="filterMenuHeader">Filters</div>
          <div className={contentClassName} style={contentStyle}>{children}</div>
          {footer}
        </div>
      ) : null}
    </div>
  );
}
