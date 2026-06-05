"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Icon } from "@/components/Icon";
import { DateField } from "@/components/DateField";
import { useDepartments, useMe } from "@/hooks/queries";
import { useCreateProject } from "@/hooks/mutations";
import { errorMessage } from "@/lib/errors";
import "@/styles/screens/create.css";

/* =========================================================================
 * Create Project — 3-step wizard ported from the Orbit prototype.
 * Step 1 basics (name + auto-suggested key + target date), step 2 picks
 * departments from the real org list, step 3 sketches the flow (ordered
 * stages, parallel groups, hand-off vs approval-gate edges). On create we
 * build the create_project RPC payload and route to the new project.
 * ========================================================================= */

type Dept = { id: string; name: string; color: string; memberCount: number };
type EdgeType = "handoff" | "gate";
type Edge = { type: EdgeType };

// key auto-suggest — ported verbatim from orbit-create.js deriveKey()
const FILLER = new Set([
  "implement", "create", "build", "launch", "setup", "set", "new",
  "the", "a", "an", "of", "for", "to", "project",
]);
function deriveKey(name: string): string {
  const words = name.toLowerCase().replace(/[^a-z0-9 ]/g, "").split(/\s+/).filter(Boolean);
  let kept = words.filter((w) => !FILLER.has(w));
  if (!kept.length) kept = words;
  return kept.join("").toUpperCase().slice(0, 6) || "";
}

export default function CreateProjectPage() {
  const router = useRouter();
  const { data: me } = useMe();
  const { data: departments, isLoading: deptsLoading } = useDepartments();
  const createProject = useCreateProject();

  // Only org Admins/Shareholders may create projects (enforced by the create_project
  // RPC + RLS). Guard the wizard so a deep-link / back-button can't reach a dead form
  // that would only error on submit.
  const canCreate =
    me?.profile.org_role === "admin" || me?.profile.org_role === "shareholder";

  const allDepts = (departments ?? []) as Dept[];
  const deptById = useMemo(() => new Map(allDepts.map((d) => [d.id, d])), [allDepts]);
  const orgHasDepts = deptsLoading || allDepts.length > 0;

  // ---- wizard state ----
  const [step, setStep] = useState(1);
  const [name, setName] = useState("");
  const [key, setKey] = useState("");
  const [keyEdited, setKeyEdited] = useState(false);
  const [target, setTarget] = useState("");
  const [desc, setDesc] = useState("");
  const [deptQuery, setDeptQuery] = useState("");

  // selected department ids
  const [selected, setSelected] = useState<string[]>([]);
  // flow: stages (each = list of dept ids; parallel = >1) + edges between them
  const [stages, setStages] = useState<string[][]>([]);
  const [edges, setEdges] = useState<Edge[]>([]);

  // confirmation snapshot (shown after a successful create)
  const [created, setCreated] = useState<{
    name: string; key: string; target: string;
    stages: string[][]; edges: Edge[]; deptCount: number;
  } | null>(null);

  const swatch = (id: string) => deptById.get(id)?.color || "var(--slate-400)";
  const deptName = (id: string) => deptById.get(id)?.name ?? "";

  // ---- step 1: name → key auto-suggest ----
  function onNameChange(v: string) {
    setName(v);
    if (!keyEdited) setKey(deriveKey(v));
  }
  function onKeyChange(v: string) {
    setKeyEdited(true);
    setKey(v.toUpperCase());
  }

  // ---- step 2: department picker ----
  function toggleDept(id: string) {
    setSelected((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  }
  const filteredDepts = useMemo(() => {
    const q = deptQuery.trim().toLowerCase();
    return allDepts.filter((d) => d.name.toLowerCase().includes(q));
  }, [allDepts, deptQuery]);

  // ---- step 3: flow builder (ported from orbit-create.js) ----
  const flowDeptSet = (st: string[][]) => st.flat().slice().sort().join("|");
  function syncFlow() {
    // rebuild a linear flow whenever the selected set no longer matches the flow
    if (flowDeptSet(stages) !== selected.slice().sort().join("|")) {
      const next = selected.map((n) => [n]);
      setStages(next);
      setEdges(next.slice(1).map(() => ({ type: "handoff" })));
    }
  }
  function resetFlow() {
    const next = selected.map((n) => [n]);
    setStages(next);
    setEdges(next.slice(1).map(() => ({ type: "handoff" })));
  }
  function moveStage(i: number, dir: number) {
    const j = i + dir;
    if (j < 0 || j >= stages.length) return;
    const next = stages.slice();
    [next[i], next[j]] = [next[j], next[i]];
    setStages(next);
  }
  function mergeNext(i: number) {
    if (i + 1 >= stages.length) return;
    const ns = stages.slice();
    ns[i] = ns[i].concat(ns[i + 1]);
    ns.splice(i + 1, 1);
    const ne = edges.slice();
    ne.splice(i, 1);
    setStages(ns);
    setEdges(ne);
  }
  function splitStage(i: number) {
    const group = stages[i];
    if (group.length < 2) return;
    const newStages = group.map((d) => [d]);
    const ns = stages.slice();
    ns.splice(i, 1, ...newStages);
    const ins = Array.from({ length: group.length - 1 }, () => ({ type: "handoff" as EdgeType }));
    const ne = edges.slice();
    ne.splice(i, 0, ...ins);
    setStages(ns);
    setEdges(ne);
  }
  function toggleEdge(i: number) {
    setEdges((prev) =>
      prev.map((e, k) => (k === i ? { type: e.type === "handoff" ? "gate" : "handoff" } : e))
    );
  }

  // ---- step navigation ----
  function goToStep(n: number) {
    if (n === 3) syncFlow();
    setStep(n);
  }
  const continueDisabled = step === 2 && selected.length === 0;

  // ---- create ----
  async function handleCreate() {
    const finalName = name.trim() || "Untitled project";
    const finalKey = (key.trim() || "PROJ").toUpperCase();

    // build { departments } from the sketched flow: stage_index + parallel_group
    const departmentsPayload = stages.flatMap((stage, stageIndex) =>
      stage.map((deptId) => ({
        department_id: deptId,
        stage_index: stageIndex,
        parallel_group: stage.length > 1 ? stageIndex : null,
      }))
    );
    // build { edges } from each connection between consecutive stages.
    // a stage→stage edge fans out across every dept in the from/to groups.
    const edgesPayload: { from_department_id: string; to_department_id: string; kind: string }[] = [];
    for (let i = 0; i < edges.length; i++) {
      const kind = edges[i].type === "gate" ? "approval" : "handoff";
      const from = stages[i] ?? [];
      const to = stages[i + 1] ?? [];
      for (const f of from) {
        for (const t of to) {
          edgesPayload.push({ from_department_id: f, to_department_id: t, kind });
        }
      }
    }

    const payload = {
      name: finalName,
      key: finalKey,
      target_date: target,
      description: desc.trim(),
      departments: departmentsPayload,
      edges: edgesPayload,
    };

    try {
      const result = await createProject.mutateAsync(payload);
      // snapshot the flow for the confirmation pane before routing
      setCreated({
        name: finalName,
        key: result?.key ?? finalKey,
        target,
        stages,
        edges,
        deptCount: selected.length,
      });
    } catch {
      /* mutation error surfaced below the footer */
    }
  }

  function openProject() {
    if (created) router.push("/projects/" + created.key);
  }
  function createAnother() {
    setCreated(null);
    setName(""); setKey(""); setKeyEdited(false); setTarget(""); setDesc("");
    setSelected([]); setStages([]); setEdges([]); setDeptQuery("");
    setStep(1);
  }

  // confirmation-pane read-only DS flow (mirrors dsFlow in the prototype)
  function renderDsFlow(snapStages: string[][], snapEdges: Edge[]) {
    const STBAR: Record<EdgeType, string> = { handoff: "flowing", gate: "gated" };
    const out: JSX.Element[] = [];
    snapStages.forEach((s, i) => {
      if (i > 0) {
        const e = snapEdges[i - 1];
        out.push(
          <div key={`fe-${i}`} className={`fedge ${STBAR[e.type]}`}>
            <span className="elabel">{e.type === "gate" ? "Gate" : "Hand-off"}</span>
            <span className="line"></span>
          </div>
        );
      }
      const parallel = s.length > 1;
      out.push(
        <div key={`fn-${i}`} className="fnode">
          <div className="bar prog"></div>
          <div className="pad">
            {parallel && (
              <div
                className="task-mini"
                style={{ marginTop: 0, marginBottom: 6, fontWeight: "var(--w-semibold)", color: "var(--fg-soft)" }}
              >
                Parallel
              </div>
            )}
            {s.map((n) => (
              <div key={n} className="dept-row" style={{ marginTop: 0 }}>
                <span className="deptsw">
                  <span className="sw" style={{ background: swatch(n) }}></span>
                  <span className="dname">{deptName(n)}</span>
                </span>
              </div>
            ))}
          </div>
        </div>
      );
    });
    return out;
  }

  const gateCount = (created?.edges ?? edges).filter((e) => e.type === "gate").length;

  // Permission gate — wait for `me` to load before denying so legit admins/shareholders
  // don't flash the lock state. Mirrors the dept tasks/team page guards.
  if (me && !canCreate) {
    return (
      <div className="scr-create">
        <header className="topbar">
          <div className="title">Create project</div>
          <div className="spacer"></div>
          <Link className="btn btn-ghost" href="/">
            <Icon name="x" size={15} />
            Cancel
          </Link>
        </header>
        <div className="page">
          <div className="page-inner">
            <div className="empty">
              <div className="art">
                <Icon name="lock" />
              </div>
              <div className="et">You don&apos;t have access</div>
              <div className="es">
                Only a Shareholder or org Admin can create projects. Ask one of them to set up
                the project, then you can run your department&apos;s workstream.
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="scr-create">
      <header className="topbar">
        <div className="title">Create project</div>
        <div className="spacer"></div>
        <Link className="btn btn-ghost" href="/">
          <Icon name="x" size={15} />
          Cancel
        </Link>
      </header>

      <div className="page">
        <div className="bg-context"></div>

        <div className="backdrop">
          <div className="modal">

            {/* header + stepper */}
            <div className="modal-head">
              <div className="mh-top">
                <svg className="mark" viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg">
                  <ellipse cx="16" cy="16" rx="13" ry="6.5" transform="rotate(-30 16 16)" stroke="var(--accent)" strokeWidth="2" />
                  <circle cx="16" cy="16" r="3.4" fill="var(--accent)" />
                  <circle cx="26.5" cy="9" r="2.6" fill="var(--accent)" />
                </svg>
                <span className="t">Create project</span>
                <Link className="close" aria-label="Close" href="/">
                  <Icon name="x" />
                </Link>
              </div>
              <div className="msteps">
                <div className={`mstep ${step === 1 ? "active" : ""} ${step > 1 ? "done" : ""}`}>
                  <span className="num">{step > 1 ? <Icon name="check" /> : 1}</span>
                  <span className="lab">Basics</span>
                </div>
                <span className={`mstep-conn ${step >= 2 ? "done" : ""}`}></span>
                <div className={`mstep ${step === 2 ? "active" : ""} ${step > 2 ? "done" : ""}`}>
                  <span className="num">{step > 2 ? <Icon name="check" /> : 2}</span>
                  <span className="lab">Departments</span>
                </div>
                <span className={`mstep-conn ${step >= 3 ? "done" : ""}`}></span>
                <div className={`mstep ${step === 3 ? "active" : ""}`}>
                  <span className="num">3</span>
                  <span className="lab">Flow <span className="opt">· optional</span></span>
                </div>
              </div>
            </div>

            <div className="modal-body">

              {/* STEP 1 — BASICS */}
              <div className={`pane ${step === 1 && !created ? "show" : ""}`} data-pane="1">
                <div className="pane-head">
                  <div className="pane-title">Project basics</div>
                  <div className="pane-desc">Give the project a name. We&apos;ll suggest a short key you can use to reference it everywhere.</div>
                </div>
                <div className="field">
                  <label htmlFor="p-name">Project name</label>
                  <input
                    className="input"
                    id="p-name"
                    type="text"
                    placeholder="e.g. Implement Tool X"
                    value={name}
                    onChange={(e) => onNameChange(e.target.value)}
                  />
                </div>
                <div className="row2">
                  <div className="field">
                    <label htmlFor="p-key">Project key <span className="hint">· auto-suggested</span></label>
                    <div className={`key-wrap ${keyEdited ? "edited" : ""}`}>
                      <input
                        className="input mono"
                        id="p-key"
                        type="text"
                        maxLength={8}
                        placeholder="KEY"
                        value={key}
                        onChange={(e) => onKeyChange(e.target.value)}
                      />
                      <span className="auto-tag">Auto</span>
                    </div>
                  </div>
                  <div className="field">
                    <label htmlFor="p-target">Target date</label>
                    <DateField id="p-target" value={target} onChange={setTarget} />
                  </div>
                </div>
                <div className="field">
                  <label htmlFor="p-desc">Description <span className="hint">· optional</span></label>
                  <textarea
                    className="textarea"
                    id="p-desc"
                    placeholder="What's the goal? Who's it for? Add any context the team should know."
                    value={desc}
                    onChange={(e) => setDesc(e.target.value)}
                  />
                </div>
              </div>

              {/* STEP 2 — DEPARTMENTS */}
              <div className={`pane ${step === 2 && !created ? "show" : ""}`} data-pane="2">
                <div className="pane-head">
                  <div className="pane-title">Assign departments</div>
                  <div className="pane-desc">Pick the teams that will touch this project. These become the stages work flows through.</div>
                </div>
                <div id="dept-area">
                  <div className="selected-chips">
                    {selected.map((id) => (
                      <span className="dept" key={id}>
                        <span className="sw" style={{ background: swatch(id) }}></span>
                        {deptName(id)}
                        <span className="chip-x" onClick={() => toggleDept(id)}>
                          <Icon name="x" />
                        </span>
                      </span>
                    ))}
                  </div>

                  {orgHasDepts ? (
                    <>
                      <div className="dept-search">
                        <Icon name="search" />
                        <input
                          id="dept-q"
                          type="text"
                          placeholder="Search departments…"
                          value={deptQuery}
                          onChange={(e) => setDeptQuery(e.target.value)}
                        />
                      </div>
                      <div className="dept-list">
                        {deptsLoading ? (
                          <div className="dl-empty-search">Loading departments…</div>
                        ) : filteredDepts.length === 0 ? (
                          <div className="dl-empty-search">No departments match “{deptQuery}”.</div>
                        ) : (
                          filteredDepts.map((d) => (
                            <div
                              className={`dl-row ${selected.includes(d.id) ? "sel" : ""}`}
                              key={d.id}
                              onClick={() => toggleDept(d.id)}
                            >
                              <span className="cbx"><Icon name="check" /></span>
                              <span className="sw" style={{ background: d.color }}></span>
                              <span className="nm">{d.name}</span>
                              <span className="meta">{d.memberCount} {d.memberCount === 1 ? "person" : "people"}</span>
                            </div>
                          ))
                        )}
                      </div>
                    </>
                  ) : (
                    /* shown only if the org has no departments yet */
                    <div className="dept-empty" style={{ display: "flex" }}>
                      <span className="art"><Icon name="building-2" /></span>
                      <div className="et">No departments yet</div>
                      <div className="es">This organization hasn&apos;t created any departments. An admin needs to set them up before you can route work.</div>
                      <Link href="/departments">
                        <Icon name="arrow-right" style={{ width: 13, height: 13, verticalAlign: -2 }} /> Go to Departments admin
                      </Link>
                    </div>
                  )}
                </div>
              </div>

              {/* STEP 3 — FLOW */}
              <div className={`pane ${step === 3 && !created ? "show" : ""}`} data-pane="3">
                <div className="pane-head">
                  <div className="pane-title">Sketch the flow</div>
                  <div className="pane-desc">Arrange the departments into the order work moves. Toggle each connection between a hand-off
                  and an approval gate, or merge two stages to run them in parallel.</div>
                </div>
                <div className="builder-bar">
                  <div className="legend">
                    <span className="lg"><span className="ln h"></span>Hand-off</span>
                    <span className="lg"><span className="ln g"></span>Approval gate</span>
                  </div>
                  <button className="btn btn-ghost sm reset" onClick={resetFlow}><Icon name="rotate-ccw" />Reset</button>
                </div>
                <div className="builder">
                  {stages.length === 0 ? (
                    <div className="builder-empty">Select departments in the previous step to sketch a flow.</div>
                  ) : (
                    stages.map((stage, i) => {
                      const parallel = stage.length > 1;
                      const cap = parallel ? `Parallel · ${stage.length} teams` : `Stage ${i + 1}`;
                      const last = stages.length - 1;
                      return (
                        <FlowStage key={i}>
                          {i > 0 && (
                            <div className={`bedge ${edges[i - 1].type === "gate" ? "gate" : "handoff"}`}>
                              <button className="etoggle" onClick={() => toggleEdge(i - 1)}>
                                <Icon name={edges[i - 1].type === "gate" ? "shield-check" : "arrow-right"} />
                                {edges[i - 1].type === "gate" ? "Approval gate" : "Hand-off"}
                              </button>
                              <span className="eline"></span>
                            </div>
                          )}
                          <div className="bstage">
                            <div className="bnode">
                              <div className="bbar" style={{ background: swatch(stage[0]) }}></div>
                              <div className="bpad">
                                <div className="bcap">{cap}</div>
                                {stage.map((n) => (
                                  <div className="brow" key={n}>
                                    <span className="sw" style={{ background: swatch(n) }}></span>
                                    <span className="nm">{deptName(n)}</span>
                                  </div>
                                ))}
                              </div>
                            </div>
                            <div className="bctl">
                              <button onClick={() => moveStage(i, -1)} disabled={i === 0} title="Move earlier"><Icon name="chevron-left" /></button>
                              {parallel ? (
                                <button onClick={() => splitStage(i)} title="Split into separate stages"><Icon name="split" /></button>
                              ) : (
                                <button onClick={() => mergeNext(i)} disabled={i === last} title="Run in parallel with next"><Icon name="git-merge" /></button>
                              )}
                              <button onClick={() => moveStage(i, 1)} disabled={i === last} title="Move later"><Icon name="chevron-right" /></button>
                            </div>
                          </div>
                        </FlowStage>
                      );
                    })
                  )}
                </div>
              </div>

              {/* CONFIRMATION */}
              <div className={`confirm ${created ? "show" : ""}`}>
                {created && (
                  <>
                    <span className="art"><Icon name="check" /></span>
                    <div className="ct">{created.name} · <span className="key">{created.key}</span> created</div>
                    <div className="cs">
                      {created.target
                        ? `Target ${new Date(created.target + "T00:00").toLocaleDateString(undefined, { month: "long", day: "numeric", year: "numeric" })}`
                        : "No target date set"}
                    </div>
                    <div className="confirm-flow">{renderDsFlow(created.stages, created.edges)}</div>
                    <div className="confirm-summary">
                      <div><div className="ck">Departments</div><div className="cv">{created.deptCount}</div></div>
                      <div><div className="ck">Stages</div><div className="cv">{created.stages.length}</div></div>
                      <div><div className="ck">Gates</div><div className="cv">{gateCount}</div></div>
                    </div>
                    <div className="foot-r" style={{ justifyContent: "center", margin: 0 }}>
                      <button className="btn btn-secondary" onClick={createAnother}>Create another</button>
                      <button className="btn btn-primary" onClick={openProject}>Open project<Icon name="arrow-right" /></button>
                    </div>
                  </>
                )}
              </div>
            </div>

            {/* footer */}
            {!created && (
              <div className="modal-foot">
                <button
                  className="btn btn-ghost"
                  style={{ visibility: step === 1 ? "hidden" : "visible" }}
                  onClick={() => goToStep(Math.max(1, step - 1))}
                >
                  <Icon name="arrow-left" />Back
                </button>
                <span className="foot-hint">
                  {createProject.isError
                    ? `Couldn't create project — ${errorMessage(createProject.error) || "check your connection and try again."}`
                    : step === 3
                      ? "Sketching the flow is optional — you can refine it later."
                      : ""}
                </span>
                <div className="foot-r">
                  {step < 3 && (
                    <button
                      className="btn btn-primary"
                      disabled={continueDisabled}
                      onClick={() => goToStep(Math.min(3, step + 1))}
                    >
                      Continue<Icon name="arrow-right" />
                    </button>
                  )}
                  {step === 3 && (
                    <button className="btn btn-primary" disabled={createProject.isPending} onClick={handleCreate}>
                      <Icon name="check" />{createProject.isPending ? "Creating…" : "Create project"}
                    </button>
                  )}
                </div>
              </div>
            )}

          </div>
        </div>
      </div>
    </div>
  );
}

// Small fragment wrapper so each stage can emit an optional edge + node pair.
function FlowStage({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
