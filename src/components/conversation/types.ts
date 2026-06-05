// Shared shapes for the conversation pane. These mirror the view-models returned
// by useMessages() / useConversations() in src/hooks/queries.ts.

export type ProfileLite = {
  id: string;
  full_name: string | null;
  email: string;
  avatar_color: string;
};

export type MessageVM = {
  id: string;
  body: string;
  author_id: string | null;
  created_at: string;
  edited_at: string | null;
  deleted_at: string | null;
  reply_to_id: string | null;
  author: ProfileLite | null;
  replyTo: { body: string; author: ProfileLite | null } | null;
};
