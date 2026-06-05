"use client";

import * as React from "react";
import { Icon } from "@/components/Icon";
import { FileRow } from "@/components/files/FileRow";
import { FileCard } from "@/components/files/FileCard";
import { Dropzone } from "@/components/files/Dropzone";
import { VersionHistoryModal } from "@/components/files/VersionHistoryModal";
import { FilePreviewModal } from "@/components/files/FilePreviewModal";
import { useMe, useProject, useProjectFiles } from "@/hooks/queries";
import {
  downloadFile,
  useDeleteFile,
  useRenameFile,
  useUploadFileVersion,
} from "@/hooks/mutations";
import type { FileVM } from "@/lib/files";
import "@/styles/screens/flowview.css";
import "@/styles/screens/files.css";

/* Project #Files tab. The project sub-header + tab bar live in the shared
 * project layout; this body renders the ported .scr-files panel: toolbar,
 * list/grid views, a drag-over dropzone, the empty state, and the
 * version-history modal. */
export default function ProjectFilesPage({ params }: { params: { key: string } }) {
  const { key } = params;
  const { data } = useProject(key);
  const project = data?.project ?? null;
  const projectId = project?.id ?? "";

  const { data: files } = useProjectFiles(projectId);

  // Rename/Delete are Admin + project dept-boss only (Owner/PM of any dept on
  // this project). Mirrors the file_update/file_delete RLS in migration 38.
  const me = useMe().data ?? null;
  const projectDeptIds = new Set((data?.nodes ?? []).map((n) => n.department?.id).filter(Boolean));
  const canManage =
    me?.profile.org_role === "admin" ||
    (me?.memberships ?? []).some(
      (m) => projectDeptIds.has(m.department_id) && (m.dept_role === "owner" || m.dept_role === "pm"),
    );

  const upload = useUploadFileVersion();
  const rename = useRenameFile();
  const remove = useDeleteFile();

  const [view, setView] = React.useState<"list" | "grid">("list");
  const [q, setQ] = React.useState("");
  const [historyFile, setHistoryFile] = React.useState<FileVM | null>(null);
  const [previewFile, setPreviewFile] = React.useState<FileVM | null>(null);
  const [actionError, setActionError] = React.useState<string | null>(null);
  const fileInputRef = React.useRef<HTMLInputElement>(null);

  const all = files ?? [];
  const query = q.trim().toLowerCase();
  const shown = query ? all.filter((f) => f.name.toLowerCase().includes(query)) : all;

  function doUpload(list: File[]) {
    if (!projectId) return;
    setActionError(null);
    for (const file of list) {
      upload.mutate(
        { parentType: "project", parentId: projectId, projectId, file },
        {
          onError: () =>
            setActionError(`Couldn’t upload “${file.name}” — check your connection or permissions, then retry.`),
        },
      );
    }
  }

  function onPickFiles(e: React.ChangeEvent<HTMLInputElement>) {
    const list = Array.from(e.target.files ?? []);
    if (list.length) doUpload(list);
    e.target.value = "";
  }

  function onDownload(f: FileVM) {
    if (f.currentVersion) void downloadFile(f.currentVersion.storage_path);
  }

  function onRename(f: FileVM) {
    const next = window.prompt("Rename file", f.name);
    if (next && next.trim() && next.trim() !== f.name) {
      setActionError(null);
      rename.mutate(
        { id: f.id, parentType: f.parent_type, parentId: f.parent_id, name: next.trim() },
        { onError: () => setActionError(`Couldn’t rename “${f.name}” — you may not have permission.`) },
      );
    }
  }

  function onDelete(f: FileVM) {
    if (window.confirm(`Delete “${f.name}”? This removes all of its versions.`)) {
      setActionError(null);
      remove.mutate(
        { id: f.id, parentType: f.parent_type, parentId: f.parent_id },
        { onError: () => setActionError(`Couldn’t delete “${f.name}” — you may not have permission.`) },
      );
    }
  }

  return (
    <>
      {/* FILES TAB */}
      <div className="scr-files" data-view={view}>
          {/* toolbar */}
          <div className="files-bar">
            <label className="filter">
              <Icon name="search" />
              <input
                placeholder="Search files"
                autoComplete="off"
                value={q}
                onChange={(e) => setQ(e.target.value)}
              />
            </label>
            <span className="files-count">
              {all.length} {all.length === 1 ? "file" : "files"}
            </span>
            <div className="spacer" />
            <div className="seg" role="tablist" aria-label="View">
              <button
                className={view === "list" ? "active" : undefined}
                aria-label="List view"
                onClick={() => setView("list")}
              >
                <Icon name="list" />
              </button>
              <button
                className={view === "grid" ? "active" : undefined}
                aria-label="Grid view"
                onClick={() => setView("grid")}
              >
                <Icon name="layout-grid" />
              </button>
            </div>
            <button className="btn btn-primary" onClick={() => fileInputRef.current?.click()}>
              <Icon name="upload" />
              Upload
            </button>
            <input ref={fileInputRef} type="file" multiple hidden onChange={onPickFiles} />
          </div>

          {actionError && (
            <div className="qa-error" style={{ padding: "0 4px 8px" }} role="alert">
              {actionError}
            </div>
          )}

          {/* scroll region (drop target) */}
          <Dropzone
            variant="files"
            containerClassName="files-scroll"
            label="Drop files to upload"
            sublabel={`Release to add them to ${project?.name ?? "this project"}`}
            onDrop={doUpload}
          >
            <div className="files-inner">
              {all.length === 0 ? (
                <div className="empty-wrap">
                  <div className="empty">
                    <span className="art">
                      <Icon name="folder-open" />
                    </span>
                    <div className="et">No files yet</div>
                    <div className="es">
                      Drag files here or upload to share documents, designs and assets with everyone on this project.
                    </div>
                    <div className="ea">
                      <button className="btn btn-primary" onClick={() => fileInputRef.current?.click()}>
                        <Icon name="upload" />
                        Upload files
                      </button>
                    </div>
                  </div>
                </div>
              ) : (
                <>
                  {/* list */}
                  <div className="files-list">
                    <div className="flist-head">
                      <div className="h">Name</div>
                      <div className="h">Size</div>
                      <div className="h">Modified by</div>
                      <div className="h">Modified</div>
                      <div className="h r" />
                    </div>
                    {shown.length === 0 ? (
                      <div style={{ padding: 40, textAlign: "center", color: "var(--fg-muted)", fontSize: "var(--t-sm)" }}>
                        No files match “{q}”.
                      </div>
                    ) : (
                      shown.map((f) => (
                        <FileRow
                          key={f.id}
                          file={f}
                          canManage={canManage}
                          onOpen={(file) => setPreviewFile(file)}
                          onDownload={onDownload}
                          onRename={onRename}
                          onHistory={setHistoryFile}
                          onDelete={onDelete}
                        />
                      ))
                    )}
                  </div>

                  {/* grid */}
                  <div className="files-grid">
                    {shown.length === 0 ? (
                      <div
                        style={{
                          gridColumn: "1/-1",
                          padding: 40,
                          textAlign: "center",
                          color: "var(--fg-muted)",
                          fontSize: "var(--t-sm)",
                        }}
                      >
                        No files match “{q}”.
                      </div>
                    ) : (
                      shown.map((f) => (
                        <FileCard
                          key={f.id}
                          file={f}
                          canManage={canManage}
                          onOpen={(file) => setPreviewFile(file)}
                          onDownload={onDownload}
                          onRename={onRename}
                          onHistory={setHistoryFile}
                          onDelete={onDelete}
                        />
                      ))
                    )}
                  </div>
                </>
              )}
            </div>
          </Dropzone>
        </div>

      {/* file preview modal (Teams-style inline preview) */}
      {previewFile ? (
        <div className="scr-files">
          <FilePreviewModal
            file={previewFile}
            onClose={() => setPreviewFile(null)}
            onHistory={(f) => setHistoryFile(f)}
          />
        </div>
      ) : null}

      {/* version history modal */}
      {historyFile ? (
        <div className="scr-files">
          <VersionHistoryModal file={historyFile} onClose={() => setHistoryFile(null)} />
        </div>
      ) : null}
    </>
  );
}
