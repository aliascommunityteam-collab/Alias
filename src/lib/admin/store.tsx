"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { toast } from "sonner";

import { createClient } from "@/lib/supabase/client";
import { HISTORY_TYPE_LABEL, REPORT_STATUS_LABEL } from "./labels";
import { SUSPENSION_DAYS, type ContentAction } from "./moderation";
import type { HistoryEntry, Post, Report, ReportStatus, User } from "./types";

type DashboardData = {
  totals: {
    users: number;
    posts: number;
    usersThisWeek: number;
    postsThisWeek: number;
    suspendedUsers: number;
  };
  users: User[];
  posts: Post[];
  comments: Post[];
  reports: Report[];
  history: HistoryEntry[];
};

interface AdminStore extends DashboardData {
  admin: { alias: string; role: string; id: string };
  loading: boolean;
  loadError: string | null;
  refresh: () => Promise<void>;
  getPost: (id: string) => Post | undefined;
  getUser: (id: string) => User | undefined;
  applyContentAction: (targetId: string, action: ContentAction) => Promise<void>;
  suspendAccount: (userId: string) => Promise<void>;
  banAccount: (userId: string) => Promise<void>;
  restoreAccount: (userId: string) => Promise<void>;
  setReportStatus: (reportId: string, status: ReportStatus) => Promise<void>;
}

const emptyData: DashboardData = {
  totals: { users: 0, posts: 0, usersThisWeek: 0, postsThisWeek: 0, suspendedUsers: 0 },
  users: [],
  posts: [],
  comments: [],
  reports: [],
  history: [],
};

const StoreContext = createContext<AdminStore | null>(null);

export function AdminStoreProvider({ children }: { children: ReactNode }) {
  const supabase = useMemo(() => createClient(), []);
  const [data, setData] = useState<DashboardData>(emptyData);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    const { data: result, error } = await supabase.rpc("alias_admin_get_dashboard");
    if (error) {
      setLoading(false);
      setLoadError(error.message);
      throw error;
    }
    if (!result || typeof result !== "object") {
      setLoading(false);
      throw new Error("The dashboard response was empty or invalid.");
    }
    setData(result as unknown as DashboardData);
    setLoading(false);
  }, [supabase]);

  useEffect(() => {
    // Load moderator-authorized records when the provider mounts.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void refresh().catch(() => undefined);
  }, [refresh]);

  const store = useMemo<AdminStore>(() => {
    const getPost = (id: string) =>
      data.posts.find((item) => item.id === id) ??
      data.comments.find((item) => item.id === id);
    const getUser = (id: string) => data.users.find((item) => item.id === id);

    const run = async (operation: () => Promise<void>, success: string) => {
      try {
        await operation();
        await refresh();
        toast.success(success);
      } catch (error) {
        toast.error(error instanceof Error ? error.message : "The moderation action failed.");
      }
    };

    return {
      ...data,
      admin: { alias: "Moderator", role: "Authorized moderator", id: "Moderator account" },
      loading,
      loadError,
      refresh,
      getPost,
      getUser,

      applyContentAction(targetId, action) {
        return run(async () => {
          const target = getPost(targetId);
          if (!target) throw new Error("The content could not be found. Refresh and try again.");
          const result =
            target.targetType === "comment"
              ? await supabase.rpc("moderate_comment", { p_comment_id: targetId, p_action: action })
              : await supabase.rpc("moderate_post", { p_post_id: targetId, p_action: action });
          if (result.error) throw result.error;
          if (!result.data) throw new Error("The content could not be found or was not changed.");
        }, HISTORY_TYPE_LABEL[action === "hide" ? "post_hidden" : action === "remove" ? "post_removed" : "post_restored"]);
      },

      suspendAccount(userId) {
        return run(async () => {
          const { data, error } = await supabase.rpc("alias_admin_manage_account", {
            p_user_id: userId,
            p_action: "suspend",
            p_days: SUSPENSION_DAYS,
            p_reason: "Suspended from the moderation console",
          });
          if (error) throw error;
          if (!data) throw new Error("The account could not be suspended.");
        }, "Account suspended");
      },

      banAccount(userId) {
        return run(async () => {
          const { data, error } = await supabase.rpc("alias_admin_manage_account", {
            p_user_id: userId,
            p_action: "ban",
            p_days: 0,
            p_reason: "Restricted indefinitely by a moderator",
          });
          if (error) throw error;
          if (!data) throw new Error("The account could not be restricted.");
        }, "Account restricted indefinitely");
      },

      restoreAccount(userId) {
        return run(async () => {
          const { data, error } = await supabase.rpc("alias_admin_manage_account", {
            p_user_id: userId,
            p_action: "restore",
            p_days: 0,
            p_reason: null,
          });
          if (error) throw error;
          if (!data) throw new Error("No active restriction was found for this account.");
        }, "Account access restored");
      },

      setReportStatus(reportId, status) {
        return run(async () => {
          const { data, error } = await supabase.rpc("update_alias_report_status", {
            p_report_id: reportId,
            p_status: status,
          });
          if (error) throw error;
          if (!data) throw new Error("The report could not be updated.");
        }, `Report marked ${REPORT_STATUS_LABEL[status].toLowerCase()}`);
      },
    };
  }, [data, loading, loadError, refresh, supabase]);

  return <StoreContext.Provider value={store}>{children}</StoreContext.Provider>;
}

export function useAdminStore(): AdminStore {
  const store = useContext(StoreContext);
  if (!store) throw new Error("useAdminStore must be used inside AdminStoreProvider");
  return store;
}
