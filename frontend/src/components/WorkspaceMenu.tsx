"use client";

import { useEffect } from "react";
import { useNavigate } from "@tanstack/react-router";
import { Icon } from "@/components/Icon";
import "@/styles/screens/wsmenu.css";

/* The workspace popover opened from the sidebar org block. Scoped to
 * workspace-level context: identity + a quick entry to workspace settings.
 * Personal actions (theme, sign out) live in the bottom user menu, and member
 * management lives in the "People" nav item — kept out of here to avoid
 * duplicate entry points. The parent (Sidebar) owns the trigger and
 * outside-click handling; this component only renders the popover, closes on
 * Escape, and stops click propagation so inside clicks don't dismiss it.
 *
 * Other-workspaces is a single-org MVP — kept hidden (the prototype's preview
 * scaffold). */

export function WorkspaceMenu({
  open,
  onClose,
  orgName,
  orgSub,
}: {
  open: boolean;
  onClose: () => void;
  orgName: string;
  orgSub: string;
}) {
  const navigate = useNavigate();

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div className={`wsm${open ? "" : " closed"}`} onClick={(e) => e.stopPropagation()}>
      {/* current workspace */}
      <div className="wsm-current">
        <span className="ico">{orgName.charAt(0)}</span>
        <span className="meta">
          <div className="nm">{orgName}</div>
          <div className="sub">{orgSub} · Owner</div>
        </span>
        <span className="chk">
          <Icon name="check" />
        </span>
      </div>

      {/* other workspaces (hidden in single-org MVP) */}
      <div className="wsm-others" hidden>
        <div className="wsm-div"></div>
        <div className="ws-link">
          <span className="ico" style={{ background: "var(--green-600)" }}>
            A
          </span>
          <span className="nm">Acme Robotics</span>
        </div>
        <div className="ws-link">
          <span className="ico" style={{ background: "var(--amber-600)" }}>
            H
          </span>
          <span className="nm">Helios Group</span>
        </div>
        <div className="wsm-add">
          <Icon name="plus" />
          <span className="t">New workspace</span>
        </div>
      </div>

      <div className="wsm-div"></div>

      {/* actions */}
      <div className="wsm-list">
        <div
          className="wsm-item"
          onClick={() => {
            onClose()
            navigate({ to: "/settings/notifications" })
          }}
        >
          <Icon name="settings-2" />
          <span className="label">Workspace settings</span>
        </div>
      </div>
    </div>
  );
}
