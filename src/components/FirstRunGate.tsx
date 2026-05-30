"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useOrg } from "@/hooks/queries";

// On a fresh org (setup not complete), send the user to the first-run wizard.
// Mounted inside the authenticated app shell; renders nothing.
export function FirstRunGate() {
  const router = useRouter();
  const { data: org } = useOrg();
  useEffect(() => {
    if (org && org.setup_complete === false) router.replace("/setup");
  }, [org, router]);
  return null;
}
