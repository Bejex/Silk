"use client";

import * as React from "react";

/* A lightweight anchored popover layer. Positions `children` near the anchor rect
 * (below-left by default, flipping above / clamping to the viewport), with a transparent
 * scrim that closes on outside click; Escape also closes. Used by the calendar's
 * quick-create, event-detail, and day-overflow popovers. The whole thing lives inside
 * `.scr-cal` so the calendar's scoped CSS applies. */
export function Popover({
  anchor,
  onClose,
  width = 360,
  children,
}: {
  anchor: DOMRect;
  onClose: () => void;
  width?: number;
  children: React.ReactNode;
}) {
  const ref = React.useRef<HTMLDivElement>(null);
  const [pos, setPos] = React.useState<{ top: number; left: number }>({ top: -9999, left: -9999 });

  React.useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const h = el.offsetHeight;
    const w = el.offsetWidth || width;
    const margin = 8;
    let top = anchor.bottom + 6;
    if (top + h > window.innerHeight - margin) {
      // flip above if there's more room, else clamp
      const above = anchor.top - 6 - h;
      top = above > margin ? above : Math.max(margin, window.innerHeight - h - margin);
    }
    let left = anchor.left;
    if (left + w > window.innerWidth - margin) left = window.innerWidth - w - margin;
    left = Math.max(margin, left);
    setPos({ top, left });
  }, [anchor, width]);

  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <>
      <div className="cal-pop-scrim" onMouseDown={onClose} />
      <div
        ref={ref}
        className="cal-pop-float"
        style={{ top: pos.top, left: pos.left, width }}
        onMouseDown={(e) => e.stopPropagation()}
      >
        {children}
      </div>
    </>
  );
}
