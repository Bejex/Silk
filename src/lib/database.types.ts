export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.5"
  }
  public: {
    Tables: {
      activity: {
        Row: {
          actor_id: string | null
          created_at: string
          id: string
          org_id: string
          payload: Json
          scope: Database["public"]["Enums"]["activity_scope"]
          scope_id: string
          type: string
        }
        Insert: {
          actor_id?: string | null
          created_at?: string
          id?: string
          org_id: string
          payload?: Json
          scope: Database["public"]["Enums"]["activity_scope"]
          scope_id: string
          type: string
        }
        Update: {
          actor_id?: string | null
          created_at?: string
          id?: string
          org_id?: string
          payload?: Json
          scope?: Database["public"]["Enums"]["activity_scope"]
          scope_id?: string
          type?: string
        }
        Relationships: [
          {
            foreignKeyName: "activity_actor_id_fkey"
            columns: ["actor_id"]
            isOneToOne: false
            referencedRelation: "profile"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "activity_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organization"
            referencedColumns: ["id"]
          },
        ]
      }
      checklist_item: {
        Row: {
          assignee_id: string | null
          body: string
          created_at: string
          done: boolean
          id: string
          org_id: string
          position: number
          task_id: string
          updated_at: string
        }
        Insert: {
          assignee_id?: string | null
          body: string
          created_at?: string
          done?: boolean
          id?: string
          org_id: string
          position?: number
          task_id: string
          updated_at?: string
        }
        Update: {
          assignee_id?: string | null
          body?: string
          created_at?: string
          done?: boolean
          id?: string
          org_id?: string
          position?: number
          task_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "checklist_item_assignee_id_fkey"
            columns: ["assignee_id"]
            isOneToOne: false
            referencedRelation: "profile"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "checklist_item_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organization"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "checklist_item_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "task"
            referencedColumns: ["id"]
          },
        ]
      }
      comment: {
        Row: {
          author_id: string | null
          body: string
          created_at: string
          id: string
          org_id: string
          task_id: string
          updated_at: string
        }
        Insert: {
          author_id?: string | null
          body: string
          created_at?: string
          id?: string
          org_id: string
          task_id: string
          updated_at?: string
        }
        Update: {
          author_id?: string | null
          body?: string
          created_at?: string
          id?: string
          org_id?: string
          task_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "comment_author_id_fkey"
            columns: ["author_id"]
            isOneToOne: false
            referencedRelation: "profile"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "comment_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organization"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "comment_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "task"
            referencedColumns: ["id"]
          },
        ]
      }
      department: {
        Row: {
          color: string
          created_at: string
          description: string | null
          icon: string
          id: string
          name: string
          org_id: string
          updated_at: string
        }
        Insert: {
          color?: string
          created_at?: string
          description?: string | null
          icon?: string
          id?: string
          name: string
          org_id: string
          updated_at?: string
        }
        Update: {
          color?: string
          created_at?: string
          description?: string | null
          icon?: string
          id?: string
          name?: string
          org_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "department_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organization"
            referencedColumns: ["id"]
          },
        ]
      }
      department_member: {
        Row: {
          created_at: string
          department_id: string
          dept_role: Database["public"]["Enums"]["dept_role"]
          id: string
          org_id: string
          profile_id: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          department_id: string
          dept_role?: Database["public"]["Enums"]["dept_role"]
          id?: string
          org_id: string
          profile_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          department_id?: string
          dept_role?: Database["public"]["Enums"]["dept_role"]
          id?: string
          org_id?: string
          profile_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "department_member_department_id_fkey"
            columns: ["department_id"]
            isOneToOne: false
            referencedRelation: "department"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "department_member_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organization"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "department_member_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profile"
            referencedColumns: ["id"]
          },
        ]
      }
      handoff: {
        Row: {
          created_at: string
          created_by: string | null
          from_department_id: string
          id: string
          kind: Database["public"]["Enums"]["handoff_kind"]
          note: string | null
          org_id: string
          project_id: string | null
          resolved_at: string | null
          resolved_by: string | null
          source_task_id: string | null
          status: Database["public"]["Enums"]["handoff_status"]
          target_task_id: string | null
          title: string
          to_department_id: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          from_department_id: string
          id?: string
          kind: Database["public"]["Enums"]["handoff_kind"]
          note?: string | null
          org_id: string
          project_id?: string | null
          resolved_at?: string | null
          resolved_by?: string | null
          source_task_id?: string | null
          status?: Database["public"]["Enums"]["handoff_status"]
          target_task_id?: string | null
          title: string
          to_department_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          from_department_id?: string
          id?: string
          kind?: Database["public"]["Enums"]["handoff_kind"]
          note?: string | null
          org_id?: string
          project_id?: string | null
          resolved_at?: string | null
          resolved_by?: string | null
          source_task_id?: string | null
          status?: Database["public"]["Enums"]["handoff_status"]
          target_task_id?: string | null
          title?: string
          to_department_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "handoff_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profile"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "handoff_from_department_id_fkey"
            columns: ["from_department_id"]
            isOneToOne: false
            referencedRelation: "department"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "handoff_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organization"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "handoff_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "project"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "handoff_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "v_project_stats"
            referencedColumns: ["project_id"]
          },
          {
            foreignKeyName: "handoff_resolved_by_fkey"
            columns: ["resolved_by"]
            isOneToOne: false
            referencedRelation: "profile"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "handoff_source_task_id_fkey"
            columns: ["source_task_id"]
            isOneToOne: false
            referencedRelation: "task"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "handoff_target_task_id_fkey"
            columns: ["target_task_id"]
            isOneToOne: false
            referencedRelation: "task"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "handoff_to_department_id_fkey"
            columns: ["to_department_id"]
            isOneToOne: false
            referencedRelation: "department"
            referencedColumns: ["id"]
          },
        ]
      }
      handoff_message: {
        Row: {
          author_id: string | null
          body: string
          created_at: string
          handoff_id: string
          id: string
          is_system: boolean
          org_id: string
          system_kind: string | null
        }
        Insert: {
          author_id?: string | null
          body: string
          created_at?: string
          handoff_id: string
          id?: string
          is_system?: boolean
          org_id: string
          system_kind?: string | null
        }
        Update: {
          author_id?: string | null
          body?: string
          created_at?: string
          handoff_id?: string
          id?: string
          is_system?: boolean
          org_id?: string
          system_kind?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "handoff_message_author_id_fkey"
            columns: ["author_id"]
            isOneToOne: false
            referencedRelation: "profile"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "handoff_message_handoff_id_fkey"
            columns: ["handoff_id"]
            isOneToOne: false
            referencedRelation: "handoff"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "handoff_message_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organization"
            referencedColumns: ["id"]
          },
        ]
      }
      notification: {
        Row: {
          action: boolean
          actor_id: string | null
          body: string
          created_at: string
          id: string
          org_id: string
          read_at: string | null
          recipient_id: string
          scope: Database["public"]["Enums"]["activity_scope"] | null
          scope_id: string | null
          type: Database["public"]["Enums"]["notification_type"]
        }
        Insert: {
          action?: boolean
          actor_id?: string | null
          body: string
          created_at?: string
          id?: string
          org_id: string
          read_at?: string | null
          recipient_id: string
          scope?: Database["public"]["Enums"]["activity_scope"] | null
          scope_id?: string | null
          type: Database["public"]["Enums"]["notification_type"]
        }
        Update: {
          action?: boolean
          actor_id?: string | null
          body?: string
          created_at?: string
          id?: string
          org_id?: string
          read_at?: string | null
          recipient_id?: string
          scope?: Database["public"]["Enums"]["activity_scope"] | null
          scope_id?: string | null
          type?: Database["public"]["Enums"]["notification_type"]
        }
        Relationships: [
          {
            foreignKeyName: "notification_actor_id_fkey"
            columns: ["actor_id"]
            isOneToOne: false
            referencedRelation: "profile"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notification_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organization"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notification_recipient_id_fkey"
            columns: ["recipient_id"]
            isOneToOne: false
            referencedRelation: "profile"
            referencedColumns: ["id"]
          },
        ]
      }
      notification_preference: {
        Row: {
          channel: Database["public"]["Enums"]["notification_channel"]
          created_at: string
          enabled: boolean
          id: string
          org_id: string
          profile_id: string
          type: Database["public"]["Enums"]["notification_type"]
          updated_at: string
        }
        Insert: {
          channel: Database["public"]["Enums"]["notification_channel"]
          created_at?: string
          enabled?: boolean
          id?: string
          org_id: string
          profile_id: string
          type: Database["public"]["Enums"]["notification_type"]
          updated_at?: string
        }
        Update: {
          channel?: Database["public"]["Enums"]["notification_channel"]
          created_at?: string
          enabled?: boolean
          id?: string
          org_id?: string
          profile_id?: string
          type?: Database["public"]["Enums"]["notification_type"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "notification_preference_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organization"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notification_preference_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profile"
            referencedColumns: ["id"]
          },
        ]
      }
      notification_setting: {
        Row: {
          org_id: string
          paused: boolean
          profile_id: string
          snooze_until: string | null
          updated_at: string
        }
        Insert: {
          org_id: string
          paused?: boolean
          profile_id: string
          snooze_until?: string | null
          updated_at?: string
        }
        Update: {
          org_id?: string
          paused?: boolean
          profile_id?: string
          snooze_until?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "notification_setting_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organization"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notification_setting_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: true
            referencedRelation: "profile"
            referencedColumns: ["id"]
          },
        ]
      }
      organization: {
        Row: {
          created_at: string
          id: string
          logo_url: string | null
          name: string
          settings: Json
          setup_complete: boolean
          updated_at: string
        }
        Insert: {
          created_at?: string
          id?: string
          logo_url?: string | null
          name: string
          settings?: Json
          setup_complete?: boolean
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          logo_url?: string | null
          name?: string
          settings?: Json
          setup_complete?: boolean
          updated_at?: string
        }
        Relationships: []
      }
      profile: {
        Row: {
          avatar_color: string
          avatar_url: string | null
          created_at: string
          email: string
          full_name: string | null
          id: string
          last_seen_at: string | null
          org_id: string
          org_role: Database["public"]["Enums"]["org_role"]
          status: Database["public"]["Enums"]["user_status"]
          updated_at: string
          user_id: string | null
        }
        Insert: {
          avatar_color?: string
          avatar_url?: string | null
          created_at?: string
          email: string
          full_name?: string | null
          id?: string
          last_seen_at?: string | null
          org_id: string
          org_role?: Database["public"]["Enums"]["org_role"]
          status?: Database["public"]["Enums"]["user_status"]
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          avatar_color?: string
          avatar_url?: string | null
          created_at?: string
          email?: string
          full_name?: string | null
          id?: string
          last_seen_at?: string | null
          org_id?: string
          org_role?: Database["public"]["Enums"]["org_role"]
          status?: Database["public"]["Enums"]["user_status"]
          updated_at?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "profile_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organization"
            referencedColumns: ["id"]
          },
        ]
      }
      project: {
        Row: {
          created_at: string
          created_by: string | null
          description: string | null
          health: Database["public"]["Enums"]["project_health"]
          id: string
          key: string
          name: string
          org_id: string
          start_date: string | null
          status: Database["public"]["Enums"]["project_status"]
          target_date: string | null
          task_seq: number
          updated_at: string
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          description?: string | null
          health?: Database["public"]["Enums"]["project_health"]
          id?: string
          key: string
          name: string
          org_id: string
          start_date?: string | null
          status?: Database["public"]["Enums"]["project_status"]
          target_date?: string | null
          task_seq?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          description?: string | null
          health?: Database["public"]["Enums"]["project_health"]
          id?: string
          key?: string
          name?: string
          org_id?: string
          start_date?: string | null
          status?: Database["public"]["Enums"]["project_status"]
          target_date?: string | null
          task_seq?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "project_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profile"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "project_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organization"
            referencedColumns: ["id"]
          },
        ]
      }
      project_department: {
        Row: {
          created_at: string
          department_id: string | null
          id: string
          is_milestone: boolean
          lead_id: string | null
          milestone_date: string | null
          milestone_label: string | null
          org_id: string
          parallel_group: number | null
          project_id: string
          stage_index: number
          status: Database["public"]["Enums"]["workstream_status"]
          updated_at: string
        }
        Insert: {
          created_at?: string
          department_id?: string | null
          id?: string
          is_milestone?: boolean
          lead_id?: string | null
          milestone_date?: string | null
          milestone_label?: string | null
          org_id: string
          parallel_group?: number | null
          project_id: string
          stage_index?: number
          status?: Database["public"]["Enums"]["workstream_status"]
          updated_at?: string
        }
        Update: {
          created_at?: string
          department_id?: string | null
          id?: string
          is_milestone?: boolean
          lead_id?: string | null
          milestone_date?: string | null
          milestone_label?: string | null
          org_id?: string
          parallel_group?: number | null
          project_id?: string
          stage_index?: number
          status?: Database["public"]["Enums"]["workstream_status"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "project_department_department_id_fkey"
            columns: ["department_id"]
            isOneToOne: false
            referencedRelation: "department"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "project_department_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "profile"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "project_department_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organization"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "project_department_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "project"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "project_department_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "v_project_stats"
            referencedColumns: ["project_id"]
          },
        ]
      }
      task: {
        Row: {
          assignee_id: string | null
          created_at: string
          description: string | null
          due_date: string | null
          id: string
          key: string
          labels: string[]
          locked: boolean
          org_id: string
          position: number
          priority: Database["public"]["Enums"]["task_priority"]
          project_department_id: string
          project_id: string
          reporter_id: string | null
          status: Database["public"]["Enums"]["task_status"]
          title: string
          updated_at: string
        }
        Insert: {
          assignee_id?: string | null
          created_at?: string
          description?: string | null
          due_date?: string | null
          id?: string
          key: string
          labels?: string[]
          locked?: boolean
          org_id: string
          position?: number
          priority?: Database["public"]["Enums"]["task_priority"]
          project_department_id: string
          project_id: string
          reporter_id?: string | null
          status?: Database["public"]["Enums"]["task_status"]
          title: string
          updated_at?: string
        }
        Update: {
          assignee_id?: string | null
          created_at?: string
          description?: string | null
          due_date?: string | null
          id?: string
          key?: string
          labels?: string[]
          locked?: boolean
          org_id?: string
          position?: number
          priority?: Database["public"]["Enums"]["task_priority"]
          project_department_id?: string
          project_id?: string
          reporter_id?: string | null
          status?: Database["public"]["Enums"]["task_status"]
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "task_assignee_id_fkey"
            columns: ["assignee_id"]
            isOneToOne: false
            referencedRelation: "profile"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "task_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organization"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "task_project_department_id_fkey"
            columns: ["project_department_id"]
            isOneToOne: false
            referencedRelation: "project_department"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "task_project_department_id_fkey"
            columns: ["project_department_id"]
            isOneToOne: false
            referencedRelation: "v_workstream_stats"
            referencedColumns: ["pd_id"]
          },
          {
            foreignKeyName: "task_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "project"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "task_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "v_project_stats"
            referencedColumns: ["project_id"]
          },
          {
            foreignKeyName: "task_reporter_id_fkey"
            columns: ["reporter_id"]
            isOneToOne: false
            referencedRelation: "profile"
            referencedColumns: ["id"]
          },
        ]
      }
      workstream_edge: {
        Row: {
          created_at: string
          from_pd_id: string
          id: string
          kind: Database["public"]["Enums"]["handoff_kind"]
          org_id: string
          project_id: string
          to_pd_id: string
        }
        Insert: {
          created_at?: string
          from_pd_id: string
          id?: string
          kind: Database["public"]["Enums"]["handoff_kind"]
          org_id: string
          project_id: string
          to_pd_id: string
        }
        Update: {
          created_at?: string
          from_pd_id?: string
          id?: string
          kind?: Database["public"]["Enums"]["handoff_kind"]
          org_id?: string
          project_id?: string
          to_pd_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "workstream_edge_from_pd_id_fkey"
            columns: ["from_pd_id"]
            isOneToOne: false
            referencedRelation: "project_department"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "workstream_edge_from_pd_id_fkey"
            columns: ["from_pd_id"]
            isOneToOne: false
            referencedRelation: "v_workstream_stats"
            referencedColumns: ["pd_id"]
          },
          {
            foreignKeyName: "workstream_edge_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organization"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "workstream_edge_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "project"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "workstream_edge_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "v_project_stats"
            referencedColumns: ["project_id"]
          },
          {
            foreignKeyName: "workstream_edge_to_pd_id_fkey"
            columns: ["to_pd_id"]
            isOneToOne: false
            referencedRelation: "project_department"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "workstream_edge_to_pd_id_fkey"
            columns: ["to_pd_id"]
            isOneToOne: false
            referencedRelation: "v_workstream_stats"
            referencedColumns: ["pd_id"]
          },
        ]
      }
    }
    Views: {
      v_project_stats: {
        Row: {
          done: number | null
          org_id: string | null
          progress: number | null
          project_id: string | null
          total: number | null
        }
        Relationships: [
          {
            foreignKeyName: "project_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organization"
            referencedColumns: ["id"]
          },
        ]
      }
      v_workstream_stats: {
        Row: {
          done: number | null
          open: number | null
          org_id: string | null
          pd_id: string | null
          progress: number | null
          project_id: string | null
          total: number | null
        }
        Relationships: [
          {
            foreignKeyName: "project_department_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organization"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "project_department_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "project"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "project_department_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "v_project_stats"
            referencedColumns: ["project_id"]
          },
        ]
      }
    }
    Functions: {
      can_read_workstream: { Args: { pd: string }; Returns: boolean }
      can_write_workstream: { Args: { pd: string }; Returns: boolean }
      complete_setup: { Args: never; Returns: undefined }
      create_project: {
        Args: { payload: Json }
        Returns: {
          created_at: string
          created_by: string | null
          description: string | null
          health: Database["public"]["Enums"]["project_health"]
          id: string
          key: string
          name: string
          org_id: string
          start_date: string | null
          status: Database["public"]["Enums"]["project_status"]
          target_date: string | null
          task_seq: number
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "project"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      current_org_id: { Args: never; Returns: string }
      current_org_role: {
        Args: never
        Returns: Database["public"]["Enums"]["org_role"]
      }
      current_profile_id: { Args: never; Returns: string }
      derive_key: { Args: { p_name: string }; Returns: string }
      invite_user: {
        Args: {
          p_dept_ids?: string[]
          p_email: string
          p_org_role?: Database["public"]["Enums"]["org_role"]
        }
        Returns: {
          avatar_color: string
          avatar_url: string | null
          created_at: string
          email: string
          full_name: string | null
          id: string
          last_seen_at: string | null
          org_id: string
          org_role: Database["public"]["Enums"]["org_role"]
          status: Database["public"]["Enums"]["user_status"]
          updated_at: string
          user_id: string | null
        }
        SetofOptions: {
          from: "*"
          to: "profile"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      is_admin: { Args: never; Returns: boolean }
      is_admin_or_shareholder: { Args: never; Returns: boolean }
      is_dept_boss: { Args: { dept: string }; Returns: boolean }
      is_dept_member: { Args: { dept: string }; Returns: boolean }
      next_task_key: { Args: { p_project: string }; Returns: string }
      notif_name: { Args: { p: string }; Returns: string }
      notif_wants_in_app: {
        Args: {
          p_recipient: string
          p_type: Database["public"]["Enums"]["notification_type"]
        }
        Returns: boolean
      }
      pd_dept: { Args: { pd: string }; Returns: string }
      policy_enabled: { Args: { p_key: string }; Returns: boolean }
      resolve_handoff: {
        Args: { p_decision: string; p_handoff: string; p_note?: string }
        Returns: {
          created_at: string
          created_by: string | null
          from_department_id: string
          id: string
          kind: Database["public"]["Enums"]["handoff_kind"]
          note: string | null
          org_id: string
          project_id: string | null
          resolved_at: string | null
          resolved_by: string | null
          source_task_id: string | null
          status: Database["public"]["Enums"]["handoff_status"]
          target_task_id: string | null
          title: string
          to_department_id: string
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "handoff"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      search_everything: {
        Args: { p_q: string }
        Returns: {
          id: string
          kind: string
          ref: string
          subtitle: string
          title: string
        }[]
      }
      task_pd: { Args: { t: string }; Returns: string }
    }
    Enums: {
      activity_scope:
        | "task"
        | "handoff"
        | "project"
        | "department"
        | "workstream"
      dependency_type: "blocks" | "handoff" | "approval"
      dept_role: "owner" | "pm" | "member"
      handoff_kind: "handoff" | "approval"
      handoff_status:
        | "pending"
        | "accepted"
        | "in_progress"
        | "approved"
        | "rejected"
        | "changes_requested"
      notification_channel: "in_app" | "email"
      notification_type:
        | "handoff"
        | "approved"
        | "rejected"
        | "changes"
        | "assigned"
        | "reassigned"
        | "blocked"
        | "mention"
      org_role: "shareholder" | "admin" | "member"
      project_health: "on_track" | "at_risk" | "off_track"
      project_status: "active" | "archived"
      task_priority: "low" | "med" | "high" | "urgent"
      task_status: "todo" | "doing" | "review" | "done"
      user_status: "active" | "invited" | "disabled"
      workstream_status:
        | "not_started"
        | "waiting"
        | "in_progress"
        | "done"
        | "blocked"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      activity_scope: [
        "task",
        "handoff",
        "project",
        "department",
        "workstream",
      ],
      dependency_type: ["blocks", "handoff", "approval"],
      dept_role: ["owner", "pm", "member"],
      handoff_kind: ["handoff", "approval"],
      handoff_status: [
        "pending",
        "accepted",
        "in_progress",
        "approved",
        "rejected",
        "changes_requested",
      ],
      notification_channel: ["in_app", "email"],
      notification_type: [
        "handoff",
        "approved",
        "rejected",
        "changes",
        "assigned",
        "reassigned",
        "blocked",
        "mention",
      ],
      org_role: ["shareholder", "admin", "member"],
      project_health: ["on_track", "at_risk", "off_track"],
      project_status: ["active", "archived"],
      task_priority: ["low", "med", "high", "urgent"],
      task_status: ["todo", "doing", "review", "done"],
      user_status: ["active", "invited", "disabled"],
      workstream_status: [
        "not_started",
        "waiting",
        "in_progress",
        "done",
        "blocked",
      ],
    },
  },
} as const
