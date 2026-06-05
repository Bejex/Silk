"use client";

import { Icon } from "@/components/Icon";
import { fileTypeIcon } from "@/lib/files";

// The .scr-file attachment chip. Renders one attached file. Originally built for
// the conversation feature ({name, size}); optionally accepts `mime`/`name` so the
// type icon matches the file (file-type-2 for PDFs, etc.) and an `onClick` so a
// consumer can wire download.
export function FileChip({
  name,
  size,
  mime,
  onClick,
}: {
  name: string;
  size?: string;
  mime?: string | null;
  onClick?: () => void;
}) {
  return (
    <div className="scr-file" onClick={onClick}>
      <span className="fic">
        <Icon name={fileTypeIcon(mime, name)} />
      </span>
      <span className="fmeta">
        <span className="fnm">{name}</span>
        {size ? <span className="fsz">{size}</span> : null}
      </span>
    </div>
  );
}
