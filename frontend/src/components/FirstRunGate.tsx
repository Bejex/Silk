"use client";

import { useEffect } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useOrg } from "@/hooks/queries";

// On a fresh org (setup not complete), send the user to the first-run wizard.
// Mounted inside the authenticated app shell; renders nothing.
export function FirstRunGate() {
  const navigate = useNavigate();
  const { data: org } = useOrg();
  useEffect(() => {
    if (org && org.setup_complete === false) navigate({ to: "/setup", replace: true });
  }, [org, navigate]);
  return null;
}
