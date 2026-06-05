"use client";

import { useEffect, useRef, useState } from "react";
import { Icon } from "@/components/Icon";
import { initials, relativeTime } from "@/lib/format";
import { fileTileClass, fileTypeIcon, fileTypeLabel, humanFileSize, type FileVM } from "@/lib/files";

// The .scr-files list row: type tile / image thumb, name + type sub-line,
// size, uploader avatar + name, modified date, version-count badge (>1), and a
// trailing .dd menu (Download / Rename / Version history / Delete). Lives under a
// .scr-files root and reuses the ported Files-tab CSS verbatim.
export function FileRow({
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
  const isImg = fileTileClass(cv?.mime_type, file.name) === "ty-img";
  const uploader = file.uploader;

  return (
    <div className="frow" data-id={file.id} onClick={() => onOpen?.(file)}>
      <div className="fname-cell">
        {isImg ? (
          <span className="ftile ty-img">
            <span className="thumb" />
          </span>
        ) : (
          <span className={`ftile ${fileTileClass(cv?.mime_type, file.name)}`}>
            <Icon name={fileTypeIcon(cv?.mime_type, file.name)} />
          </span>
        )}
        <div className="fname-txt">
          <div className="fname">{file.name}</div>
          <div className="fname-sub">
            <span>{fileTypeLabel(cv?.mime_type, file.name)}</span>
            {file.versionCount > 1 ? (
              <span
                className="vbadge"
                onClick={(e) => {
                  e.stopPropagation();
                  onHistory(file);
                }}
              >
                <span className="badge ver">v{cv?.version_no ?? file.versionCount}</span>
              </span>
            ) : null}
          </div>
        </div>
      </div>

      <div className="fsize">{humanFileSize(cv?.size_bytes)}</div>

      <div className="fuploader">
        <span className="avatar xs av" style={{ background: uploader?.avatar_color ?? "var(--slate-500)" }}>
          {initials(uploader?.full_name, uploader?.email)}
        </span>
        <span className="nm">{uploader?.full_name || uploader?.email?.split("@")[0] || "—"}</span>
      </div>

      <div className="fmod">{relativeTime(file.updated_at)}</div>

      <div className="frow-act" onClick={(e) => e.stopPropagation()}>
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
  );
}
