"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { getSupabaseBrowser } from "@/lib/supabase/client";
import { qk } from "@/lib/keys";
import type { Database, TablesUpdate } from "@/lib/database.types";

type NotifType = Database["public"]["Enums"]["notification_type"];
type NotifChannel = Database["public"]["Enums"]["notification_channel"];

/* ------------------------------------------------------------------ *
 * Write hooks. Each performs the write then invalidates the affected
 * query trees so the UI reflects the persisted state. RLS enforces who
 * may perform each write; the RPCs are transactional + role-gated.
 * ------------------------------------------------------------------ */

async function myProfileId(): Promise<string | null> {
  const sb = getSupabaseBrowser();
  const { data } = await sb.rpc("current_profile_id");
  return (data as string | null) ?? null;
}

// The signed-in profile's org. Used by notification writes that may fire before
// useOrg() has resolved in the UI, so the org is resolved at write time instead.
async function myOrgId(profileId: string): Promise<string | null> {
  const sb = getSupabaseBrowser();
  const { data } = await sb.from("profile").select("org_id").eq("id", profileId).single();
  return data?.org_id ?? null;
}

function useInvalidateTaskTrees() {
  const qc = useQueryClient();
  return () => {
    qc.invalidateQueries({ queryKey: ["task"] });
    qc.invalidateQueries({ queryKey: ["workstream"] });
    qc.invalidateQueries({ queryKey: ["project"] });
    qc.invalidateQueries({ queryKey: ["projects"] });
    qc.invalidateQueries({ queryKey: ["dept"] });
  };
}

export function useReassignTask() {
  const invalidate = useInvalidateTaskTrees();
  return useMutation({
    mutationFn: async (v: { taskId: string; assigneeId: string | null }) => {
      const sb = getSupabaseBrowser();
      // .select() so a row blocked by RLS (0 rows, error:null) surfaces as a real
      // failure instead of a silent no-op that vanishes on the next refresh.
      const { data, error } = await sb
        .from("task")
        .update({ assignee_id: v.assigneeId })
        .eq("id", v.taskId)
        .select("id");
      if (error) throw error;
      if (!data || data.length === 0) {
        throw new Error("Couldn’t update the assignee — you may not have permission, or it no longer exists.");
      }
    },
    onSuccess: invalidate,
  });
}

export function useSetTaskStatus() {
  const invalidate = useInvalidateTaskTrees();
  return useMutation({
    mutationFn: async (v: { taskId: string; status: "todo" | "doing" | "review" | "done"; position?: number }) => {
      const sb = getSupabaseBrowser();
      const patch: TablesUpdate<"task"> = { status: v.status };
      if (v.position != null) patch.position = v.position;
      // .select() so a row blocked by RLS (0 rows, error:null) surfaces as a real
      // failure — otherwise the optimistic move sticks until a refresh reveals it
      // was never saved (the board's onError then reverts + shows a message).
      const { data, error } = await sb.from("task").update(patch).eq("id", v.taskId).select("id");
      if (error) throw error;
      if (!data || data.length === 0) {
        throw new Error("Couldn’t move the task — you may not have permission, or it no longer exists.");
      }
    },
    onSuccess: invalidate,
  });
}

export function useUpdateTask() {
  const invalidate = useInvalidateTaskTrees();
  return useMutation({
    mutationFn: async (v: { taskId: string; patch: TablesUpdate<"task"> }) => {
      const sb = getSupabaseBrowser();
      const { error } = await sb.from("task").update(v.patch).eq("id", v.taskId);
      if (error) throw error;
    },
    onSuccess: invalidate,
  });
}

export function useQuickAddTask() {
  const invalidate = useInvalidateTaskTrees();
  return useMutation({
    mutationFn: async (v: {
      orgId: string;
      projectId: string;
      projectDepartmentId: string;
      title: string;
      status?: "todo" | "doing" | "review" | "done";
      assigneeId?: string | null;
      parentTaskId?: string | null; // set to create a one-level sub-task under a parent
    }) => {
      const sb = getSupabaseBrowser();
      const reporter = await myProfileId();
      const { data, error } = await sb
        .from("task")
        .insert({
          org_id: v.orgId,
          project_id: v.projectId,
          project_department_id: v.projectDepartmentId,
          key: "", // server trigger assigns the real key
          title: v.title,
          status: v.status ?? "todo",
          assignee_id: v.assigneeId ?? null,
          reporter_id: reporter,
          parent_task_id: v.parentTaskId ?? null,
        })
        .select()
        .maybeSingle();
      if (error) throw error;
      return data;
    },
    onSuccess: invalidate,
  });
}

/* Multi-assignee: an additive junction on top of task.assignee_id (the primary). A PM/boss
 * adds same-department collaborators to a (sub-)task; the participation trigger then lets each
 * collaborator see the project. RLS gates the write to workstream bosses. */
export function useAddTaskAssignee() {
  const invalidate = useInvalidateTaskTrees();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (v: { taskId: string; profileId: string; orgId: string }) => {
      const sb = getSupabaseBrowser();
      const { error } = await sb
        .from("task_assignee")
        .insert({ task_id: v.taskId, profile_id: v.profileId, org_id: v.orgId });
      if (error) throw error;
    },
    onSuccess: (_d, v) => {
      invalidate();
      qc.invalidateQueries({ queryKey: qk.taskAssignees(v.taskId) });
      qc.invalidateQueries({ queryKey: qk.myWork });
    },
  });
}

export function useRemoveTaskAssignee() {
  const invalidate = useInvalidateTaskTrees();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (v: { taskId: string; profileId: string }) => {
      const sb = getSupabaseBrowser();
      const { error } = await sb
        .from("task_assignee")
        .delete()
        .eq("task_id", v.taskId)
        .eq("profile_id", v.profileId);
      if (error) throw error;
    },
    onSuccess: (_d, v) => {
      invalidate();
      qc.invalidateQueries({ queryKey: qk.taskAssignees(v.taskId) });
      qc.invalidateQueries({ queryKey: qk.myWork });
    },
  });
}

export function useToggleChecklistItem() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (v: { id: string; done: boolean }) => {
      const sb = getSupabaseBrowser();
      const { error } = await sb.from("checklist_item").update({ done: v.done }).eq("id", v.id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["task"] }),
  });
}

export function useAddChecklistItem() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (v: { orgId: string; taskId: string; body: string; position: number }) => {
      const sb = getSupabaseBrowser();
      const { error } = await sb
        .from("checklist_item")
        .insert({ org_id: v.orgId, task_id: v.taskId, body: v.body, position: v.position });
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["task"] }),
  });
}

export function useAddComment() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (v: { orgId: string; taskId: string; body: string }) => {
      const sb = getSupabaseBrowser();
      const author = await myProfileId();
      const { data, error } = await sb
        .from("comment")
        .insert({ org_id: v.orgId, task_id: v.taskId, body: v.body, author_id: author })
        .select("id")
        .single();
      if (error) throw error;
      return data; // { id } — used to attach a file with parent_id = the new comment
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["task"] }),
  });
}

export function useCreateProject() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (payload: Record<string, unknown>) => {
      const sb = getSupabaseBrowser();
      const { data, error } = await sb.rpc("create_project", { payload: payload as never });
      if (error) throw error;
      return data;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["projects"] }),
  });
}

export function useResolveHandoff() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (v: { handoffId: string; decision: "approve" | "reject" | "changes"; note?: string }) => {
      const sb = getSupabaseBrowser();
      const { data, error } = await sb.rpc("resolve_handoff", {
        p_handoff: v.handoffId,
        p_decision: v.decision,
        p_note: v.note ?? "",
      });
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["handoffs"] });
      qc.invalidateQueries({ queryKey: ["project"] });
      qc.invalidateQueries({ queryKey: ["projects"] });
      qc.invalidateQueries({ queryKey: ["workstream"] });
      qc.invalidateQueries({ queryKey: ["notifications"] });
    },
  });
}

export function useInviteUser() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (v: { email: string; orgRole?: "shareholder" | "admin" | "member"; deptIds?: string[] }) => {
      const sb = getSupabaseBrowser();
      const { data, error } = await sb.rpc("invite_user", {
        p_email: v.email,
        p_org_role: v.orgRole ?? "member",
        p_dept_ids: v.deptIds ?? [],
      });
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["profiles"] });
      qc.invalidateQueries({ queryKey: ["departments"] });
    },
  });
}

export function useCompleteSetup() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      const sb = getSupabaseBrowser();
      const { error } = await sb.rpc("complete_setup");
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["org"] }),
  });
}

export function useCreateDepartment() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (v: { orgId: string; name: string; description?: string; icon: string; color: string }) => {
      const sb = getSupabaseBrowser();
      const { data, error } = await sb
        .from("department")
        .insert({ org_id: v.orgId, name: v.name, description: v.description ?? null, icon: v.icon, color: v.color })
        .select()
        .maybeSingle();
      if (error) throw error;
      return data;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["departments"] }),
  });
}

export function useAddDepartmentMember() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (v: {
      orgId: string;
      departmentId: string;
      profileId: string;
      role?: "owner" | "pm" | "member";
    }) => {
      const sb = getSupabaseBrowser();
      const { error } = await sb.from("department_member").insert({
        org_id: v.orgId,
        department_id: v.departmentId,
        profile_id: v.profileId,
        dept_role: v.role ?? "member",
      });
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["departments"] }),
  });
}

export function useRemoveDepartmentMember() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const sb = getSupabaseBrowser();
      const { error } = await sb.from("department_member").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["departments"] }),
  });
}

// Change a member's role within their department. RLS limits this to dept bosses /
// admins of that department (same boundary as add/remove member).
export function useUpdateDepartmentMemberRole() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (v: { id: string; role: "owner" | "pm" | "member" }) => {
      const sb = getSupabaseBrowser();
      const { error } = await sb.from("department_member").update({ dept_role: v.role }).eq("id", v.id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["departments"] }),
  });
}

// Update a profile's phone. Trimmed; stored as null when empty so the column holds a
// real number or nothing. Refreshes the dept roster, the profiles list, and the
// signed-in user (the "me" query) wherever the number is shown.
export function useUpdateProfilePhone() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (v: { profileId: string; phone: string | null }) => {
      const sb = getSupabaseBrowser();
      const phone = v.phone?.trim() || null;
      const { error } = await sb.from("profile").update({ phone }).eq("id", v.profileId);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["departments"] });
      qc.invalidateQueries({ queryKey: ["profiles"] });
      qc.invalidateQueries({ queryKey: ["me"] });
    },
  });
}

/* ------------------------------------------------------------------ *
 * Organization branding + policies (Roles & access, Logo upload).
 * ------------------------------------------------------------------ */

// Uploads the workspace logo to the `branding` Storage bucket (migration 13),
// then stores the public URL on organization.logo_url. Admin-only via RLS.
export function useUploadOrgLogo() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (v: { orgId: string; file: File }) => {
      const sb = getSupabaseBrowser();
      const ext = v.file.type === "image/svg+xml" ? "svg" : "png";
      const path = `org/${v.orgId}/logo.${ext}`;
      const { error: upErr } = await sb.storage
        .from("branding")
        .upload(path, v.file, { upsert: true, contentType: v.file.type, cacheControl: "3600" });
      if (upErr) throw upErr;
      const { data: pub } = sb.storage.from("branding").getPublicUrl(path);
      const url = `${pub.publicUrl}?v=${Date.now()}`; // cache-bust on replace
      const { error } = await sb.from("organization").update({ logo_url: url }).eq("id", v.orgId);
      if (error) throw error;
      return url;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["org"] }),
  });
}

// Clears organization.logo_url and best-effort removes the stored objects.
export function useRemoveOrgLogo() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (v: { orgId: string }) => {
      const sb = getSupabaseBrowser();
      await sb.storage.from("branding").remove([`org/${v.orgId}/logo.png`, `org/${v.orgId}/logo.svg`]);
      const { error } = await sb.from("organization").update({ logo_url: null }).eq("id", v.orgId);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["org"] }),
  });
}

// Persists the Roles & access org-level policy toggles into organization.settings.policies
// (jsonb). Admin-only via the existing organization RLS. Merges to avoid clobbering
// other settings keys. NOTE: stored as a preference; RLS does not yet read these
// (see docs/design-gaps/roles-policy-enforcement.md).
export function useUpdateOrgPolicies() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (v: { orgId: string; policies: Record<string, boolean> }) => {
      const sb = getSupabaseBrowser();
      const { data: org } = await sb.from("organization").select("settings").eq("id", v.orgId).maybeSingle();
      const current = (org?.settings as Record<string, unknown> | null) ?? {};
      const next = { ...current, policies: v.policies };
      const { error } = await sb.from("organization").update({ settings: next as never }).eq("id", v.orgId);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["org"] }),
  });
}

// Updates the workspace name and/or the default theme preference. The theme lives in
// organization.settings.default_theme (jsonb); we read-merge so other settings keys
// (e.g. policies) survive. Only the provided fields are patched. Admin-only via the
// existing organization RLS.
export function useUpdateOrganization() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (v: { orgId: string; name?: string; defaultTheme?: "light" | "dark" | "system" }) => {
      const sb = getSupabaseBrowser();
      const patch: TablesUpdate<"organization"> = {};
      if (v.name !== undefined) patch.name = v.name;
      if (v.defaultTheme !== undefined) {
        const { data: org } = await sb.from("organization").select("settings").eq("id", v.orgId).maybeSingle();
        const current = (org?.settings as Record<string, unknown> | null) ?? {};
        patch.settings = { ...current, default_theme: v.defaultTheme } as never;
      }
      const { error } = await sb.from("organization").update(patch).eq("id", v.orgId);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["org"] }),
  });
}

/* ------------------------------------------------------------------ *
 * Notifications — recipients mark their own rows read (RLS-scoped).
 * ------------------------------------------------------------------ */

export function useMarkNotificationRead() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const sb = getSupabaseBrowser();
      const { error } = await sb
        .from("notification")
        .update({ read_at: new Date().toISOString() })
        .eq("id", id)
        .is("read_at", null);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["notifications"] }),
  });
}

export function useMarkAllNotificationsRead() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      const sb = getSupabaseBrowser();
      const pid = await myProfileId();
      if (!pid) return;
      const { error } = await sb
        .from("notification")
        .update({ read_at: new Date().toISOString() })
        .eq("recipient_id", pid)
        .is("read_at", null);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["notifications"] }),
  });
}

/* ------------------------------------------------------------------ *
 * Notification preferences (the "Orbit Notification preferences" screen).
 * Each is self-scoped via RLS (profile_id = current_profile_id()).
 * ------------------------------------------------------------------ */

// Upsert a single (type, channel) switch. Absence of a row means ON, so callers may
// also delete a row to "reset to default"; here we always persist the explicit value.
export function useSetNotificationPref() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (v: { orgId?: string; type: NotifType; channel: NotifChannel; enabled: boolean }) => {
      const sb = getSupabaseBrowser();
      const pid = await myProfileId();
      if (!pid) throw new Error("Not authenticated");
      const orgId = v.orgId ?? (await myOrgId(pid));
      if (!orgId) throw new Error("No organization");
      const { error } = await sb
        .from("notification_preference")
        .upsert(
          { org_id: orgId, profile_id: pid, type: v.type, channel: v.channel, enabled: v.enabled },
          { onConflict: "profile_id,type,channel" },
        );
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["notificationPrefs"] }),
  });
}

// Global "pause all" + snooze. snoozeUntil null = a plain (indefinite) pause.
export function useSetNotificationPause() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (v: { orgId?: string; paused: boolean; snoozeUntil: string | null }) => {
      const sb = getSupabaseBrowser();
      const pid = await myProfileId();
      if (!pid) throw new Error("Not authenticated");
      const orgId = v.orgId ?? (await myOrgId(pid));
      if (!orgId) throw new Error("No organization");
      const { error } = await sb
        .from("notification_setting")
        .upsert(
          { profile_id: pid, org_id: orgId, paused: v.paused, snooze_until: v.snoozeUntil },
          { onConflict: "profile_id" },
        );
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["notificationPrefs"] }),
  });
}

/* ------------------------------------------------------------------ *
 * New hand-off request composer. Inserts a pending hand-off (RLS allows
 * dept bosses / admins of the from-department). Routing triggers then
 * notify the target department's bosses. project_id/target_task_id come
 * from the optional linked task.
 * ------------------------------------------------------------------ */
export function useCreateHandoff() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (v: {
      orgId: string;
      fromDepartmentId: string;
      toDepartmentId: string;
      kind: "handoff" | "approval";
      title: string;
      note?: string | null;
      targetTaskId?: string | null;
      projectId?: string | null;
    }) => {
      const sb = getSupabaseBrowser();
      const creator = await myProfileId();
      const { data, error } = await sb
        .from("handoff")
        .insert({
          org_id: v.orgId,
          from_department_id: v.fromDepartmentId,
          to_department_id: v.toDepartmentId,
          kind: v.kind,
          status: "pending",
          title: v.title,
          note: v.note ?? null,
          target_task_id: v.targetTaskId ?? null,
          project_id: v.projectId ?? null,
          created_by: creator,
        })
        .select()
        .maybeSingle();
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["handoffs"] });
      qc.invalidateQueries({ queryKey: ["notifications"] });
      qc.invalidateQueries({ queryKey: ["projects"] });
    },
  });
}

/* ------------------------------------------------------------------ *
 * Member → boss redirect request. A plain Member submits a request to redirect
 * a task / ask for approval from another department; it routes to their OWN
 * department's Owner/PM (RLS: is_dept_member(from)). The boss reviews it via
 * review_handoff_request — approve creates the real cross-dept hand-off.
 * ------------------------------------------------------------------ */
export function useCreateHandoffRequest() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (v: {
      orgId: string;
      fromDepartmentId: string;
      toDepartmentId: string;
      kind: "handoff" | "approval";
      title: string;
      note?: string | null;
      taskId?: string | null;
      projectId?: string | null;
    }) => {
      const sb = getSupabaseBrowser();
      const requester = await myProfileId();
      const { data, error } = await sb
        .from("handoff_request")
        .insert({
          org_id: v.orgId,
          from_department_id: v.fromDepartmentId,
          to_department_id: v.toDepartmentId,
          kind: v.kind,
          title: v.title,
          note: v.note ?? null,
          task_id: v.taskId ?? null,
          project_id: v.projectId ?? null,
          requested_by: requester,
        })
        .select()
        .maybeSingle();
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: qk.handoffRequests });
      qc.invalidateQueries({ queryKey: ["notifications"] });
    },
  });
}

// Boss approves/rejects a redirect request. Approve creates the real hand-off server-side.
export function useReviewHandoffRequest() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (v: { requestId: string; decision: "approve" | "reject"; note?: string | null }) => {
      const sb = getSupabaseBrowser();
      const { data, error } = await sb.rpc("review_handoff_request", {
        p_request: v.requestId,
        p_decision: v.decision,
        p_note: v.note ?? undefined,
      });
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: qk.handoffRequests });
      qc.invalidateQueries({ queryKey: ["handoffs"] });
      qc.invalidateQueries({ queryKey: ["notifications"] });
      qc.invalidateQueries({ queryKey: ["projects"] });
    },
  });
}

/* ------------------------------------------------------------------ *
 * Chat — send / edit / delete messages, mark a conversation read, and
 * start-or-create a DM / group. org_id + author_id are stamped from the
 * current profile; RLS enforces membership on every write.
 * ------------------------------------------------------------------ */

// Insert a message into a conversation. org_id comes from the conversation row
// so we never trust a client-supplied org. Invalidates the thread + the list.
export function useSendMessage() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (v: { conversationId: string; body: string; replyToId?: string | null }) => {
      const sb = getSupabaseBrowser();
      const author = await myProfileId();
      const { data: convo } = await sb
        .from("conversation")
        .select("org_id")
        .eq("id", v.conversationId)
        .maybeSingle();
      if (!convo) throw new Error("Conversation not found");
      const { error } = await sb.from("message").insert({
        org_id: convo.org_id,
        conversation_id: v.conversationId,
        author_id: author,
        body: v.body,
        reply_to_id: v.replyToId ?? null,
      });
      if (error) throw error;
    },
    onSuccess: (_d, v) => {
      qc.invalidateQueries({ queryKey: qk.messages(v.conversationId) });
      qc.invalidateQueries({ queryKey: qk.conversations });
    },
  });
}

// Edit a message body, stamping edited_at. RLS limits this to the author.
export function useEditMessage() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (v: { id: string; conversationId: string; body: string }) => {
      const sb = getSupabaseBrowser();
      const { error } = await sb
        .from("message")
        .update({ body: v.body, edited_at: new Date().toISOString() })
        .eq("id", v.id);
      if (error) throw error;
    },
    onSuccess: (_d, v) => {
      qc.invalidateQueries({ queryKey: qk.messages(v.conversationId) });
      qc.invalidateQueries({ queryKey: qk.conversations });
    },
  });
}

// Soft-delete a message (set deleted_at). The pane renders the muted placeholder.
export function useDeleteMessage() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (v: { id: string; conversationId: string }) => {
      const sb = getSupabaseBrowser();
      const { error } = await sb
        .from("message")
        .update({ deleted_at: new Date().toISOString() })
        .eq("id", v.id);
      if (error) throw error;
    },
    onSuccess: (_d, v) => {
      qc.invalidateQueries({ queryKey: qk.messages(v.conversationId) });
      qc.invalidateQueries({ queryKey: qk.conversations });
    },
  });
}

// Mark a conversation read for the current user by stamping last_read_at = now().
// Channels may not have my member row yet, so we upsert on (conversation_id, profile_id).
export function useMarkConversationRead() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (v: { conversationId: string }) => {
      const sb = getSupabaseBrowser();
      const pid = await myProfileId();
      if (!pid) return;
      const { data: convo } = await sb
        .from("conversation")
        .select("org_id")
        .eq("id", v.conversationId)
        .maybeSingle();
      if (!convo) return;
      const { error } = await sb.from("conversation_member").upsert(
        {
          conversation_id: v.conversationId,
          profile_id: pid,
          org_id: convo.org_id,
          last_read_at: new Date().toISOString(),
        },
        { onConflict: "conversation_id,profile_id" },
      );
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.conversations }),
  });
}

// Start or reuse a DM/group. A 1:1 DM with exactly the other person is returned if it
// already exists; otherwise a new conversation + member rows (me + targets) are created.
// Returns the conversation id.
export function useStartOrCreateDm() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (v: { profileIds: string[]; title?: string }) => {
      const sb = getSupabaseBrowser();
      const myId = await myProfileId();
      if (!myId) throw new Error("Not authenticated");
      const targets = v.profileIds.filter((id) => id !== myId);
      if (targets.length === 0) throw new Error("Pick at least one person");

      // Reuse an existing 1:1 DM with exactly this other person.
      if (targets.length === 1) {
        const { data: myConvs } = await sb
          .from("conversation_member")
          .select("conversation_id, conversation:conversation_id(kind)")
          .eq("profile_id", myId);
        const dmConvIds = (myConvs ?? [])
          .filter((r) => (r.conversation as { kind: string } | null)?.kind === "dm")
          .map((r) => r.conversation_id);
        if (dmConvIds.length) {
          const { data: rows } = await sb
            .from("conversation_member")
            .select("conversation_id, profile_id")
            .in("conversation_id", dmConvIds);
          const byConv = new Map<string, string[]>();
          (rows ?? []).forEach((r) => {
            byConv.set(r.conversation_id, [...(byConv.get(r.conversation_id) ?? []), r.profile_id]);
          });
          for (const [cid, pids] of byConv) {
            const others = pids.filter((p) => p !== myId);
            if (others.length === 1 && others[0] === targets[0]) return cid;
          }
        }
      }

      // Determine org from my profile so the conversation lands in the right org.
      const { data: me } = await sb.from("profile").select("org_id").eq("id", myId).maybeSingle();
      if (!me) throw new Error("Profile not found");
      const kind = targets.length === 1 ? "dm" : "group";

      const { data: convo, error: convErr } = await sb
        .from("conversation")
        .insert({
          org_id: me.org_id,
          kind,
          title: kind === "group" ? v.title ?? null : null,
          created_by: myId,
        })
        .select("id")
        .maybeSingle();
      if (convErr) throw convErr;
      if (!convo) throw new Error("Failed to create conversation");

      const memberRows = [myId, ...targets].map((pid) => ({
        org_id: me.org_id,
        conversation_id: convo.id,
        profile_id: pid,
      }));
      const { error: memErr } = await sb.from("conversation_member").insert(memberRows);
      if (memErr) throw memErr;
      return convo.id;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.conversations }),
  });
}

/* Inline Accept / Decline on a hand-off-request notification. For a handoff-scoped
 * notification the recipient is a target-dept boss, so Accept -> approve and
 * Decline -> reject via resolve_handoff; then the row is marked read. Non-handoff
 * action rows just mark read. */
export function useActOnNotification() {
  const resolve = useResolveHandoff();
  const markRead = useMarkNotificationRead();
  return (n: { id: string; scope: string | null; scope_id: string | null }, act: "accept" | "decline") => {
    if (n.scope === "handoff" && n.scope_id) {
      // Only mark the row read once the gate is actually resolved; if resolve_handoff
      // rejects (lost boss rights, already-decided gate, network), leave it unread so
      // the Accept/Decline affordance stays available instead of silently vanishing.
      resolve.mutate(
        { handoffId: n.scope_id, decision: act === "accept" ? "approve" : "reject" },
        { onSuccess: () => markRead.mutate(n.id) },
      );
      return;
    }
    markRead.mutate(n.id);
  };
}

/* ------------------------------------------------------------------ *
 * Files — record-then-upload. allocate_file_version creates the file (or a
 * new version of an existing file) + the file_version row and returns its
 * storage_path; we then push the bytes to the private 'files' bucket. RLS
 * (can_attach_to / can_read_file) gates who may attach/read. Mirrors the
 * storage style of useUploadOrgLogo.
 * ------------------------------------------------------------------ */

const FILES_BUCKET = "files";

// Upload a file (new file or new version, decided server-side by name match).
// projectId is the denormalized library key; pass it for project/task files so
// the Files tab refreshes. An orphaned file_version (upload fails after allocate)
// is harmless, so we surface the error without rolling the row back.
export function useUploadFileVersion() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (v: {
      parentType: "task" | "project" | "message" | "comment";
      parentId: string;
      projectId?: string | null;
      file: File;
    }) => {
      const sb = getSupabaseBrowser();
      // p_project_id is a nullable uuid column server-side; the generated type marks
      // it required, so pass null (not "") for the no-project case and cast.
      const { data: version, error: allocErr } = await sb.rpc("allocate_file_version", {
        p_parent_type: v.parentType,
        p_parent_id: v.parentId,
        p_project_id: (v.projectId ?? null) as unknown as string,
        p_name: v.file.name,
        p_size: v.file.size,
        p_mime: v.file.type || "application/octet-stream",
      });
      if (allocErr) throw allocErr;
      if (!version) throw new Error("Failed to allocate file version");

      const { error: upErr } = await sb.storage
        .from(FILES_BUCKET)
        .upload(version.storage_path, v.file, {
          contentType: v.file.type || "application/octet-stream",
          upsert: false,
        });
      if (upErr) throw upErr;
      return version;
    },
    onSuccess: (_d, v) => {
      qc.invalidateQueries({ queryKey: qk.files(v.parentType, v.parentId) });
      if (v.projectId) qc.invalidateQueries({ queryKey: qk.files("project-library", v.projectId) });
    },
  });
}

export function useRenameFile() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (v: { id: string; parentType: string; parentId: string; name: string }) => {
      const sb = getSupabaseBrowser();
      // .select() so an RLS-blocked rename (0 rows, error:null) surfaces instead of
      // silently appearing to succeed and reverting on refresh.
      const { data, error } = await sb.from("file").update({ name: v.name }).eq("id", v.id).select("id");
      if (error) throw error;
      if (!data || data.length === 0) {
        throw new Error("Couldn’t rename the file — you may not have permission.");
      }
    },
    onSuccess: (_d, v) => {
      qc.invalidateQueries({ queryKey: qk.files(v.parentType, v.parentId) });
      qc.invalidateQueries({ queryKey: ["files", "project-library"] });
    },
  });
}

// Delete a file row (DB cascade drops its versions). Best-effort: remove the
// stored objects first so the bucket doesn't leak; storage failures don't block
// the row delete (RLS on the file row is the real authority).
export function useDeleteFile() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (v: { id: string; parentType: string; parentId: string }) => {
      const sb = getSupabaseBrowser();
      const { data: versions } = await sb
        .from("file_version")
        .select("storage_path")
        .eq("file_id", v.id);
      const paths = (versions ?? []).map((x) => x.storage_path).filter(Boolean);
      if (paths.length) await sb.storage.from(FILES_BUCKET).remove(paths);
      const { error } = await sb.from("file").delete().eq("id", v.id);
      if (error) throw error;
    },
    onSuccess: (_d, v) => {
      qc.invalidateQueries({ queryKey: qk.files(v.parentType, v.parentId) });
      qc.invalidateQueries({ queryKey: ["files", "project-library"] });
    },
  });
}

// Repoint a file's current_version_id to an older version via restore_file_version.
export function useRestoreFileVersion() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (v: { versionId: string; fileId: string; parentType: string; parentId: string }) => {
      const sb = getSupabaseBrowser();
      const { data, error } = await sb.rpc("restore_file_version", { p_version: v.versionId });
      if (error) throw error;
      return data;
    },
    onSuccess: (_d, v) => {
      qc.invalidateQueries({ queryKey: qk.files(v.parentType, v.parentId) });
      qc.invalidateQueries({ queryKey: qk.fileVersions(v.fileId) });
      qc.invalidateQueries({ queryKey: ["files", "project-library"] });
    },
  });
}

// Open a private file in a new tab via a short-lived signed URL. Plain async
// helper (not a hook) so it can be called from row/menu click handlers.
export async function downloadFile(storagePath: string): Promise<void> {
  const sb = getSupabaseBrowser();
  const { data, error } = await sb.storage.from(FILES_BUCKET).createSignedUrl(storagePath, 60);
  if (error) throw error;
  if (data?.signedUrl) window.open(data.signedUrl, "_blank", "noopener,noreferrer");
}

// Hook form for components that prefer the useX() convention; returns the helper.
export function useDownloadFile() {
  return downloadFile;
}

// A short-lived signed URL for a stored object (used by the diff view for image
// previews and as the source for fetchFileText). Returns null if it can't be signed.
export async function fetchFileSignedUrl(storagePath: string): Promise<string | null> {
  const sb = getSupabaseBrowser();
  const { data, error } = await sb.storage.from(FILES_BUCKET).createSignedUrl(storagePath, 120);
  if (error) throw error;
  return data?.signedUrl ?? null;
}

// Fetch a stored object's bytes as text (for the text/markdown/csv line-diff view).
export async function fetchFileText(storagePath: string): Promise<string> {
  const url = await fetchFileSignedUrl(storagePath);
  if (!url) throw new Error("Could not sign file URL");
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Failed to fetch file (${res.status})`);
  return res.text();
}

/* ------------------------------------------------------------------ *
 * Meetings — huddles, scheduling, join/admit/leave/decline, notes. Each
 * calls the transactional, RLS/role-gated RPC and then invalidates the
 * meetings list + the specific meeting so the room + lobby stay current.
 * ------------------------------------------------------------------ */

function useInvalidateMeetings() {
  const qc = useQueryClient();
  return (meetingId?: string) => {
    qc.invalidateQueries({ queryKey: qk.meetings });
    if (meetingId) qc.invalidateQueries({ queryKey: qk.meeting(meetingId) });
    qc.invalidateQueries({ queryKey: ["conversation"] }); // CallBanner (live huddle per conversation)
  };
}

// Start an ad-hoc huddle on a conversation. Returns the (now-live) meeting row.
export function useStartHuddle() {
  const invalidate = useInvalidateMeetings();
  return useMutation({
    mutationFn: async (v: { conversationId: string }) => {
      const sb = getSupabaseBrowser();
      const { data, error } = await sb.rpc("start_huddle", { p_conversation_id: v.conversationId });
      if (error) throw error;
      return data;
    },
    onSuccess: (data) => invalidate(data?.id),
  });
}

// Schedule a meeting (with optional agenda / project / conversation / lobby / invitees).
export function useScheduleMeeting() {
  const invalidate = useInvalidateMeetings();
  return useMutation({
    mutationFn: async (v: {
      title: string;
      agenda?: string | null;
      projectId?: string | null;
      conversationId?: string | null;
      start: string;
      end: string;
      requireLobby?: boolean;
      inviteeIds?: string[];
    }) => {
      const sb = getSupabaseBrowser();
      // Nullable uuid/text columns are typed required by the generated RPC args; pass
      // null (not "") for the unset cases and let the cast satisfy the signature.
      const { data, error } = await sb.rpc("schedule_meeting", {
        p_title: v.title,
        p_agenda: (v.agenda ?? null) as unknown as string,
        p_project_id: (v.projectId ?? null) as unknown as string,
        p_conversation_id: (v.conversationId ?? null) as unknown as string,
        p_start: v.start,
        p_end: v.end,
        p_require_lobby: v.requireLobby ?? false,
        p_invitee_ids: v.inviteeIds ?? [],
      });
      if (error) throw error;
      return data;
    },
    onSuccess: (data) => invalidate(data?.id),
  });
}

// Join a meeting. Returns my participant row (invite_status 'waiting' if a lobby is
// required and I'm not the host, else 'admitted').
export function useJoinMeeting() {
  const invalidate = useInvalidateMeetings();
  return useMutation({
    mutationFn: async (v: { meetingId: string }) => {
      const sb = getSupabaseBrowser();
      const { data, error } = await sb.rpc("join_meeting", { p_meeting: v.meetingId });
      if (error) throw error;
      return data;
    },
    onSuccess: (_d, v) => invalidate(v.meetingId),
  });
}

// Host admits a waiting participant from the lobby.
export function useAdmitParticipant() {
  const invalidate = useInvalidateMeetings();
  return useMutation({
    mutationFn: async (v: { meetingId: string; profileId: string }) => {
      const sb = getSupabaseBrowser();
      const { data, error } = await sb.rpc("admit_participant", {
        p_meeting: v.meetingId,
        p_profile: v.profileId,
      });
      if (error) throw error;
      return data;
    },
    onSuccess: (_d, v) => invalidate(v.meetingId),
  });
}

// Leave a meeting (stamps left_at; host leaving may end the meeting server-side).
export function useLeaveMeeting() {
  const invalidate = useInvalidateMeetings();
  return useMutation({
    mutationFn: async (v: { meetingId: string }) => {
      const sb = getSupabaseBrowser();
      const { error } = await sb.rpc("leave_meeting", { p_meeting: v.meetingId });
      if (error) throw error;
    },
    onSuccess: (_d, v) => invalidate(v.meetingId),
  });
}

// Decline a meeting invite.
export function useDeclineInvite() {
  const invalidate = useInvalidateMeetings();
  return useMutation({
    mutationFn: async (v: { meetingId: string }) => {
      const sb = getSupabaseBrowser();
      const { error } = await sb.rpc("decline_invite", { p_meeting: v.meetingId });
      if (error) throw error;
    },
    onSuccess: (_d, v) => invalidate(v.meetingId),
  });
}

// Persist the shared meeting notes.
export function useSetMeetingNotes() {
  const invalidate = useInvalidateMeetings();
  return useMutation({
    mutationFn: async (v: { meetingId: string; notes: string }) => {
      const sb = getSupabaseBrowser();
      const { data, error } = await sb.rpc("set_meeting_notes", {
        p_meeting: v.meetingId,
        p_notes: v.notes,
      });
      if (error) throw error;
      return data;
    },
    onSuccess: (_d, v) => invalidate(v.meetingId),
  });
}

// Move a still-scheduled meeting to a new time (host only). Re-pings the invitees.
export function useRescheduleMeeting() {
  const invalidate = useInvalidateMeetings();
  return useMutation({
    mutationFn: async (v: { meetingId: string; start: string; end: string }) => {
      const sb = getSupabaseBrowser();
      const { data, error } = await sb.rpc("reschedule_meeting", {
        p_meeting: v.meetingId,
        p_start: v.start,
        p_end: v.end,
      });
      if (error) throw error;
      return data;
    },
    onSuccess: (data) => invalidate(data?.id),
  });
}

// Cancel a scheduled/live meeting (host only). Notifies the invitees; idempotent server-side.
export function useCancelMeeting() {
  const invalidate = useInvalidateMeetings();
  return useMutation({
    mutationFn: async (v: { meetingId: string }) => {
      const sb = getSupabaseBrowser();
      const { data, error } = await sb.rpc("cancel_meeting", { p_meeting: v.meetingId });
      if (error) throw error;
      return data;
    },
    onSuccess: (data, v) => invalidate(data?.id ?? v.meetingId),
  });
}

// Accept a meeting invite (the positive mirror of useDeclineInvite).
export function useAcceptInvite() {
  const invalidate = useInvalidateMeetings();
  return useMutation({
    mutationFn: async (v: { meetingId: string }) => {
      const sb = getSupabaseBrowser();
      const { error } = await sb.rpc("accept_invite", { p_meeting: v.meetingId });
      if (error) throw error;
    },
    onSuccess: (_d, v) => invalidate(v.meetingId),
  });
}

/* ------------------------------------------------------------------ *
 * Calendar events (focus blocks + standalone reminders). Owner-scoped
 * by RLS; org_id/owner_id are stamped server-side by a BEFORE trigger,
 * so the client passes only the user-facing fields. Each write refreshes
 * the merged calendar feed (+ the tray, since a focus block can come
 * from a task).
 * ------------------------------------------------------------------ */
function useInvalidateCalendar() {
  const qc = useQueryClient();
  return () => {
    qc.invalidateQueries({ queryKey: qk.calendar });
    qc.invalidateQueries({ queryKey: qk.schedulableTasks });
  };
}

export type CalendarEventInput = {
  kind: "focus" | "reminder";
  title: string;
  taskId?: string | null;
  start: string; // ISO
  end?: string | null; // ISO
  reminderOffsets?: number[];
};

export function useCreateCalendarEvent() {
  const invalidate = useInvalidateCalendar();
  return useMutation({
    mutationFn: async (v: CalendarEventInput) => {
      const sb = getSupabaseBrowser();
      const { data, error } = await sb
        .from("calendar_event")
        .insert({
          kind: v.kind,
          title: v.title,
          task_id: v.taskId ?? null,
          starts_at: v.start,
          ends_at: v.end ?? null,
          reminder_offsets: v.reminderOffsets ?? [],
          // org_id/owner_id are stamped by the calendar_event_stamp() trigger; the generated
          // Insert type requires them, so pass placeholders the trigger overwrites.
          org_id: "00000000-0000-0000-0000-000000000000",
          owner_id: "00000000-0000-0000-0000-000000000000",
        })
        .select()
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: invalidate,
  });
}

export function useUpdateCalendarEvent() {
  const invalidate = useInvalidateCalendar();
  return useMutation({
    mutationFn: async (v: {
      id: string;
      patch: Partial<{
        title: string;
        starts_at: string;
        ends_at: string | null;
        reminder_offsets: number[];
        task_id: string | null;
      }>;
    }) => {
      const sb = getSupabaseBrowser();
      const { data, error } = await sb
        .from("calendar_event")
        .update(v.patch)
        .eq("id", v.id)
        .select()
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: invalidate,
  });
}

export function useDeleteCalendarEvent() {
  const invalidate = useInvalidateCalendar();
  return useMutation({
    mutationFn: async (v: { id: string }) => {
      const sb = getSupabaseBrowser();
      const { error } = await sb.from("calendar_event").delete().eq("id", v.id);
      if (error) throw error;
    },
    onSuccess: invalidate,
  });
}

/* Persist a fired reminder into the bell (clients can't INSERT notifications directly).
 * Wraps the SECURITY DEFINER fire_reminder() RPC, which is idempotent within 12h. */
export function useFireReminder() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (v: { title: string; body: string; scopeId?: string | null }) => {
      const sb = getSupabaseBrowser();
      const { data, error } = await sb.rpc("fire_reminder", {
        p_title: v.title,
        p_body: v.body,
        p_scope: null as unknown as Database["public"]["Enums"]["activity_scope"],
        p_scope_id: (v.scopeId ?? null) as unknown as string,
      });
      if (error) throw error;
      return data;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["notifications"] }),
  });
}
