import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Icon } from "@/components/Icon";
import { useTask } from "@/hooks/queries";
import {
  useUpdateTask,
  useReassignTask,
  useSetTaskStatus,
  useToggleChecklistItem,
  useAddChecklistItem,
  useDeleteChecklistItem,
  useAddComment,
} from "@/hooks/mutations";
import { initials, relativeTime, shortDate, TASK_STATUS } from "@/lib/format";
import type { Tables } from "@/lib/database.types";
import "@/styles/screens/taskdetail.css";

type Profile = {
  id: string;
  full_name: string | null;
  email: string;
  avatar_color: string;
};

type TaskStatus = Tables<"task">["status"];
type TaskPriority = Tables<"task">["priority"];

type DropKey = "assignee" | "status" | "priority" | "due" | "labels" | "kebab";

const PRIORITIES: TaskPriority[] = ["low", "med", "high", "urgent"];
const PRIORITY_LABEL: Record<TaskPriority, string> = {
  low: "Low",
  med: "Medium",
  high: "High",
  urgent: "Urgent",
};

const STATUSES: TaskStatus[] = ["todo", "doing", "review", "done"];

const LABEL_COLORS: Record<string, string> = {
  identity: "var(--indigo-500)",
  network: "var(--blue-500)",
  security: "var(--red-500)",
  observability: "var(--amber-500)",
  infra: "var(--slate-500)",
  procurement: "var(--amber-600)",
};
const labelColor = (l: string) => LABEL_COLORS[l] ?? "var(--slate-400)";
const KNOWN_LABELS = Object.keys(LABEL_COLORS);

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

export function TaskDetailPanel({ taskKey, onClose }: { taskKey: string; onClose: () => void }) {
  const { data, isLoading } = useTask(taskKey);

  const updateTask = useUpdateTask();
  const reassign = useReassignTask();
  const setStatus = useSetTaskStatus();
  const toggleItem = useToggleChecklistItem();
  const addItem = useAddChecklistItem();
  const deleteItem = useDeleteChecklistItem();
  const addComment = useAddComment();

  const task = data?.task ?? null;
  const checklist = data?.checklist ?? [] as NonNullable<typeof data>["checklist"];
  const comments = data?.comments ?? [] as NonNullable<typeof data>["comments"];
  const activity = data?.activity ?? [] as NonNullable<typeof data>["activity"];
  const profiles = (data?.profiles ?? []) as Profile[];
  const profileById = new Map(profiles.map((p) => [p.id, p]));

  const [openDrop, setOpenDrop] = useState<DropKey | null>(null);
  const [tab, setTab] = useState<"comments" | "activity">("comments");
  const [descEditing, setDescEditing] = useState(false);
  const [descDraft, setDescDraft] = useState("");
  const [newItem, setNewItem] = useState("");
  const [comment, setComment] = useState("");

  const titleRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLElement>(null);

  const toggleDrop = useCallback((key: DropKey) => {
    setOpenDrop((cur) => (cur === key ? null : key));
  }, []);

  const closeDrops = useCallback(() => setOpenDrop(null), []);

  useEffect(() => {
    if (titleRef.current && task) titleRef.current.textContent = task.title;
  }, [task?.id, task?.title]);

  // Close dropdowns on outside click, but ignore clicks inside dropdown containers.
  useEffect(() => {
    const onDoc = (e: MouseEvent) => {
      const t = e.target as HTMLElement;
      if (t.closest(".td-drop") || t.closest(".kebab")) return;
      closeDrops();
    };
    document.addEventListener("click", onDoc);
    return () => document.removeEventListener("click", onDoc);
  }, [closeDrops]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      const el = document.activeElement as HTMLElement | null;
      const inField = el && /input|textarea|select/i.test(el.tagName);

      if (openDrop || descEditing) {
        e.preventDefault();
        if (descEditing) setDescEditing(false);
        else closeDrops();
        return;
      }
      if (!inField) onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [openDrop, descEditing, onClose, closeDrops]);

  const status = task ? TASK_STATUS[task.status] ?? { cls: "block", label: task.status } : null;
  const assignee = task?.assignee_id ? profileById.get(task.assignee_id) ?? null : null;
  const reporter = task?.reporter_id ? profileById.get(task.reporter_id) ?? null : null;
  const doneCount = checklist.filter((c) => c.done).length;
  const pct = checklist.length ? (doneCount / checklist.length) * 100 : 0;
  const labelOptions = Array.from(new Set([...KNOWN_LABELS, ...(task?.labels ?? [])]));

  function saveTitle() {
    const next = (titleRef.current?.textContent ?? "").trim();
    if (task && next && next !== task.title) {
      updateTask.mutate({ taskId: task.id, patch: { title: next } });
    }
  }

  function startDescEdit() {
    setDescDraft(task?.description ?? "");
    setDescEditing(true);
    closeDrops();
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

  function submitComment() {
    const v = comment.trim();
    if (v && task) {
      addComment.mutate({ orgId: task.org_id, taskId: task.id, body: v });
      setComment("");
    }
  }

  function copyLink() {
    const url = `${window.location.origin}/tasks/${task?.key ?? taskKey}`;
    void navigator.clipboard.writeText(url).then(
      () => toast.success("Task link copied"),
      () => toast.error("Could not copy link"),
    );
    closeDrops();
  }

  function toggleLabel(label: string) {
    if (!task) return;
    const next = task.labels.includes(label)
      ? task.labels.filter((l) => l !== label)
      : [...task.labels, label];
    updateTask.mutate({ taskId: task.id, patch: { labels: next } });
  }

  const av = (p: Profile | null, cls: string) => (
    <span className={`avatar ${cls}`} style={{ background: p?.avatar_color ?? "var(--slate-500)" }}>
      {p ? initials(p.full_name, p.email) : "?"}
    </span>
  );

  return (
    <div className="scr-taskdetail">
      <div className="td-scrim" onClick={onClose} aria-hidden="true" />
      <aside className="td" role="dialog" aria-label={`Task ${taskKey}`} ref={panelRef}>
        <div className="td-head">
          <span className="key">{task?.key ?? taskKey}</span>
          {status && (
            <span className={`badge ${status.cls}`}>
              {task?.locked && <Icon name="lock" style={{ width: 12, height: 12 }} />}
              {status.label}
            </span>
          )}
          <span className="spacer"></span>
          <div className={`kebab ${openDrop === "kebab" ? "open" : ""}`}>
            <button
              type="button"
              className="td-ibtn"
              aria-label="More"
              aria-expanded={openDrop === "kebab"}
              onClick={(e) => {
                e.stopPropagation();
                toggleDrop("kebab");
              }}
            >
              <Icon name="more-horizontal" />
            </button>
            <div className="kebab-menu">
              <div className="kopt" onClick={copyLink}>
                <Icon name="copy" />
                Copy link
              </div>
              <div
                className="kopt"
                onClick={() => {
                  toast.message("Move to workstream is not available yet");
                  closeDrops();
                }}
              >
                <Icon name="git-branch" />
                Move to workstream
              </div>
              <div
                className="kopt"
                onClick={() => {
                  toast.message("Subscribe is not available yet");
                  closeDrops();
                }}
              >
                <Icon name="bell" />
                Subscribe
              </div>
              <div
                className="kopt danger"
                onClick={() => {
                  toast.message("Delete task is not available yet");
                  closeDrops();
                }}
              >
                <Icon name="trash-2" />
                Delete task
              </div>
            </div>
          </div>
          <button type="button" className="td-ibtn" aria-label="Close" onClick={onClose}>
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

              <div className="props">
                <div className="prop">
                  <span className="pk">
                    <Icon name="circle-dot" />
                    Status
                  </span>
                  <span className="pv">
                    <div className={`td-drop ${openDrop === "status" ? "open" : ""}`}>
                      <span
                        className="pctl"
                        onClick={(e) => {
                          e.stopPropagation();
                          toggleDrop("status");
                        }}
                      >
                        {status && (
                          <span className={`badge ${status.cls}`}>
                            {task.locked && <Icon name="lock" style={{ width: 12, height: 12 }} />}
                            {status.label}
                          </span>
                        )}
                        <Icon name="chevron-down" className="chev" />
                      </span>
                      <div className="amenu">
                        <div className="ahint">Set status</div>
                        {STATUSES.map((s) => {
                          const meta = TASK_STATUS[s];
                          return (
                            <div
                              key={s}
                              className={`aopt ${task.status === s ? "sel" : ""}`}
                              onClick={(e) => {
                                e.stopPropagation();
                                if (task.status !== s) {
                                  setStatus.mutate({ taskId: task.id, status: s });
                                }
                                closeDrops();
                              }}
                            >
                              <span className={`badge ${meta.cls}`}>{meta.label}</span>
                              <Icon name="check" className="check" />
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </span>
                </div>

                <div className="prop">
                  <span className="pk">
                    <Icon name="user" />
                    Assignee
                  </span>
                  <span className="pv">
                    <div className={`td-drop ${openDrop === "assignee" ? "open" : ""}`}>
                      <span
                        className="pctl"
                        onClick={(e) => {
                          e.stopPropagation();
                          toggleDrop("assignee");
                        }}
                      >
                        {av(assignee, "xs")}
                        <span>{assignee ? assignee.full_name ?? assignee.email : "Unassigned"}</span>
                        <Icon name="chevron-down" className="chev" />
                      </span>
                      <div className="amenu">
                        <div className="ahint">Reassign to</div>
                        <div
                          className={`aopt ${!task.assignee_id ? "sel" : ""}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            reassign.mutate({ taskId: task.id, assigneeId: null });
                            closeDrops();
                          }}
                        >
                          <span className="avatar xs" style={{ background: "var(--slate-400)" }}>
                            ?
                          </span>
                          <span className="who">
                            <span className="nm">Unassigned</span>
                          </span>
                          <Icon name="check" className="check" />
                        </div>
                        {profiles.map((p) => (
                          <div
                            key={p.id}
                            className={`aopt ${task.assignee_id === p.id ? "sel" : ""}`}
                            onClick={(e) => {
                              e.stopPropagation();
                              reassign.mutate({ taskId: task.id, assigneeId: p.id });
                              closeDrops();
                            }}
                          >
                            {av(p, "sm")}
                            <span className="who">
                              <span className="nm">{p.full_name ?? p.email}</span>
                              <span className="role">{p.email}</span>
                            </span>
                            <Icon name="check" className="check" />
                          </div>
                        ))}
                      </div>
                    </div>
                  </span>
                </div>

                <div className="prop">
                  <span className="pk">
                    <Icon name="signal" />
                    Priority
                  </span>
                  <span className="pv">
                    <div className={`td-drop ${openDrop === "priority" ? "open" : ""}`}>
                      <span
                        className="pctl pri-pill"
                        onClick={(e) => {
                          e.stopPropagation();
                          toggleDrop("priority");
                        }}
                      >
                        <span className={`pri ${task.priority}`}></span>
                        {PRIORITY_LABEL[task.priority] ?? task.priority}
                        <Icon name="chevron-down" className="chev" />
                      </span>
                      <div className="amenu">
                        <div className="ahint">Set priority</div>
                        {PRIORITIES.map((p) => (
                          <div
                            key={p}
                            className={`aopt ${task.priority === p ? "sel" : ""}`}
                            onClick={(e) => {
                              e.stopPropagation();
                              if (task.priority !== p) {
                                updateTask.mutate({ taskId: task.id, patch: { priority: p } });
                              }
                              closeDrops();
                            }}
                          >
                            <span className={`pri ${p}`} />
                            <span>{PRIORITY_LABEL[p]}</span>
                            <Icon name="check" className="check" />
                          </div>
                        ))}
                      </div>
                    </div>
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
                        <span className="d" style={{ background: labelColor(l) }}></span>
                        {l}
                      </span>
                    ))}
                    <div className={`td-drop ${openDrop === "labels" ? "open" : ""}`}>
                      <span
                        className="pctl"
                        style={{ height: 22 }}
                        onClick={(e) => {
                          e.stopPropagation();
                          toggleDrop("labels");
                        }}
                      >
                        <Icon name="plus" style={{ width: 13, height: 13 }} />
                      </span>
                      <div className="amenu wide">
                        <div className="ahint">Toggle labels</div>
                        {labelOptions.map((l) => (
                          <div
                            key={l}
                            className={`lopt ${task.labels.includes(l) ? "sel" : ""}`}
                            onClick={(e) => {
                              e.stopPropagation();
                              toggleLabel(l);
                            }}
                          >
                            <span className="d" style={{ background: labelColor(l), width: 8, height: 8, borderRadius: "50%" }} />
                            {l}
                            <Icon name="check" className="check" />
                          </div>
                        ))}
                      </div>
                    </div>
                  </span>
                </div>

                <div className="prop">
                  <span className="pk">
                    <Icon name="calendar" />
                    Due date
                  </span>
                  <span className="pv">
                    <div className={`td-drop ${openDrop === "due" ? "open" : ""}`}>
                      <span
                        className="pctl due-pill"
                        onClick={(e) => {
                          e.stopPropagation();
                          toggleDrop("due");
                        }}
                      >
                        {task.due_date ? shortDate(task.due_date) : "No date"}
                        <Icon name="chevron-down" className="chev" />
                      </span>
                      <div className="amenu wide">
                        <div className="ahint">Due date</div>
                        <input
                          type="date"
                          className="date-in"
                          value={task.due_date ?? ""}
                          onChange={(e) => {
                            const v = e.target.value;
                            updateTask.mutate({
                              taskId: task.id,
                              patch: { due_date: v || null },
                            });
                          }}
                          onClick={(e) => e.stopPropagation()}
                        />
                        {task.due_date && (
                          <button
                            type="button"
                            className="date-clear"
                            onClick={(e) => {
                              e.stopPropagation();
                              updateTask.mutate({ taskId: task.id, patch: { due_date: null } });
                              closeDrops();
                            }}
                          >
                            Clear due date
                          </button>
                        )}
                      </div>
                    </div>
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

              <div className="tblock">
                <div className="tblock-h">
                  <span className="t">Checklist</span>
                  <span className="spacer"></span>
                </div>
                <div className="cl-prog">
                  <span className="track">
                    <span className="fill" style={{ width: `${pct}%` }}></span>
                  </span>
                  <span className="lab">
                    <span>{doneCount} of {checklist.length}</span> done
                  </span>
                </div>
                <div className="clist">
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
                        <button
                          type="button"
                          className="crm"
                          aria-label={`Remove ${c.body}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            deleteItem.mutate(c.id);
                          }}
                        >
                          <Icon name="x" />
                        </button>
                      </div>
                    );
                  })}
                </div>
                <div className="cl-add">
                  <span className="ic">
                    <Icon name="plus" />
                  </span>
                  <input
                    placeholder="Add a checklist item…"
                    value={newItem}
                    onChange={(e) => setNewItem(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") submitChecklist();
                    }}
                  />
                </div>
              </div>

              <div className="tblock">
                <div className="tblock-h">
                  <span className="t">Description</span>
                  <span className="spacer"></span>
                  {!descEditing && (
                    <span className="edit-link" onClick={startDescEdit}>
                      Edit
                    </span>
                  )}
                </div>
                {!descEditing && (
                  <div
                    className="desc-view"
                    dangerouslySetInnerHTML={{
                      __html: task.description ? mdToHtml(task.description) : "<p>No description yet.</p>",
                    }}
                  />
                )}
                {descEditing && (
                  <div className="desc-edit show">
                    <textarea autoFocus value={descDraft} onChange={(e) => setDescDraft(e.target.value)} />
                    <div className="desc-edit-foot">
                      <button type="button" className="btn btn-primary sm" onClick={saveDesc}>
                        Save
                      </button>
                      <button type="button" className="btn btn-ghost sm" onClick={() => setDescEditing(false)}>
                        Cancel
                      </button>
                    </div>
                  </div>
                )}
              </div>

              <div className="tblock" style={{ borderTop: 0, paddingTop: 4 }}>
                <div className="td-tabs">
                  <div
                    className={`td-tab ${tab === "comments" ? "active" : ""}`}
                    onClick={() => setTab("comments")}
                  >
                    <Icon name="message-square" />
                    Comments
                    <span className="n">{comments.length}</span>
                  </div>
                  <div
                    className={`td-tab ${tab === "activity" ? "active" : ""}`}
                    onClick={() => setTab("activity")}
                  >
                    <Icon name="history" />
                    Activity
                  </div>
                </div>

                <div className={`tpane ${tab === "comments" ? "show" : ""}`}>
                  <div>
                    {comments.map((c) => {
                      const who = c.author_id ? profileById.get(c.author_id) ?? null : null;
                      return (
                        <div key={c.id} className="cmt">
                          {av(who, "sm")}
                          <div className="cb">
                            <div className="ctop">
                              <span className="cn">{who ? who.full_name ?? who.email : "Someone"}</span>
                              <span className="ctime">{relativeTime(c.created_at)}</span>
                            </div>
                            <div className="ctext">{c.body}</div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                  <div className="cmt-composer">
                    {av(assignee, "sm")}
                    <div className="cc">
                      <textarea
                        placeholder="Leave a comment…"
                        value={comment}
                        onChange={(e) => setComment(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) submitComment();
                        }}
                      />
                      <div className="ccf">
                        <button type="button" className="btn btn-primary sm" onClick={submitComment}>
                          <Icon name="send" />
                          Comment
                        </button>
                      </div>
                    </div>
                  </div>
                </div>

                <div className={`tpane ${tab === "activity" ? "show" : ""}`}>
                  <div>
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
    </div>
  );
}
