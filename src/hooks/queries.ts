"use client";

import { useQuery } from "@tanstack/react-query";
import { getSupabaseBrowser } from "@/lib/supabase/client";
import { qk } from "@/lib/keys";
import type { FileProfileLite, FileVM, FileVersionVM } from "@/lib/files";
import type { Tables } from "@/lib/database.types";
import type { CalEvent } from "@/lib/calendar";
import { parseDateOnly } from "@/lib/calendar";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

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
        sb.from("profile").select("id, full_name, email, avatar_color, org_role, phone"),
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
      const [{ data: pds }, { data: edges }, { data: wsStats }, { data: depts }, { data: projStats }] =
        await Promise.all([
          sb.from("project_department").select("*").eq("project_id", project.id).order("stage_index"),
          sb.from("workstream_edge").select("*").eq("project_id", project.id),
          sb.from("v_workstream_stats").select("*").eq("project_id", project.id),
          sb.from("department").select("id, name, color, icon"),
          sb.from("v_project_stats").select("*").eq("project_id", project.id),
        ]);
      const deptById = new Map((depts ?? []).map((d) => [d.id, d]));
      const statByPd = new Map((wsStats ?? []).map((s) => [s.pd_id, s]));
      const nodes = (pds ?? []).map((pd) => ({
        ...pd,
        department: pd.department_id ? deptById.get(pd.department_id) ?? null : null,
        progress: statByPd.get(pd.id)?.progress ?? (pd.status === "done" ? 100 : 0),
        open: statByPd.get(pd.id)?.open ?? 0,
      }));
      return {
        project: { ...project, progress: projStats?.[0]?.progress ?? 0 },
        nodes,
        edges: edges ?? [],
      };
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

/* All tasks in a project, plus per-task checklist progress and the project's
 * hand-offs — everything the Timeline (Gantt) needs in one query. Tasks carry
 * start_date/due_date (the bar span), status/locked (the colour), assignee, and
 * parent_task_id (sub-task nesting); checklistByTask drives the % fill; handoffs
 * with a source+target task become the connector edges. */
export function useProjectTasks(projectId: string) {
  return useQuery({
    queryKey: qk.projectTasks(projectId),
    enabled: !!projectId,
    queryFn: async () => {
      const sb = getSupabaseBrowser();
      const { data: tasks } = await sb
        .from("task")
        .select(
          "id, key, title, status, priority, locked, assignee_id, parent_task_id, project_department_id, start_date, due_date, created_at, position",
        )
        .eq("project_id", projectId)
        .order("position");
      const taskRows = tasks ?? [];
      const ids = taskRows.map((t) => t.id);

      const [checklistRes, handoffRes] = await Promise.all([
        ids.length
          ? sb.from("checklist_item").select("task_id, done").in("task_id", ids)
          : Promise.resolve({ data: [] as { task_id: string; done: boolean }[] }),
        sb
          .from("handoff")
          .select("id, title, status, kind, source_task_id, target_task_id, from_department_id, to_department_id")
          .eq("project_id", projectId),
      ]);

      const checklistByTask: Record<string, { done: number; total: number }> = {};
      (checklistRes.data ?? []).forEach((c) => {
        const e = (checklistByTask[c.task_id] ??= { done: 0, total: 0 });
        e.total++;
        if (c.done) e.done++;
      });

      return { tasks: taskRows, checklistByTask, handoffs: handoffRes.data ?? [] };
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

/* ------------------------------------------------------------------ *
 * Chat — conversations, messages, channel resolution. All reads are
 * RLS-scoped (can_read_conversation / is_conversation_member). View-models
 * are assembled in JS so the conversation pane gets the shapes it renders.
 * N+1 client queries are accepted here for readability.
 * ------------------------------------------------------------------ */

type ProfileLite = {
  id: string;
  full_name: string | null;
  email: string;
  avatar_color: string;
};

/* My readable conversations, newest activity first. Each row is enriched with
 * its latest non-deleted message (body + author + time), my unread count, and
 * the member profiles (used for DM/group avatars + derived titles). Also exposes
 * a derived totalUnread for the sidebar badge. */
export function useConversations() {
  return useQuery({
    queryKey: qk.conversations,
    queryFn: async () => {
      const sb = getSupabaseBrowser();
      const myId = ((await sb.rpc("current_profile_id")).data as string | null) ?? null;

      const { data: convos } = await sb
        .from("conversation")
        .select("*")
        .order("updated_at", { ascending: false });
      const conversations = convos ?? [];
      if (conversations.length === 0) return { conversations: [], totalUnread: 0 };

      const convIds = conversations.map((c) => c.id);
      const [{ data: members }, { data: unread }, { data: profiles }] = await Promise.all([
        sb.from("conversation_member").select("conversation_id, profile_id").in("conversation_id", convIds),
        sb.from("v_conversation_unread").select("conversation_id, profile_id, unread_count"),
        sb.from("profile").select("id, full_name, email, avatar_color"),
      ]);
      const pById = new Map((profiles ?? []).map((p) => [p.id, p as ProfileLite]));
      const unreadByConv = new Map(
        (unread ?? [])
          .filter((u) => u.profile_id === myId)
          .map((u) => [u.conversation_id, u.unread_count ?? 0]),
      );

      // latest non-deleted message per conversation (one small query each — N+1 is fine here)
      const lastMessages = await Promise.all(
        conversations.map(async (c) => {
          const { data } = await sb
            .from("message")
            .select("body, author_id, created_at")
            .eq("conversation_id", c.id)
            .is("deleted_at", null)
            .order("created_at", { ascending: false })
            .limit(1)
            .maybeSingle();
          return { convId: c.id, msg: data };
        }),
      );
      const lastByConv = new Map(lastMessages.map((x) => [x.convId, x.msg]));

      const enriched = conversations.map((c) => {
        const memberProfiles = (members ?? [])
          .filter((m) => m.conversation_id === c.id)
          .map((m) => pById.get(m.profile_id) ?? null)
          .filter(Boolean) as ProfileLite[];
        const lm = lastByConv.get(c.id);
        const lastMessage = lm
          ? { body: lm.body, created_at: lm.created_at, author: lm.author_id ? pById.get(lm.author_id) ?? null : null }
          : null;
        return {
          ...c,
          lastMessage,
          unreadCount: unreadByConv.get(c.id) ?? 0,
          memberProfiles,
        };
      });

      const totalUnread = enriched.reduce((sum, c) => sum + c.unreadCount, 0);
      return { conversations: enriched, totalUnread, myId };
    },
  });
}

/* Just the sidebar badge total — the unread sum across my conversations, without the
 * per-conversation last-message N+1 that useConversations does. Reads only my rows from
 * v_conversation_unread. Returns the same { totalUnread } shape the sidebar consumes. */
export function useConversationsUnread() {
  return useQuery({
    queryKey: [...qk.conversations, "unread"],
    queryFn: async () => {
      const sb = getSupabaseBrowser();
      const myId = ((await sb.rpc("current_profile_id")).data as string | null) ?? null;
      if (!myId) return { totalUnread: 0 };
      const { data: unread } = await sb
        .from("v_conversation_unread")
        .select("profile_id, unread_count")
        .eq("profile_id", myId);
      const totalUnread = (unread ?? []).reduce((sum, u) => sum + (u.unread_count ?? 0), 0);
      return { totalUnread };
    },
  });
}

/* A single conversation row plus its members (each with its profile resolved). */
export function useConversation(id: string) {
  return useQuery({
    queryKey: qk.conversation(id),
    enabled: !!id,
    queryFn: async () => {
      const sb = getSupabaseBrowser();
      const myId = ((await sb.rpc("current_profile_id")).data as string | null) ?? null;
      const { data: conversation } = await sb.from("conversation").select("*").eq("id", id).maybeSingle();
      if (!conversation) return null;
      const [{ data: rawMembers }, { data: profiles }] = await Promise.all([
        sb.from("conversation_member").select("*").eq("conversation_id", id),
        sb.from("profile").select("id, full_name, email, avatar_color"),
      ]);
      const pById = new Map((profiles ?? []).map((p) => [p.id, p as ProfileLite]));
      const members = (rawMembers ?? []).map((m) => ({ ...m, profile: pById.get(m.profile_id) ?? null }));
      return { conversation, members, myId };
    },
  });
}

/* Messages for a conversation, oldest-first, each with its author profile and a
 * reply-to snippet (author name + body) resolved when reply_to_id is set. Deleted
 * messages keep deleted_at so the pane can render the muted 'Message deleted' line. */
export function useMessages(conversationId: string) {
  return useQuery({
    queryKey: qk.messages(conversationId),
    enabled: !!conversationId,
    queryFn: async () => {
      const sb = getSupabaseBrowser();
      const [{ data: rows }, { data: profiles }] = await Promise.all([
        sb
          .from("message")
          .select("*")
          .eq("conversation_id", conversationId)
          .order("created_at", { ascending: true }),
        sb.from("profile").select("id, full_name, email, avatar_color"),
      ]);
      const messages = rows ?? [];
      const pById = new Map((profiles ?? []).map((p) => [p.id, p as ProfileLite]));
      const byId = new Map(messages.map((m) => [m.id, m]));
      return messages.map((m) => {
        const parent = m.reply_to_id ? byId.get(m.reply_to_id) ?? null : null;
        const replyTo = parent
          ? {
              body: parent.deleted_at ? "Message deleted" : parent.body,
              author: parent.author_id ? pById.get(parent.author_id) ?? null : null,
            }
          : null;
        return { ...m, author: m.author_id ? pById.get(m.author_id) ?? null : null, replyTo };
      });
    },
  });
}

/* Resolve the single channel conversation for a project, so a page can hand the
 * conversation to ConversationPane. Returns null if no channel exists yet. */
export function useProjectChannel(projectId: string) {
  return useQuery({
    queryKey: qk.projectChannel(projectId),
    enabled: !!projectId,
    queryFn: async () => {
      const sb = getSupabaseBrowser();
      const { data } = await sb
        .from("conversation")
        .select("*")
        .eq("project_id", projectId)
        .eq("kind", "channel_project")
        .maybeSingle();
      return data ?? null;
    },
  });
}

/* Resolve the single channel conversation for a department. */
export function useDepartmentChannel(departmentId: string) {
  return useQuery({
    queryKey: qk.departmentChannel(departmentId),
    enabled: !!departmentId,
    queryFn: async () => {
      const sb = getSupabaseBrowser();
      const { data } = await sb
        .from("conversation")
        .select("*")
        .eq("department_id", departmentId)
        .eq("kind", "channel_department")
        .maybeSingle();
      return data ?? null;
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

/* ------------------------------------------------------------------ *
 * Files — project library + task attachments. RLS (can_read_file) scopes
 * which file rows are visible. Each file is enriched in JS with its current
 * version (size/mime/version_no + uploader profile) and a version count, so
 * both the Files tab and the Attachments section get the shape they render.
 * ------------------------------------------------------------------ */

type FileRow = {
  id: string;
  org_id: string;
  parent_type: string;
  parent_id: string;
  project_id: string | null;
  name: string;
  current_version_id: string | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
};

type VersionRow = {
  id: string;
  file_id: string;
  version_no: number;
  storage_path: string;
  size_bytes: number | null;
  mime_type: string | null;
  created_at: string;
  uploaded_by: string | null;
};

// Fetch every version for the given files + the profiles needed, then fold each
// file into a FileVM (current version, version count, uploader of the current version).
async function enrichFiles(files: FileRow[]): Promise<FileVM[]> {
  if (files.length === 0) return [];
  const sb = getSupabaseBrowser();
  const fileIds = files.map((f) => f.id);
  const { data: versions } = await sb
    .from("file_version")
    .select("id, file_id, version_no, storage_path, size_bytes, mime_type, created_at, uploaded_by")
    .in("file_id", fileIds);
  const allVersions = (versions ?? []) as VersionRow[];

  const personIds = new Set<string>();
  allVersions.forEach((v) => v.uploaded_by && personIds.add(v.uploaded_by));
  files.forEach((f) => f.created_by && personIds.add(f.created_by));

  const peopleById = new Map<string, FileProfileLite>();
  if (personIds.size) {
    const { data: profiles } = await sb
      .from("profile")
      .select("id, full_name, email, avatar_color")
      .in("id", [...personIds]);
    (profiles ?? []).forEach((p) => peopleById.set(p.id, p as FileProfileLite));
  }

  const versionsByFile = new Map<string, VersionRow[]>();
  allVersions.forEach((v) => {
    versionsByFile.set(v.file_id, [...(versionsByFile.get(v.file_id) ?? []), v]);
  });

  return files.map((f) => {
    const fileVersions = versionsByFile.get(f.id) ?? [];
    const currentRow =
      fileVersions.find((v) => v.id === f.current_version_id) ??
      [...fileVersions].sort((a, b) => b.version_no - a.version_no)[0] ??
      null;
    const currentVersion: FileVersionVM | null = currentRow
      ? { ...currentRow, uploader: currentRow.uploaded_by ? peopleById.get(currentRow.uploaded_by) ?? null : null }
      : null;
    return {
      ...f,
      currentVersion,
      versionCount: fileVersions.length,
      uploader: currentVersion?.uploader ?? (f.created_by ? peopleById.get(f.created_by) ?? null : null),
    };
  });
}

// The project library: every file denormalized onto this project (both project-parent
// files and task files), newest-modified first.
export function useProjectFiles(projectId: string) {
  return useQuery({
    queryKey: qk.files("project-library", projectId),
    enabled: !!projectId,
    queryFn: async () => {
      const sb = getSupabaseBrowser();
      const { data } = await sb
        .from("file")
        .select("*")
        .eq("project_id", projectId)
        .order("updated_at", { ascending: false });
      return enrichFiles((data ?? []) as FileRow[]);
    },
  });
}

// Files attached to a single parent (parentType='task' for task attachments),
// newest-modified first.
export function useFiles(parentType: string, parentId: string) {
  return useQuery({
    queryKey: qk.files(parentType, parentId),
    enabled: !!parentType && !!parentId,
    queryFn: async () => {
      const sb = getSupabaseBrowser();
      const { data } = await sb
        .from("file")
        .select("*")
        .eq("parent_type", parentType)
        .eq("parent_id", parentId)
        .order("updated_at", { ascending: false });
      return enrichFiles((data ?? []) as FileRow[]);
    },
  });
}

/* ------------------------------------------------------------------ *
 * Meetings — huddles + scheduled meetings and their participants. All
 * reads are RLS-scoped (can_access_meeting), so a plain select returns
 * only meetings the caller hosts, is invited to, or can otherwise see.
 * Participant rows are enriched with the resolved profile, and the
 * caller's own (invite_status, role) is derived for the UI.
 * ------------------------------------------------------------------ */

type MeetingRow = Tables<"meeting">;
type MeetingParticipantRow = Tables<"meeting_participant">;
type MeetingParticipantVM = MeetingParticipantRow & { profile: ProfileLite | null };

// Fetch every participant for the given meetings + the profiles they reference,
// returning a map meetingId -> participant view-models (profile resolved).
async function loadParticipants(meetingIds: string[]): Promise<Map<string, MeetingParticipantVM[]>> {
  const byMeeting = new Map<string, MeetingParticipantVM[]>();
  if (meetingIds.length === 0) return byMeeting;
  const sb = getSupabaseBrowser();
  const { data: parts } = await sb
    .from("meeting_participant")
    .select("*")
    .in("meeting_id", meetingIds);
  const rows = (parts ?? []) as MeetingParticipantRow[];
  const profileIds = [...new Set(rows.map((p) => p.profile_id))];
  const pById = new Map<string, ProfileLite>();
  if (profileIds.length) {
    const { data: profiles } = await sb
      .from("profile")
      .select("id, full_name, email, avatar_color")
      .in("id", profileIds);
    (profiles ?? []).forEach((p) => pById.set(p.id, p as ProfileLite));
  }
  rows.forEach((r) => {
    const vm: MeetingParticipantVM = { ...r, profile: pById.get(r.profile_id) ?? null };
    byMeeting.set(r.meeting_id, [...(byMeeting.get(r.meeting_id) ?? []), vm]);
  });
  return byMeeting;
}

/* The signed-in user's relevant meetings: live now + upcoming scheduled, newest
 * activity first. Each meeting carries its participant rows (profiles resolved) and
 * a derived myInviteStatus / myRole for the caller. RLS already limits the rows. */
export function useMeetings() {
  return useQuery({
    queryKey: qk.meetings,
    queryFn: async () => {
      const sb = getSupabaseBrowser();
      const myId = ((await sb.rpc("current_profile_id")).data as string | null) ?? null;
      const { data: rows } = await sb
        .from("meeting")
        .select("*")
        .in("status", ["live", "scheduled"])
        .order("status", { ascending: true }) // 'live' < 'scheduled' alphabetically — live first
        .order("scheduled_start", { ascending: true, nullsFirst: false });
      const meetings = (rows ?? []) as MeetingRow[];
      const partsByMeeting = await loadParticipants(meetings.map((m) => m.id));

      return meetings.map((m) => {
        const participants = partsByMeeting.get(m.id) ?? [];
        const mine = myId ? participants.find((p) => p.profile_id === myId) ?? null : null;
        return {
          ...m,
          participants,
          myInviteStatus: mine?.invite_status ?? null,
          myRole: mine?.role ?? null,
        };
      });
    },
  });
}

/* One meeting + its participants (profiles resolved), split into admitted / waiting /
 * invited buckets for the room + lobby UI, plus the caller's own status/role. */
export function useMeeting(id: string) {
  return useQuery({
    queryKey: qk.meeting(id),
    enabled: !!id,
    queryFn: async () => {
      const sb = getSupabaseBrowser();
      const myId = ((await sb.rpc("current_profile_id")).data as string | null) ?? null;
      const { data: meeting } = await sb.from("meeting").select("*").eq("id", id).maybeSingle();
      if (!meeting) return null;
      const partsByMeeting = await loadParticipants([id]);
      const participants = partsByMeeting.get(id) ?? [];
      const mine = myId ? participants.find((p) => p.profile_id === myId) ?? null : null;
      return {
        meeting: meeting as MeetingRow,
        participants,
        admitted: participants.filter((p) => p.invite_status === "admitted"),
        waiting: participants.filter((p) => p.invite_status === "waiting"),
        invited: participants.filter((p) => p.invite_status === "invited" || p.invite_status === "accepted"),
        myId,
        myInviteStatus: mine?.invite_status ?? null,
        myRole: mine?.role ?? null,
      };
    },
  });
}

/* The currently-live huddle linked to a conversation, if any. Drives the in-channel
 * CallBanner ("Join huddle"). Returns null when no live huddle exists. */
export function useLiveMeetingForConversation(conversationId: string) {
  return useQuery({
    queryKey: qk.liveMeetingForConversation(conversationId),
    enabled: !!conversationId,
    queryFn: async () => {
      const sb = getSupabaseBrowser();
      const { data } = await sb
        .from("meeting")
        .select("*")
        .eq("conversation_id", conversationId)
        .eq("status", "live")
        .order("started_at", { ascending: false, nullsFirst: false })
        .limit(1)
        .maybeSingle();
      return (data as MeetingRow | null) ?? null;
    },
  });
}

/* ------------------------------------------------------------------ *
 * Calendar. Merges three already-modelled sources into one CalEvent[]:
 *   * meetings   — my scheduled/live meetings (public.meeting)
 *   * deadlines  — my tasks' due dates (task.due_date), all-day markers
 *   * focus/rem. — my public.calendar_event rows (focus blocks + reminders)
 * Everything is RLS-scoped to me automatically. The views slice by date.
 * ------------------------------------------------------------------ */
type CalendarEventRow = Tables<"calendar_event">;

export function useCalendar() {
  return useQuery({
    queryKey: qk.calendar,
    queryFn: async (): Promise<{ events: CalEvent[] }> => {
      const sb = getSupabaseBrowser();
      const myId = ((await sb.rpc("current_profile_id")).data as string | null) ?? null;
      if (!myId) return { events: [] };

      const [{ data: meetingRows }, { data: ceRows }, { data: taskRows }] = await Promise.all([
        // meetings I'm a participant of, that have a time
        sb
          .from("meeting")
          .select("*, meeting_participant!inner(profile_id)")
          .eq("meeting_participant.profile_id", myId)
          .in("status", ["scheduled", "live"])
          .not("scheduled_start", "is", null),
        // my calendar_event rows (focus blocks + reminders)
        sb.from("calendar_event").select("*").order("starts_at", { ascending: true }),
        // my tasks with a due date (deadlines) — not done
        sb
          .from("task")
          .select("id, key, title, status, priority, due_date, project_id")
          .eq("assignee_id", myId)
          .not("due_date", "is", null)
          .neq("status", "done"),
      ]);

      // Resolve project names for deadline tooltips.
      const projIds = [...new Set((taskRows ?? []).map((t) => t.project_id))];
      const { data: projects } = projIds.length
        ? await sb.from("project").select("id, name").in("id", projIds)
        : { data: [] as { id: string; name: string }[] };
      const projName = new Map((projects ?? []).map((p) => [p.id, p.name]));

      const events: CalEvent[] = [];

      for (const m of (meetingRows ?? []) as MeetingRow[]) {
        if (!m.scheduled_start) continue;
        events.push({
          id: `m-${m.id}`,
          kind: "meeting",
          title: m.title || "Meeting",
          start: new Date(m.scheduled_start),
          end: m.scheduled_end ? new Date(m.scheduled_end) : null,
          allDay: false,
          meetingId: m.id,
          status: m.status,
        });
      }

      for (const ce of (ceRows ?? []) as CalendarEventRow[]) {
        events.push({
          id: `c-${ce.id}`,
          kind: ce.kind === "reminder" ? "reminder" : "focus",
          title: ce.title,
          start: new Date(ce.starts_at),
          end: ce.ends_at ? new Date(ce.ends_at) : null,
          allDay: false,
          calendarEventId: ce.id,
          taskId: ce.task_id ?? undefined,
          reminderOffsets: ce.reminder_offsets ?? [],
        });
      }

      for (const t of taskRows ?? []) {
        if (!t.due_date) continue;
        events.push({
          id: `d-${t.id}`,
          kind: "deadline",
          title: t.title,
          start: parseDateOnly(t.due_date),
          end: null,
          allDay: true,
          taskId: t.id,
          taskKey: t.key,
          status: t.status,
          priority: t.priority,
          projectName: projName.get(t.project_id) ?? null,
        });
      }

      return { events };
    },
  });
}

/* My open tasks for the schedule-tasks tray (drag onto the grid → focus block). Reuses the
 * My Work selection (tasks I'm the assignee of), excluding done, enriched with project/dept. */
export function useSchedulableTasks() {
  return useQuery({
    queryKey: qk.schedulableTasks,
    queryFn: async () => {
      const sb = getSupabaseBrowser();
      const myId = ((await sb.rpc("current_profile_id")).data as string | null) ?? null;
      if (!myId) return [] as SchedulableTask[];
      const { data: rows } = await sb
        .from("task")
        .select("id, key, title, status, priority, due_date, start_date, project_id, project_department_id")
        .eq("assignee_id", myId)
        .neq("status", "done")
        .order("due_date", { ascending: true, nullsFirst: false });
      const tasks = rows ?? [];
      const projIds = [...new Set(tasks.map((t) => t.project_id))];
      const pdIds = [...new Set(tasks.map((t) => t.project_department_id))];
      const [{ data: projects }, { data: pds }, { data: depts }] = await Promise.all([
        projIds.length
          ? sb.from("project").select("id, key, name").in("id", projIds)
          : Promise.resolve({ data: [] as ProjectLite[] }),
        pdIds.length
          ? sb.from("project_department").select("id, department_id").in("id", pdIds)
          : Promise.resolve({ data: [] as { id: string; department_id: string | null }[] }),
        sb.from("department").select("id, name, color"),
      ]);
      const projById = new Map((projects ?? []).map((p) => [p.id, p as ProjectLite]));
      const deptByPd = new Map((pds ?? []).map((pd) => [pd.id, pd.department_id]));
      const deptById = new Map((depts ?? []).map((d) => [d.id, d as DeptLite]));
      return tasks.map((t): SchedulableTask => {
        const deptId = deptByPd.get(t.project_department_id) ?? null;
        return {
          id: t.id,
          key: t.key,
          title: t.title,
          status: t.status,
          priority: t.priority,
          due_date: t.due_date,
          project: projById.get(t.project_id) ?? null,
          department: deptId ? deptById.get(deptId) ?? null : null,
        };
      });
    },
  });
}

export type SchedulableTask = {
  id: string;
  key: string;
  title: string;
  status: string;
  priority: string;
  due_date: string | null;
  project: ProjectLite | null;
  department: DeptLite | null;
};

/* Busy/free intervals for the availability overlay. Calls the SECURITY DEFINER
 * busy_intervals() RPC, which returns time ranges only (no titles) for org teammates. */
export function useBusyIntervals(profileIds: string[], from: Date, to: Date) {
  return useQuery({
    queryKey: qk.calendarBusy(profileIds),
    enabled: profileIds.length > 0,
    queryFn: async () => {
      const sb = getSupabaseBrowser();
      const { data, error } = await sb.rpc("busy_intervals", {
        p_profile_ids: profileIds,
        p_from: from.toISOString(),
        p_to: to.toISOString(),
      });
      if (error) throw error;
      return ((data ?? []) as { profile_id: string; starts_at: string; ends_at: string }[]).map(
        (r) => ({ profileId: r.profile_id, start: new Date(r.starts_at), end: new Date(r.ends_at) }),
      );
    },
  });
}

/* ------------------------------------------------------------------ *
 * Project activity feed, My Work, and Department tasks. All reads are
 * RLS-scoped (the caller only sees rows in their readable workstreams);
 * view-models are assembled in JS so the screens render directly.
 * ------------------------------------------------------------------ */

type ActivityRow = Tables<"activity">;

/* Every activity row scoped to this project — across its tasks, hand-offs, and
 * workstreams (project_department). scope_id is polymorphic (no FK), so we first
 * collect the project's task / handoff / project_department ids, then select
 * activity where scope_id IN (those). Each row is enriched with the actor profile,
 * resolved names for payload.to / payload.from (profile ids on (re)assignment), and
 * the task key/title for task-scoped rows, so the UI can render
 * "X reassigned TOOLX-12 to Y". Newest-first. */
export function useProjectActivity(projectId: string) {
  return useQuery({
    queryKey: qk.projectActivity(projectId),
    enabled: !!projectId,
    queryFn: async () => {
      const sb = getSupabaseBrowser();
      const [{ data: tasks }, { data: handoffs }, { data: pds }, { data: depts }] = await Promise.all([
        sb.from("task").select("id, key, title, project_department_id").eq("project_id", projectId),
        sb.from("handoff").select("id").eq("project_id", projectId),
        sb.from("project_department").select("id, department_id").eq("project_id", projectId),
        sb.from("department").select("id, name"),
      ]);
      const taskById = new Map((tasks ?? []).map((t) => [t.id, t]));
      const deptNameById = new Map((depts ?? []).map((d) => [d.id, d.name]));
      // task → its workstream department name, so the Activity "workstream" filter can apply.
      const deptNameByPd = new Map(
        (pds ?? []).map((pd) => [pd.id, pd.department_id ? deptNameById.get(pd.department_id) ?? null : null]),
      );
      const scopeIds = [
        ...(tasks ?? []).map((t) => t.id),
        ...(handoffs ?? []).map((h) => h.id),
        ...(pds ?? []).map((p) => p.id),
      ];
      if (scopeIds.length === 0) return [];

      const { data: rows } = await sb
        .from("activity")
        .select("*")
        .in("scope_id", scopeIds)
        .order("created_at", { ascending: false });
      const activity = (rows ?? []) as ActivityRow[];

      // Resolve every profile referenced as actor or as a payload.to/from (profile ids).
      // payload.to/from can also hold status enums or names (not uuids) — only add real
      // uuids so the profile .in() filter doesn't 400 on a non-uuid value.
      const personIds = new Set<string>();
      activity.forEach((a) => {
        if (a.actor_id) personIds.add(a.actor_id);
        const p = (a.payload ?? {}) as { to?: unknown; from?: unknown };
        if (typeof p.to === "string" && UUID_RE.test(p.to)) personIds.add(p.to);
        if (typeof p.from === "string" && UUID_RE.test(p.from)) personIds.add(p.from);
      });
      const pById = new Map<string, ProfileLite>();
      if (personIds.size) {
        const { data: profiles, error: profErr } = await sb
          .from("profile")
          .select("id, full_name, email, avatar_color")
          .in("id", [...personIds]);
        if (profErr) console.error("useProjectActivity profile fetch", profErr);
        (profiles ?? []).forEach((p) => pById.set(p.id, p as ProfileLite));
      }

      return activity.map((a) => {
        const p = (a.payload ?? {}) as { to?: unknown; from?: unknown };
        const task = a.scope === "task" ? taskById.get(a.scope_id) ?? null : null;
        return {
          ...a,
          actor: a.actor_id ? pById.get(a.actor_id) ?? null : null,
          toProfile: typeof p.to === "string" ? pById.get(p.to) ?? null : null,
          fromProfile: typeof p.from === "string" ? pById.get(p.from) ?? null : null,
          task: task ? { key: task.key, title: task.title } : null,
          workstream: task ? deptNameByPd.get(task.project_department_id) ?? null : null,
        };
      });
    },
  });
}

type ProjectLite = { id: string; key: string; name: string };
type DeptLite = { id: string; name: string; color: string };

/* The signed-in user's work: every task assigned to me across all projects (RLS
 * limits to readable workstreams), each enriched with its project {key,name} and
 * its workstream department {name,color}. Split into assigned (not locked) and
 * blocked (locked) buckets, with counts derived from due_date for the header. */
export function useMyWork() {
  return useQuery({
    queryKey: qk.myWork,
    queryFn: async () => {
      const sb = getSupabaseBrowser();
      const myId = ((await sb.rpc("current_profile_id")).data as string | null) ?? null;
      if (!myId) {
        return { assigned: [], blocked: [], counts: { assigned: 0, blocked: 0, dueToday: 0, overdue: 0 } };
      }
      // My work = tasks where I'm the primary assignee, UNIONed with (sub-)tasks where I'm a
      // junction collaborator (task_assignee). RLS already limits both to readable workstreams.
      const [{ data: primaryRows }, { data: collabRows }] = await Promise.all([
        sb
          .from("task")
          .select("*")
          .eq("assignee_id", myId)
          .order("due_date", { ascending: true, nullsFirst: false }),
        sb.from("task_assignee").select("task_id").eq("profile_id", myId),
      ]);
      const primary = (primaryRows ?? []) as Tables<"task">[];
      const primaryIds = new Set(primary.map((t) => t.id));
      const collabIds = [...new Set((collabRows ?? []).map((r) => r.task_id))].filter(
        (id) => !primaryIds.has(id),
      );
      const { data: collabTasks } = collabIds.length
        ? await sb
            .from("task")
            .select("*")
            .in("id", collabIds)
            .order("due_date", { ascending: true, nullsFirst: false })
        : { data: [] as Tables<"task">[] };
      const tasks = [...primary, ...((collabTasks ?? []) as Tables<"task">[])];

      const projectIds = [...new Set(tasks.map((t) => t.project_id))];
      const pdIds = [...new Set(tasks.map((t) => t.project_department_id))];
      const [{ data: projects }, { data: pds }, { data: depts }] = await Promise.all([
        projectIds.length
          ? sb.from("project").select("id, key, name").in("id", projectIds)
          : Promise.resolve({ data: [] as ProjectLite[] }),
        pdIds.length
          ? sb.from("project_department").select("id, department_id").in("id", pdIds)
          : Promise.resolve({ data: [] as { id: string; department_id: string | null }[] }),
        sb.from("department").select("id, name, color"),
      ]);
      const projById = new Map((projects ?? []).map((p) => [p.id, p as ProjectLite]));
      const deptByPd = new Map((pds ?? []).map((pd) => [pd.id, pd.department_id]));
      const deptById = new Map((depts ?? []).map((d) => [d.id, d as DeptLite]));

      const enriched = tasks.map((t) => {
        const deptId = deptByPd.get(t.project_department_id) ?? null;
        return {
          ...t,
          project: projById.get(t.project_id) ?? null,
          department: deptId ? deptById.get(deptId) ?? null : null,
        };
      });

      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const assigned = enriched.filter((t) => !t.locked);
      const blocked = enriched.filter((t) => t.locked);
      let dueToday = 0;
      let overdue = 0;
      enriched.forEach((t) => {
        if (!t.due_date || t.status === "done") return;
        const due = new Date(t.due_date);
        due.setHours(0, 0, 0, 0);
        if (due.getTime() === today.getTime()) dueToday += 1;
        else if (due.getTime() < today.getTime()) overdue += 1;
      });

      return {
        assigned,
        blocked,
        counts: { assigned: assigned.length, blocked: blocked.length, dueToday, overdue },
      };
    },
  });
}

/* All tasks owned by a department across projects, for the Department dashboard.
 * We resolve the department's project_department ids, then select tasks in those
 * workstreams, each enriched with project {key,name}, workstream/department
 * {name,color}, and the assignee profile. Also returns a per-assignee count of
 * active (status != 'done') tasks for the Team workload bars. */
export function useDeptTasks(deptId: string) {
  return useQuery({
    queryKey: qk.deptTasks(deptId),
    enabled: !!deptId,
    queryFn: async () => {
      const sb = getSupabaseBrowser();
      const { data: pds } = await sb
        .from("project_department")
        .select("id, department_id")
        .eq("department_id", deptId);
      const pdIds = (pds ?? []).map((pd) => pd.id);
      if (pdIds.length === 0) {
        return { tasks: [], workload: {} as Record<string, number> };
      }
      const { data: rows } = await sb
        .from("task")
        .select("*")
        .in("project_department_id", pdIds)
        .order("position");
      const tasks = (rows ?? []) as Tables<"task">[];

      const projectIds = [...new Set(tasks.map((t) => t.project_id))];
      const assigneeIds = [...new Set(tasks.map((t) => t.assignee_id).filter(Boolean))] as string[];
      const [{ data: projects }, { data: dept }, { data: profiles }] = await Promise.all([
        projectIds.length
          ? sb.from("project").select("id, key, name").in("id", projectIds)
          : Promise.resolve({ data: [] as ProjectLite[] }),
        sb.from("department").select("id, name, color").eq("id", deptId).maybeSingle(),
        assigneeIds.length
          ? sb.from("profile").select("id, full_name, email, avatar_color").in("id", assigneeIds)
          : Promise.resolve({ data: [] as ProfileLite[] }),
      ]);
      const projById = new Map((projects ?? []).map((p) => [p.id, p as ProjectLite]));
      const departmentVM = (dept as DeptLite | null) ?? null;
      const pById = new Map((profiles ?? []).map((p) => [p.id, p as ProfileLite]));

      const enriched = tasks.map((t) => ({
        ...t,
        project: projById.get(t.project_id) ?? null,
        department: departmentVM,
        assignee: t.assignee_id ? pById.get(t.assignee_id) ?? null : null,
      }));

      const workload: Record<string, number> = {};
      enriched.forEach((t) => {
        if (t.assignee_id && t.status !== "done") {
          workload[t.assignee_id] = (workload[t.assignee_id] ?? 0) + 1;
        }
      });

      return { tasks: enriched, workload };
    },
  });
}

// Department Manager dashboard data: every task in the dept across all its projects
// (lighter column set than useDeptTasks) plus the project_department rows so quick-add
// can target the right workstream per project. Kept on its own query key so it does not
// collide with useDeptTasks above, which returns a different shape under ["dept",id,"tasks"].
export function useDeptManagerData(deptId: string) {
  return useQuery({
    queryKey: qk.deptManager(deptId),
    enabled: !!deptId,
    queryFn: async () => {
      const sb = getSupabaseBrowser();
      const { data: pds } = await sb
        .from("project_department")
        .select("id, project_id, status")
        .eq("department_id", deptId)
        .eq("is_milestone", false);
      const pdRows = pds ?? [];
      const pdIds = pdRows.map((p) => p.id);
      if (pdIds.length === 0) return { tasks: [], pds: pdRows };
      const { data: tasks } = await sb
        .from("task")
        .select(
          "id, key, title, status, priority, due_date, locked, assignee_id, project_id, project_department_id"
        )
        .in("project_department_id", pdIds)
        .order("created_at", { ascending: false });
      return { tasks: tasks ?? [], pds: pdRows };
    },
  });
}

// All versions of one file, newest version first, each with its uploader profile.
export function useFileVersions(fileId: string) {
  return useQuery({
    queryKey: qk.fileVersions(fileId),
    enabled: !!fileId,
    queryFn: async () => {
      const sb = getSupabaseBrowser();
      const { data } = await sb
        .from("file_version")
        .select("id, file_id, version_no, storage_path, size_bytes, mime_type, created_at, uploaded_by")
        .eq("file_id", fileId)
        .order("version_no", { ascending: false });
      const rows = (data ?? []) as VersionRow[];
      const personIds = [...new Set(rows.map((v) => v.uploaded_by).filter(Boolean))] as string[];
      const peopleById = new Map<string, FileProfileLite>();
      if (personIds.length) {
        const { data: profiles } = await sb
          .from("profile")
          .select("id, full_name, email, avatar_color")
          .in("id", personIds);
        (profiles ?? []).forEach((p) => peopleById.set(p.id, p as FileProfileLite));
      }
      return rows.map(
        (v): FileVersionVM => ({
          ...v,
          uploader: v.uploaded_by ? peopleById.get(v.uploaded_by) ?? null : null,
        }),
      );
    },
  });
}

/* One-level sub-tasks of a parent task, each with its primary-assignee profile.
 * RLS scopes to the readable workstream (same as the parent). */
export function useSubTasks(parentTaskId: string) {
  return useQuery({
    queryKey: qk.subTasks(parentTaskId),
    enabled: !!parentTaskId,
    queryFn: async () => {
      const sb = getSupabaseBrowser();
      const { data: rows } = await sb
        .from("task")
        .select("*")
        .eq("parent_task_id", parentTaskId)
        .order("position");
      const tasks = (rows ?? []) as Tables<"task">[];
      const ids = [...new Set(tasks.map((t) => t.assignee_id).filter(Boolean))] as string[];
      const byId = new Map<string, ProfileLite>();
      if (ids.length) {
        const { data: profiles } = await sb
          .from("profile")
          .select("id, full_name, email, avatar_color")
          .in("id", ids);
        (profiles ?? []).forEach((p) => byId.set(p.id, p as ProfileLite));
      }
      return tasks.map((t) => ({ ...t, assignee: t.assignee_id ? byId.get(t.assignee_id) ?? null : null }));
    },
  });
}

/* The additional (junction) assignees of a task — the collaborators beyond the primary
 * task.assignee_id. Returns their profiles for the avatar stack. */
export function useTaskAssignees(taskId: string) {
  return useQuery({
    queryKey: qk.taskAssignees(taskId),
    enabled: !!taskId,
    queryFn: async () => {
      const sb = getSupabaseBrowser();
      const { data: rows } = await sb.from("task_assignee").select("profile_id").eq("task_id", taskId);
      const ids = (rows ?? []).map((r) => r.profile_id);
      if (ids.length === 0) return [] as ProfileLite[];
      const { data: profiles } = await sb
        .from("profile")
        .select("id, full_name, email, avatar_color")
        .in("id", ids);
      return (profiles ?? []) as ProfileLite[];
    },
  });
}

/* Member → boss redirect requests. RLS returns the rows the caller can see: their own
 * submitted requests, and (for a boss) the pending requests from a department they lead.
 * Enriched with from/to department + project + requester, newest first. */
export function useHandoffRequests() {
  return useQuery({
    queryKey: qk.handoffRequests,
    queryFn: async () => {
      const sb = getSupabaseBrowser();
      const [{ data: requests }, { data: depts }, { data: projects }, { data: profiles }] =
        await Promise.all([
          sb.from("handoff_request").select("*").order("created_at", { ascending: false }),
          sb.from("department").select("id, name, color, icon"),
          sb.from("project").select("id, key, name"),
          sb.from("profile").select("id, full_name, email, avatar_color"),
        ]);
      const deptById = new Map((depts ?? []).map((d) => [d.id, d]));
      const projById = new Map((projects ?? []).map((p) => [p.id, p]));
      const profById = new Map((profiles ?? []).map((p) => [p.id, p]));
      return (requests ?? []).map((r) => ({
        ...r,
        fromDept: deptById.get(r.from_department_id) ?? null,
        toDept: deptById.get(r.to_department_id) ?? null,
        project: r.project_id ? projById.get(r.project_id) ?? null : null,
        requester: r.requested_by ? profById.get(r.requested_by) ?? null : null,
      }));
    },
  });
}
