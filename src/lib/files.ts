// File presentation helpers + shared view-model shapes for the Files tab and
// Task attachments. Icon names + tile classes mirror the design's TYPE map
// (orbit-files.js / orbit-attachments.js); humanFileSize matches '2.4 MB'.

export type FileProfileLite = {
  id: string;
  full_name: string | null;
  email: string;
  avatar_color: string;
};

// A single file_version row (newest-first lists) with its uploader resolved.
export type FileVersionVM = {
  id: string;
  file_id: string;
  version_no: number;
  storage_path: string;
  size_bytes: number | null;
  mime_type: string | null;
  created_at: string;
  uploaded_by: string | null;
  uploader: FileProfileLite | null;
};

// An enriched file row used by both the project library and task attachments.
export type FileVM = {
  id: string;
  org_id: string;
  parent_type: string;
  parent_id: string;
  project_id: string | null;
  name: string;
  current_version_id: string | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
  currentVersion: FileVersionVM | null;
  versionCount: number;
  uploader: FileProfileLite | null; // uploader of the current version
};

// The visual file-type buckets the design uses (.ty-doc/.ty-sheet/...).
export type FileKind = "doc" | "sheet" | "pdf" | "slide" | "img" | "zip" | "file";

const KIND_ICON: Record<FileKind, string> = {
  doc: "file-text",
  sheet: "file-spreadsheet",
  pdf: "file-type-2",
  slide: "presentation",
  img: "image",
  zip: "file-archive",
  file: "file",
};

const KIND_LABEL: Record<FileKind, string> = {
  doc: "Word document",
  sheet: "Spreadsheet",
  pdf: "PDF",
  slide: "Presentation",
  img: "Image",
  zip: "Archive",
  file: "File",
};

function ext(name: string): string {
  const i = name.lastIndexOf(".");
  return i >= 0 ? name.slice(i + 1).toLowerCase() : "";
}

// Resolve a file's visual kind from its mime type, falling back to the extension.
export function fileKind(mime?: string | null, name?: string | null): FileKind {
  const m = (mime || "").toLowerCase();
  const e = ext(name || "");

  if (m.startsWith("image/") || ["png", "jpg", "jpeg", "gif", "webp", "svg", "avif", "heic"].includes(e)) return "img";
  if (m === "application/pdf" || e === "pdf") return "pdf";
  if (
    m.includes("spreadsheet") ||
    m === "text/csv" ||
    m === "application/vnd.ms-excel" ||
    ["xlsx", "xls", "csv", "numbers"].includes(e)
  )
    return "sheet";
  if (m.includes("presentation") || m === "application/vnd.ms-powerpoint" || ["pptx", "ppt", "key"].includes(e))
    return "slide";
  if (
    m.includes("zip") ||
    m.includes("compressed") ||
    m.includes("tar") ||
    ["zip", "rar", "7z", "tar", "gz"].includes(e)
  )
    return "zip";
  if (
    m.startsWith("application/msword") ||
    m.includes("wordprocessingml") ||
    m.startsWith("text/") ||
    ["doc", "docx", "txt", "rtf", "md"].includes(e)
  )
    return "doc";
  return "file";
}

// lucide icon name for a file (by mime/name) — feeds <Icon name={...} />.
export function fileTypeIcon(mime?: string | null, name?: string | null): string {
  return KIND_ICON[fileKind(mime, name)];
}

// The .ty-* tile class the design applies to type tiles/thumbnails.
export function fileTileClass(mime?: string | null, name?: string | null): string {
  return `ty-${fileKind(mime, name)}`;
}

// Human-readable label like the design's typeLabel() ('PDF', 'Word document', …).
export function fileTypeLabel(mime?: string | null, name?: string | null): string {
  return KIND_LABEL[fileKind(mime, name)];
}

// Extensions whose bytes we can fetch and show as a textual line-diff.
const TEXT_EXT = [
  "txt", "md", "markdown", "csv", "tsv", "json", "log", "xml", "yml", "yaml", "svg",
  "html", "htm", "css", "scss", "js", "jsx", "ts", "tsx", "sql", "sh", "py", "rb", "go", "rs", "java", "c", "cpp", "h",
];

// Raster images we can preview side-by-side via a signed URL.
const IMG_PREVIEW_EXT = ["png", "jpg", "jpeg", "gif", "webp", "avif"];

// True when a version's content can be shown as a text line-diff.
export function isTextDiffable(mime?: string | null, name?: string | null): boolean {
  const m = (mime || "").toLowerCase();
  if (m.startsWith("text/") || m === "application/json" || m === "image/svg+xml") return true;
  return TEXT_EXT.includes(ext(name || ""));
}

// True when a version can be previewed as an image (for side-by-side compare).
export function isImagePreviewable(mime?: string | null, name?: string | null): boolean {
  const m = (mime || "").toLowerCase();
  if (m.startsWith("image/") && m !== "image/svg+xml") return true;
  return IMG_PREVIEW_EXT.includes(ext(name || ""));
}

// True when a version is a PDF — browsers render these inline in an <iframe>.
export function isPdfPreviewable(mime?: string | null, name?: string | null): boolean {
  return (mime || "").toLowerCase() === "application/pdf" || ext(name || "") === "pdf";
}

// '2.4 MB' / '248 KB'. Returns '—' when size is unknown.
export function humanFileSize(bytes?: number | null): string {
  if (bytes == null || Number.isNaN(bytes)) return "—";
  if (bytes < 1024) return `${bytes} B`;
  const units = ["KB", "MB", "GB", "TB"];
  let val = bytes / 1024;
  let i = 0;
  while (val >= 1024 && i < units.length - 1) {
    val /= 1024;
    i++;
  }
  const rounded = val >= 100 || Number.isInteger(val) ? Math.round(val) : Math.round(val * 10) / 10;
  return `${rounded} ${units[i]}`;
}
