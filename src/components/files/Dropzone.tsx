"use client";

import { type ReactNode, useRef, useState } from "react";
import { Icon } from "@/components/Icon";

// Dashed accent drop overlay used by the Files tab (.dropzone, 'Drop files to
// upload') and the task slide-over (.att-dropzone, 'Drop files to attach').
//
// Two ways to use it:
//  · As a wrapper — pass children; it tracks drag depth on its own container and
//    toggles the overlay, then calls onDrop(files). The container gets the
//    .dragging class the ported CSS keys off of (`.files-scroll.dragging` /
//    `.so.dragging`). Supply `containerClassName` so the right CSS scope applies.
//  · Overlay-only — omit children; render just the overlay markup and let the
//    parent manage the .dragging class + drop handler.
//
// variant 'files' -> .dropzone + upload-cloud; 'attach' -> .att-dropzone + paperclip.
export function Dropzone({
  variant = "files",
  label,
  sublabel,
  onDrop,
  children,
  containerClassName,
  active,
}: {
  variant?: "files" | "attach";
  label: string;
  sublabel?: string;
  onDrop: (files: File[]) => void;
  children?: ReactNode;
  containerClassName?: string;
  active?: boolean;
}) {
  const [dragging, setDragging] = useState(false);
  const depth = useRef(0);

  const overlay = (
    <div className={variant === "attach" ? "att-dropzone" : "dropzone"}>
      <span className="dz-ic">
        <Icon name={variant === "attach" ? "paperclip" : "upload-cloud"} />
      </span>
      <div className="dz-t">{label}</div>
      {sublabel ? <div className="dz-s">{sublabel}</div> : null}
    </div>
  );

  // Overlay-only mode: parent owns drag state + the drop handler.
  if (!children) return overlay;

  const isDragging = active ?? dragging;

  return (
    <div
      className={[containerClassName, isDragging ? "dragging" : ""].filter(Boolean).join(" ")}
      onDragEnter={(e) => {
        e.preventDefault();
        depth.current += 1;
        setDragging(true);
      }}
      onDragOver={(e) => e.preventDefault()}
      onDragLeave={() => {
        depth.current = Math.max(0, depth.current - 1);
        if (depth.current === 0) setDragging(false);
      }}
      onDrop={(e) => {
        e.preventDefault();
        depth.current = 0;
        setDragging(false);
        const files = Array.from(e.dataTransfer.files ?? []);
        if (files.length) onDrop(files);
      }}
    >
      {children}
      {overlay}
    </div>
  );
}
