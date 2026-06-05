"use client";

import { useEffect, useMemo, useState } from "react";
import { Icon } from "@/components/Icon";
import { initials, relativeTime } from "@/lib/format";
import { fetchFileText, fetchFileSignedUrl } from "@/hooks/mutations";
import {
  humanFileSize,
  isImagePreviewable,
  isTextDiffable,
  type FileVM,
  type FileVersionVM,
} from "@/lib/files";

/* "See changes" — compares two versions of a file. Reuses the vh-modal shell from the
 * version-history dialog. The depth of the comparison depends on the file type (on-prem
 * has no document converters, so .docx/.pdf can't be parsed):
 *   • text / markdown / csv / json / code  → client-side line diff (added / removed)
 *   • images (png/jpg/…)                    → side-by-side preview
 *   • everything else                       → metadata-only change summary
 * This is a functional first pass; the diff layout polish is a follow-up design brief. */

type DiffLine = { type: "same" | "add" | "del"; text: string };

// Compact LCS line-diff. Bounded so a pathologically large pair degrades gracefully.
function lineDiff(aText: string, bText: string): DiffLine[] | null {
  const a = aText.split("\n");
  const b = bText.split("\n");
  if (a.length * b.length > 4_000_000) return null; // ~2000×2000 lines — fall back to message
  const n = a.length;
  const m = b.length;
  // LCS length table
  const dp: number[][] = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(0));
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      dp[i][j] = a[i] === b[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
    }
  }
  const out: DiffLine[] = [];
  let i = 0;
  let j = 0;
  while (i < n && j < m) {
    if (a[i] === b[j]) {
      out.push({ type: "same", text: a[i] });
      i++;
      j++;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      out.push({ type: "del", text: a[i] });
      i++;
    } else {
      out.push({ type: "add", text: b[j] });
      j++;
    }
  }
  while (i < n) out.push({ type: "del", text: a[i++] });
  while (j < m) out.push({ type: "add", text: b[j++] });
  return out;
}

export function VersionDiffModal({
  file,
  older,
  newer,
  onClose,
}: {
  file: FileVM;
  older: FileVersionVM;
  newer: FileVersionVM;
  onClose: () => void;
}) {
  const mode: "text" | "image" | "binary" = useMemo(() => {
    if (isTextDiffable(newer.mime_type, file.name)) return "text";
    if (isImagePreviewable(newer.mime_type, file.name)) return "image";
    return "binary";
  }, [newer.mime_type, file.name]);

  const [diff, setDiff] = useState<DiffLine[] | null>(null);
  const [tooBig, setTooBig] = useState(false);
  const [imgUrls, setImgUrls] = useState<{ a: string | null; b: string | null } | null>(null);
  const [loading, setLoading] = useState(mode !== "binary");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  useEffect(() => {
    let alive = true;
    if (mode === "text") {
      setLoading(true);
      Promise.all([fetchFileText(older.storage_path), fetchFileText(newer.storage_path)])
        .then(([oa, nb]) => {
          if (!alive) return;
          const d = lineDiff(oa, nb);
          if (d === null) setTooBig(true);
          else setDiff(d);
        })
        .catch((e) => alive && setError(e?.message ?? "Could not load file contents"))
        .finally(() => alive && setLoading(false));
    } else if (mode === "image") {
      setLoading(true);
      Promise.all([fetchFileSignedUrl(older.storage_path), fetchFileSignedUrl(newer.storage_path)])
        .then(([a, b]) => alive && setImgUrls({ a, b }))
        .catch((e) => alive && setError(e?.message ?? "Could not load images"))
        .finally(() => alive && setLoading(false));
    }
    return () => {
      alive = false;
    };
  }, [mode, older.storage_path, newer.storage_path]);

  const added = diff?.filter((l) => l.type === "add").length ?? 0;
  const removed = diff?.filter((l) => l.type === "del").length ?? 0;
  const sizeDelta = (newer.size_bytes ?? 0) - (older.size_bytes ?? 0);

  return (
    <div className="vh-scrim open" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="vh-modal" role="dialog" aria-label="Compare versions" style={{ maxWidth: 760, width: "92vw" }}>
        <div className="vh-head">
          <span className="ftile ty-doc">
            <Icon name="git-compare" />
          </span>
          <div className="ht">
            <div className="t">{file.name}</div>
            <div className="s">
              Comparing v{older.version_no} → v{newer.version_no}
            </div>
          </div>
          <button className="close" aria-label="Close" onClick={onClose}>
            <Icon name="x" />
          </button>
        </div>

        {/* change summary strip */}
        <div
          style={{
            display: "flex",
            gap: 14,
            alignItems: "center",
            padding: "10px 16px",
            borderBottom: "1px solid var(--border)",
            fontSize: "var(--t-sm)",
            color: "var(--fg-secondary)",
            flexWrap: "wrap",
          }}
        >
          {mode === "text" && !loading && !tooBig && (
            <>
              <span style={{ color: "var(--st-done-dot, #16a34a)", fontWeight: "var(--w-semibold)" }}>+{added}</span>
              <span style={{ color: "var(--danger, #dc2626)", fontWeight: "var(--w-semibold)" }}>−{removed}</span>
              <span style={{ color: "var(--fg-soft)" }}>lines</span>
              <span className="sep">·</span>
            </>
          )}
          <span>
            {humanFileSize(older.size_bytes)} → {humanFileSize(newer.size_bytes)}
            {sizeDelta !== 0 && (
              <span style={{ color: "var(--fg-soft)" }}>
                {" "}
                ({sizeDelta > 0 ? "+" : "−"}
                {humanFileSize(Math.abs(sizeDelta))})
              </span>
            )}
          </span>
          <span className="sep">·</span>
          <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
            <span
              className="avatar xs"
              style={{ background: newer.uploader?.avatar_color ?? "var(--slate-500)" }}
            >
              {initials(newer.uploader?.full_name, newer.uploader?.email)}
            </span>
            {newer.uploader?.full_name || newer.uploader?.email?.split("@")[0] || "—"} · {relativeTime(newer.created_at)}
          </span>
        </div>

        <div className="vh-list" style={{ maxHeight: "60vh", overflow: "auto" }}>
          {loading && <div style={{ padding: 24, color: "var(--fg-muted)" }}>Loading changes…</div>}
          {error && <div style={{ padding: 24, color: "var(--danger, #dc2626)" }}>{error}</div>}

          {/* TEXT line diff */}
          {mode === "text" && !loading && !error && tooBig && (
            <div style={{ padding: 24, color: "var(--fg-muted)" }}>
              This file is too large to diff inline. Download each version to compare.
            </div>
          )}
          {mode === "text" && !loading && !error && diff && (
            <pre
              style={{
                margin: 0,
                padding: "8px 0",
                fontFamily: "var(--font-mono, ui-monospace, monospace)",
                fontSize: 12.5,
                lineHeight: 1.6,
                whiteSpace: "pre-wrap",
                wordBreak: "break-word",
              }}
            >
              {diff.map((l, i) => (
                <div
                  key={i}
                  style={{
                    padding: "0 14px",
                    background:
                      l.type === "add"
                        ? "rgba(22,163,74,.12)"
                        : l.type === "del"
                          ? "rgba(220,38,38,.12)"
                          : "transparent",
                    color: l.type === "same" ? "var(--fg-secondary)" : "var(--fg)",
                  }}
                >
                  <span style={{ userSelect: "none", color: "var(--fg-soft)", marginRight: 8 }}>
                    {l.type === "add" ? "+" : l.type === "del" ? "−" : " "}
                  </span>
                  {l.text || " "}
                </div>
              ))}
            </pre>
          )}

          {/* IMAGE side-by-side */}
          {mode === "image" && !loading && !error && (
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, padding: 16 }}>
              {(["a", "b"] as const).map((side) => {
                const v = side === "a" ? older : newer;
                const url = imgUrls?.[side] ?? null;
                return (
                  <div key={side} style={{ textAlign: "center" }}>
                    <div style={{ fontSize: "var(--t-xs)", color: "var(--fg-soft)", marginBottom: 6 }}>
                      v{v.version_no} · {humanFileSize(v.size_bytes)}
                    </div>
                    {url ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={url}
                        alt={`Version ${v.version_no}`}
                        style={{ maxWidth: "100%", borderRadius: 8, border: "1px solid var(--border)" }}
                      />
                    ) : (
                      <div style={{ color: "var(--fg-muted)" }}>No preview</div>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {/* BINARY — metadata only */}
          {mode === "binary" && (
            <div style={{ padding: 24, color: "var(--fg-secondary)", fontSize: "var(--t-sm)", lineHeight: 1.7 }}>
              <p style={{ margin: "0 0 8px" }}>
                This file type can’t be diffed inline. Here’s what changed between the versions:
              </p>
              <ul style={{ margin: 0, paddingLeft: 18 }}>
                <li>
                  Size: {humanFileSize(older.size_bytes)} → {humanFileSize(newer.size_bytes)}
                </li>
                <li>
                  Uploaded by {newer.uploader?.full_name || newer.uploader?.email || "—"} ·{" "}
                  {relativeTime(newer.created_at)}
                </li>
                <li>
                  v{older.version_no} → v{newer.version_no}
                </li>
              </ul>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
