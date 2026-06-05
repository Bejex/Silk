"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Icon } from "@/components/Icon";
import { openHandoffComposer } from "@/components/HandoffComposer";
import { useHandoffs, useMe, useProfiles, useDepartments } from "@/hooks/queries";
import { useRealtimeHandoffs } from "@/hooks/realtime";
import { useResolveHandoff } from "@/hooks/mutations";
import { initials, relativeTime, HANDOFF_STATUS } from "@/lib/format";
import "@/styles/screens/handoff.css";

/* Hand-off Inbox — cross-department approvals/hand-offs. Ported from the Orbit
 * prototype: two tabs (Waiting on us / Waiting on others), a master list, and a
 * detail panel with the message thread + (for incoming pending approvals) an
 * approve / request-changes / reject composer wired to resolve_handoff. The
 * prototype's hardcoded "Security" viewer becomes the live profile: a handoff
 * is "incoming" when its to_department is one of my memberships, "outgoing"
 * when its from_department is mine. An admin with no memberships sees all as
 * incoming. */

type ActMode = "approve" | "changes" | "reject";

// db handoff_status -> the prototype's .sbadge variant class (styled in handoff.css)
const STATUS_VARIANT: Record<string, string> = {
  pending: "pending",
  accepted: "accepted",
  in_progress: "accepted",
  approved: "approved",
  rejected: "rejected",
  changes_requested: "changes",
};

// kind -> [lucide icon, label]
const KIND: Record<string, [string, string]> = {
  approval: ["shield-check", "Approval"],
  handoff: ["arrow-right-left", "Hand-off"],
};

const statusLabel = (s: string) => HANDOFF_STATUS[s]?.label ?? s;

type Handoff = NonNullable<ReturnType<typeof useHandoffs>["data"]>[number];
type Dept = { id: string; name: string; color: string } | null;
type ProfileLite = { full_name?: string | null; email?: string | null; avatar_color?: string | null };

export default function HandoffInboxPage() {
  const { data: me } = useMe();
  const { data: handoffs, isLoading } = useHandoffs();
  const { data: profiles } = useProfiles();
  const { data: departments } = useDepartments();

  // Keep the inbox list live as hand-offs are created/resolved (and new messages arrive).
  useRealtimeHandoffs();

  const [tab, setTab] = useState<"in" | "out">("in");
  const [selId, setSelId] = useState<string | null>(null);

  // Resolve a profile (name/color) and its department for message authorship.
  const profileById = useMemo(
    () => new Map((profiles ?? []).map((p) => [p.id, p as ProfileLite])),
    [profiles],
  );
  const deptByMemberProfile = useMemo(() => {
    const m = new Map<string, { name: string; color: string }>();
    for (const d of departments ?? []) {
      for (const mem of d.members) if (mem.profile_id) m.set(mem.profile_id, { name: d.name, color: d.color });
    }
    return m;
  }, [departments]);

  const myDeptIds = useMemo(
    () => new Set((me?.memberships ?? []).map((m) => m.department_id)),
    [me],
  );
  const isAdminNoDept =
    (me?.profile?.org_role === "admin" || me?.profile?.org_role === "shareholder") && myDeptIds.size === 0;

  // Direction of a handoff relative to the current viewer.
  const dirOf = (h: Handoff): "in" | "out" | null => {
    if (isAdminNoDept) return "in";
    if (myDeptIds.has(h.to_department_id)) return "in";
    if (myDeptIds.has(h.from_department_id)) return "out";
    return null;
  };

  const incoming = useMemo(
    () => (handoffs ?? []).filter((h) => dirOf(h) === "in"),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [handoffs, myDeptIds, isAdminNoDept],
  );
  const outgoing = useMemo(
    () => (handoffs ?? []).filter((h) => dirOf(h) === "out"),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [handoffs, myDeptIds, isAdminNoDept],
  );

  const rows = tab === "in" ? incoming : outgoing;

  // Keep a valid selection: default to the first row in the active tab; fix it
  // if the current selection isn't present (e.g. after a refetch or tab swap).
  useEffect(() => {
    if (rows.length === 0) {
      setSelId(null);
      return;
    }
    if (!selId || !rows.find((r) => r.id === selId)) setSelId(rows[0].id);
  }, [rows, selId]);

  const selected = rows.find((r) => r.id === selId) ?? null;
  const inOpenCount = incoming.filter((h) => h.status === "pending").length;

  return (
    <>
      <header className="topbar scr-handoff">
        <div className="crumbs" style={{ display: "flex", alignItems: "center", gap: 7, fontSize: "var(--t-sm)" }}>
          <Link href="/" style={{ color: "var(--fg-muted)" }}>
            Portfolio
          </Link>
          <span style={{ color: "var(--fg-soft)" }}>/</span>
          <span style={{ color: "var(--fg)", fontWeight: "var(--w-semibold)" }}>Hand-off Inbox</span>
        </div>
        <div className="spacer"></div>
        <div className="search" style={{ width: 220 }}>
          <Icon name="search" />
          Search requests
          <span className="k">⌘K</span>
        </div>
        <button className="btn btn-primary" onClick={() => openHandoffComposer()}>
          <Icon name="arrow-right-left" />
          New request
        </button>
        <span className="avatar sm" style={{ background: me?.profile?.avatar_color ?? "var(--red-600)" }}>
          {initials(me?.profile?.full_name, me?.profile?.email)}
        </span>
      </header>

      <div className="hi scr-handoff">
        {/* list */}
        <div className="hi-list">
          <div className="hi-tabs">
            <div className={`hi-tab ${tab === "in" ? "active" : ""}`} onClick={() => setTab("in")}>
              <Icon name="inbox" size={15} />
              Waiting on us
              <span className="n">{isLoading ? "—" : inOpenCount}</span>
            </div>
            <div className={`hi-tab ${tab === "out" ? "active" : ""}`} onClick={() => setTab("out")}>
              <Icon name="send" size={15} />
              Waiting on others
              <span className="n">{isLoading ? "—" : outgoing.length}</span>
            </div>
          </div>
          <div className={"hi-rows" + (!isLoading && rows.length === 0 ? " is-empty" : "")}>
            {isLoading ? (
              <div style={{ padding: 12, color: "var(--fg-muted)", fontSize: "var(--t-sm)" }}>
                Loading requests…
              </div>
            ) : rows.length === 0 ? (
              <div className="empty">
                <span className="art">
                  <Icon name={tab === "in" ? "inbox" : "send"} />
                </span>
                <div className="et">{tab === "in" ? "Nothing waiting on you" : "No open requests"}</div>
                <div className="es">
                  {tab === "in"
                    ? "Incoming approvals appear here when another department needs your sign-off."
                    : "Requests you've sent to other departments stay here until they respond."}
                </div>
              </div>
            ) : (
              rows.map((r) => (
                <Row key={r.id} r={r} dir={tab} selected={selId === r.id} onOpen={() => setSelId(r.id)} />
              ))
            )}
          </div>
        </div>

        {/* detail */}
        <div className="hi-detail">
          {selected ? (
            <Detail
              key={selected.id}
              r={selected}
              dir={tab}
              profileById={profileById}
              deptByMemberProfile={deptByMemberProfile}
            />
          ) : (
            <div className="empty">
              <span className="art">
                <Icon name="mouse-pointer-click" />
              </span>
              <div className="et">Select a request to review</div>
              <div className="es">Pick a hand-off from the list to see its full context and take action.</div>
            </div>
          )}
        </div>
      </div>
    </>
  );
}

/* ------------------------------ dept chip ------------------------------ */

function Dchip({ dept, us = false }: { dept: Dept; us?: boolean }) {
  return (
    <span className={`dchip ${us ? "us" : ""}`}>
      <span className="sw" style={{ background: dept?.color ?? "var(--slate-500)" }}></span>
      {dept?.name ?? "—"}
    </span>
  );
}

function Flow({ from, to }: { from: Dept; to: Dept }) {
  return (
    <>
      <Dchip dept={from} />
      <span className="flow-arrow">
        <Icon name="arrow-right" />
      </span>
      <Dchip dept={to} us />
    </>
  );
}

/* ------------------------------- list row ------------------------------ */

function StatusBadge({ status }: { status: string }) {
  return (
    <span className={`sbadge ${STATUS_VARIANT[status] ?? "pending"}`}>
      <span className="d"></span>
      {statusLabel(status)}
    </span>
  );
}

function Row({
  r,
  dir,
  selected,
  onOpen,
}: {
  r: Handoff;
  dir: "in" | "out";
  selected: boolean;
  onOpen: () => void;
}) {
  // For incoming the source flows into us (toDept); for outgoing we (fromDept)
  // flow into the target.
  const from = (dir === "in" ? r.fromDept : r.toDept) as Dept;
  const us = (dir === "in" ? r.toDept : r.fromDept) as Dept;
  const resolved = dir === "in" && r.status !== "pending";
  const canAct = dir === "in" && r.kind === "approval" && r.status === "pending";
  const [kicon, klabel] = KIND[r.kind] ?? KIND.handoff;

  const stop = (e: React.MouseEvent) => {
    e.stopPropagation();
    onOpen();
  };

  return (
    <div className={`hreq ${selected ? "sel" : ""} ${resolved ? "resolved" : ""}`} onClick={onOpen}>
      <div className="hreq-top">
        <div className="hreq-flow">
          <Dchip dept={from} />
          <span className="flow-arrow">
            <Icon name="arrow-right" />
          </span>
          <Dchip dept={us} us />
        </div>
        <span className="hreq-age">{relativeTime(r.created_at)}</span>
      </div>
      <div className="hreq-title">{r.title}</div>
      <div className="hreq-foot">
        <span className={`kind ${r.kind}`}>
          <Icon name={kicon} />
          {klabel}
        </span>
        <span className="dchip" style={{ borderStyle: "dashed" }}>
          <Icon name="folder" size={11} />
          {r.project?.name ?? "—"}
        </span>
        <span style={{ flex: 1 }}></span>
        {canAct ? (
          <div className="hreq-actions">
            <button className="ra approve" onClick={stop}>
              <Icon name="check" />
              Approve
            </button>
            <button className="ra" onClick={stop}>
              Request changes
            </button>
            <button className="ra reject" onClick={stop}>
              <Icon name="x" />
              Reject
            </button>
          </div>
        ) : (
          <StatusBadge status={r.status} />
        )}
      </div>
    </div>
  );
}

/* ------------------------------- detail -------------------------------- */

function Avatar({ profile }: { profile: ProfileLite | null }) {
  return (
    <span className="avatar sm" style={{ background: profile?.avatar_color ?? "var(--slate-500)" }}>
      {initials(profile?.full_name, profile?.email)}
    </span>
  );
}

function Message({
  m,
  profileById,
  deptByMemberProfile,
}: {
  m: Handoff["messages"][number];
  profileById: Map<string, ProfileLite>;
  deptByMemberProfile: Map<string, { name: string; color: string }>;
}) {
  const profile = m.author_id ? profileById.get(m.author_id) ?? null : null;
  const name = profile?.full_name ?? profile?.email ?? "System";

  if (m.is_system) {
    const kind = m.system_kind ?? "";
    const ic =
      ({
        approve: "shield-check",
        approved: "shield-check",
        reject: "shield-x",
        rejected: "shield-x",
        changes: "message-square-warning",
        changes_requested: "message-square-warning",
      } as Record<string, string>)[kind] ?? "info";
    const cls =
      ({
        approve: "approved",
        approved: "approved",
        reject: "rejected",
        rejected: "rejected",
        changes: "changes",
        changes_requested: "changes",
      } as Record<string, string>)[kind] ?? "";
    const line =
      ({
        approve: `${name} approved — gate cleared`,
        approved: `${name} approved — gate cleared`,
        reject: `${name} rejected this request`,
        rejected: `${name} rejected this request`,
        changes: `${name} requested changes`,
        changes_requested: `${name} requested changes`,
      } as Record<string, string>)[kind] ?? m.body;
    return (
      <div className={`msg system ${cls}`}>
        <span className="av">
          <Avatar profile={profile} />
        </span>
        <div className="msg-body">
          <div className="sys-line">
            <Icon name={ic} />
            {line}
          </div>
          {m.body ? <div className="msg-text">{`"${m.body}"`}</div> : null}
          <div className="msg-time" style={{ marginTop: 4 }}>
            {relativeTime(m.created_at)}
          </div>
        </div>
      </div>
    );
  }

  const dept = m.author_id ? deptByMemberProfile.get(m.author_id) ?? null : null;
  return (
    <div className="msg">
      <span className="av">
        <Avatar profile={profile} />
      </span>
      <div className="msg-body">
        <div className="msg-top">
          <span className="msg-name">{profile?.full_name ?? profile?.email ?? "Unknown"}</span>
          {dept && (
            <span
              className="msg-dept"
              style={{
                color: dept.color,
                background: `color-mix(in srgb, ${dept.color} 14%, transparent)`,
              }}
            >
              {dept.name}
            </span>
          )}
          <span className="msg-time">{relativeTime(m.created_at)}</span>
        </div>
        <div className="msg-text">{m.body}</div>
      </div>
    </div>
  );
}

function Detail({
  r,
  dir,
  profileById,
  deptByMemberProfile,
}: {
  r: Handoff;
  dir: "in" | "out";
  profileById: Map<string, ProfileLite>;
  deptByMemberProfile: Map<string, { name: string; color: string }>;
}) {
  const resolve = useResolveHandoff();
  const [pendingAct, setPendingAct] = useState<ActMode | null>(null);
  const [note, setNote] = useState("");
  const [bad, setBad] = useState(false);

  const from = (dir === "in" ? r.fromDept : r.toDept) as Dept;
  const us = (dir === "in" ? r.toDept : r.fromDept) as Dept;
  const fromName = from?.name ?? "the source";
  const toName = us?.name ?? "";
  const resolved = dir === "in" && r.status !== "pending";
  const canAct = dir === "in" && r.kind === "approval" && r.status === "pending";
  const [kicon, klabel] = KIND[r.kind] ?? KIND.handoff;

  const openComposer = (mode: ActMode) => {
    setPendingAct(mode);
    setNote("");
    setBad(false);
  };
  const cancel = () => {
    setPendingAct(null);
    setBad(false);
  };
  const commit = async () => {
    if (!pendingAct) return;
    const text = note.trim();
    if ((pendingAct === "reject" || pendingAct === "changes") && !text) {
      setBad(true);
      return;
    }
    await resolve.mutateAsync({ handoffId: r.id, decision: pendingAct, note: text });
    setPendingAct(null);
    setNote("");
    setBad(false);
  };

  const composerCfg = {
    approve: {
      icon: "shield-check",
      head: "Approve this gate",
      ph: "Add an optional note for the record…",
      confirm: "Confirm approval",
      req: false,
      btn: "btn-approve",
    },
    changes: {
      icon: "message-square-warning",
      head: "Request changes",
      ph: "Describe what needs to change (required)…",
      confirm: "Send request",
      req: true,
      btn: "btn-primary",
    },
    reject: {
      icon: "shield-x",
      head: "Reject this request",
      ph: "Explain why you're rejecting (required)…",
      confirm: "Confirm rejection",
      req: true,
      btn: "btn-danger",
    },
  } as const;

  return (
    <>
      <div className="det">
        <div className="det-head">
          <div className="det-flow">
            <Flow from={from} to={us} />
            <span className={`kind ${r.kind}`} style={{ marginLeft: 4 }}>
              <Icon name={kicon} />
              {klabel}
            </span>
          </div>
          <div className="det-title">{r.title}</div>
          <div className="det-sub">
            <span>
              <Icon name="folder" size={13} style={{ verticalAlign: -2 }} /> {r.project?.name ?? "—"}
            </span>
            <span>·</span>
            <span className="mono">{r.project?.key ?? ""}</span>
            <span>·</span>
            <span>Requested {relativeTime(r.created_at)}</span>
          </div>
        </div>
        <div className="det-body">
          <div className="ctx">
            <div className="ctx-row">
              <span className="k">Project</span>
              <span className="v">{r.project?.name ?? "—"}</span>
            </div>
            <div className="ctx-row">
              <span className="k">Source task</span>
              <span className="v">
                <span className="tk">{r.project?.key ?? ""}</span> · {r.title}
              </span>
            </div>
            <div className="ctx-row">
              <span className="k">What&apos;s asked</span>
              <span className="v">{r.note || "No additional detail provided."}</span>
            </div>
          </div>
          <div>
            <div className="sec-label">
              Conversation · {fromName} ↔ {toName}
            </div>
            <div className="thread">
              {r.messages.length === 0 ? (
                <div style={{ color: "var(--fg-muted)", fontSize: "var(--t-sm)" }}>No messages yet.</div>
              ) : (
                r.messages.map((m) => (
                  <Message
                    key={m.id}
                    m={m}
                    profileById={profileById}
                    deptByMemberProfile={deptByMemberProfile}
                  />
                ))
              )}
            </div>
          </div>
        </div>
      </div>

      {canAct ? (
        <div className="det-actions">
          <div className="gate-note">
            <Icon name="shield-alert" />
            This is an approval gate — your decision unblocks or holds {fromName}&apos;s work.
          </div>
          <div className="act-btns">
            <button className="btn btn-approve" onClick={() => openComposer("approve")}>
              <Icon name="check" />
              Approve
            </button>
            <button className="btn btn-secondary" onClick={() => openComposer("changes")}>
              <Icon name="message-square-warning" />
              Request changes
            </button>
            <button className="btn btn-danger" onClick={() => openComposer("reject")}>
              <Icon name="x" />
              Reject
            </button>
          </div>
          {pendingAct && (
            <div className={`composer show ${pendingAct}`}>
              <div className="composer-head">
                <Icon name={composerCfg[pendingAct].icon} />
                {composerCfg[pendingAct].head}
              </div>
              <textarea
                placeholder={composerCfg[pendingAct].ph}
                value={note}
                autoFocus
                onChange={(e) => {
                  setNote(e.target.value);
                  if (bad) setBad(false);
                }}
              />
              <div className="composer-foot">
                <span className={`req ${bad ? "bad" : ""}`}>
                  {bad
                    ? "A note is required to continue."
                    : composerCfg[pendingAct].req
                      ? "A note is required."
                      : ""}
                </span>
                <span className="spacer"></span>
                <button className="btn btn-ghost" onClick={cancel} disabled={resolve.isPending}>
                  Cancel
                </button>
                <button
                  className={`btn ${composerCfg[pendingAct].btn}`}
                  onClick={commit}
                  disabled={resolve.isPending}
                >
                  {resolve.isPending ? "Working…" : composerCfg[pendingAct].confirm}
                </button>
              </div>
            </div>
          )}
        </div>
      ) : resolved ? (
        <ResolvedBanner status={r.status} />
      ) : (
        <div className="det-actions">
          <div className="gate-note">
            <Icon name="clock" />
            Outgoing request — currently
            <b style={{ margin: "0 4px" }}>{statusLabel(r.status)}</b>
            with {from?.name ?? "the other team"}.
          </div>
          <div className="act-btns">
            <button className="btn btn-secondary">
              <Icon name="bell" />
              Send reminder
            </button>
            <button className="btn btn-ghost">Withdraw</button>
          </div>
        </div>
      )}
    </>
  );
}

function ResolvedBanner({ status }: { status: string }) {
  const map: Record<string, [string, string, string]> = {
    approved: ["shield-check", "approved", "You approved this gate"],
    rejected: ["shield-x", "rejected", "You rejected this request"],
    changes_requested: ["message-square-warning", "changes", "You requested changes"],
    accepted: ["shield-check", "approved", "You accepted this request"],
    in_progress: ["shield-check", "approved", "This request is in progress"],
  };
  const [ic, cls, txt] = map[status] ?? ["info", "", statusLabel(status)];
  return (
    <div className={`resolved-banner ${cls}`}>
      <Icon name={ic} />
      {txt}
    </div>
  );
}
