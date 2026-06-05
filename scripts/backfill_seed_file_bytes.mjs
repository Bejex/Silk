// Backfill real bytes for SEEDED file_version rows whose storage object is missing.
// The demo seed (migration 34) inserted file/file_version rows but never uploaded any
// bytes, so preview/download of seeded files failed with "Invalid key". This uploads
// type-appropriate placeholder content to each version's exact storage_path.
//
// SAFE: additive + idempotent. It checks whether the object already exists and SKIPS it,
// so it never overwrites real uploads. Run: `node scripts/backfill_seed_file_bytes.mjs`
import zlib from "zlib";
import { service } from "../e2e/lib/db.mjs";

const svc = service();
const BUCKET = "files";

/* ---------- placeholder content generators ---------- */
function crc32(buf) {
  let c = ~0;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
  }
  return ~c >>> 0;
}
function pngChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, "ascii");
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crc]);
}
// A solid-color WxH PNG (no external libs) — visible placeholder for image previews.
function makePng(w = 96, h = 96, rgb = [99, 102, 241]) {
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // color type RGB
  const row = Buffer.concat([Buffer.from([0]), Buffer.concat(Array.from({ length: w }, () => Buffer.from(rgb)))]);
  const raw = Buffer.concat(Array.from({ length: h }, () => row));
  const idat = zlib.deflateSync(raw);
  return Buffer.concat([sig, pngChunk("IHDR", ihdr), pngChunk("IDAT", idat), pngChunk("IEND", Buffer.alloc(0))]);
}
// A minimal valid single-page PDF that renders in a browser iframe.
function makePdf(title, version) {
  const text = `Silk demo placeholder — ${title} (v${version})`;
  const esc = text.replace(/[()\\]/g, (m) => "\\" + m);
  const objs = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 5 0 R >> >> /Contents 4 0 R >>",
    `<< /Length 70 >>\nstream\nBT /F1 18 Tf 60 700 Td (${esc}) Tj ET\nendstream`,
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
  ];
  let body = "%PDF-1.4\n";
  const offsets = [];
  objs.forEach((o, i) => {
    offsets.push(body.length);
    body += `${i + 1} 0 obj\n${o}\nendobj\n`;
  });
  const xrefAt = body.length;
  body += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n`;
  offsets.forEach((off) => (body += String(off).padStart(10, "0") + " 00000 n \n"));
  body += `trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${xrefAt}\n%%EOF`;
  return Buffer.from(body, "latin1");
}
function makeText(name, version, ext) {
  const base = [
    `# ${name}`,
    ``,
    `Silk demo placeholder content (version ${version}).`,
    `This file stands in for the real document so previews and diffs work.`,
    ``,
    `Section A — overview`,
    `Section B — details`,
    version > 1 ? `Section C — added in v${version}` : `Section C — pending`,
    ``,
  ];
  if (ext === "json") return Buffer.from(JSON.stringify({ name, version, note: "Silk demo placeholder" }, null, 2));
  if (ext === "csv") return Buffer.from(`name,version,note\n"${name}",${version},"Silk demo placeholder"\n`);
  return Buffer.from(base.join("\n"));
}

function extOf(name) {
  const i = name.lastIndexOf(".");
  return i >= 0 ? name.slice(i + 1).toLowerCase() : "";
}
const IMG = ["png", "jpg", "jpeg", "gif", "webp", "avif"];
const TEXT = ["txt", "md", "markdown", "csv", "tsv", "json", "log", "xml", "yml", "yaml", "html", "css", "js", "ts", "sql"];

function bytesFor(name, mime, version) {
  const e = extOf(name);
  const m = (mime || "").toLowerCase();
  if (m.startsWith("image/") || IMG.includes(e)) return { buf: makePng(), type: "image/png" };
  if (m === "application/pdf" || e === "pdf") return { buf: makePdf(name, version), type: "application/pdf" };
  if (m.startsWith("text/") || m === "application/json" || TEXT.includes(e))
    return { buf: makeText(name, version, e), type: m || "text/plain" };
  // office docs / .fig / archives: download-only placeholder (preview shows the fallback)
  return { buf: Buffer.from(`Silk demo placeholder for ${name} (v${version}).\n`), type: m || "application/octet-stream" };
}

/* ---------- run ---------- */
const { data: rows, error } = await svc
  .from("file_version")
  .select("id, version_no, storage_path, mime_type, file:file_id(name)")
  .order("created_at", { ascending: true });
if (error) throw error;

// Supabase Storage rejects keys with non-ASCII chars (e.g. the en-dash "–" in many
// seeded names) as "Invalid key". Replace any non-printable-ASCII char in the path with
// a hyphen so the object is storable; the file's display name (file.name) is untouched.
function sanitizePath(p) {
  return p.replace(/[^\x20-\x7E]/g, "-").replace(/\s+\//g, "/");
}

let uploaded = 0, skipped = 0, repathed = 0, failed = 0;
for (const v of rows) {
  let path = v.storage_path;
  if (!path) { failed++; continue; }

  // repath the row if its current key can't be stored (corrective: nothing exists at the
  // old invalid key, so no object is lost).
  const safe = sanitizePath(path);
  if (safe !== path) {
    const { error: updErr } = await svc.from("file_version").update({ storage_path: safe }).eq("id", v.id);
    if (updErr) { console.warn("REPATH FAIL", path, updErr.message); failed++; continue; }
    repathed++;
    path = safe;
  }

  // existence check: list the parent dir and look for the basename
  const slash = path.lastIndexOf("/");
  const dir = path.slice(0, slash);
  const base = path.slice(slash + 1);
  const { data: listing } = await svc.storage.from(BUCKET).list(dir, { search: base, limit: 100 });
  const exists = (listing || []).some((o) => o.name === base);
  if (exists) { skipped++; continue; }

  const name = v.file?.name || base;
  const { buf, type } = bytesFor(name, v.mime_type, v.version_no);
  const { error: upErr } = await svc.storage.from(BUCKET).upload(path, buf, { contentType: type, upsert: false });
  if (upErr) { console.warn("FAIL", path, upErr.message); failed++; }
  else uploaded++;
}
console.log(JSON.stringify({ total: rows.length, uploaded, skipped, repathed, failed }, null, 2));
process.exit(failed ? 1 : 0);
