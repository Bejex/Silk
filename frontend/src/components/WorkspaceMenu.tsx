"use client";

import { useEffect } from "react";
import { useNavigate } from "@tanstack/react-router";
import { Icon } from "@/components/Icon";
import { useTheme } from "@/components/ThemeProvider";
import { signOut } from "@/lib/auth";
import "@/styles/screens/wsmenu.css";

/* The workspace popover opened from the sidebar org block. Ported from the
 * Orbit "Workspace menu" prototype. The parent (Sidebar) owns the trigger and
 * outside-click handling; this component only renders the popover, closes on
 * Escape, and stops click propagation so inside clicks don't dismiss it.
 *
 * Other-workspaces is a single-org MVP — kept hidden (the prototype's preview
 * scaffold). Workspace settings is inert (no design/target yet). */

export function WorkspaceMenu({
  open,
  onClose,
  orgName,
  orgSub,
  memberCount,
}: {
  open: boolean;
  onClose: () => void;
  orgName: string;
  orgSub: string;
  memberCount: number;
}) {
  const navigate = useNavigate();
  const { theme, setTheme } = useTheme();

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  async function handleSignOut() {
    await signOut();
    navigate({ to: "/login" });
  }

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
        <div
          className="wsm-item"
          onClick={() => {
            onClose();
            navigate({ to: "/users" });
          }}
        >
          <Icon name="users" />
          <span className="label">Members</span>
          <span className="trail">{memberCount}</span>
        </div>
        <div className="wsm-item">
          <Icon name="sun-moon" />
          <span className="label">Switch theme</span>
          <span className="trail">
            <span className="theme-seg">
              <button className={theme === "light" ? "on" : ""} onClick={() => setTheme("light")}>
                <Icon name="sun" />
                Light
              </button>
              <button className={theme === "dark" ? "on" : ""} onClick={() => setTheme("dark")}>
                <Icon name="moon" />
                Dark
              </button>
            </span>
          </span>
        </div>

        <div className="wsm-div"></div>

        <div className="wsm-item danger" onClick={handleSignOut}>
          <Icon name="log-out" />
          <span className="label">Sign out</span>
        </div>
      </div>
    </div>
  );
}
