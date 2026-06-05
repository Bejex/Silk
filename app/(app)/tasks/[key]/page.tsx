"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Icon } from "@/components/Icon";
import { useTask, useFiles, useMe, useSubTasks, useTaskAssignees } from "@/hooks/queries";
import {
  useUpdateTask,
  useReassignTask,
  useToggleChecklistItem,
  useAddChecklistItem,
  useAddComment,
  useUploadFileVersion,
  useRenameFile,
  useDeleteFile,
  useQuickAddTask,
  useAddTaskAssignee,
  useRemoveTaskAssignee,
  downloadFile,
} from "@/hooks/mutations";
import { AttachmentRow } from "@/components/files/AttachmentRow";
import { VersionHistoryModal } from "@/components/files/VersionHistoryModal";
import { FilePreviewModal } from "@/components/files/FilePreviewModal";
import { FileChip } from "@/components/conversation/FileChip";
import { AssigneeTrigger } from "@/components/AssigneePicker";
import { openRedirectRequest } from "@/components/RedirectRequestComposer";
import { fileTileClass, fileTypeIcon, humanFileSize, type FileVM } from "@/lib/files";
import { initials, relativeTime, shortDate, TASK_STATUS } from "@/lib/format";
import "@/styles/screens/taskdetail.css";
import "@/styles/screens/attachments.css";
import "@/styles/screens/files.css";
import "@/styles/screens/assignee.css";

/* ------------------------------------------------------------------ *
 * Task Detail — right slide-over over a dimmed board backdrop.
 * Ported from the Orbit prototype. Renders OPEN; the scrim dims the
 * board and clicking it (or Close) calls router.back().
 * ------------------------------------------------------------------ */

type Profile = {
  id: string;
  full_name: string | null;
  email: string;
  avatar_color: string;
};

const PRIORITY_LABEL: Record<string, string> = {
  low: "Low",
  med: "Medium",
  high: "High",
  urgent: "Urgent",
};

// Mini-markdown renderer mirroring the prototype's mdToHtml().
function mdToHtml(md: string): string {
  const lines = md.split("\n");
  let html = "";
  let inList = false;
  const inline = (s: string) => s.replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>");
  lines.forEach((l) => {
    if (/^\s*-\s+/.test(l)) {
      if (!inList) {
        html += "<ul>";
        inList = true;
      }
      html += "<li>" + inline(l.replace(/^\s*-\s+/, "")) + "</li>";
    } else {
      if (inList) {
        html += "</ul>";
        inList = false;
      }
      if (l.trim() === "") return;
      if (/^\*\*.+\*\*$/.test(l.trim())) html += "<h4>" + l.replace(/\*\*/g, "") + "</h4>";
      else html += "<p>" + inline(l) + "</p>";
    }
  });
  if (inList) html += "</ul>";
  return html;
}

export default function TaskDetailPage({ params }: { params: { key: string } }) {
  const router = useRouter();
  const { data, isLoading } = useTask(params.key);

  const me = useMe().data ?? null;
  const updateTask = useUpdateTask();
  const reassign = useReassignTask();
  const toggleItem = useToggleChecklistItem();
  const addItem = useAddChecklistItem();
  const addComment = useAddComment();
  const uploadFile = useUploadFileVersion();
  const renameFile = useRenameFile();
  const deleteFile = useDeleteFile();
  const quickAdd = useQuickAddTask();
  const addAssignee = useAddTaskAssignee();
  const removeAssignee = useRemoveTaskAssignee();

  const task = data?.task ?? null;
  const checklist = data?.checklist ?? [];
  const comments = data?.comments ?? [];
  const activity = data?.activity ?? [];
  const profiles = (data?.profiles ?? []) as Profile[];
  const profileById = new Map(profiles.map((p) => [p.id, p]));

  // local UI state
  const [kebabOpen, setKebabOpen] = useState(false);
  const [tab, setTab] = useState<"comments" | "activity">("comments");
  const [descEditing, setDescEditing] = useState(false);
  const [descDraft, setDescDraft] = useState("");
  const [newItem, setNewItem] = useState("");
  const [comment, setComment] = useState("");

  // attachments
  const [attCollapsed, setAttCollapsed] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [historyFile, setHistoryFile] = useState<FileVM | null>(null);
  const [previewFile, setPreviewFile] = useState<FileVM | null>(null);
  const [pending, setPending] = useState<File | null>(null);
  const [composerFocus, setComposerFocus] = useState(false);
  const dragDepth = useRef(0);
  const addFilesRef = useRef<HTMLInputElement>(null);
  const attachRef = useRef<HTMLInputElement>(null);

  const taskId = task?.id ?? "";
  const projectId = task?.project_id ?? null;
  const { data: attachments } = useFiles("task", taskId);
  const files = attachments ?? [];

  // Sub-tasks (only meaningful for a top-level task) + extra collaborators (junction).
  const isSubTask = !!task?.parent_task_id;
  const { data: subTasks } = useSubTasks(isSubTask ? "" : taskId);
  const { data: collaborators } = useTaskAssignees(taskId);
  const [newSub, setNewSub] = useState("");

  // Whether the signed-in user can manage tasks here (create sub-tasks / add collaborators):
  // admins, or a boss (owner/pm) of any department. RLS is the real authority.
  const canManage =
    me?.profile?.org_role === "admin" ||
    (me?.memberships ?? []).some((m) => m.dept_role === "owner" || m.dept_role === "pm");

  function submitSubTask() {
    const v = newSub.trim();
    if (!v || !task) return;
    quickAdd.mutate({
      orgId: task.org_id,
      projectId: task.project_id,
      projectDepartmentId: task.project_department_id,
      title: v,
      parentTaskId: task.id,
    });
    setNewSub("");
  }

  const titleRef = useRef<HTMLDivElement>(null);

  // keep the contentEditable title in sync when data arrives
  useEffect(() => {
    if (titleRef.current && task) titleRef.current.textContent = task.title;
  }, [task?.id, task?.title]);

  // close menus on outside click
  useEffect(() => {
    const onDoc = () => setKebabOpen(false);
    document.addEventListener("click", onDoc);
    return () => document.removeEventListener("click", onDoc);
  }, []);

  const close = () => router.back();

  const status = task ? TASK_STATUS[task.status] ?? { cls: "block", label: task.status } : null;
  const assignee = task?.assignee_id ? profileById.get(task.assignee_id) ?? null : null;
  const reporter = task?.reporter_id ? profileById.get(task.reporter_id) ?? null : null;
  const doneCount = checklist.filter((c) => c.done).length;
  const pct = checklist.length ? (doneCount / checklist.length) * 100 : 0;

  function saveTitle() {
    const next = (titleRef.current?.textContent ?? "").trim();
    if (task && next && next !== task.title) {
      updateTask.mutate({ taskId: task.id, patch: { title: next } });
    }
  }

  function startDescEdit() {
    setDescDraft(task?.description ?? "");
    setDescEditing(true);
  }
  function saveDesc() {
    if (task) updateTask.mutate({ taskId: task.id, patch: { description: descDraft } });
    setDescEditing(false);
  }

  function submitChecklist() {
    const v = newItem.trim();
    if (v && task) {
      addItem.mutate({ orgId: task.org_id, taskId: task.id, body: v, position: checklist.length });
      setNewItem("");
    }
  }

  async function submitComment() {
    const v = comment.trim();
    if (!task || (!v && !pending)) return;
    const attached = pending;
    setComment("");
    setPending(null);
    try {
      const created = await addComment.mutateAsync({
        orgId: task.org_id,
        taskId: task.id,
        body: v,
      });
      // Attach the pending file to the freshly created comment so its parent_id
      // is the comment id — it then renders as the in-message FileChip.
      if (attached && created?.id) {
        await uploadFile.mutateAsync({
          parentType: "comment",
          parentId: created.id,
          projectId,
          file: attached,
        });
      }
    } catch {
      // mutations surface their own errors; nothing to roll back here.
    }
  }

  // attach files to the task (Add files button + drop-to-attach)
  function attachToTask(list: FileList | File[] | null) {
    if (!task || !list) return;
    Array.from(list).forEach((file) =>
      uploadFile.mutate({ parentType: "task", parentId: task.id, projectId, file }),
    );
  }

  function onDownloadFile(f: FileVM) {
    const path = f.currentVersion?.storage_path;
    if (path) void downloadFile(path);
  }
  function onRenameFile(f: FileVM, name: string) {
    renameFile.mutate({ id: f.id, parentType: "task", parentId: taskId, name });
  }
  function onDeleteFile(f: FileVM) {
    if (window.confirm(`Delete "${f.name}"? This removes all versions and cannot be undone.`)) {
      deleteFile.mutate({ id: f.id, parentType: "task", parentId: taskId });
    }
  }

  const av = (p: Profile | null, cls: string) => (
    <span className={`avatar ${cls}`} style={{ background: p?.avatar_color ?? "var(--slate-500)" }}>
      {p ? initials(p.full_name, p.email) : "?"}
    </span>
  );

  return (
    <div className="scr-taskdetail">
      {/* ===== dimmed board backdrop (context never lost) ===== */}
      <header className="topbar">
        <div
          className="crumbs"
          style={{ display: "flex", alignItems: "center", gap: 7, fontSize: "var(--t-sm)" }}
        >
          <span style={{ color: "var(--fg-muted)" }}>Task</span>
          <span style={{ color: "var(--fg-soft)" }}>/</span>
          <span style={{ color: "var(--fg)", fontWeight: "var(--w-semibold)" }}>{params.key}</span>
        </div>
        <div className="spacer"></div>
      </header>
      <div className="page">
        <div className="page-inner"></div>
      </div>

      {/* ===== scrim + slide-over ===== */}
      <div className="td-scrim" onClick={close}></div>
      <aside
        className="td"
        onDragEnter={(e) => {
          if (!task) return;
          e.preventDefault();
          dragDepth.current += 1;
          setDragging(true);
        }}
        onDragOver={(e) => e.preventDefault()}
        onDragLeave={() => {
          dragDepth.current = Math.max(0, dragDepth.current - 1);
          if (dragDepth.current === 0) setDragging(false);
        }}
        onDrop={(e) => {
          e.preventDefault();
          dragDepth.current = 0;
          setDragging(false);
          attachToTask(e.dataTransfer.files);
        }}
      >
        {/* drop-to-attach overlay — positioned by .scr-att .so.dragging */}
        <div className="scr-att td-drop-layer">
          <div className={`so${dragging ? " dragging" : ""}`}>
            <div className="att-dropzone">
              <span className="dz-ic">
                <Icon name="paperclip" />
              </span>
              <div className="dz-t">Drop files to attach</div>
              <div className="dz-s">Release to add them to this task</div>
            </div>
          </div>
        </div>
        <div className="td-head">
          <span className="key">{task?.key ?? params.key}</span>
          {status && (
            <span className={`badge ${status.cls}`}>
              {task?.locked && <Icon name="lock" style={{ width: 12, height: 12 }} />}
              {status.label}
            </span>
          )}
          <span className="spacer"></span>
          <div className={`kebab ${kebabOpen ? "open" : ""}`}>
            <button
              className="td-ibtn"
              aria-label="More"
              onClick={(e) => {
                e.stopPropagation();
                setKebabOpen((o) => !o);
              }}
            >
              <Icon name="more-horizontal" />
            </button>
            <div className="kebab-menu">
              <div className="kopt">
                <Icon name="copy" />
                Copy link
              </div>
              <div
                className="kopt"
                onClick={(e) => {
                  e.stopPropagation();
                  setKebabOpen(false);
                  if (task) openRedirectRequest({ taskId: task.id });
                }}
              >
                <Icon name="git-pull-request-arrow" />
                Request redirect / approval
              </div>
              <div className="kopt">
                <Icon name="git-branch" />
                Move to workstream
              </div>
              <div className="kopt">
                <Icon name="bell" />
                Subscribe
              </div>
              <div className="kopt danger">
                <Icon name="trash-2" />
                Delete task
              </div>
            </div>
          </div>
          <button className="td-ibtn" aria-label="Close" onClick={close}>
            <Icon name="x" />
          </button>
        </div>

        <div className="td-body">
          {isLoading && !task && <div className="desc-view">Loading task…</div>}
          {!isLoading && !task && <div className="desc-view">Task not found.</div>}

          {task && (
            <>
              <div
                className="td-title"
                id="td-title"
                contentEditable
                suppressContentEditableWarning
                spellCheck={false}
                ref={titleRef}
                onBlur={saveTitle}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    (e.target as HTMLElement).blur();
                  }
                }}
              />

              {/* properties */}
              <div className="props">
                <div className="prop">
                  <span className="pk">
                    <Icon name="circle-dot" />
                    Status
                  </span>
                  <span className="pv">
                    {status && (
                      <span className={`badge ${status.cls}`}>
                        {task.locked && <Icon name="lock" style={{ width: 12, height: 12 }} />}
                        {status.label}
                      </span>
                    )}
                  </span>
                </div>

                <div className="prop">
                  <span className="pk">
                    <Icon name="user" />
                    Assignee
                  </span>
                  <span className="pv" id="assignee-ctl">
                    <AssigneeTrigger
                      currentAssigneeId={task.assignee_id}
                      departmentId={null}
                      onPick={(id) => reassign.mutate({ taskId: task.id, assigneeId: id })}
                      disabled={!!task.locked}
                      labelled
                    />
                  </span>
                </div>

                {(canManage || (collaborators?.length ?? 0) > 0) && (
                  <div className="prop">
                    <span className="pk">
                      <Icon name="users" />
                      Collaborators
                    </span>
                    <span className="pv" style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
                      {(collaborators ?? []).map((c) => (
                        <span
                          key={c.id}
                          className="tlabel"
                          title={canManage ? `Remove ${c.full_name ?? c.email}` : c.full_name ?? c.email}
                          style={{ cursor: canManage ? "pointer" : "default" }}
                          onClick={() => {
                            if (canManage && task) removeAssignee.mutate({ taskId: task.id, profileId: c.id });
                          }}
                        >
                          {av(c, "xs")}
                          {c.full_name ?? c.email}
                          {canManage && <Icon name="x" style={{ width: 12, height: 12 }} />}
                        </span>
                      ))}
                      {canManage && task && (
                        <AssigneeTrigger
                          currentAssigneeId={null}
                          departmentId={null}
                          onPick={(id) => {
                            if (id) addAssignee.mutate({ taskId: task.id, profileId: id, orgId: task.org_id });
                          }}
                        />
                      )}
                      {!canManage && (collaborators?.length ?? 0) === 0 && "—"}
                    </span>
                  </div>
                )}

                <div className="prop">
                  <span className="pk">
                    <Icon name="signal" />
                    Priority
                  </span>
                  <span className="pv">
                    <span className="pctl pri-pill">
                      <span className={`pri ${task.priority}`}></span>
                      {PRIORITY_LABEL[task.priority] ?? task.priority}
                      <Icon name="chevron-down" className="chev" />
                    </span>
                  </span>
                </div>

                <div className="prop">
                  <span className="pk">
                    <Icon name="tag" />
                    Labels
                  </span>
                  <span className="pv">
                    {task.labels.map((l) => (
                      <span key={l} className="tlabel">
                        <span className="d" style={{ background: "var(--slate-400)" }}></span>
                        {l}
                      </span>
                    ))}
                    <span className="pctl" style={{ height: 22 }}>
                      <Icon name="plus" style={{ width: 13, height: 13 }} />
                    </span>
                  </span>
                </div>

                <div className="prop">
                  <span className="pk">
                    <Icon name="calendar" />
                    Due date
                  </span>
                  <span className="pv">
                    <span className="pctl due-pill">
                      {task.due_date ? shortDate(task.due_date) : "No date"}
                      <Icon name="chevron-down" className="chev" />
                    </span>
                  </span>
                </div>

                <div className="prop">
                  <span className="pk">
                    <Icon name="flag" />
                    Reporter
                  </span>
                  <span className="pv">
                    {reporter ? (
                      <>
                        {av(reporter, "xs")}
                        {reporter.full_name ?? reporter.email}
                      </>
                    ) : (
                      "—"
                    )}
                  </span>
                </div>
              </div>

              {/* checklist */}
              <div className="tblock">
                <div className="tblock-h">
                  <span className="t">Checklist</span>
                  <span className="spacer"></span>
                </div>
                <div className="cl-prog">
                  <span className="track">
                    <span className="fill" id="cl-fill" style={{ width: `${pct}%` }}></span>
                  </span>
                  <span className="lab">
                    <span id="cl-lab">
                      {doneCount} of {checklist.length}
                    </span>{" "}
                    done
                  </span>
                </div>
                <div className="clist" id="clist">
                  {checklist.map((c) => {
                    const who = c.assignee_id ? profileById.get(c.assignee_id) ?? null : null;
                    return (
                      <div
                        key={c.id}
                        className={`citem ${c.done ? "done" : ""}`}
                        onClick={() => toggleItem.mutate({ id: c.id, done: !c.done })}
                      >
                        <span className="cbox">
                          <Icon name="check" />
                        </span>
                        <span className="clab">{c.body}</span>
                        <span className="cwho">{who ? av(who, "xs") : ""}</span>
                      </div>
                    );
                  })}
                </div>
                <div className="cl-add">
                  <span className="ic">
                    <Icon name="plus" />
                  </span>
                  <input
                    id="cl-add-input"
                    placeholder="Add a checklist item…"
                    value={newItem}
                    onChange={(e) => setNewItem(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") submitChecklist();
                    }}
                  />
                </div>
              </div>

              {/* sub-tasks (one level deep; hidden when this task is itself a sub-task) */}
              {!isSubTask && (canManage || (subTasks?.length ?? 0) > 0) && (
                <div className="tblock">
                  <div className="tblock-h">
                    <span className="t">Sub-tasks</span>
                    <span className="badge block" style={{ marginLeft: 6 }}>
                      {subTasks?.length ?? 0}
                    </span>
                    <span className="spacer"></span>
                  </div>
                  <div className="clist">
                    {(subTasks ?? []).map((st) => {
                      const sStatus = TASK_STATUS[st.status] ?? { cls: "block", label: st.status };
                      return (
                        <div
                          key={st.id}
                          className="citem"
                          style={{ cursor: "pointer" }}
                          onClick={() => router.push(`/tasks/${st.key}`)}
                        >
                          <span className={`badge ${sStatus.cls}`}>{sStatus.label}</span>
                          <span className="clab" style={{ flex: 1 }}>
                            {st.title}
                          </span>
                          <span className="cwho">{st.assignee ? av(st.assignee, "xs") : ""}</span>
                        </div>
                      );
                    })}
                  </div>
                  {canManage && (
                    <div className="cl-add">
                      <span className="ic">
                        <Icon name="plus" />
                      </span>
                      <input
                        placeholder="Add a sub-task…"
                        value={newSub}
                        onChange={(e) => setNewSub(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") submitSubTask();
                        }}
                      />
                    </div>
                  )}
                </div>
              )}

              {/* attachments (scoped under .scr-att so attachments.css applies) */}
              <div className="scr-att">
                <div className={`ablock${attCollapsed ? " collapsed" : ""}`}>
                  <div className="ablock-h">
                    <Icon
                      name="chevron-down"
                      className="caret"
                      onClick={() => setAttCollapsed((c) => !c)}
                    />
                    <span className="t" onClick={() => setAttCollapsed((c) => !c)}>
                      Attachments
                    </span>
                    <span className="badge block" data-att-count>
                      {files.length}
                    </span>
                    <span className="spacer"></span>
                    <button
                      className="btn sm btn-ghost"
                      onClick={() => addFilesRef.current?.click()}
                    >
                      <Icon name="paperclip" />
                      Add files
                    </button>
                    <input
                      ref={addFilesRef}
                      type="file"
                      multiple
                      hidden
                      onChange={(e) => {
                        attachToTask(e.target.files);
                        e.target.value = "";
                      }}
                    />
                  </div>
                  <div className="ablock-body">
                    {files.length === 0 ? (
                      <div className="att-empty">
                        <div className="empty">
                          <span className="art">
                            <Icon name="paperclip" />
                          </span>
                          <div className="et">No attachments</div>
                          <div className="es">
                            Drag files onto this task, or use Add files to attach documents,
                            designs and assets.
                          </div>
                          <div className="ea">
                            <button
                              className="btn btn-secondary sm"
                              onClick={() => addFilesRef.current?.click()}
                            >
                              <Icon name="paperclip" />
                              Add files
                            </button>
                          </div>
                        </div>
                      </div>
                    ) : (
                      <div className="att-list">
                        {files.map((f) => (
                          <AttachmentRow
                            key={f.id}
                            file={f}
                            onOpen={(file) => setPreviewFile(file)}
                            onDownload={onDownloadFile}
                            onRename={onRenameFile}
                            onHistory={(file) => setHistoryFile(file)}
                            onDelete={onDeleteFile}
                          />
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* description */}
              <div className="tblock">
                <div className="tblock-h">
                  <span className="t">Description</span>
                  <span className="spacer"></span>
                  {!descEditing && (
                    <span className="edit-link" id="desc-edit-link" onClick={startDescEdit}>
                      Edit
                    </span>
                  )}
                </div>
                {!descEditing && (
                  <div
                    className="desc-view"
                    id="desc-view"
                    dangerouslySetInnerHTML={{
                      __html: task.description ? mdToHtml(task.description) : "<p>No description yet.</p>",
                    }}
                  />
                )}
                {descEditing && (
                  <div className="desc-edit show" id="desc-edit">
                    <textarea
                      id="desc-ta"
                      autoFocus
                      value={descDraft}
                      onChange={(e) => setDescDraft(e.target.value)}
                    />
                    <div className="desc-edit-foot">
                      <button className="btn btn-primary sm" id="desc-save" onClick={saveDesc}>
                        Save
                      </button>
                      <button
                        className="btn btn-ghost sm"
                        id="desc-cancel"
                        onClick={() => setDescEditing(false)}
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* tabs */}
              <div className="tblock" style={{ borderTop: 0, paddingTop: 4 }}>
                <div className="td-tabs">
                  <div
                    className={`td-tab ${tab === "comments" ? "active" : ""}`}
                    onClick={() => setTab("comments")}
                  >
                    <Icon name="message-square" />
                    Comments
                    <span className="n" id="cmt-n">
                      {comments.length}
                    </span>
                  </div>
                  <div
                    className={`td-tab ${tab === "activity" ? "active" : ""}`}
                    onClick={() => setTab("activity")}
                  >
                    <Icon name="history" />
                    Activity
                  </div>
                </div>

                <div className={`tpane ${tab === "comments" ? "show" : ""}`} data-pane="comments">
                  <div className="scr-att">
                    <div id="cmt-list">
                      {comments.map((c) => {
                        const who = c.author_id ? profileById.get(c.author_id) ?? null : null;
                        return (
                          <div key={c.id} className="cmt">
                            {av(who, "sm")}
                            <div className="cb">
                              <div className="ctop">
                                <span className="cn">
                                  {who ? who.full_name ?? who.email : "Someone"}
                                </span>
                                <span className="ctime">{relativeTime(c.created_at)}</span>
                              </div>
                              <div className="ctext">{c.body}</div>
                              <CommentAttachments commentId={c.id} />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                    <div className="cmt-composer">
                      {av(assignee, "sm")}
                      <div className="cc">
                        <div className={`cc-box${composerFocus ? " focus" : ""}`}>
                          <textarea
                            id="cmt-ta"
                            placeholder="Leave a comment…"
                            value={comment}
                            onChange={(e) => setComment(e.target.value)}
                            onFocus={() => setComposerFocus(true)}
                            onBlur={() => setComposerFocus(false)}
                          />
                          {pending && (
                            <div className="pending">
                              <PendingChip file={pending} onRemove={() => setPending(null)} />
                            </div>
                          )}
                          <div className="cc-box-foot">
                            <button
                              className="btn icon btn-ghost"
                              aria-label="Attach file"
                              onClick={() => attachRef.current?.click()}
                            >
                              <Icon name="paperclip" />
                            </button>
                            <input
                              ref={attachRef}
                              type="file"
                              hidden
                              onChange={(e) => {
                                const f = e.target.files?.[0] ?? null;
                                if (f) setPending(f);
                                e.target.value = "";
                              }}
                            />
                            <span className="spacer"></span>
                            <button
                              className="btn btn-primary sm"
                              id="cmt-send"
                              onClick={submitComment}
                            >
                              <Icon name="send" />
                              Comment
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                <div className={`tpane ${tab === "activity" ? "show" : ""}`} data-pane="activity">
                  <div id="act-list">
                    <div className="activity">
                      {activity.map((a) => {
                        const payload = (a.payload ?? {}) as Record<string, unknown>;
                        const text = (payload.text as string) ?? a.type;
                        const ic = (payload.icon as string) ?? "circle-dot";
                        const cls = (payload.cls as string) ?? "";
                        return (
                          <div key={a.id} className="act-row">
                            <span className={`act-ic ${cls}`}>
                              <Icon name={ic} />
                            </span>
                            <div className="act-body">
                              <div className="txt">{text}</div>
                              <div className="time">{relativeTime(a.created_at)}</div>
                            </div>
                          </div>
                        );
                      })}
                      {activity.length === 0 && (
                        <div className="act-body">
                          <div className="txt">No activity yet.</div>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </>
          )}
        </div>
      </aside>

      {previewFile && (
        <div className="scr-files">
          <FilePreviewModal
            file={previewFile}
            onClose={() => setPreviewFile(null)}
            onHistory={(f) => setHistoryFile(f)}
          />
        </div>
      )}

      {historyFile && (
        <div className="scr-files">
          <VersionHistoryModal file={historyFile} onClose={() => setHistoryFile(null)} />
        </div>
      )}
    </div>
  );
}

// Files attached to a single comment (parent_type='comment'), rendered as the
// in-message FileChip. Self-fetches so the comment map stays a plain loop.
function CommentAttachments({ commentId }: { commentId: string }) {
  const { data } = useFiles("comment", commentId);
  const files = data ?? [];
  if (files.length === 0) return null;
  return (
    <>
      {files.map((f) => {
        const cv = f.currentVersion;
        const size = cv?.size_bytes != null ? humanFileSize(cv.size_bytes) : undefined;
        return (
          <FileChip
            key={f.id}
            name={f.name}
            mime={cv?.mime_type}
            size={size}
            onClick={() => cv?.storage_path && void downloadFile(cv.storage_path)}
          />
        );
      })}
    </>
  );
}

// The pending attachment chip shown in the composer before send.
function PendingChip({ file, onRemove }: { file: File; onRemove: () => void }) {
  const tile = fileTileClass(file.type, file.name);
  const isImg = tile === "ty-img";
  return (
    <div className="pchip">
      <span className={`pic ${tile}`}>
        {isImg ? <span className="thumb" /> : <Icon name={fileTypeIcon(file.type, file.name)} />}
      </span>
      <span className="pmeta">
        <span className="pnm">{file.name}</span>
        <span className="psz">{humanFileSize(file.size)}</span>
      </span>
      <button className="px" aria-label="Remove attachment" onClick={onRemove}>
        <Icon name="x" />
      </button>
    </div>
  );
}
