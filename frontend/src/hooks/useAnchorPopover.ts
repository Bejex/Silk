import { useLayoutEffect, useState, type CSSProperties, type RefObject } from "react";

export function useAnchorPopover(
  open: boolean,
  anchorRef: RefObject<HTMLElement | null>,
  placement: "below" | "above",
  gap = 6,
) {
  const [style, setStyle] = useState<CSSProperties>({});

  useLayoutEffect(() => {
    if (!open) return;

    const update = () => {
      const anchor = anchorRef.current;
      if (!anchor) return;

      const rect = anchor.getBoundingClientRect();
      if (placement === "below") {
        setStyle({
          position: "fixed",
          top: rect.bottom + gap,
          left: rect.left,
          width: rect.width,
          zIndex: 50,
        });
      } else {
        setStyle({
          position: "fixed",
          bottom: window.innerHeight - rect.top + gap,
          left: rect.left,
          width: rect.width,
          zIndex: 50,
        });
      }
    };

    update();
    window.addEventListener("resize", update);
    window.addEventListener("scroll", update, true);
    return () => {
      window.removeEventListener("resize", update);
      window.removeEventListener("scroll", update, true);
    };
  }, [open, anchorRef, placement, gap]);

  return style;
}
