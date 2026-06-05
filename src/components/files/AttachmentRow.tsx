"use client";

import { useEffect, useRef, useState } from "react";
import { Icon } from "@/components/Icon";
import { fileTileClass, fileTypeIcon, fileTypeLabel, humanFileSize, type FileVM } from "@/lib/files";

// The dense .att-row used inside the task slide-over Attachments section.
// type tile / image thumb, name, 'size · type · vN' sub-line (the vN badge opens
// version history), and hover actions: a Download icon button + a .dd menu
// (Rename / Version history / Delete). Render under a .scr-att root.
// Rename is inline: clicking Rename swaps the name into an input committed on
// Enter/blur via onRename(file, newName).
export function AttachmentRow({
  file,
  onOpen,
  onDownload,
  onRename,
  onHistory,
  onDelete,
}: {
  file: FileVM;
  onOpen?: (file: FileVM) => void;
  onDownload: (file: FileVM) => void;
  onRename: (file: FileVM, name: string) => void;
  onHistory: (file: FileVM) => void;
  onDelete: (file: FileVM) => void;
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(file.name);
  const ddRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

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

  useEffect(() => {
    if (editing) {
      setDraft(file.name);
      inputRef.current?.focus();
      inputRef.current?.select();
    }
  }, [editing, file.name]);

  const commitRename = () => {
    const next = draft.trim();
    setEditing(false);
    if (next && next !== file.name) onRename(file, next);
  };

  const cv = file.currentVersion;
  const tile = fileTileClass(cv?.mime_type, file.name);
  const isImg = tile === "ty-img";

  return (
    <div className="att-row" data-id={file.id} onClick={() => !editing && onOpen?.(file)}>
      <span className={`att-ic ${tile}`}>
        {isImg ? <span className="thumb" /> : <Icon name={fileTypeIcon(cv?.mime_type, file.name)} />}
      </span>

      <div className="att-meta">
        {editing ? (
          <input
            ref={inputRef}
            className="att-nm"
            value={draft}
            onClick={(e) => e.stopPropagation()}
            onChange={(e) => setDraft(e.target.value)}
            onBlur={commitRename}
            onKeyDown={(e) => {
              if (e.key === "Enter") commitRename();
              if (e.key === "Escape") setEditing(false);
            }}
            style={{ width: "100%", border: 0, outline: "none", background: "transparent", font: "inherit", color: "var(--fg)" }}
          />
        ) : (
          <div className="att-nm">{file.name}</div>
        )}
        <div className="att-sub">
          <span className="sz">{humanFileSize(cv?.size_bytes)}</span>
          <span className="dot" />
          <span>{fileTypeLabel(cv?.mime_type, file.name)}</span>
          {file.versionCount > 1 ? (
            <span
              className="badge ver"
              data-history
              onClick={(e) => {
                e.stopPropagation();
                onHistory(file);
              }}
            >
              v{cv?.version_no ?? file.versionCount}
            </span>
          ) : null}
        </div>
      </div>

      <div className="att-acts" onClick={(e) => e.stopPropagation()}>
        <button
          className="btn icon sm btn-ghost"
          aria-label="Download"
          onClick={() => onDownload(file)}
        >
          <Icon name="download" />
        </button>
        <div className={`dd menu-dd${menuOpen ? " open" : ""}`} ref={ddRef}>
          <button
            className="btn icon sm btn-ghost"
            data-more
            aria-label="More"
            onClick={() => setMenuOpen((o) => !o)}
          >
            <Icon name="more-horizontal" />
          </button>
          <div className="dd-menu">
            <div
              className="mi"
              onClick={() => {
                setMenuOpen(false);
                setEditing(true);
              }}
            >
              <Icon name="pencil" />
              Rename
            </div>
            <div
              className="mi"
              data-history
              onClick={() => {
                setMenuOpen(false);
                onHistory(file);
              }}
            >
              <Icon name="history" />
              Version history
            </div>
            <div className="menu-sep" />
            <div
              className="mi danger"
              data-delete
              onClick={() => {
                setMenuOpen(false);
                onDelete(file);
              }}
            >
              <Icon name="trash-2" />
              Delete
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
