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
      calendar_event: {
        Row: {
          created_at: string
          ends_at: string | null
          id: string
          kind: Database["public"]["Enums"]["calendar_event_kind"]
          org_id: string
          owner_id: string
          reminder_offsets: number[]
          starts_at: string
          task_id: string | null
          title: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          ends_at?: string | null
          id?: string
          kind: Database["public"]["Enums"]["calendar_event_kind"]
          org_id: string
          owner_id: string
          reminder_offsets?: number[]
          starts_at: string
          task_id?: string | null
          title: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          ends_at?: string | null
          id?: string
          kind?: Database["public"]["Enums"]["calendar_event_kind"]
          org_id?: string
          owner_id?: string
          reminder_offsets?: number[]
          starts_at?: string
          task_id?: string | null
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "calendar_event_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organization"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "calendar_event_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profile"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "calendar_event_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "task"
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
      conversation: {
        Row: {
          created_at: string
          created_by: string | null
          department_id: string | null
          id: string
          kind: Database["public"]["Enums"]["conversation_kind"]
          org_id: string
          project_id: string | null
          title: string | null
          updated_at: string
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          department_id?: string | null
          id?: string
          kind: Database["public"]["Enums"]["conversation_kind"]
          org_id: string
          project_id?: string | null
          title?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          department_id?: string | null
          id?: string
          kind?: Database["public"]["Enums"]["conversation_kind"]
          org_id?: string
          project_id?: string | null
          title?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "conversation_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profile"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "conversation_department_id_fkey"
            columns: ["department_id"]
            isOneToOne: false
            referencedRelation: "department"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "conversation_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organization"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "conversation_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "project"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "conversation_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "v_project_stats"
            referencedColumns: ["project_id"]
          },
        ]
      }
      conversation_member: {
        Row: {
          conversation_id: string
          created_at: string
          id: string
          last_read_at: string | null
          org_id: string
          profile_id: string
        }
        Insert: {
          conversation_id: string
          created_at?: string
          id?: string
          last_read_at?: string | null
          org_id: string
          profile_id: string
        }
        Update: {
          conversation_id?: string
          created_at?: string
          id?: string
          last_read_at?: string | null
          org_id?: string
          profile_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "conversation_member_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "conversation"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "conversation_member_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organization"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "conversation_member_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profile"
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
      file: {
        Row: {
          created_at: string
          created_by: string | null
          current_version_id: string | null
          id: string
          name: string
          org_id: string
          parent_id: string
          parent_type: string
          project_id: string | null
          updated_at: string
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          current_version_id?: string | null
          id?: string
          name: string
          org_id: string
          parent_id: string
          parent_type: string
          project_id?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          current_version_id?: string | null
          id?: string
          name?: string
          org_id?: string
          parent_id?: string
          parent_type?: string
          project_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "file_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profile"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "file_current_version_fk"
            columns: ["current_version_id"]
            isOneToOne: false
            referencedRelation: "file_version"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "file_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organization"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "file_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "project"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "file_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "v_project_stats"
            referencedColumns: ["project_id"]
          },
        ]
      }
      file_version: {
        Row: {
          created_at: string
          file_id: string
          id: string
          mime_type: string | null
          org_id: string
          size_bytes: number | null
          storage_path: string
          uploaded_by: string | null
          version_no: number
        }
        Insert: {
          created_at?: string
          file_id: string
          id?: string
          mime_type?: string | null
          org_id: string
          size_bytes?: number | null
          storage_path: string
          uploaded_by?: string | null
          version_no: number
        }
        Update: {
          created_at?: string
          file_id?: string
          id?: string
          mime_type?: string | null
          org_id?: string
          size_bytes?: number | null
          storage_path?: string
          uploaded_by?: string | null
          version_no?: number
        }
        Relationships: [
          {
            foreignKeyName: "file_version_file_id_fkey"
            columns: ["file_id"]
            isOneToOne: false
            referencedRelation: "file"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "file_version_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organization"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "file_version_uploaded_by_fkey"
            columns: ["uploaded_by"]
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
      handoff_request: {
        Row: {
          created_at: string
          from_department_id: string
          id: string
          kind: Database["public"]["Enums"]["handoff_kind"]
          note: string | null
          org_id: string
          project_id: string | null
          requested_by: string | null
          resulting_handoff_id: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          status: string
          task_id: string | null
          title: string
          to_department_id: string
        }
        Insert: {
          created_at?: string
          from_department_id: string
          id?: string
          kind: Database["public"]["Enums"]["handoff_kind"]
          note?: string | null
          org_id: string
          project_id?: string | null
          requested_by?: string | null
          resulting_handoff_id?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          task_id?: string | null
          title: string
          to_department_id: string
        }
        Update: {
          created_at?: string
          from_department_id?: string
          id?: string
          kind?: Database["public"]["Enums"]["handoff_kind"]
          note?: string | null
          org_id?: string
          project_id?: string | null
          requested_by?: string | null
          resulting_handoff_id?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          task_id?: string | null
          title?: string
          to_department_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "handoff_request_from_department_id_fkey"
            columns: ["from_department_id"]
            isOneToOne: false
            referencedRelation: "department"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "handoff_request_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organization"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "handoff_request_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "project"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "handoff_request_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "v_project_stats"
            referencedColumns: ["project_id"]
          },
          {
            foreignKeyName: "handoff_request_requested_by_fkey"
            columns: ["requested_by"]
            isOneToOne: false
            referencedRelation: "profile"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "handoff_request_resulting_handoff_id_fkey"
            columns: ["resulting_handoff_id"]
            isOneToOne: false
            referencedRelation: "handoff"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "handoff_request_reviewed_by_fkey"
            columns: ["reviewed_by"]
            isOneToOne: false
            referencedRelation: "profile"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "handoff_request_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "task"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "handoff_request_to_department_id_fkey"
            columns: ["to_department_id"]
            isOneToOne: false
            referencedRelation: "department"
            referencedColumns: ["id"]
          },
        ]
      }
      meeting: {
        Row: {
          agenda: string | null
          conversation_id: string | null
          created_at: string
          created_by: string | null
          ended_at: string | null
          id: string
          kind: Database["public"]["Enums"]["meeting_kind"]
          notes: string | null
          org_id: string
          project_id: string | null
          require_lobby: boolean
          room_name: string
          scheduled_end: string | null
          scheduled_start: string | null
          started_at: string | null
          status: Database["public"]["Enums"]["meeting_status"]
          title: string | null
          updated_at: string
        }
        Insert: {
          agenda?: string | null
          conversation_id?: string | null
          created_at?: string
          created_by?: string | null
          ended_at?: string | null
          id?: string
          kind: Database["public"]["Enums"]["meeting_kind"]
          notes?: string | null
          org_id: string
          project_id?: string | null
          require_lobby?: boolean
          room_name?: string
          scheduled_end?: string | null
          scheduled_start?: string | null
          started_at?: string | null
          status?: Database["public"]["Enums"]["meeting_status"]
          title?: string | null
          updated_at?: string
        }
        Update: {
          agenda?: string | null
          conversation_id?: string | null
          created_at?: string
          created_by?: string | null
          ended_at?: string | null
          id?: string
          kind?: Database["public"]["Enums"]["meeting_kind"]
          notes?: string | null
          org_id?: string
          project_id?: string | null
          require_lobby?: boolean
          room_name?: string
          scheduled_end?: string | null
          scheduled_start?: string | null
          started_at?: string | null
          status?: Database["public"]["Enums"]["meeting_status"]
          title?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "meeting_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "conversation"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "meeting_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profile"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "meeting_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organization"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "meeting_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "project"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "meeting_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "v_project_stats"
            referencedColumns: ["project_id"]
          },
        ]
      }
      meeting_participant: {
        Row: {
          created_at: string
          id: string
          invite_status: Database["public"]["Enums"]["meeting_invite_status"]
          joined_at: string | null
          left_at: string | null
          meeting_id: string
          org_id: string
          profile_id: string
          role: Database["public"]["Enums"]["meeting_role"]
        }
        Insert: {
          created_at?: string
          id?: string
          invite_status?: Database["public"]["Enums"]["meeting_invite_status"]
          joined_at?: string | null
          left_at?: string | null
          meeting_id: string
          org_id: string
          profile_id: string
          role?: Database["public"]["Enums"]["meeting_role"]
        }
        Update: {
          created_at?: string
          id?: string
          invite_status?: Database["public"]["Enums"]["meeting_invite_status"]
          joined_at?: string | null
          left_at?: string | null
          meeting_id?: string
          org_id?: string
          profile_id?: string
          role?: Database["public"]["Enums"]["meeting_role"]
        }
        Relationships: [
          {
            foreignKeyName: "meeting_participant_meeting_id_fkey"
            columns: ["meeting_id"]
            isOneToOne: false
            referencedRelation: "meeting"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "meeting_participant_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organization"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "meeting_participant_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profile"
            referencedColumns: ["id"]
          },
        ]
      }
      message: {
        Row: {
          author_id: string | null
          body: string
          conversation_id: string
          created_at: string
          deleted_at: string | null
          edited_at: string | null
          id: string
          is_system: boolean
          org_id: string
          reply_to_id: string | null
          updated_at: string
        }
        Insert: {
          author_id?: string | null
          body: string
          conversation_id: string
          created_at?: string
          deleted_at?: string | null
          edited_at?: string | null
          id?: string
          is_system?: boolean
          org_id: string
          reply_to_id?: string | null
          updated_at?: string
        }
        Update: {
          author_id?: string | null
          body?: string
          conversation_id?: string
          created_at?: string
          deleted_at?: string | null
          edited_at?: string | null
          id?: string
          is_system?: boolean
          org_id?: string
          reply_to_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "message_author_id_fkey"
            columns: ["author_id"]
            isOneToOne: false
            referencedRelation: "profile"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "message_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "conversation"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "message_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organization"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "message_reply_to_id_fkey"
            columns: ["reply_to_id"]
            isOneToOne: false
            referencedRelation: "message"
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
          phone: string | null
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
          phone?: string | null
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
          phone?: string | null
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
      project_participant: {
        Row: {
          first_at: string
          org_id: string
          profile_id: string
          project_id: string
          source: string | null
        }
        Insert: {
          first_at?: string
          org_id: string
          profile_id: string
          project_id: string
          source?: string | null
        }
        Update: {
          first_at?: string
          org_id?: string
          profile_id?: string
          project_id?: string
          source?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "project_participant_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organization"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "project_participant_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profile"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "project_participant_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "project"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "project_participant_project_id_fkey"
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
          parent_task_id: string | null
          position: number
          priority: Database["public"]["Enums"]["task_priority"]
          project_department_id: string
          project_id: string
          reporter_id: string | null
          start_date: string | null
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
          parent_task_id?: string | null
          position?: number
          priority?: Database["public"]["Enums"]["task_priority"]
          project_department_id: string
          project_id: string
          reporter_id?: string | null
          start_date?: string | null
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
          parent_task_id?: string | null
          position?: number
          priority?: Database["public"]["Enums"]["task_priority"]
          project_department_id?: string
          project_id?: string
          reporter_id?: string | null
          start_date?: string | null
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
            foreignKeyName: "task_parent_task_id_fkey"
            columns: ["parent_task_id"]
            isOneToOne: false
            referencedRelation: "task"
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
      task_assignee: {
        Row: {
          created_at: string
          org_id: string
          profile_id: string
          task_id: string
        }
        Insert: {
          created_at?: string
          org_id: string
          profile_id: string
          task_id: string
        }
        Update: {
          created_at?: string
          org_id?: string
          profile_id?: string
          task_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "task_assignee_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organization"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "task_assignee_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profile"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "task_assignee_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "task"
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
      v_conversation_unread: {
        Row: {
          conversation_id: string | null
          profile_id: string | null
          unread_count: number | null
        }
        Relationships: [
          {
            foreignKeyName: "conversation_member_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "conversation"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "conversation_member_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profile"
            referencedColumns: ["id"]
          },
        ]
      }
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
      accept_invite: { Args: { p_meeting: string }; Returns: undefined }
      admit_participant: {
        Args: { p_meeting: string; p_profile: string }
        Returns: {
          created_at: string
          id: string
          invite_status: Database["public"]["Enums"]["meeting_invite_status"]
          joined_at: string | null
          left_at: string | null
          meeting_id: string
          org_id: string
          profile_id: string
          role: Database["public"]["Enums"]["meeting_role"]
        }
        SetofOptions: {
          from: "*"
          to: "meeting_participant"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      allocate_file_version: {
        Args: {
          p_mime: string
          p_name: string
          p_parent_id: string
          p_parent_type: string
          p_project_id: string
          p_size: number
        }
        Returns: {
          created_at: string
          file_id: string
          id: string
          mime_type: string | null
          org_id: string
          size_bytes: number | null
          storage_path: string
          uploaded_by: string | null
          version_no: number
        }
        SetofOptions: {
          from: "*"
          to: "file_version"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      busy_intervals: {
        Args: { p_from: string; p_profile_ids: string[]; p_to: string }
        Returns: {
          ends_at: string
          profile_id: string
          starts_at: string
        }[]
      }
      can_access_meeting: { Args: { m: string }; Returns: boolean }
      can_attach_to: {
        Args: { p_parent_id: string; p_parent_type: string }
        Returns: boolean
      }
      can_read_conversation: { Args: { c: string }; Returns: boolean }
      can_read_file: { Args: { f: string }; Returns: boolean }
      can_read_project: { Args: { p: string }; Returns: boolean }
      can_read_workstream: { Args: { pd: string }; Returns: boolean }
      can_see_project: { Args: { p: string }; Returns: boolean }
      can_write_workstream: { Args: { pd: string }; Returns: boolean }
      cancel_meeting: {
        Args: { p_meeting: string }
        Returns: {
          agenda: string | null
          conversation_id: string | null
          created_at: string
          created_by: string | null
          ended_at: string | null
          id: string
          kind: Database["public"]["Enums"]["meeting_kind"]
          notes: string | null
          org_id: string
          project_id: string | null
          require_lobby: boolean
          room_name: string
          scheduled_end: string | null
          scheduled_start: string | null
          started_at: string | null
          status: Database["public"]["Enums"]["meeting_status"]
          title: string | null
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "meeting"
          isOneToOne: true
          isSetofReturn: false
        }
      }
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
      decline_invite: { Args: { p_meeting: string }; Returns: undefined }
      derive_key: { Args: { p_name: string }; Returns: string }
      fire_reminder: {
        Args: {
          p_body: string
          p_scope: Database["public"]["Enums"]["activity_scope"]
          p_scope_id: string
          p_title: string
        }
        Returns: string
      }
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
          phone: string | null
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
      is_conversation_member: { Args: { c: string }; Returns: boolean }
      is_dept_boss: { Args: { dept: string }; Returns: boolean }
      is_dept_member: { Args: { dept: string }; Returns: boolean }
      is_meeting_host: { Args: { m: string }; Returns: boolean }
      is_project_boss: { Args: { p_project_id: string }; Returns: boolean }
      join_meeting: {
        Args: { p_meeting: string }
        Returns: {
          created_at: string
          id: string
          invite_status: Database["public"]["Enums"]["meeting_invite_status"]
          joined_at: string | null
          left_at: string | null
          meeting_id: string
          org_id: string
          profile_id: string
          role: Database["public"]["Enums"]["meeting_role"]
        }
        SetofOptions: {
          from: "*"
          to: "meeting_participant"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      leave_meeting: { Args: { p_meeting: string }; Returns: undefined }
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
      reschedule_meeting: {
        Args: { p_end: string; p_meeting: string; p_start: string }
        Returns: {
          agenda: string | null
          conversation_id: string | null
          created_at: string
          created_by: string | null
          ended_at: string | null
          id: string
          kind: Database["public"]["Enums"]["meeting_kind"]
          notes: string | null
          org_id: string
          project_id: string | null
          require_lobby: boolean
          room_name: string
          scheduled_end: string | null
          scheduled_start: string | null
          started_at: string | null
          status: Database["public"]["Enums"]["meeting_status"]
          title: string | null
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "meeting"
          isOneToOne: true
          isSetofReturn: false
        }
      }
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
      restore_file_version: {
        Args: { p_version: string }
        Returns: {
          created_at: string
          created_by: string | null
          current_version_id: string | null
          id: string
          name: string
          org_id: string
          parent_id: string
          parent_type: string
          project_id: string | null
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "file"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      review_handoff_request: {
        Args: { p_decision: string; p_note?: string; p_request: string }
        Returns: {
          created_at: string
          from_department_id: string
          id: string
          kind: Database["public"]["Enums"]["handoff_kind"]
          note: string | null
          org_id: string
          project_id: string | null
          requested_by: string | null
          resulting_handoff_id: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          status: string
          task_id: string | null
          title: string
          to_department_id: string
        }
        SetofOptions: {
          from: "*"
          to: "handoff_request"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      schedule_meeting: {
        Args: {
          p_agenda: string
          p_conversation_id: string
          p_end: string
          p_invitee_ids: string[]
          p_project_id: string
          p_require_lobby: boolean
          p_start: string
          p_title: string
        }
        Returns: {
          agenda: string | null
          conversation_id: string | null
          created_at: string
          created_by: string | null
          ended_at: string | null
          id: string
          kind: Database["public"]["Enums"]["meeting_kind"]
          notes: string | null
          org_id: string
          project_id: string | null
          require_lobby: boolean
          room_name: string
          scheduled_end: string | null
          scheduled_start: string | null
          started_at: string | null
          status: Database["public"]["Enums"]["meeting_status"]
          title: string | null
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "meeting"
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
      set_meeting_notes: {
        Args: { p_meeting: string; p_notes: string }
        Returns: {
          agenda: string | null
          conversation_id: string | null
          created_at: string
          created_by: string | null
          ended_at: string | null
          id: string
          kind: Database["public"]["Enums"]["meeting_kind"]
          notes: string | null
          org_id: string
          project_id: string | null
          require_lobby: boolean
          room_name: string
          scheduled_end: string | null
          scheduled_start: string | null
          started_at: string | null
          status: Database["public"]["Enums"]["meeting_status"]
          title: string | null
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "meeting"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      start_huddle: {
        Args: { p_conversation_id: string }
        Returns: {
          agenda: string | null
          conversation_id: string | null
          created_at: string
          created_by: string | null
          ended_at: string | null
          id: string
          kind: Database["public"]["Enums"]["meeting_kind"]
          notes: string | null
          org_id: string
          project_id: string | null
          require_lobby: boolean
          room_name: string
          scheduled_end: string | null
          scheduled_start: string | null
          started_at: string | null
          status: Database["public"]["Enums"]["meeting_status"]
          title: string | null
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "meeting"
          isOneToOne: true
          isSetofReturn: false
        }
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
      calendar_event_kind: "focus" | "reminder"
      conversation_kind:
        | "channel_project"
        | "channel_department"
        | "dm"
        | "group"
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
      meeting_invite_status:
        | "invited"
        | "accepted"
        | "declined"
        | "waiting"
        | "admitted"
      meeting_kind: "huddle" | "scheduled"
      meeting_role: "host" | "participant"
      meeting_status: "scheduled" | "live" | "ended" | "canceled"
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
        | "message"
        | "meeting_invite"
        | "meeting_started"
        | "reminder"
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
      calendar_event_kind: ["focus", "reminder"],
      conversation_kind: [
        "channel_project",
        "channel_department",
        "dm",
        "group",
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
      meeting_invite_status: [
        "invited",
        "accepted",
        "declined",
        "waiting",
        "admitted",
      ],
      meeting_kind: ["huddle", "scheduled"],
      meeting_role: ["host", "participant"],
      meeting_status: ["scheduled", "live", "ended", "canceled"],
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
        "message",
        "meeting_invite",
        "meeting_started",
        "reminder",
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
