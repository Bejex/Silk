"use client";

import { useEffect, type RefObject } from "react";
import { createPortal } from "react-dom";
import { useNavigate } from "@tanstack/react-router";
import { Icon } from "@/components/Icon";
import { useTheme } from "@/components/ThemeProvider";
import { useAnchorPopover } from "@/hooks/useAnchorPopover";
import { signOut } from "@/lib/auth";
import "@/styles/screens/wsmenu.css";

export function WorkspaceMenu({
  open,
  onClose,
  anchorRef,
  orgName,
  orgSub,
  userName,
  userEmail,
  userInitials,
  userColor,
}: {
  open: boolean;
  onClose: () => void;
  anchorRef: RefObject<HTMLElement | null>;
  orgName: string;
  orgSub: string;
  userName: string;
  userEmail: string;
  userInitials: string;
  userColor: string;
}) {
  const navigate = useNavigate();
  const { theme, setTheme } = useTheme();
  const style = useAnchorPopover(open, anchorRef, "below");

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

  if (!open || typeof document === "undefined") return null;

  return createPortal(
    <div className="wsm" style={style} onClick={(e) => e.stopPropagation()}>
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

      <div className="wsm-list">
        <div
          className="wsm-item"
          onClick={() => {
            onClose();
            navigate({ to: "/settings/notifications" });
          }}
        >
          <Icon name="settings-2" />
          <span className="label">Workspace settings</span>
        </div>

        <div className="wsm-div"></div>

        <div className="wsm-account">
          <span className="avatar sm" style={{ background: userColor }}>
            {userInitials}
          </span>
          <span className="meta">
            <div className="nm">{userName}</div>
            <div className="sub">{userEmail}</div>
          </span>
        </div>

        <div className="wsm-item">
          <Icon name="sun-moon" />
          <span className="label">Theme</span>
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

        <div className="wsm-item danger" onClick={handleSignOut} data-testid="sign-out">
          <Icon name="log-out" />
          <span className="label">Sign out</span>
        </div>
      </div>
    </div>,
    document.body,
  );
}
