import { useEffect } from "react";

const WRAPPER_SELECTOR = ".tableWrap, .statsTableWrap";

function scrollProgress(position, extent) {
  return extent ? Math.min(1, Math.max(0, position / extent)) : 0;
}

export default function TableScrollEnhancer() {
  useEffect(() => {
    if (typeof document === "undefined" || typeof window === "undefined") return undefined;

    const layer = document.createElement("div");
    layer.className = "tableScrollAssistLayer";
    document.body.appendChild(layer);

    const records = new Map();
    let frame = 0;
    let disposed = false;

    const scheduleUpdate = () => {
      if (frame || disposed) return;
      frame = window.requestAnimationFrame(() => {
        frame = 0;
        update();
      });
    };

    const createRecord = (wrapper) => {
      const bar = document.createElement("div");
      bar.className = "tableScrollAssistBar";
      bar.setAttribute("role", "region");
      bar.setAttribute("aria-label", "Horizontal table scrollbar");
      bar.tabIndex = 0;

      const track = document.createElement("div");
      track.className = "tableScrollAssistTrack";
      track.setAttribute("aria-hidden", "true");
      bar.appendChild(track);

      const edges = document.createElement("div");
      edges.className = "tableScrollAssistEdges";
      edges.setAttribute("aria-hidden", "true");
      const leftEdge = document.createElement("span");
      leftEdge.className = "tableScrollAssistEdge tableScrollAssistEdge--left";
      const rightEdge = document.createElement("span");
      rightEdge.className = "tableScrollAssistEdge tableScrollAssistEdge--right";
      edges.append(leftEdge, rightEdge);

      layer.append(bar, edges);

      const record = { wrapper, bar, track, edges, leftEdge, rightEdge, table: null };
      record.expectedNativeScroll = null;
      record.expectedAssistScroll = null;
      record.onNativeScroll = () => {
        if (record.expectedNativeScroll !== null) {
          const expected = record.expectedNativeScroll;
          record.expectedNativeScroll = null;
          if (Math.abs(wrapper.scrollLeft - expected) <= 1) {
            updateEdges(record);
            return;
          }
        }
        const nativeMax = Math.max(0, wrapper.scrollWidth - wrapper.clientWidth);
        const assistMax = Math.max(0, bar.scrollWidth - bar.clientWidth);
        const progress = scrollProgress(wrapper.scrollLeft, nativeMax);
        const target = progress * assistMax;
        if (Math.abs(bar.scrollLeft - target) > 0.5) {
          record.expectedAssistScroll = target;
          bar.scrollLeft = target;
        }
        updateEdges(record);
        scheduleUpdate();
      };
      record.onAssistScroll = () => {
        if (record.expectedAssistScroll !== null) {
          const expected = record.expectedAssistScroll;
          record.expectedAssistScroll = null;
          if (Math.abs(bar.scrollLeft - expected) <= 1) {
            updateEdges(record);
            return;
          }
        }
        const nativeMax = Math.max(0, wrapper.scrollWidth - wrapper.clientWidth);
        const assistMax = Math.max(0, bar.scrollWidth - bar.clientWidth);
        const progress = scrollProgress(bar.scrollLeft, assistMax);
        const target = progress * nativeMax;
        if (Math.abs(wrapper.scrollLeft - target) > 0.5) {
          record.expectedNativeScroll = target;
          wrapper.scrollLeft = target;
        }
        updateEdges(record);
        scheduleUpdate();
      };
      wrapper.addEventListener("scroll", record.onNativeScroll, { passive: true });
      bar.addEventListener("scroll", record.onAssistScroll, { passive: true });
      resizeObserver.observe(wrapper);
      records.set(wrapper, record);
      return record;
    };

    const updateEdges = (record, rect = record.wrapper.getBoundingClientRect()) => {
      const { wrapper, edges, leftEdge, rightEdge } = record;
      const maxScroll = Math.max(0, wrapper.scrollWidth - wrapper.clientWidth);
      const visible = rect.bottom > 0 && rect.top < window.innerHeight && rect.right > 0 && rect.left < window.innerWidth;
      edges.style.display = visible && maxScroll > 1 ? "block" : "none";
      edges.style.left = `${rect.left}px`;
      edges.style.top = `${rect.top}px`;
      edges.style.width = `${rect.width}px`;
      edges.style.height = `${rect.height}px`;
      leftEdge.style.display = wrapper.scrollLeft > 1 ? "block" : "none";
      rightEdge.style.display = wrapper.scrollLeft < maxScroll - 1 ? "block" : "none";
    };

    const resizeObserver = new ResizeObserver(scheduleUpdate);

    const update = () => {
      const wrappers = [...document.querySelectorAll(WRAPPER_SELECTOR)];
      const current = new Set(wrappers);

      for (const [wrapper, record] of records) {
        if (current.has(wrapper)) continue;
        wrapper.removeEventListener("scroll", record.onNativeScroll);
        record.bar.removeEventListener("scroll", record.onAssistScroll);
        resizeObserver.unobserve(wrapper);
        if (record.table) resizeObserver.unobserve(record.table);
        record.bar.remove();
        record.edges.remove();
        records.delete(wrapper);
      }

      const measurable = [];
      for (const wrapper of wrappers) {
        const record = records.get(wrapper) || createRecord(wrapper);
        const table = wrapper.querySelector("table");
        if (record.table !== table) {
          if (record.table) resizeObserver.unobserve(record.table);
          record.table = table;
          if (table) resizeObserver.observe(table);
        }
        const maxScroll = Math.max(0, wrapper.scrollWidth - wrapper.clientWidth);
        const rect = wrapper.getBoundingClientRect();
        const inViewport = rect.bottom > 0 && rect.top < window.innerHeight && rect.right > 0 && rect.left < window.innerWidth;
        const needsAssist = maxScroll > 1 && inViewport && rect.bottom > window.innerHeight;
        const visibleWidth = Math.max(0, Math.min(window.innerWidth, rect.right) - Math.max(0, rect.left));

        record.edges.style.display = "none";
        record.bar.style.display = needsAssist ? "block" : "none";
        if (needsAssist && visibleWidth > 0) {
          record.bar.style.left = `${Math.max(0, rect.left)}px`;
          record.bar.style.width = `${visibleWidth}px`;
          const nextTrackWidth = `${record.bar.clientWidth + maxScroll}px`;
          if (record.track.style.width !== nextTrackWidth) {
            record.track.style.width = nextTrackWidth;
            const assistMax = Math.max(0, record.bar.scrollWidth - record.bar.clientWidth);
            const nativeProgress = scrollProgress(wrapper.scrollLeft, maxScroll);
            const target = nativeProgress * assistMax;
            if (Math.abs(record.bar.scrollLeft - target) > 0.5) {
              record.expectedAssistScroll = target;
              record.bar.scrollLeft = target;
            }
          }
          measurable.push({ record, top: rect.top });
        }
        updateEdges(record, rect);
      }

      measurable.sort((a, b) => a.top - b.top);
      measurable.forEach(({ record }, index) => {
        record.bar.style.bottom = `${10 + index * 20}px`;
      });
    };

    const mutationObserver = new MutationObserver((mutations) => {
      if (mutations.some((mutation) => !layer.contains(mutation.target))) scheduleUpdate();
    });
    mutationObserver.observe(document.body, {
      subtree: true,
      childList: true,
      characterData: true,
      attributes: true,
      attributeFilter: ["class", "style", "hidden"],
    });
    window.addEventListener("resize", scheduleUpdate, { passive: true });
    window.addEventListener("scroll", scheduleUpdate, { capture: true, passive: true });
    update();

    return () => {
      disposed = true;
      if (frame) window.cancelAnimationFrame(frame);
      mutationObserver.disconnect();
      resizeObserver.disconnect();
      window.removeEventListener("resize", scheduleUpdate);
      window.removeEventListener("scroll", scheduleUpdate, true);
      for (const [wrapper, record] of records) {
        wrapper.removeEventListener("scroll", record.onNativeScroll);
        record.bar.removeEventListener("scroll", record.onAssistScroll);
      }
      layer.remove();
    };
  }, []);

  return null;
}
