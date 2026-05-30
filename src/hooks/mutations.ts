"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { getSupabaseBrowser } from "@/lib/supabase/client";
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
      const { error } = await sb.from("task").update({ assignee_id: v.assigneeId }).eq("id", v.taskId);
      if (error) throw error;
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
      const { error } = await sb.from("task").update(patch).eq("id", v.taskId);
      if (error) throw error;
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
        })
        .select()
        .maybeSingle();
      if (error) throw error;
      return data;
    },
    onSuccess: invalidate,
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
      const { error } = await sb
        .from("comment")
        .insert({ org_id: v.orgId, task_id: v.taskId, body: v.body, author_id: author });
      if (error) throw error;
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
    mutationFn: async (v: { orgId: string; type: NotifType; channel: NotifChannel; enabled: boolean }) => {
      const sb = getSupabaseBrowser();
      const pid = await myProfileId();
      if (!pid) throw new Error("Not authenticated");
      const { error } = await sb
        .from("notification_preference")
        .upsert(
          { org_id: v.orgId, profile_id: pid, type: v.type, channel: v.channel, enabled: v.enabled },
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
    mutationFn: async (v: { orgId: string; paused: boolean; snoozeUntil: string | null }) => {
      const sb = getSupabaseBrowser();
      const pid = await myProfileId();
      if (!pid) throw new Error("Not authenticated");
      const { error } = await sb
        .from("notification_setting")
        .upsert(
          { profile_id: pid, org_id: v.orgId, paused: v.paused, snooze_until: v.snoozeUntil },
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
