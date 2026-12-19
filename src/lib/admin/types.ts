export type ContentStatus = "active" | "hidden" | "removed";
export type ReportStatus = "open" | "reviewing" | "resolved" | "dismissed";
export type AccountStatus = "active" | "suspended" | "banned";

export type ReportCategory =
  | "spam"
  | "threats"
  | "inappropriate"
  | "harassment"
  | "misinformation"
  | "personal_information"
  | "other";

export type PostCategory = "general" | "academics" | "campus" | "confessions" | "memes" | "questions";

export type HistoryType =
  | "post_hidden"
  | "post_removed"
  | "post_restored"
  | "account_suspended"
  | "account_banned"
  | "access_restored"
  | "report_resolved"
  | "report_dismissed"
  | "report_reopened";

export interface Post {
  id: string;
  authorId: string;
  category: PostCategory;
  body: string;
  attachment: "gif" | "image" | null;
  status: ContentStatus;
  createdAt: string;
  likes: number;
  replies: number;
  /** Reported comments are represented as moderatable content, but stay out of the Posts list. */
  targetType?: "post" | "comment";
  parentPostId?: string;
}

export interface Report {
  id: string;
  /** Parent post id. For comment reports this is the comment's parent post. */
  postId: string;
  targetId: string;
  targetAuthorId: string;
  targetType: "post" | "comment";
  category: ReportCategory;
  reason: string;
  count: number;
  createdAt: string;
  status: ReportStatus;
}

export interface Sanction {
  reason: string;
  at: string;
  until: string | null;
}

export interface User {
  id: string;
  alias: string;
  joinedAt: string;
  /** Supabase last_sign_in_at, not a live activity timestamp. */
  lastActiveAt: string | null;
  status: AccountStatus;
  sanction: Sanction | null;
  strikes: number;
}

export interface HistoryEntry {
  id: string;
  at: string;
  type: HistoryType;
  actor: string;
  targetKind: "post" | "account" | "report";
  targetId: string;
  targetUserId: string | null;
  detail: string;
}
