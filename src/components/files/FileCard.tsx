"use client";

import { useEffect, useRef, useState } from "react";
import { Icon } from "@/components/Icon";
import { initials, relativeTime } from "@/lib/format";
import { fileTileClass, fileTypeIcon, humanFileSize, type FileVM } from "@/lib/files";

// The .scr-files grid card variant: large type tile (or image thumb) on top,
// name, size · modified, and a footer with uploader avatar/name + the .dd menu.
// Reuses the ported Files-tab grid CSS verbatim; lives under a .scr-files root.
export function FileCard({
  file,
  canManage = true,
  onOpen,
  onDownload,
  onRename,
  onHistory,
  onDelete,
}: {
  file: FileVM;
  canManage?: boolean;
  onOpen?: (file: FileVM) => void;
  onDownload: (file: FileVM) => void;
  onRename: (file: FileVM) => void;
  onHistory: (file: FileVM) => void;
  onDelete: (file: FileVM) => void;
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const ddRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const onDocClick = (e: MouseEvent) => {
      if (ddRef.current && !ddRef.current.contains(e.target as Node)) setMenuOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setMenuOpen(false);
    document.addEventListener("mousedown", onDocClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDocClick);
      document.removeEventListener("keydown", onKey);
    };
  }, [menuOpen]);

  const cv = file.currentVersion;
  const tile = fileTileClass(cv?.mime_type, file.name);
  const isImg = tile === "ty-img";
  const uploader = file.uploader;

  return (
    <div className="gcard" data-id={file.id} onClick={() => onOpen?.(file)}>
      <div className={`gthumb${isImg ? " is-img" : ""}`}>
        {isImg ? (
          <div className="gthumb-img" style={{ position: "absolute", inset: 0 }} />
        ) : (
          <span className={`big ${tile}`}>
            <Icon name={fileTypeIcon(cv?.mime_type, file.name)} />
          </span>
        )}
        {file.versionCount > 1 ? (
          <span
            className="ver-float vbadge"
            onClick={(e) => {
              e.stopPropagation();
              onHistory(file);
            }}
          >
            <span className="badge ver">v{cv?.version_no ?? file.versionCount}</span>
          </span>
        ) : null}
      </div>

      <div className="gbody">
        <div className="gname">{file.name}</div>
        <div className="gmeta">
          {humanFileSize(cv?.size_bytes)}
          <span className="dot" />
          {relativeTime(file.updated_at)}
        </div>
        <div className="gfoot" onClick={(e) => e.stopPropagation()}>
          <span className="avatar xs av" style={{ background: uploader?.avatar_color ?? "var(--slate-500)" }}>
            {initials(uploader?.full_name, uploader?.email)}
          </span>
          <span className="nm">{uploader?.full_name || uploader?.email?.split("@")[0] || "—"}</span>
          <span className="spacer" />
          <div className={`dd menu-dd${menuOpen ? " open" : ""}`} ref={ddRef}>
            <button
              className="btn icon btn-ghost"
              data-more
              aria-label="File actions"
              onClick={() => setMenuOpen((o) => !o)}
            >
              <Icon name="more-horizontal" />
            </button>
            <div className="dd-menu">
              <div
                className="mi"
                onClick={() => {
                  setMenuOpen(false);
                  onDownload(file);
                }}
              >
                <Icon name="download" />
                Download
              </div>
              {canManage ? (
                <div
                  className="mi"
                  onClick={() => {
                    setMenuOpen(false);
                    onRename(file);
                  }}
                >
                  <Icon name="pencil" />
                  Rename
                </div>
              ) : null}
              <div
                className="mi"
                onClick={() => {
                  setMenuOpen(false);
                  onHistory(file);
                }}
              >
                <Icon name="history" />
                Version history
              </div>
              {canManage ? (
                <>
                  <div className="menu-sep" />
                  <div
                    className="mi danger"
                    onClick={() => {
                      setMenuOpen(false);
                      onDelete(file);
                    }}
                  >
                    <Icon name="trash-2" />
                    Delete
                  </div>
                </>
              ) : null}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
