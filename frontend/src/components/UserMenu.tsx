"use client";

import { useEffect } from "react";
import { useNavigate } from "@tanstack/react-router";
import { Icon } from "@/components/Icon";
import { useTheme } from "@/components/ThemeProvider";
import { signOut } from "@/lib/auth";
import "@/styles/screens/wsmenu.css";

/* Account popover opened from the sidebar user row at the bottom of the nav.
 * Holds the personal-scoped actions (theme + sign out) so they live in exactly
 * one place. The parent (Sidebar) owns the trigger and outside-click handling;
 * this component renders the popover, closes on Escape, and stops click
 * propagation so inside clicks don't dismiss it. */

export function UserMenu({
  open,
  onClose,
  name,
  email,
  initials,
  color,
}: {
  open: boolean;
  onClose: () => void;
  name: string;
  email: string;
  initials: string;
  color: string;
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
    <div className={`usm${open ? "" : " closed"}`} onClick={(e) => e.stopPropagation()}>
      <div className="wsm-current">
        <span className="avatar sm" style={{ background: color }}>
          {initials}
        </span>
        <span className="meta">
          <div className="nm">{name}</div>
          <div className="sub">{email}</div>
        </span>
      </div>

      <div className="wsm-div"></div>

      <div className="wsm-list">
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

        <div className="wsm-item danger" onClick={handleSignOut}>
          <Icon name="log-out" />
          <span className="label">Sign out</span>
        </div>
      </div>
    </div>
  );
}
