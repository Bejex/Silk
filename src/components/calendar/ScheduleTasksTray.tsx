"use client";

import * as React from "react";
import { Icon } from "@/components/Icon";
import { useSchedulableTasks, type SchedulableTask } from "@/hooks/queries";
import { parseDateOnly, startOfDay } from "@/lib/calendar";
import "@/styles/screens/calendar-tray.css";

type Filter = "soon" | "mine" | "all";

/* Right-docked tray of my open tasks, draggable onto the week/day grid to create a focus
 * block (the grid's onDrop reads the task id off the dataTransfer). Filter by due-soon /
 * assigned / all; empty state when nothing is waiting. */
export function ScheduleTasksTray() {
  const tasks = useSchedulableTasks().data ?? [];
  const [filter, setFilter] = React.useState<Filter>("soon");
  const [lifted, setLifted] = React.useState<string | null>(null);

  const today = startOfDay(new Date());
  const soonCutoff = new Date(today.getTime() + 3 * 86_400_000);

  const shown = tasks.filter((t) => {
    if (filter === "all" || filter === "mine") return true;
    // soon = overdue or due within 3 days
    if (!t.due_date) return false;
    const due = parseDateOnly(t.due_date);
    return due <= soonCutoff;
  });

  return (
    <div className="scr-cal-tray">
      <div className="tray-head">
        <div className="tray-title">
          <span className="tt">To schedule</span>
          <span className="tcount">{shown.length}</span>
          <span className="grab">
            <Icon name="grip-vertical" />
            drag to grid
          </span>
        </div>
        <div className="tray-sub">Drop a task on the calendar to block time for it.</div>
        <div className="tray-filter">
          <div className="seg">
            {(["soon", "mine", "all"] as Filter[]).map((f) => (
              <button key={f} className={filter === f ? "active" : ""} onClick={() => setFilter(f)}>
                {f === "soon" ? "Due soon" : f === "mine" ? "Assigned" : "All"}
              </button>
            ))}
          </div>
        </div>
      </div>

      {shown.length === 0 ? (
        <div className="tray-empty">
          <div className="empty">
            <span className="art">
              <Icon name="calendar-check" />
            </span>
            <div className="et">Nothing waiting to be scheduled</div>
            <div className="es">You're planned out.</div>
          </div>
        </div>
      ) : (
        <div className="tk-list">
          {shown.map((t) => (
            <TaskCard key={t.id} task={t} lifted={lifted === t.id} setLifted={setLifted} />
          ))}
        </div>
      )}
    </div>
  );
}

function TaskCard({
  task,
  lifted,
  setLifted,
}: {
  task: SchedulableTask;
  lifted: boolean;
  setLifted: (id: string | null) => void;
}) {
  const due = dueChip(task.due_date);
  return (
    <div
      className={`tk-card${lifted ? " is-lifted" : ""}`}
      draggable
      onDragStart={(e) => {
        e.dataTransfer.setData("application/x-silk-task", task.id);
        e.dataTransfer.effectAllowed = "copy";
        setLifted(task.id);
      }}
      onDragEnd={() => setLifted(null)}
    >
      <span className="tk-grip">
        <Icon name="grip-vertical" />
      </span>
      <div className="tk-body">
        <div className="tk-top">
          <span className={`pri ${task.priority}`} />
          <span className="tk-key">{task.key}</span>
          <span className="sp" />
        </div>
        <div className="tk-ttl">{task.title}</div>
        <div className="tk-foot">
          {due && (
            <span className={`chip ${due.cls}`}>
              <Icon name="clock" />
              {due.label}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}

function dueChip(due_date: string | null): { cls: string; label: string } | null {
  if (!due_date) return null;
  const today = startOfDay(new Date());
  const due = parseDateOnly(due_date);
  const diffDays = Math.round((due.getTime() - today.getTime()) / 86_400_000);
  if (diffDays < 0) return { cls: "over", label: "Overdue" };
  if (diffDays === 0) return { cls: "soon", label: "Due today" };
  if (diffDays <= 3) return { cls: "soon", label: `Due in ${diffDays}d` };
  return { cls: "", label: due.toLocaleDateString(undefined, { month: "short", day: "numeric" }) };
}
