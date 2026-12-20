"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import type { NotificationType } from "@/lib/supabase/database.types";

 type NotificationItem = {
  id: string;
  type: NotificationType;
  title: string;
  body: string;
  post_id: string | null;
  created_at: string;
  read_at: string | null;
};

function formatTime(timestamp: string) {
  const date = new Date(timestamp);
  const minutes = Math.max(0, Math.floor((Date.now() - date.getTime()) / 60000));
  if (minutes < 1) return "Just now";
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  return date.toLocaleDateString();
}

const LINKABLE_TYPES: NotificationType[] = [
  "post_like",
  "post_comment",
  "post_restored",
  "comment_hidden",
  "comment_removed",
  "comment_restored",
];

export default function NotificationsPage() {
  const router = useRouter();
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [updating, setUpdating] = useState(false);

  const loadNotifications = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const supabase = createClient();
      const { data: authData, error: authError } = await supabase.auth.getUser();

      if (authError || !authData.user) {
        router.replace("/auth?next=%2Fnotifications");
        return;
      }

      const isAnonymous =
        Boolean((authData.user as unknown as { is_anonymous?: boolean }).is_anonymous) ||
        authData.user.app_metadata?.provider === "anonymous";

      if (!isAnonymous) {
        setError("Please use your anonymous student account.");
        return;
      }

      const [{ data: profile, error: profileError }, { data: invited, error: inviteError }] =
        await Promise.all([
          supabase
            .from("private_profiles")
            .select("nickname")
            .eq("user_id", authData.user.id)
            .maybeSingle(),
          supabase.rpc("alias_has_active_invite"),
        ]);

      if (profileError || inviteError) {
        throw new Error("We couldn't verify your student account.");
      }

      if (!profile || !invited) {
        router.replace("/auth?next=%2Fnotifications");
        return;
      }

      const { data, error: loadError } = await supabase
        .from("notifications")
        .select("id, type, title, body, post_id, created_at, read_at")
        .order("created_at", { ascending: false })
        .limit(100);

      if (loadError) throw loadError;
      setNotifications(data ?? []);
    } catch (caughtError) {
      console.error("Notifications loading error:", caughtError);
      setError(
        caughtError instanceof Error
          ? caughtError.message
          : "We couldn't load your notifications. Please try again."
      );
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    void loadNotifications();
  }, [loadNotifications]);

  async function markAsRead(notificationId: string) {
    const target = notifications.find((item) => item.id === notificationId);
    if (!target || target.read_at || updating) return;

    setUpdating(true);
    const readAt = new Date().toISOString();

    try {
      const supabase = createClient();
      const { error: updateError } = await supabase
        .from("notifications")
        .update({ read_at: readAt })
        .eq("id", notificationId)
        .is("read_at", null);

      if (updateError) throw updateError;
      setNotifications((current) =>
        current.map((item) =>
          item.id === notificationId ? { ...item, read_at: readAt } : item
        )
      );
    } catch (caughtError) {
      setError(
        caughtError instanceof Error
          ? caughtError.message
          : "We couldn't update this notification."
      );
    } finally {
      setUpdating(false);
    }
  }

  async function markAllAsRead() {
    if (updating) return;
    const unread = notifications.filter((item) => !item.read_at);
    if (unread.length === 0) return;

    setUpdating(true);
    const readAt = new Date().toISOString();

    try {
      const supabase = createClient();
      const { error: updateError } = await supabase
        .from("notifications")
        .update({ read_at: readAt })
        .is("read_at", null);

      if (updateError) throw updateError;
      setNotifications((current) =>
        current.map((item) => item.read_at ? item : { ...item, read_at: readAt })
      );
    } catch (caughtError) {
      setError(
        caughtError instanceof Error
          ? caughtError.message
          : "We couldn't mark notifications as read."
      );
    } finally {
      setUpdating(false);
    }
  }

  const unreadCount = notifications.filter((item) => !item.read_at).length;

  return (
    <main className="min-h-[100svh] bg-[#F3F6FA] text-[#24344D]">
      <header className="sticky top-0 z-30 bg-[#3B5998] pt-[env(safe-area-inset-top)] text-white shadow-sm">
        <div className="mx-auto flex min-h-[64px] max-w-4xl items-center justify-between gap-3 px-3 sm:min-h-[68px] sm:px-6">
          <Link href="/" className="shrink-0 text-2xl font-extrabold tracking-tight sm:text-3xl">
            alias<span className="text-[#B8D2FF]">.</span>
          </Link>
          <nav className="flex items-center gap-4 text-xs font-semibold text-blue-100 sm:gap-6 sm:text-sm">
            <Link href="/" className="transition hover:text-white">Home</Link>
            <Link href="/saved" className="transition hover:text-white">Saved</Link>
            <Link href="/profile" className="transition hover:text-white">Profile</Link>
            <Link href="/rules" className="transition hover:text-white">Rules</Link>
          </nav>
        </div>
      </header>

      <div className="mx-auto w-full max-w-3xl px-3 py-6 sm:px-6 sm:py-10">
        <section className="mb-6 rounded-2xl border border-[#DCE5F0] bg-white p-5 shadow-sm sm:p-8">
          <p className="mb-2 text-xs font-bold uppercase tracking-[0.18em] text-[#6684B2]">
            Your account activity
          </p>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h1 className="text-2xl font-extrabold tracking-tight text-[#24344D] sm:text-3xl">
              Notifications
            </h1>
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={() => void markAllAsRead()}
                disabled={updating}
                className="min-h-10 rounded-lg px-3 text-xs font-bold text-[#3B5998] transition hover:bg-[#EDF2FA] disabled:opacity-50"
              >
                Mark all as read
              </button>
            )}
          </div>
          <p className="mt-3 text-sm leading-6 text-[#75849A]">
            Likes, comments and important account or moderation updates appear here.
          </p>
          {!loading && (
            <p className="mt-2 text-xs font-semibold text-[#8492A5]">
              {unreadCount} unread
            </p>
          )}
        </section>

        <section className="space-y-3">
          {loading && (
            <div className="rounded-xl border border-[#DCE5F0] bg-white p-8 text-center text-sm text-[#8492A5]">
              Loading notifications...
            </div>
          )}

          {!loading && error && (
            <div className="rounded-xl border border-red-200 bg-white p-6 text-center">
              <p role="alert" className="text-sm text-red-700">{error}</p>
              <button
                type="button"
                onClick={() => void loadNotifications()}
                className="mt-3 min-h-10 px-3 text-xs font-bold text-[#3B5998]"
              >
                Try again
              </button>
            </div>
          )}

          {!loading && !error && notifications.length === 0 && (
            <div className="rounded-xl border border-dashed border-[#C9D6E8] bg-white p-8 text-center sm:p-10">
              <p className="font-bold text-[#34445D]">You're all caught up.</p>
              <p className="mt-2 text-sm text-[#8492A5]">
                New likes, comments and important account updates will appear here.
              </p>
              <Link href="/" className="mt-5 inline-flex min-h-10 items-center rounded-lg bg-[#3B5998] px-5 py-2.5 text-sm font-bold text-white hover:bg-[#304B85]">
                Back to community
              </Link>
            </div>
          )}

          {!loading && !error && notifications.map((item) => {
            const canOpenPost = Boolean(item.post_id && LINKABLE_TYPES.includes(item.type));
            const content = (
              <div className="flex items-start gap-3">
                <span className={`mt-1 h-2.5 w-2.5 shrink-0 rounded-full ${item.read_at ? "bg-transparent" : "bg-[#3B5998]"}`} />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <h2 className="text-sm font-bold text-[#34445D]">{item.title}</h2>
                    <time className="shrink-0 text-[11px] text-[#9AA6B6]">{formatTime(item.created_at)}</time>
                  </div>
                  <p className="mt-1 whitespace-pre-wrap break-words text-sm leading-6 text-[#75849A]">{item.body}</p>
                  {canOpenPost && (
                    <span className="mt-2 inline-block text-xs font-bold text-[#3B5998]">View post â†’</span>
                  )}
                </div>
              </div>
            );

            return (
              <article
                key={item.id}
                className={`rounded-xl border bg-white p-4 shadow-sm sm:p-5 ${item.read_at ? "border-[#DCE5F0]" : "border-[#B8C9E4]"}`}
              >
                {canOpenPost ? (
                  <Link
                    href={`/#post-${item.post_id}`}
                    onClick={() => { void markAsRead(item.id); }}
                    className="block rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-[#3B5998]"
                  >
                    {content}
                  </Link>
                ) : (
                  <button
                    type="button"
                    onClick={() => void markAsRead(item.id)}
                    disabled={Boolean(item.read_at) || updating}
                    className="block w-full text-left disabled:cursor-default"
                  >
                    {content}
                  </button>
                )}
              </article>
            );
          })}
        </section>

        <footer className="py-8 text-center text-xs text-[#9AA6B6]">
          <Link href="/" className="font-semibold hover:text-[#3B5998]">â† Back to community feed</Link>
        </footer>
      </div>
    </main>
  );
}