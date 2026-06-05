"use client";

import dynamic from "next/dynamic";

// The ⌘K palette and the hand-off composer both render nothing until opened
// (⌘K keydown / top-bar search click / orbit:new-handoff event). Lazy-loading
// them keeps their JS (and the queries they each spin up) off the shared shell
// bundle until after first paint. ssr:false is valid here because this is a
// client component; their event listeners attach as soon as the chunk mounts.
const CommandPalette = dynamic(() => import("@/components/CommandPalette"), { ssr: false });
const HandoffComposer = dynamic(() => import("@/components/HandoffComposer"), { ssr: false });
const RedirectRequestComposer = dynamic(() => import("@/components/RedirectRequestComposer"), { ssr: false });

export function GlobalOverlays() {
  return (
    <>
      <CommandPalette />
      <HandoffComposer />
      <RedirectRequestComposer />
    </>
  );
}
