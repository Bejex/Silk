import { createFileRoute } from "@tanstack/react-router"

import { useState, useMemo, useEffect } from "react";
import { useNavigate } from "@tanstack/react-router";
import { Icon } from "@/components/Icon";
import { useOrg, useMe } from "@/hooks/queries";
import { initials } from "@/lib/format";
import {
  useCreateDepartment,
  useInviteUser,
  useCompleteSetup,
} from "@/hooks/mutations";
import "@/styles/screens/setup.css";

/* ---- picker palettes (verbatim from the prototype) ---- */
const COLORS: [string, string][] = [
  ["var(--blue-500)", "blue"],
  ["var(--indigo-500)", "indigo"],
  ["var(--amber-500)", "amber"],
  ["var(--green-600)", "green"],
  ["var(--red-500)", "red"],
  ["var(--slate-500)", "slate"],
];
const ICONS = ["code-xml", "palette", "megaphone", "scale", "building-2", "briefcase"];

const ROLE_LABEL: Record<string, string> = { share: "Shareholder", admin: "Admin", member: "Member" };
// prototype role values -> hook's orgRole enum
const ORG_ROLE: Record<string, "shareholder" | "admin" | "member"> = {
  share: "shareholder",
  admin: "admin",
  member: "member",
};

const PALETTE = ["var(--green-600)", "var(--amber-600)", "var(--blue-600)", "var(--red-600)", "var(--slate-500)"];

function personInitials(email: string): string {
  const local = (email.split("@")[0] || "").replace(/[._-]+/g, " ").trim().split(" ");
  return ((local[0] || "?")[0] + (local[1] ? local[1][0] : local[0][1] || "")).toUpperCase();
}

type Dep = { id: number; name: string; color: string; icon: string; owner: string };
type Person = {
  id: number;
  email: string;
  name: string;
  initials: string;
  color: string;
  role: string;
  dept: string;
  you: boolean;
};

function SetupPage() {
  const navigate = useNavigate();
  const { data: org } = useOrg();
  const me = useMe().data?.profile ?? null;
  const createDepartment = useCreateDepartment();
  const inviteUser = useInviteUser();
  const completeSetup = useCompleteSetup();

  const adminOwnerKey = me?.id ?? "admin";
  const owners = useMemo(() => {
    const base: Record<string, { name: string; initials: string; color: string }> = {
      "": { name: "Unassigned", initials: "", color: "" },
    };
    if (me) {
      base[adminOwnerKey] = {
        name: `${me.full_name || me.email} (You)`,
        initials: initials(me.full_name, me.email),
        color: me.avatar_color,
      };
    }
    return base;
  }, [me, adminOwnerKey]);

  const [step, setStep] = useState<1 | 2>(1);
  const [done, setDone] = useState(false);
  const [finishing, setFinishing] = useState(false);

  const [deps, setDeps] = useState<Dep[]>([
    { id: 1, name: "Engineering", color: "var(--blue-500)", icon: "code-xml", owner: "" },
    { id: 2, name: "Design", color: "var(--indigo-500)", icon: "palette", owner: "" },
    { id: 3, name: "Legal", color: "var(--red-500)", icon: "scale", owner: "" },
  ]);
  const [people, setPeople] = useState<Person[]>([]);
  const [depSeq, setDepSeq] = useState(4);
  const [perSeq, setPerSeq] = useState(2);

  useEffect(() => {
    if (!me) return;
    setPeople((prev) => {
      if (prev.some((p) => p.you)) return prev;
      return [
        {
          id: 1,
          email: me.email,
          name: me.full_name ?? "",
          initials: initials(me.full_name, me.email),
          color: me.avatar_color,
          role: "admin",
          dept: "",
          you: true,
        },
      ];
    });
  }, [me]);

  const [pickColor, setPickColor] = useState(COLORS[0][0]);
  const [pickIcon, setPickIcon] = useState(ICONS[0]);

  // composer inputs
  const [depName, setDepName] = useState("");
  const [depOwner, setDepOwner] = useState("");
  const [perEmail, setPerEmail] = useState("");
  const [perRole, setPerRole] = useState("member");
  const [perDept, setPerDept] = useState("");

  /* ---------- departments ---------- */
  function addDep() {
    const name = depName.trim();
    if (!name) return;
    setDeps((prev) => [...prev, { id: depSeq, name, color: pickColor, icon: pickIcon, owner: depOwner }]);
    setDepSeq((n) => n + 1);
    setDepName("");
  }
  function delDep(id: number) {
    setDeps((prev) => prev.filter((d) => d.id !== id));
  }

  /* ---------- people ---------- */
  function addPerson() {
    const email = perEmail.trim();
    if (!email || !/.+@.+\..+/.test(email)) return;
    setPeople((prev) => [
      ...prev,
      {
        id: perSeq,
        email,
        name: "",
        initials: personInitials(email),
        color: PALETTE[perSeq % PALETTE.length],
        role: perRole,
        dept: perDept,
        you: false,
      },
    ]);
    setPerSeq((n) => n + 1);
    setPerEmail("");
  }
  function delPerson(id: number) {
    setPeople((prev) => prev.filter((p) => p.id !== id));
  }

  /* ---------- finish: persist everything ---------- */
  async function finish() {
    if (finishing) return;
    setFinishing(true);
    try {
      const orgId = org?.id;
      const nameToId = new Map<string, string>();
      if (orgId) {
        for (const d of deps) {
          const created = await createDepartment.mutateAsync({
            orgId,
            name: d.name,
            icon: d.icon,
            color: d.color,
          });
          if (created?.id) nameToId.set(d.name, created.id);
        }
      }
      for (const p of people) {
        if (p.you) continue; // the admin already exists
        const deptId = nameToId.get(p.dept);
        await inviteUser.mutateAsync({
          email: p.email,
          orgRole: ORG_ROLE[p.role] ?? "member",
          deptIds: deptId ? [deptId] : [],
        });
      }
      await completeSetup.mutateAsync();
      setDone(true);
      window.scrollTo({ top: 0, behavior: "smooth" });
      navigate({ to: "/" });
    } finally {
      setFinishing(false);
    }
  }

  return (
    <div className="scr-setup">
      <div className="setup">
        {/* welcome */}
        {!done && (
          <div className="setup-top" id="setup-welcome">
            <span className="setup-brand">
              <svg className="mark" viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg">
                <ellipse cx="16" cy="16" rx="13" ry="6.5" transform="rotate(-30 16 16)" stroke="var(--accent)" strokeWidth="2" />
                <circle cx="16" cy="16" r="3.4" fill="var(--accent)" />
                <circle cx="26.5" cy="9" r="2.6" fill="var(--accent)" />
              </svg>
              <span className="nm">Orbit</span>
            </span>
            <div className="setup-eyebrow">First-run setup · {org?.name ?? "Your workspace"}</div>
            <h1 className="setup-title">Let&apos;s set up your organization.</h1>
            <p className="setup-sub">
              Two quick steps and you&apos;re ready to delegate work. Nothing here is permanent — you can change
              departments and people any time in Settings.
            </p>
          </div>
        )}

        {/* stepper */}
        {!done && (
          <div className="stepper" id="stepper">
            <div className={`step ${step === 1 ? "active" : ""} ${step === 2 ? "done" : ""}`} id="step1">
              <span className="num" id="s1num">
                {step === 2 ? <Icon name="check" /> : "1"}
              </span>
              <span className="lab">Create departments</span>
            </div>
            <div className={`step-conn ${step === 2 ? "done" : ""}`} id="step-conn"></div>
            <div className={`step ${step === 2 ? "active" : ""}`} id="step2">
              <span className="num">2</span>
              <span className="lab">Invite people</span>
            </div>
          </div>
        )}

        {/* wizard */}
        {!done && (
          <div className="wizard" id="wizard-flow">
            {/* STEP 1 */}
            <div className={`panel-step ${step === 1 ? "show" : ""}`} data-step="1">
              <div className="wc-head">
                <div className="wc-kicker">Step 1 of 2</div>
                <h2 className="wc-title">Create your departments</h2>
                <p className="wc-desc">
                  Your install has no departments yet. Departments are the org units work flows through —
                  Engineering hands off to Design, Legal gates a release, and so on. Add a few to begin; you can
                  always add more later.
                </p>
              </div>
              <div className="wc-body">
                <div className="composer">
                  <div className="field">
                    <label htmlFor="dep-name">Department name</label>
                    <input
                      className="input"
                      id="dep-name"
                      type="text"
                      placeholder="e.g. Engineering, Marketing, Legal…"
                      value={depName}
                      onChange={(e) => setDepName(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          addDep();
                        }
                      }}
                    />
                  </div>
                  <div className="picker-row">
                    <div className="pk">
                      <span className="pk-lab">Color</span>
                      <div className="swatches" id="swatches">
                        {COLORS.map((c) => (
                          <button
                            key={c[0]}
                            className={`swatch-btn ${c[0] === pickColor ? "sel" : ""}`}
                            style={{ background: c[0] }}
                            aria-label={c[1]}
                            onClick={() => setPickColor(c[0])}
                          ></button>
                        ))}
                      </div>
                    </div>
                    <div className="pk">
                      <span className="pk-lab">
                        Icon{" "}
                        <span style={{ color: "var(--fg-soft)", fontWeight: "var(--w-regular)" }}>· optional</span>
                      </span>
                      <div className="icon-opts" id="icon-opts">
                        {ICONS.map((i) => (
                          <button
                            key={i}
                            className={`icon-btn-opt ${i === pickIcon ? "sel" : ""}`}
                            onClick={() => setPickIcon(i)}
                          >
                            <Icon name={i} />
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                  <div className="composer-foot">
                    <div className="field">
                      <label htmlFor="dep-owner">
                        Owner{" "}
                        <span style={{ color: "var(--fg-soft)", fontWeight: "var(--w-regular)" }}>· optional</span>
                      </label>
                      <div className="select-wrap">
                        <select
                          className="select"
                          id="dep-owner"
                          value={depOwner}
                          onChange={(e) => setDepOwner(e.target.value)}
                        >
                          {Object.keys(owners).map((k) => (
                            <option key={k} value={k}>
                              {owners[k].name}
                            </option>
                          ))}
                        </select>
                        <Icon name="chevron-down" />
                      </div>
                    </div>
                    <button className="btn btn-secondary" id="add-dep" onClick={addDep}>
                      <Icon name="plus" />
                      Add department
                    </button>
                  </div>
                </div>

                <div className="list-cap">Departments you&apos;ve added</div>
                {deps.length === 0 && (
                  <div className="empty-note" id="dep-empty" style={{ display: "flex" }}>
                    <Icon name="building-2" />
                    No departments yet — add your first one above.
                  </div>
                )}
                <div className="row-list" id="dep-list">
                  {deps.map((d) => {
                    const o = owners[d.owner] || owners[""];
                    return (
                      <div className="erow" data-dep={d.id} key={d.id}>
                        <span className="tile" style={{ background: d.color }}>
                          <Icon name={d.icon} />
                        </span>
                        <div className="body">
                          <div className="nm">{d.name}</div>
                          <div className="sub">Owner</div>
                        </div>
                        <div className="tail">
                          {o.initials ? (
                            <span className="owner">
                              <span className="avatar xs" style={{ background: o.color }}>
                                {o.initials}
                              </span>
                              {o.name.replace(" (You)", "")}
                            </span>
                          ) : (
                            <span className="owner">Unassigned</span>
                          )}
                          <button className="rm" aria-label="Remove" onClick={() => delDep(d.id)}>
                            <Icon name="x" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
              <div className="wc-foot">
                <span className="skip-link">
                  <Icon name="clock" size={14} />
                  I&apos;ll do this later
                </span>
                <button className="btn btn-primary" id="to-step2" onClick={() => setStep(2)}>
                  Continue
                  <Icon name="arrow-right" />
                </button>
              </div>
            </div>

            {/* STEP 2 */}
            <div className={`panel-step ${step === 2 ? "show" : ""}`} data-step="2">
              <div className="wc-head">
                <div className="wc-kicker">Step 2 of 2</div>
                <h2 className="wc-title">Invite your people</h2>
                <p className="wc-desc">
                  Add teammates by email, give them an org role, and drop them into a department. They&apos;ll get
                  an invite to join Northwind — you can invite more whenever you like.
                </p>
              </div>
              <div className="wc-body">
                <div className="composer">
                  <div className="field">
                    <label htmlFor="per-email">Email address</label>
                    <input
                      className="input"
                      id="per-email"
                      type="email"
                      placeholder="name@northwind.co"
                      value={perEmail}
                      onChange={(e) => setPerEmail(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          addPerson();
                        }
                      }}
                    />
                  </div>
                  <div className="composer-foot" style={{ gap: "12px" }}>
                    <div className="field" style={{ flex: 1 }}>
                      <label htmlFor="per-role">Org role</label>
                      <div className="select-wrap">
                        <select
                          className="select"
                          id="per-role"
                          value={perRole}
                          onChange={(e) => setPerRole(e.target.value)}
                        >
                          <option value="member">Member</option>
                          <option value="admin">Admin</option>
                          <option value="share">Shareholder</option>
                        </select>
                        <Icon name="chevron-down" />
                      </div>
                    </div>
                    <div className="field" style={{ flex: 1 }}>
                      <label htmlFor="per-dept">Department</label>
                      <div className="select-wrap">
                        <select
                          className="select"
                          id="per-dept"
                          value={perDept}
                          onChange={(e) => setPerDept(e.target.value)}
                        >
                          <option value="">No department yet</option>
                          {deps.map((d) => (
                            <option key={d.id} value={d.name}>
                              {d.name}
                            </option>
                          ))}
                        </select>
                        <Icon name="chevron-down" />
                      </div>
                    </div>
                    <button className="btn btn-secondary" id="add-per" onClick={addPerson}>
                      <Icon name="plus" />
                      Add
                    </button>
                  </div>
                </div>

                <div className="list-cap">People on Northwind</div>
                <div className="row-list" id="per-list">
                  {people.map((p) => {
                    const dept = deps.find((d) => d.name === p.dept);
                    return (
                      <div className={`erow ${p.you ? "locked" : ""}`} data-per={p.id} key={p.id}>
                        <span className="avatar sm" style={{ background: p.color }}>
                          {p.initials}
                        </span>
                        <div className="body">
                          <div className="nm">
                            {p.email}
                            {p.you && <span className="you-tag"> · You</span>}
                          </div>
                          <div className="sub">
                            <span className={`role-badge ${p.role}`}>{ROLE_LABEL[p.role]}</span>
                            {dept ? (
                              <span className="dept">
                                <span className="sw" style={{ background: dept.color }}></span>
                                {dept.name}
                              </span>
                            ) : (
                              <span className="sub" style={{ color: "var(--fg-soft)" }}>
                                No department
                              </span>
                            )}
                          </div>
                        </div>
                        <button className="rm" aria-label="Remove" onClick={() => delPerson(p.id)}>
                          <Icon name="x" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
              <div className="wc-foot">
                <span className="skip-link" id="to-step1" onClick={() => setStep(1)}>
                  <Icon name="arrow-left" size={14} />
                  Back
                </span>
                <button className="btn btn-primary" id="finish" onClick={finish} disabled={finishing}>
                  <Icon name="check" />
                  Finish setup
                </button>
              </div>
            </div>
          </div>
        )}

        {/* COMPLETION */}
        <div className={`done-card ${done ? "show" : ""}`} id="done-card">
          <div className="art">
            <Icon name="party-popper" />
          </div>
          <div className="dt">Northwind is ready to go.</div>
          <p className="ds">
            Your organization is set up. Jump into the portfolio to create your first project and start delegating
            work across departments.
          </p>
          <div className="done-summary">
            <div>
              <div className="ds-k">Departments</div>
              <div className="ds-v" id="sum-deps">
                {deps.length}
              </div>
            </div>
            <div>
              <div className="ds-k">People</div>
              <div className="ds-v" id="sum-people">
                {people.length}
              </div>
            </div>
          </div>
          <div className="done-actions">
            <button className="btn btn-primary lg" onClick={() => navigate({ to: "/" })}>
              Go to Portfolio
              <Icon name="arrow-right" />
            </button>
            <span className="skip-link">You can fine-tune everything in Settings</span>
          </div>
        </div>
      </div>
    </div>
  );
}

export const Route = createFileRoute("/setup")({
  component: SetupPage,
})
