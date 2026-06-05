"use client";

import { useEffect, useState } from "react";
import { Icon } from "@/components/Icon";
import { initials, relativeTime } from "@/lib/format";
import { useFileVersions } from "@/hooks/queries";
import { downloadFile, useRestoreFileVersion } from "@/hooks/mutations";
import { fileTileClass, fileTypeIcon, fileTypeLabel, humanFileSize, type FileVM, type FileVersionVM } from "@/lib/files";
import { VersionDiffModal } from "@/components/files/VersionDiffModal";

// The .vh-modal version-history dialog. Lists every version newest-first
// ('v3 · 2.1 MB · Mira Rao · 2 days ago'), marks the current one, and offers
// Download (all) + Restore (older only). Render this inside a .scr-files root.
// Restore + Download are wired here via the mutations/helper.
export function VersionHistoryModal({ file, onClose }: { file: FileVM; onClose: () => void }) {
  const { data: versions } = useFileVersions(file.id);
  const restore = useRestoreFileVersion();
  // The `file` prop is a snapshot that is not refreshed after a restore, so track the
  // just-restored version locally to keep the 'Current' marker / Restore buttons in sync.
  const [restoredId, setRestoredId] = useState<string | null>(null);
  // Surfaced when a restore is rejected (most often: not the file's creator / project boss).
  const [restoreError, setRestoreError] = useState<string | null>(null);
  // The two versions being compared in the "See changes" diff (older, newer), or null.
  const [compare, setCompare] = useState<{ older: FileVersionVM; newer: FileVersionVM } | null>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  const rows = versions ?? [];
  const currentId = restoredId ?? file.current_version_id;
  const tile = fileTileClass(file.currentVersion?.mime_type, file.name);
  const isImg = tile === "ty-img";

  return (
    <div className="vh-scrim open" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="vh-modal" role="dialog" aria-label="Version history">
        <div className="vh-head">
          <span className={`ftile ${tile}`}>
            {isImg ? <span className="thumb" /> : <Icon name={fileTypeIcon(file.currentVersion?.mime_type, file.name)} />}
          </span>
          <div className="ht">
            <div className="t">{file.name}</div>
            <div className="s">
              {rows.length} {rows.length === 1 ? "version" : "versions"} · {fileTypeLabel(file.currentVersion?.mime_type, file.name)}
            </div>
          </div>
          <button className="close" aria-label="Close" onClick={onClose}>
            <Icon name="x" />
          </button>
        </div>

        {restoreError && (
          <div className="qa-error" style={{ padding: "8px 16px 0" }} role="alert">
            {restoreError}
          </div>
        )}

        <div className="vh-list">
          {rows.map((v) => {
            const isCurrent = v.id === currentId;
            const up = v.uploader;
            const prev = rows.find((r) => r.version_no === v.version_no - 1) ?? null;
            return (
              <div className={`vrow${isCurrent ? " cur" : ""}`} key={v.id}>
                <span className="vnum">v{v.version_no}</span>
                <div className="vbody">
                  <div className="vtop">
                    <span className="vsize">{humanFileSize(v.size_bytes)}</span>
                    {isCurrent ? (
                      <span className="badge cur-tag">
                        <span className="d" style={{ background: "var(--st-done-dot)" }} />
                        Current
                      </span>
                    ) : null}
                  </div>
                  <div className="vmeta">
                    <span className="avatar xs av" style={{ background: up?.avatar_color ?? "var(--slate-500)" }}>
                      {initials(up?.full_name, up?.email)}
                    </span>
                    <span>{up?.full_name || up?.email?.split("@")[0] || "—"}</span>
                    <span>·</span>
                    <span>{relativeTime(v.created_at)}</span>
                  </div>
                </div>
                <div className="vacts">
                  {prev && (
                    <button
                      className="btn sm btn-ghost"
                      title={`Compare v${prev.version_no} → v${v.version_no}`}
                      onClick={() => setCompare({ older: prev, newer: v })}
                    >
                      <Icon name="git-compare" />
                      Changes
                    </button>
                  )}
                  <button className="btn sm btn-ghost" onClick={() => downloadFile(v.storage_path)}>
                    <Icon name="download" />
                    Download
                  </button>
                  {isCurrent ? null : (
                    <button
                      className="btn sm btn-secondary"
                      disabled={restore.isPending}
                      onClick={() => {
                        setRestoreError(null);
                        restore.mutate(
                          {
                            versionId: v.id,
                            fileId: file.id,
                            parentType: file.parent_type,
                            parentId: file.parent_id,
                          },
                          {
                            onSuccess: () => setRestoredId(v.id),
                            onError: () =>
                              setRestoreError(
                                "Couldn’t restore this version — only a project boss (Owner/PM) or the file’s owner can restore.",
                              ),
                          },
                        );
                      }}
                    >
                      <Icon name="rotate-ccw" />
                      Restore
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {compare && (
        <VersionDiffModal
          file={file}
          older={compare.older}
          newer={compare.newer}
          onClose={() => setCompare(null)}
        />
      )}
    </div>
  );
}
