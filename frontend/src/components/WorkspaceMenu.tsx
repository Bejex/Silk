"use client";

import { useEffect, type RefObject } from "react";
import { createPortal } from "react-dom";
import { useNavigate } from "@tanstack/react-router";
import { Icon } from "@/components/Icon";
import { useAnchorPopover } from "@/hooks/useAnchorPopover";
import { signOut } from "@/lib/auth";
import "@/styles/screens/wsmenu.css";

export function WorkspaceMenu({
  open,
  onClose,
  anchorRef,
  displayName,
  userInitial,
  avatarColor,
  orgName,
}: {
  open: boolean;
  onClose: () => void;
  anchorRef: RefObject<HTMLElement | null>;
  displayName: string;
  userInitial: string;
  avatarColor: string;
  orgName: string;
}) {
  const navigate = useNavigate();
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
        <span className="ico" style={{ background: avatarColor }}>
          {userInitial}
        </span>
        <span className="meta">
          <div className="nm">{displayName}</div>
          <div className="sub">{orgName}</div>
        </span>
        <span className="chk">
          <Icon name="check" />
        </span>
      </div>

      <div className="wsm-div"></div>

      <div className="wsm-list">
        <div className="wsm-item danger" onClick={handleSignOut} data-testid="sign-out">
          <Icon name="log-out" />
          <span className="label">Sign out</span>
        </div>
      </div>
    </div>,
    document.body,
  );
}
