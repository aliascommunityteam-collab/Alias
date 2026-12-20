
export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type PostCategory =
  | "Confession"
  | "Story"
  | "School life"
  | "Question";

export type PostStatus = "published" | "hidden" | "removed";
export type PostReaction = "like" | "dislike";
export type NotificationType =
  | "post_like"
  | "post_comment"
  | "post_hidden"
  | "post_removed"
  | "post_restored"
  | "comment_hidden"
  | "comment_removed"
  | "comment_restored"
  | "account_suspended"
  | "account_banned"
  | "account_restored";
export type ProfileGender = "girl" | "boy";

export type ReportReason =
  | "bullying_harassment"
  | "personal_information"
  | "threats"
  | "inappropriate_content"
  | "spam"
  | "other";

export type ReportStatus =
  | "open"
  | "reviewing"
  | "resolved"
  | "dismissed";

type Relationship = {
  foreignKeyName: string;
  columns: string[];
  isOneToOne: boolean;
  referencedRelation: string;
  referencedColumns: string[];
};

type Table<
  Row,
  Insert,
  Update,
  Relations extends Relationship[] = []
> = {
  Row: Row;
  Insert: Insert;
  Update: Update;
  Relationships: Relations;
};

export type Database = {
  __InternalSupabase: {
    PostgrestVersion: "14.18";
  };
  public: {
    Tables: {
      posts: Table<
        {
          id: string;
          author_id: string;
          author_nickname: string | null;
          category: PostCategory;
          content: string;
          gif_id: string | null;
          status: PostStatus;
          created_at: string;
        },
        {
          id?: string;
          author_id?: string;
          author_nickname?: string | null;
          category: PostCategory;
          content: string;
          gif_id?: string | null;
          status?: PostStatus;
          created_at?: string;
        },
        {
          id?: string;
          author_id?: string;
          author_nickname?: string | null;
          category?: PostCategory;
          content?: string;
          gif_id?: string | null;
          status?: PostStatus;
          created_at?: string;
        }
      >;

      comments: Table<
        {
          id: string;
          post_id: string;
          author_id: string;
          author_nickname: string | null;
          content: string;
          status: PostStatus;
          created_at: string;
        },
        {
          id?: string;
          post_id: string;
          content: string;
          author_id?: string;
          author_nickname?: string | null;
          status?: PostStatus;
          created_at?: string;
        },
        {
          id?: string;
          post_id?: string;
          content?: string;
          author_id?: string;
          author_nickname?: string | null;
          status?: PostStatus;
          created_at?: string;
        },
        [
          {
            foreignKeyName: "comments_post_id_fkey";
            columns: ["post_id"];
            isOneToOne: false;
            referencedRelation: "posts";
            referencedColumns: ["id"];
          }
        ]
      >;

      likes: Table<
        {
          author_id: string;
          created_at: string;
          post_id: string;
          reaction: PostReaction;
        },
        {
          author_id?: string;
          created_at?: string;
          post_id: string;
          reaction?: PostReaction;
        },
        {
          author_id?: string;
          created_at?: string;
          post_id?: string;
          reaction?: PostReaction;
        },
        [
          {
            foreignKeyName: "likes_post_id_fkey";
            columns: ["post_id"];
            isOneToOne: false;
            referencedRelation: "posts";
            referencedColumns: ["id"];
          }
        ]
      >;

      saved_posts: Table<
        {
          created_at: string;
          post_id: string;
          user_id: string;
        },
        {
          created_at?: string;
          post_id: string;
          user_id?: string;
        },
        {
          created_at?: string;
          post_id?: string;
          user_id?: string;
        },
        [
          {
            foreignKeyName: "saved_posts_post_id_fkey";
            columns: ["post_id"];
            isOneToOne: false;
            referencedRelation: "posts";
            referencedColumns: ["id"];
          }
        ]
      >;

      post_polls: Table<
        {
          created_at: string;
          options: string[];
          post_id: string;
        },
        {
          created_at?: string;
          options: string[];
          post_id: string;
        },
        {
          created_at?: string;
          options?: string[];
          post_id?: string;
        },
        [
          {
            foreignKeyName: "post_polls_post_id_fkey";
            columns: ["post_id"];
            isOneToOne: true;
            referencedRelation: "posts";
            referencedColumns: ["id"];
          }
        ]
      >;

      post_poll_votes: Table<
        {
          created_at: string;
          option_index: number;
          poll_id: string;
          user_id: string;
        },
        {
          created_at?: string;
          option_index: number;
          poll_id: string;
          user_id?: string;
        },
        {
          created_at?: string;
          option_index?: number;
          poll_id?: string;
          user_id?: string;
        },
        [
          {
            foreignKeyName: "post_poll_votes_poll_id_fkey";
            columns: ["poll_id"];
            isOneToOne: false;
            referencedRelation: "post_polls";
            referencedColumns: ["post_id"];
          }
        ]
      >;

      notifications: Table<
        {
          id: string;
          recipient_id: string;
          type: NotificationType;
          title: string;
          body: string;
          post_id: string | null;
          created_at: string;
          read_at: string | null;
        },
        {
          id?: string;
          recipient_id: string;
          type: NotificationType;
          title: string;
          body: string;
          post_id?: string | null;
          created_at?: string;
          read_at?: string | null;
        },
        {
          read_at?: string | null;
        }
      >;
      reports: Table<
        {
          comment_id: string | null;
          created_at: string;
          details: string | null;
          id: string;
          post_id: string | null;
          reason: ReportReason;
          reporter_id: string;
          status: ReportStatus;
        },
        {
          comment_id?: string | null;
          created_at?: string;
          details?: string | null;
          id?: string;
          post_id?: string | null;
          reason: ReportReason;
          reporter_id?: string;
          status?: ReportStatus;
        },
        {
          comment_id?: string | null;
          created_at?: string;
          details?: string | null;
          id?: string;
          post_id?: string | null;
          reason?: ReportReason;
          reporter_id?: string;
          status?: ReportStatus;
        },
        [
          {
            foreignKeyName: "reports_comment_id_fkey";
            columns: ["comment_id"];
            isOneToOne: false;
            referencedRelation: "comments";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "reports_post_id_fkey";
            columns: ["post_id"];
            isOneToOne: false;
            referencedRelation: "posts";
            referencedColumns: ["id"];
          }
        ]
      >;

      profile_avatars: Table<
        {
          user_id: string;
          avatar_path: string;
          updated_at: string;
        },
        {
          user_id: string;
          avatar_path: string;
          updated_at?: string;
        },
        {
          user_id?: string;
          avatar_path?: string;
          updated_at?: string;
        }
      >;

      private_profiles: Table<
        {
          age: number | null;
          created_at: string;
          gender: ProfileGender | null;
          nickname: string;
          real_name: string;
          updated_at: string;
          user_id: string;
        },
        {
          age?: number | null;
          created_at?: string;
          gender?: ProfileGender | null;
          nickname: string;
          real_name: string;
          updated_at?: string;
          user_id: string;
        },
        {
          age?: number | null;
          created_at?: string;
          gender?: ProfileGender | null;
          nickname?: string;
          real_name?: string;
          updated_at?: string;
          user_id?: string;
        }
      >;
    };

    Views: Record<never, never>;

    Functions: {
      alias_has_active_invite: {
        Args: Record<PropertyKey, never>;
        Returns: boolean;
      };

      alias_is_moderator: {
        Args: Record<PropertyKey, never>;
        Returns: boolean;
      };

      alias_user_is_suspended: {
        Args: Record<PropertyKey, never>;
        Returns: boolean;
      };

      complete_alias_onboarding: {
        Args: {
          p_invite_code: string;
          p_real_name: string;
          p_nickname: string;
          p_age: number;
          p_gender: string;
        };
        Returns: boolean;
      };

      create_alias_poll_post: {
        Args: {
          p_category: string;
          p_content: string;
          p_options: string[];
        };
        Returns: string;
      };

      create_alias_invite: {
        Args: {
          p_max_uses?: number;
          p_expires_in_days?: number;
        };
        Returns: string;
      };

      get_post_stats: {
        Args: {
          p_post_ids: string[];
        };
        Returns: {
          post_id: string;
          like_count: number;
          comment_count: number;
        }[];
      };

      get_post_reaction_stats: {
        Args: {
          p_post_ids: string[];
        };
        Returns: {
          post_id: string;
          like_count: number;
          dislike_count: number;
          comment_count: number;
        }[];
      };

      get_post_poll_results: {
        Args: {
          p_post_ids: string[];
        };
        Returns: {
          post_id: string;
          option_index: number;
          option_text: string;
          vote_count: number;
          my_vote: boolean;
        }[];
      };

      toggle_alias_post_reaction: {
        Args: {
          p_post_id: string;
          p_reaction: PostReaction;
        };
        Returns: PostReaction | null;
      };

      moderate_post: {
        Args: {
          p_post_id: string;
          p_action: string;
        };
        Returns: boolean;
      };

      moderate_comment: {
        Args: {
          p_comment_id: string;
          p_action: string;
        };
        Returns: boolean;
      };

      moderate_reported_author: {
        Args: {
          p_report_id: string;
          p_days: number;
        };
        Returns: boolean;
      };

      alias_admin_get_dashboard: {
        Args: Record<PropertyKey, never>;
        Returns: Json;
      };

      alias_admin_manage_account: {
        Args: {
          p_user_id: string;
          p_action: string;
          p_days?: number;
          p_reason?: string | null;
        };
        Returns: boolean;
      };

      update_alias_report_status: {
        Args: {
          p_report_id: string;
          p_status: string;
        };
        Returns: boolean;
      };
    };

    Enums: Record<never, never>;

    CompositeTypes: Record<never, never>;
  };
};
