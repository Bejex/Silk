"use client";

import { useEffect, useMemo, useState } from "react";
import { Icon } from "@/components/Icon";
import { downloadFile, fetchFileSignedUrl, fetchFileText } from "@/hooks/mutations";
import {
  fileTileClass,
  fileTypeIcon,
  fileTypeLabel,
  humanFileSize,
  isImagePreviewable,
  isPdfPreviewable,
  isTextDiffable,
  type FileVM,
} from "@/lib/files";

/* Teams-style inline file preview. Reuses the ported .vh-scrim/.vh-modal shell
 * (same as the version-history + diff dialogs) so there's no net-new design.
 * Renders the current version inline by type:
 *   • image            → <img> via a signed URL
 *   • pdf              → <iframe> via a signed URL (browser-native viewer)
 *   • text/markdown/…  → fetched bytes in a scrollable <pre>
 *   • everything else  → a 'download to open' fallback (on-prem has no doc converters)
 * Mount inside a .scr-files root. */
export function FilePreviewModal({
  file,
  onClose,
  onHistory,
}: {
  file: FileVM;
  onClose: () => void;
  onHistory?: (file: FileVM) => void;
}) {
  const cv = file.currentVersion;
  const mime = cv?.mime_type;

  const mode: "image" | "pdf" | "text" | "unsupported" = useMemo(() => {
    if (!cv) return "unsupported";
    if (isImagePreviewable(mime, file.name)) return "image";
    if (isPdfPreviewable(mime, file.name)) return "pdf";
    if (isTextDiffable(mime, file.name)) return "text";
    return "unsupported";
  }, [cv, mime, file.name]);

  const [url, setUrl] = useState<string | null>(null);
  const [text, setText] = useState<string | null>(null);
  const [loading, setLoading] = useState(mode === "image" || mode === "pdf" || mode === "text");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  useEffect(() => {
    if (!cv) return;
    let alive = true;
    if (mode === "image" || mode === "pdf") {
      setLoading(true);
      fetchFileSignedUrl(cv.storage_path)
        .then((u) => alive && setUrl(u))
        .catch((e) => alive && setError(e?.message ?? "Could not load this file"))
        .finally(() => alive && setLoading(false));
    } else if (mode === "text") {
      setLoading(true);
      fetchFileText(cv.storage_path)
        .then((t) => alive && setText(t))
        .catch((e) => alive && setError(e?.message ?? "Could not load this file"))
        .finally(() => alive && setLoading(false));
    }
    return () => {
      alive = false;
    };
  }, [mode, cv]);

  const tile = fileTileClass(mime, file.name);

  return (
    <div className="vh-scrim open" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="vh-modal" role="dialog" aria-label="File preview" style={{ maxWidth: 880, width: "94vw" }}>
        <div className="vh-head">
          <span className={`ftile ${tile}`}>
            <Icon name={fileTypeIcon(mime, file.name)} />
          </span>
          <div className="ht">
            <div className="t">{file.name}</div>
            <div className="s">
              {fileTypeLabel(mime, file.name)}
              {cv ? ` · ${humanFileSize(cv.size_bytes)} · v${cv.version_no}` : ""}
            </div>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
            {onHistory && file.versionCount > 1 && (
              <button
                className="btn sm btn-ghost"
                onClick={() => {
                  onClose();
                  onHistory(file);
                }}
              >
                <Icon name="history" />
                Version history
              </button>
            )}
            {cv && (
              <button className="btn sm btn-ghost" onClick={() => void downloadFile(cv.storage_path)}>
                <Icon name="download" />
                Download
              </button>
            )}
            <button className="close" aria-label="Close" onClick={onClose}>
              <Icon name="x" />
            </button>
          </div>
        </div>

        <div
          className="vh-list"
          style={{
            maxHeight: "78vh",
            overflow: "auto",
            background: mode === "pdf" || mode === "image" ? "var(--surface-sunken)" : undefined,
          }}
        >
          {loading && <div style={{ padding: 24, color: "var(--fg-muted)" }}>Loading preview…</div>}
          {error && <div style={{ padding: 24, color: "var(--danger, #dc2626)" }}>{error}</div>}

          {!loading && !error && mode === "image" && url && (
            <div style={{ padding: 16, textAlign: "center" }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={url}
                alt={file.name}
                style={{ maxWidth: "100%", borderRadius: 8, border: "1px solid var(--border)" }}
              />
            </div>
          )}

          {!loading && !error && mode === "pdf" && url && (
            <iframe
              src={url}
              title={file.name}
              style={{ width: "100%", height: "74vh", border: "none", display: "block" }}
            />
          )}

          {!loading && !error && mode === "text" && text != null && (
            <pre
              style={{
                margin: 0,
                padding: "12px 16px",
                fontFamily: "var(--font-mono, ui-monospace, monospace)",
                fontSize: 12.5,
                lineHeight: 1.6,
                whiteSpace: "pre-wrap",
                wordBreak: "break-word",
                color: "var(--fg-secondary)",
              }}
            >
              {text || " "}
            </pre>
          )}

          {!loading && !error && mode === "unsupported" && (
            <div style={{ padding: 32, textAlign: "center", color: "var(--fg-secondary)", fontSize: "var(--t-sm)" }}>
              <span className={`ftile ${tile}`} style={{ display: "inline-flex", marginBottom: 12 }}>
                <Icon name={fileTypeIcon(mime, file.name)} />
              </span>
              <p style={{ margin: "0 0 4px", color: "var(--fg)" }}>
                Preview isn’t available for {fileTypeLabel(mime, file.name).toLowerCase()} files.
              </p>
              <p style={{ margin: "0 0 16px", color: "var(--fg-muted)" }}>
                Download the file to open it in its native app.
              </p>
              {cv && (
                <button className="btn btn-primary" onClick={() => void downloadFile(cv.storage_path)}>
                  <Icon name="download" />
                  Download
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
