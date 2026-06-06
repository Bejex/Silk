import { useEffect, useRef, useState } from "react";
import { Icon } from "@/components/Icon";
import { useTask } from "@/hooks/queries";
import {
  useUpdateTask,
  useReassignTask,
  useToggleChecklistItem,
  useAddChecklistItem,
  useAddComment,
} from "@/hooks/mutations";
import { initials, relativeTime, shortDate, TASK_STATUS } from "@/lib/format";
import "@/styles/screens/taskdetail.css";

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
  const toggleItem = useToggleChecklistItem();
  const addItem = useAddChecklistItem();
  const addComment = useAddComment();

  const task = data?.task ?? null;
  const checklist = data?.checklist ?? [] as NonNullable<typeof data>["checklist"];
  const comments = data?.comments ?? [] as NonNullable<typeof data>["comments"];
  const activity = data?.activity ?? [] as NonNullable<typeof data>["activity"];
  const profiles = (data?.profiles ?? []) as Profile[];
  const profileById = new Map(profiles.map((p) => [p.id, p]));

  const [assigneeOpen, setAssigneeOpen] = useState(false);
  const [kebabOpen, setKebabOpen] = useState(false);
  const [tab, setTab] = useState<"comments" | "activity">("comments");
  const [descEditing, setDescEditing] = useState(false);
  const [descDraft, setDescDraft] = useState("");
  const [newItem, setNewItem] = useState("");
  const [comment, setComment] = useState("");

  const titleRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (titleRef.current && task) titleRef.current.textContent = task.title;
  }, [task?.id, task?.title]);

  useEffect(() => {
    const onDoc = () => {
      setAssigneeOpen(false);
      setKebabOpen(false);
    };
    document.addEventListener("click", onDoc);
    return () => document.removeEventListener("click", onDoc);
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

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

  function submitComment() {
    const v = comment.trim();
    if (v && task) {
      addComment.mutate({ orgId: task.org_id, taskId: task.id, body: v });
      setComment("");
    }
  }

  const av = (p: Profile | null, cls: string) => (
    <span className={`avatar ${cls}`} style={{ background: p?.avatar_color ?? "var(--slate-500)" }}>
      {p ? initials(p.full_name, p.email) : "?"}
    </span>
  );

  return (
    <div className="scr-taskdetail">
      <div className="td-scrim" onClick={onClose} aria-hidden="true" />
      <aside className="td" role="dialog" aria-label={`Task ${taskKey}`}>
        <div className="td-head">
          <span className="key">{task?.key ?? taskKey}</span>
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
                setAssigneeOpen(false);
              }}
            >
              <Icon name="more-horizontal" />
            </button>
            <div className="kebab-menu">
              <div className="kopt">
                <Icon name="copy" />
                Copy link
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
          <button className="td-ibtn" aria-label="Close" onClick={onClose}>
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
                  <span className="pv">
                    <div className={`adrop ${assigneeOpen ? "open" : ""}`}>
                      <span
                        className="pctl"
                        onClick={(e) => {
                          e.stopPropagation();
                          setAssigneeOpen((o) => !o);
                          setKebabOpen(false);
                        }}
                      >
                        {av(assignee, "xs")}
                        <span>{assignee ? assignee.full_name ?? assignee.email : "Unassigned"}</span>
                        <Icon name="chevron-down" className="chev" />
                      </span>
                      <div className="amenu">
                        <div className="ahint">Reassign to</div>
                        {profiles.map((p) => (
                          <div
                            key={p.id}
                            className={`aopt ${task.assignee_id === p.id ? "sel" : ""}`}
                            onClick={() => {
                              reassign.mutate({ taskId: task.id, assigneeId: p.id });
                              setAssigneeOpen(false);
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
                      <button className="btn btn-primary sm" onClick={saveDesc}>
                        Save
                      </button>
                      <button className="btn btn-ghost sm" onClick={() => setDescEditing(false)}>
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
                      />
                      <div className="ccf">
                        <button className="btn btn-primary sm" onClick={submitComment}>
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
