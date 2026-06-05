"use client";

import { memo } from "react";
import Link from "next/link";
import { Icon } from "@/components/Icon";
import { HEALTH, shortDate, isOverdue } from "@/lib/format";
import type { useProjects } from "@/hooks/queries";

type Project = NonNullable<ReturnType<typeof useProjects>["data"]>["projects"][number];

/* One project tile in the portfolio grid. Extracted from the portfolio page so
 * the shareholder portfolio can reuse the exact same card. Memoized so unrelated
 * page state changes don't re-render the whole grid; TanStack Query's structural
 * sharing keeps each project's object identity stable across no-op refetches.
 *
 * `plainLanguage` is the board/oversight (shareholder) reading: it drops the
 * gate jargon from the footer and relabels the bottleneck row to "Status", so a
 * non-operator sees status, not process internals. The layout is unchanged. */
export const ProjectCard = memo(function ProjectCard({
  project: p,
  plainLanguage = false,
}: {
  project: Project;
  plainLanguage?: boolean;
}) {
  const h = HEALTH[p.health]?.key ?? "a";
  const over = isOverdue(p.target_date);
  const hasBn = !!p.bottleneck;
  return (
    <Link href={`/projects/${p.key}`} className="pcard">
      <div className="ph">
        <span className={`hdot ${h}`}></span>
        <div className="htxt">
          <div className="nm">{p.name}</div>
          <div className="key">
            {p.key} · {p.progress}% complete
          </div>
        </div>
        <span className="arrow">
          <Icon name="chevron-right" />
        </span>
      </div>
      <div className="pbar" style={{ width: "100%" }}>
        <div className="track">
          <div className={`fill ${h === "g" ? "green" : ""}`} style={{ width: `${p.progress}%` }}></div>
        </div>
      </div>
      <div className="depts">
        {p.departments.map((d) => (
          <span key={d.id} className="dept">
            <span className="sw" style={{ background: d.color }}></span>
            {d.name}
          </span>
        ))}
      </div>
      <div className="bn-wrap">
        <span className="bn-cap">{plainLanguage ? "Status" : "Current bottleneck"}</span>
        <span className={`bn ${hasBn ? "warn" : "clear"}`}>
          <Icon name={hasBn ? "hourglass" : "check-circle-2"} />
          {hasBn ? p.bottleneck!.name : plainLanguage ? "On track" : "On schedule · no blockers"}
        </span>
      </div>
      <div className="foot">
        {plainLanguage ? (
          <span />
        ) : p.nextGate ? (
          <span className="gate pending">
            <Icon name="clock" />
            {p.nextGate.title}
          </span>
        ) : (
          <span className="gate approved">
            <Icon name="check-circle-2" />
            No open gates
          </span>
        )}
        <span className={`target ${over ? "over" : ""}`}>
          <Icon name={over ? "calendar-x" : "calendar"} />
          {over ? "Overdue · " : "Target "}
          {shortDate(p.target_date)}
        </span>
      </div>
    </Link>
  );
});
