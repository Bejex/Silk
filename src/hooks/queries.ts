"use client";

import { useQuery } from "@tanstack/react-query";
import { getSupabaseBrowser } from "@/lib/supabase/client";
import { qk } from "@/lib/keys";

/* ------------------------------------------------------------------ *
 * Read hooks. View-models are assembled in JS from simple selects so
 * the screens get exactly the shapes the prototype render() functions
 * expected. All reads are RLS-scoped to the caller's org automatically.
 * ------------------------------------------------------------------ */

export function useMe() {
  return useQuery({
    queryKey: ["me"],
    queryFn: async () => {
      const sb = getSupabaseBrowser();
      const { data: auth } = await sb.auth.getUser();
      if (!auth.user) return null;
      const { data: profile } = await sb
        .from("profile")
        .select("*")
        .eq("user_id", auth.user.id)
        .maybeSingle();
      if (!profile) return null;
      const { data: memberships } = await sb
        .from("department_member")
        .select("department_id, dept_role")
        .eq("profile_id", profile.id);
      return { profile, memberships: memberships ?? [] };
    },
  });
}

export function useOrg() {
  return useQuery({
    queryKey: qk.org,
    queryFn: async () => {
      const sb = getSupabaseBrowser();
      const { data } = await sb.from("organization").select("*").limit(1).maybeSingle();
      return data;
    },
  });
}

export function useProfiles() {
  return useQuery({
    queryKey: qk.profiles,
    queryFn: async () => {
      const sb = getSupabaseBrowser();
      const { data } = await sb.from("profile").select("*").order("full_name");
      return data ?? [];
    },
  });
}

export function useDepartments() {
  return useQuery({
    queryKey: qk.departments,
    queryFn: async () => {
      const sb = getSupabaseBrowser();
      const [{ data: depts }, { data: members }, { data: profiles }] = await Promise.all([
        sb.from("department").select("*").order("name"),
        sb.from("department_member").select("*"),
        sb.from("profile").select("id, full_name, email, avatar_color, org_role"),
      ]);
      const pById = new Map((profiles ?? []).map((p) => [p.id, p]));
      return (depts ?? []).map((d) => {
        const dm = (members ?? []).filter((m) => m.department_id === d.id);
        const memberList = dm.map((m) => ({
          ...m,
          profile: pById.get(m.profile_id) ?? null,
        }));
        const owner = memberList.find((m) => m.dept_role === "owner")?.profile ?? null;
        return { ...d, members: memberList, memberCount: dm.length, owner };
      });
    },
  });
}

export function useProjects() {
  return useQuery({
    queryKey: qk.projects,
    queryFn: async () => {
      const sb = getSupabaseBrowser();
      const [{ data: projects }, { data: stats }, { data: pds }, { data: depts }, { data: gates }] =
        await Promise.all([
          sb.from("project").select("*").order("created_at"),
          sb.from("v_project_stats").select("*"),
          sb.from("project_department").select("id, project_id, department_id, status, is_milestone"),
          sb.from("department").select("id, name, color, icon"),
          sb
            .from("handoff")
            .select("id, project_id, title, status, to_department_id, target_task_id, kind")
            .eq("kind", "approval"),
        ]);
      const statById = new Map((stats ?? []).map((s) => [s.project_id, s]));
      const deptById = new Map((depts ?? []).map((d) => [d.id, d]));

      const projectsVM = (projects ?? []).map((p) => {
        const myPds = (pds ?? []).filter((x) => x.project_id === p.id && !x.is_milestone);
        const projectDepts = myPds
          .map((x) => deptById.get(x.department_id ?? ""))
          .filter(Boolean) as { id: string; name: string; color: string; icon: string }[];
        const myGates = (gates ?? []).filter((g) => g.project_id === p.id);
        const pending = myGates.filter((g) => g.status === "pending");
        const bottleneckPd = myPds.find((x) => x.status === "blocked") ?? myPds.find((x) => x.status === "waiting");
        const bottleneckDept = bottleneckPd ? deptById.get(bottleneckPd.department_id ?? "") : null;
        const nextGate = pending[0]
          ? { title: pending[0].title, deptName: deptById.get(pending[0].to_department_id)?.name ?? "" }
          : null;
        return {
          ...p,
          progress: statById.get(p.id)?.progress ?? 0,
          departments: projectDepts,
          bottleneck: bottleneckDept ? { name: bottleneckDept.name } : null,
          pendingGateCount: pending.length,
          nextGate,
        };
      });

      const gateQueue = (gates ?? [])
        .filter((g) => g.status === "pending")
        .map((g) => ({
          id: g.id,
          title: g.title,
          projectId: g.project_id,
          projectKey: (projects ?? []).find((p) => p.id === g.project_id)?.key ?? "",
          deptName: deptById.get(g.to_department_id)?.name ?? "",
        }));
      const atRisk = projectsVM.filter((p) => p.health !== "on_track");

      return { projects: projectsVM, gateQueue, atRisk };
    },
  });
}

export function useProject(key: string) {
  return useQuery({
    queryKey: qk.project(key),
    enabled: !!key,
    queryFn: async () => {
      const sb = getSupabaseBrowser();
      const { data: project } = await sb.from("project").select("*").eq("key", key).maybeSingle();
      if (!project) return null;
      const [{ data: pds }, { data: edges }, { data: wsStats }, { data: depts }] = await Promise.all([
        sb.from("project_department").select("*").eq("project_id", project.id).order("stage_index"),
        sb.from("workstream_edge").select("*").eq("project_id", project.id),
        sb.from("v_workstream_stats").select("*").eq("project_id", project.id),
        sb.from("department").select("id, name, color, icon"),
      ]);
      const deptById = new Map((depts ?? []).map((d) => [d.id, d]));
      const statByPd = new Map((wsStats ?? []).map((s) => [s.pd_id, s]));
      const nodes = (pds ?? []).map((pd) => ({
        ...pd,
        department: pd.department_id ? deptById.get(pd.department_id) ?? null : null,
        progress: statByPd.get(pd.id)?.progress ?? (pd.status === "done" ? 100 : 0),
        open: statByPd.get(pd.id)?.open ?? 0,
      }));
      return { project, nodes, edges: edges ?? [] };
    },
  });
}

export function useWorkstreamTasks(pdId: string) {
  return useQuery({
    queryKey: qk.workstreamTasks(pdId),
    enabled: !!pdId,
    queryFn: async () => {
      const sb = getSupabaseBrowser();
      const { data } = await sb
        .from("task")
        .select("*")
        .eq("project_department_id", pdId)
        .order("position");
      return data ?? [];
    },
  });
}

export function useTask(key: string) {
  return useQuery({
    queryKey: qk.task(key),
    enabled: !!key,
    queryFn: async () => {
      const sb = getSupabaseBrowser();
      const { data: task } = await sb.from("task").select("*").eq("key", key).maybeSingle();
      if (!task) return null;
      const [{ data: checklist }, { data: comments }, { data: activity }, { data: profiles }] =
        await Promise.all([
          sb.from("checklist_item").select("*").eq("task_id", task.id).order("position"),
          sb.from("comment").select("*").eq("task_id", task.id).order("created_at"),
          sb
            .from("activity")
            .select("*")
            .eq("scope", "task")
            .eq("scope_id", task.id)
            .order("created_at", { ascending: false }),
          sb.from("profile").select("id, full_name, email, avatar_color"),
        ]);
      return {
        task,
        checklist: checklist ?? [],
        comments: comments ?? [],
        activity: activity ?? [],
        profiles: profiles ?? [],
      };
    },
  });
}

export function useHandoffs() {
  return useQuery({
    queryKey: ["handoffs", "all"],
    queryFn: async () => {
      const sb = getSupabaseBrowser();
      const [{ data: handoffs }, { data: depts }, { data: projects }, { data: messages }] =
        await Promise.all([
          sb.from("handoff").select("*").order("created_at", { ascending: false }),
          sb.from("department").select("id, name, color, icon"),
          sb.from("project").select("id, key, name"),
          sb.from("handoff_message").select("*").order("created_at"),
        ]);
      const deptById = new Map((depts ?? []).map((d) => [d.id, d]));
      const projById = new Map((projects ?? []).map((p) => [p.id, p]));
      return (handoffs ?? []).map((h) => ({
        ...h,
        fromDept: deptById.get(h.from_department_id) ?? null,
        toDept: deptById.get(h.to_department_id) ?? null,
        project: h.project_id ? projById.get(h.project_id) ?? null : null,
        messages: (messages ?? []).filter((m) => m.handoff_id === h.id),
      }));
    },
  });
}

/* Notifications for the signed-in user (RLS scopes rows to the recipient).
 * Returns rows newest-first with the actor profile attached and a today/earlier
 * group, plus the unread count for the bell + sidebar badges. */
export function useNotifications() {
  return useQuery({
    queryKey: ["notifications"],
    queryFn: async () => {
      const sb = getSupabaseBrowser();
      const { data: rows } = await sb
        .from("notification")
        .select("*")
        .order("created_at", { ascending: false });
      const items = rows ?? [];
      const actorIds = [...new Set(items.map((n) => n.actor_id).filter(Boolean))] as string[];
      const actors = new Map<string, { id: string; full_name: string | null; email: string; avatar_color: string }>();
      if (actorIds.length) {
        const { data: profs } = await sb
          .from("profile")
          .select("id, full_name, email, avatar_color")
          .in("id", actorIds);
        (profs ?? []).forEach((p) => actors.set(p.id, p));
      }
      const startOfToday = new Date();
      startOfToday.setHours(0, 0, 0, 0);
      const list = items.map((n) => ({
        ...n,
        actor: n.actor_id ? actors.get(n.actor_id) ?? null : null,
        group: (new Date(n.created_at) >= startOfToday ? "today" : "earlier") as "today" | "earlier",
      }));
      return { items: list, unreadCount: list.filter((n) => !n.read_at).length };
    },
  });
}

/* My notification preferences (the matrix of per-type/per-channel switches) plus my
 * global pause/snooze setting. RLS scopes both tables to the signed-in profile, so a
 * plain select returns only my rows. Absence of a preference row = channel ON. */
export function useNotificationPrefs() {
  return useQuery({
    queryKey: ["notificationPrefs"],
    queryFn: async () => {
      const sb = getSupabaseBrowser();
      const [{ data: prefs }, { data: setting }] = await Promise.all([
        sb.from("notification_preference").select("type, channel, enabled"),
        sb.from("notification_setting").select("*").maybeSingle(),
      ]);
      return { prefs: prefs ?? [], setting: setting ?? null };
    },
  });
}

/* Live ⌘K search across projects / tasks / departments / people / hand-offs via the
 * search_everything RPC (SECURITY INVOKER, so results are RLS-scoped to the caller).
 * Disabled for empty queries; callers debounce the input. */
export function useGlobalSearch(query: string) {
  const q = query.trim();
  return useQuery({
    queryKey: ["search", q],
    enabled: q.length >= 1,
    staleTime: 30_000,
    queryFn: async () => {
      const sb = getSupabaseBrowser();
      const { data } = await sb.rpc("search_everything", { p_q: q });
      return data ?? [];
    },
  });
}

/* Tasks the signed-in user can see (RLS limits to their readable workstreams), shaped
 * for the hand-off composer's linked-task picker: mono key + title + project name. */
export function useComposerTasks() {
  return useQuery({
    queryKey: ["composerTasks"],
    queryFn: async () => {
      const sb = getSupabaseBrowser();
      const [{ data: tasks }, { data: projects }] = await Promise.all([
        sb.from("task").select("id, key, title, project_id").order("key"),
        sb.from("project").select("id, name"),
      ]);
      const nameById = new Map((projects ?? []).map((p) => [p.id, p.name]));
      return (tasks ?? []).map((t) => ({
        id: t.id,
        key: t.key,
        title: t.title,
        project_id: t.project_id,
        project: nameById.get(t.project_id) ?? "",
      }));
    },
  });
}
