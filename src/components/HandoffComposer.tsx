"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Icon } from "@/components/Icon";
import { useMe, useOrg, useDepartments, useComposerTasks } from "@/hooks/queries";
import { useCreateHandoff } from "@/hooks/mutations";
import "@/styles/screens/handoffcomposer.css";

/* New hand-off request composer. Ported from the design bundle's
 * "Orbit New Hand-off Request.html" + orbit-handoff-composer.js. A global modal
 * (mounted once in the app shell) opened via the orbit:new-handoff window event —
 * from the ⌘K "New hand-off request" action or the Hand-off Inbox header. Routing
 * chip From → To, Hand-off vs Approval-gate, optional linked task, title + note.
 * Send inserts a pending handoff (RLS: dept boss / admin) which routes to the
 * target department's inbox and fires a notification. */

const EVENT = "orbit:new-handoff";

/** Open the composer from anywhere; optional detail.taskId preselects a linked task,
 * detail.fromDepartmentId preselects the sending department. */
export function openHandoffComposer(detail?: { taskId?: string; fromDepartmentId?: string }) {
  window.dispatchEvent(new CustomEvent(EVENT, { detail }));
}

type Kind = "handoff" | "approval";
type Dept = { id: string; name: string; color: string; description?: string | null; memberCount?: number };
type ComposerTask = { id: string; key: string; title: string; project_id: string; project: string };

const HELP: Record<Kind, { icon: string; cls: string; text: (to: string) => string }> = {
  handoff: {
    icon: "arrow-right-left",
    cls: "",
    text: (to) =>
      `${to || "The destination department"} picks this up as new work in their inbox. No approval required — it’s a transfer of responsibility.`,
  },
  approval: {
    icon: "shield-alert",
    cls: "gate",
    text: (to) =>
      `Your work pauses until ${to || "the destination department"} responds. They can approve, request changes, or reject — and their decision unblocks or holds this task.`,
  },
};

function deptRole(d: Dept): string {
  return d.description?.trim() || `${d.memberCount ?? 0} member${d.memberCount === 1 ? "" : "s"}`;
}

export default function HandoffComposer() {
  const me = useMe().data ?? null;
  const orgId = useOrg().data?.id ?? null;
  const depts = (useDepartments().data ?? []) as Dept[];
  const tasks = (useComposerTasks().data ?? []) as ComposerTask[];
  const create = useCreateHandoff();

  const [open, setOpen] = useState(false);
  const [fromId, setFromId] = useState<string | null>(null);
  const [toId, setToId] = useState<string | null>(null);
  const [kind, setKind] = useState<Kind>("handoff");
  const [task, setTask] = useState<ComposerTask | null>(null);
  const [title, setTitle] = useState("");
  const [note, setNote] = useState("");
  const [menu, setMenu] = useState<null | "from" | "to" | "picker">(null);
  const [pickerQuery, setPickerQuery] = useState("");

  // The departments the signed-in user may send FROM: admins can send from any
  // department; otherwise only departments where they are Owner/PM (matches RLS).
  const fromOptions = useMemo(() => {
    const isAdmin = me?.profile?.org_role === "admin";
    if (isAdmin) return depts;
    const bossDeptIds = new Set(
      (me?.memberships ?? []).filter((m) => m.dept_role === "owner" || m.dept_role === "pm").map((m) => m.department_id),
    );
    return depts.filter((d) => bossDeptIds.has(d.id));
  }, [me, depts]);

  const reset = useCallback(
    (preselect?: ComposerTask | null, fromDepartmentId?: string) => {
      const preFrom = fromDepartmentId && fromOptions.some((d) => d.id === fromDepartmentId) ? fromDepartmentId : null;
      setFromId(preFrom ?? fromOptions[0]?.id ?? null);
      setToId(null);
      setKind("handoff");
      setTask(preselect ?? null);
      setTitle("");
      setNote("");
      setMenu(null);
      setPickerQuery("");
    },
    [fromOptions],
  );

  // Open on the global event (optionally preselecting a linked task).
  useEffect(() => {
    const onOpen = (e: Event) => {
      const detail = (e as CustomEvent<{ taskId?: string; fromDepartmentId?: string }>).detail;
      const taskId = detail?.taskId;
      const pre = taskId ? tasks.find((t) => t.id === taskId) ?? null : null;
      reset(pre, detail?.fromDepartmentId);
      setOpen(true);
    };
    window.addEventListener(EVENT, onOpen);
    return () => window.removeEventListener(EVENT, onOpen);
  }, [reset, tasks]);

  const close = useCallback(() => {
    setOpen(false);
    setMenu(null);
  }, []);

  // Escape closes; outside-click closes any open dropdown.
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
    };
    const onClick = () => setMenu(null);
    document.addEventListener("keydown", onKey);
    document.addEventListener("click", onClick);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("click", onClick);
    };
  }, [open, close]);

  const fromDept = fromOptions.find((d) => d.id === fromId) ?? fromOptions[0] ?? null;
  const toOptions = depts.filter((d) => d.id !== fromDept?.id);
  const toDept = toOptions.find((d) => d.id === toId) ?? null;
  const canSend = !!fromDept && !!toDept && title.trim().length > 0 && !create.isPending;

  const filteredTasks = useMemo(() => {
    const q = pickerQuery.trim().toLowerCase();
    return tasks.filter((t) => !q || t.key.toLowerCase().includes(q) || t.title.toLowerCase().includes(q));
  }, [tasks, pickerQuery]);

  const send = async () => {
    if (!canSend || !orgId || !fromDept || !toDept) return;
    await create.mutateAsync({
      orgId,
      fromDepartmentId: fromDept.id,
      toDepartmentId: toDept.id,
      kind,
      title: title.trim(),
      note: note.trim() || null,
      targetTaskId: task?.id ?? null,
      projectId: task?.project_id ?? null,
    });
    close();
  };

  const stop = (e: React.MouseEvent) => e.stopPropagation();
  const noSender = fromOptions.length === 0;

  return (
    <div
      className={`scr-scrim${open ? " open" : ""}`}
      role="dialog"
      aria-modal="true"
      aria-labelledby="scr-title"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <div className="scr-modal" onMouseDown={stop}>
        <div className="scr-head">
          <div className="htext">
            <h2 className="scr-title" id="scr-title">
              New hand-off request
            </h2>
            <p className="scr-sub">
              Route work or an approval gate from{" "}
              <b style={{ color: "var(--fg-secondary)", fontWeight: "var(--w-semibold)" }}>
                {fromDept?.name ?? "your department"}
              </b>{" "}
              to another department. They’ll see it in their Hand-off Inbox.
            </p>
          </div>
          <button className="icon-btn scr-close" aria-label="Close" onClick={close}>
            <Icon name="x" />
          </button>
        </div>

        <div className="scr-body">
          {noSender ? (
            <div className="scr-help">
              <Icon name="info" />
              <span>Only department leads (Owner / PM) or admins can start a hand-off.</span>
            </div>
          ) : (
            <>
              {/* Routing : From -> To */}
              <div className="scr-field">
                <div className="scr-label">Route</div>
                <div className="scr-route">
                  {fromOptions.length > 1 ? (
                    <div className={`dd${menu === "from" ? " open" : ""}`} onClick={stop} style={{ flex: "0 0 auto" }}>
                      <button
                        className="dd-trigger"
                        type="button"
                        style={{ height: 34 }}
                        onClick={() => setMenu(menu === "from" ? null : "from")}
                      >
                        <span className="sw" style={{ width: 9, height: 9, borderRadius: 3, background: fromDept?.color }} />
                        <span style={{ fontWeight: "var(--w-semibold)", color: "var(--fg)" }}>{fromDept?.name}</span>
                        <Icon name="chevron-down" className="chev" size={15} />
                      </button>
                      <div className="dd-menu" role="listbox">
                        {fromOptions.map((d) => (
                          <div
                            key={d.id}
                            className={`dd-opt${fromDept?.id === d.id ? " sel" : ""}`}
                            role="option"
                            aria-selected={fromDept?.id === d.id}
                            onClick={() => {
                              setFromId(d.id);
                              if (toId === d.id) setToId(null);
                              setMenu(null);
                            }}
                          >
                            <span className="sw" style={{ background: d.color }} />
                            <span className="who">
                              <span className="nm">{d.name}</span>
                              <span className="role">{deptRole(d)}</span>
                            </span>
                            <Icon name="check" className="check" size={15} />
                          </div>
                        ))}
                      </div>
                    </div>
                  ) : (
                    <span className="dept" title="Current department">
                      <span className="sw" style={{ background: fromDept?.color ?? "var(--slate-500)" }} />
                      {fromDept?.name ?? "—"}
                    </span>
                  )}

                  <span className="fedge">
                    <span className="line" />
                  </span>

                  <div className={`dd${menu === "to" ? " open" : ""}`} onClick={stop}>
                    <button
                      className="dd-trigger"
                      type="button"
                      onClick={() => setMenu(menu === "to" ? null : "to")}
                    >
                      {toDept ? (
                        <>
                          <span className="sw" style={{ width: 9, height: 9, borderRadius: 3, background: toDept.color }} />
                          <span style={{ fontWeight: "var(--w-semibold)", color: "var(--fg)" }}>{toDept.name}</span>
                        </>
                      ) : (
                        <span className="ph">Select destination department</span>
                      )}
                      <Icon name="chevron-down" className="chev" size={15} />
                    </button>
                    <div className="dd-menu" role="listbox">
                      {toOptions.map((d) => (
                        <div
                          key={d.id}
                          className={`dd-opt${toId === d.id ? " sel" : ""}`}
                          role="option"
                          aria-selected={toId === d.id}
                          onClick={() => {
                            setToId(d.id);
                            setMenu(null);
                          }}
                        >
                          <span className="sw" style={{ background: d.color }} />
                          <span className="who">
                            <span className="nm">{d.name}</span>
                            <span className="role">{deptRole(d)}</span>
                          </span>
                          <Icon name="check" className="check" size={15} />
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>

              {/* Type segmented control */}
              <div className="scr-field">
                <div className="scr-label">Type</div>
                <div className="scr-seg" role="tablist">
                  <div
                    className={`scr-seg-opt${kind === "handoff" ? " active" : ""}`}
                    role="tab"
                    aria-selected={kind === "handoff"}
                    onClick={() => setKind("handoff")}
                  >
                    <Icon name="arrow-right-left" />
                    Hand-off
                  </div>
                  <div
                    className={`scr-seg-opt gate${kind === "approval" ? " active" : ""}`}
                    role="tab"
                    aria-selected={kind === "approval"}
                    onClick={() => setKind("approval")}
                  >
                    <Icon name="shield-check" />
                    Approval gate
                  </div>
                </div>
                <div className={`scr-help ${HELP[kind].cls}`}>
                  <Icon name={HELP[kind].icon} />
                  <span>{HELP[kind].text(toDept?.name ?? "")}</span>
                </div>
              </div>

              {/* Linked task */}
              <div className="scr-field">
                <div className="scr-label">
                  Linked task <span className="opt">Optional</span>
                </div>
                <div className={`scr-picker${menu === "picker" ? " open" : ""}`} onClick={stop}>
                  <button
                    className="scr-picker-trigger"
                    type="button"
                    onClick={() => {
                      if (task) return;
                      setMenu(menu === "picker" ? null : "picker");
                    }}
                  >
                    {task ? (
                      <>
                        <span className="tk">{task.key}</span>
                        <span className="tt">{task.title}</span>
                        <span
                          className="clear"
                          title="Clear"
                          onClick={(e) => {
                            e.stopPropagation();
                            setTask(null);
                          }}
                        >
                          <Icon name="x" />
                        </span>
                      </>
                    ) : (
                      <>
                        <span className="lead">
                          <Icon name="search" />
                        </span>
                        <span className="ph">Search tasks by key or title…</span>
                      </>
                    )}
                  </button>
                  <div className="scr-picker-menu">
                    <div className="scr-picker-search">
                      <Icon name="search" />
                      <input
                        type="text"
                        placeholder="Filter tasks…"
                        autoComplete="off"
                        spellCheck={false}
                        value={pickerQuery}
                        onChange={(e) => setPickerQuery(e.target.value)}
                        onClick={stop}
                      />
                    </div>
                    <div className="scr-picker-list">
                      {filteredTasks.length === 0 ? (
                        <div className="scr-picker-empty">
                          {tasks.length === 0 ? "No tasks available." : `No tasks match “${pickerQuery}”.`}
                        </div>
                      ) : (
                        filteredTasks.map((t) => (
                          <div
                            key={t.id}
                            className={`scr-task-opt${task?.id === t.id ? " sel" : ""}`}
                            onClick={() => {
                              setTask(task?.id === t.id ? null : t);
                              setMenu(null);
                            }}
                          >
                            <span className="tk">{t.key}</span>
                            <span className="meta">
                              <span className="tt">{t.title}</span>
                              <span className="pj">{t.project}</span>
                            </span>
                            <Icon name="check" className="check" />
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                </div>
              </div>

              {/* Title */}
              <div className="scr-field">
                <div className="scr-label">Title</div>
                <input
                  type="text"
                  className="scr-input"
                  placeholder="e.g. Production environment security sign-off"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                />
              </div>

              {/* Note */}
              <div className="scr-field">
                <div className="scr-label">
                  Note <span className="opt">Optional</span>
                </div>
                <textarea
                  className="scr-textarea"
                  placeholder="Add context for the receiving department — what you need, links, and any deadline."
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                />
              </div>
            </>
          )}
        </div>

        <div className="scr-foot">
          <div className="scr-foot-hint">
            {toDept ? (
              <>
                <Icon name="corner-down-right" />
                <span>
                  This {kind === "approval" ? "approval gate" : "hand-off"} goes to{" "}
                  <span className="sw" style={{ background: toDept.color }} /> <b>{toDept.name}</b>’s inbox.
                </span>
              </>
            ) : (
              <>
                <Icon name="info" />
                <span>Select a destination department to send.</span>
              </>
            )}
          </div>
          <span className="spacer" />
          <button className="btn btn-secondary" onClick={close}>
            Cancel
          </button>
          <button className="btn btn-primary" onClick={send} disabled={!canSend}>
            {create.isPending ? "Sending…" : kind === "approval" ? "Send for approval" : "Send request"}
            <Icon name="arrow-right" />
          </button>
        </div>
      </div>
    </div>
  );
}
