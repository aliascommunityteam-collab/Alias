
"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import NotificationLink from "@/components/NotificationLink";
import { fetchAvatarUrls } from "@/lib/avatars";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import PostCard, { type PollData, type PollOptionResult } from "@/components/PostCard";
import type {
  PostCategory,
  PostReaction,
} from "@/lib/supabase/database.types";
import { fetchGiphyByIds, type GiphyMedia } from "@/lib/giphy";

type Post = {
  id: string;
  author_id: string;
  category: PostCategory;
  content: string;
  created_at: string;
  author_nickname: string | null;
  author_avatar_url: string | null;
  gif_id: string | null;
};

export default function SavedPage() {
  const router = useRouter();

  const [posts, setPosts] = useState<Post[]>([]);
  const [loading, setLoading] = useState(true);
  const [pageError, setPageError] = useState("");

  const [postStats, setPostStats] = useState<
    Record<string, { likes: number; dislikes: number; comments: number }>
  >({});

  const [reactionsByPostId, setReactionsByPostId] = useState<
    Record<string, PostReaction | null>
  >({});

  const [gifMedia, setGifMedia] = useState<Record<string, GiphyMedia>>({});  const [pollsByPostId, setPollsByPostId] = useState<Record<string, PollData>>({});


  useEffect(() => {
    let active = true;

    async function loadSavedPosts() {
      try {
        const supabase = createClient();

        // Verify the current session.
        const { data: authData, error: authError } =
          await supabase.auth.getUser();

        if (!active) return;

        if (authError || !authData.user) {
          router.replace("/auth?next=%2Fsaved");
          return;
        }

        const isAnonymous =
          Boolean(
            (authData.user as unknown as { is_anonymous?: boolean })
              .is_anonymous
          ) || authData.user.app_metadata?.provider === "anonymous";

        if (!isAnonymous) {
          setPageError("Please use your anonymous student account.");
          return;
        }

        // Verify the private profile and active invitation.
        const [{ data: profile, error: profileError }, { data: invited, error: inviteError }] =
          await Promise.all([
            supabase
              .from("private_profiles")
              .select("nickname")
              .eq("user_id", authData.user.id)
              .maybeSingle(),

            supabase.rpc("alias_has_active_invite"),
          ]);

        if (!active) return;

        if (profileError || inviteError) {
          throw new Error("We couldn't verify your student account.");
        }

        if (!profile || !invited) {
          router.replace("/auth?next=%2Fsaved");
          return;
        }

        // RLS ensures this query returns only this user's saved posts.
        const { data: savedRows, error: savedError } = await supabase
          .from("saved_posts")
          .select("post_id, created_at")
          .order("created_at", { ascending: false });

        if (!active) return;

        if (savedError) throw savedError;

        const postIds = (savedRows ?? []).map((item) => item.post_id);

        if (postIds.length === 0) {
          setPosts([]);
          setPostStats({});
          setReactionsByPostId({});
          setGifMedia({});
          setPollsByPostId({});
          return;
        }

        // Only display posts that are still published.
        const { data: postsData, error: postsError } = await supabase
          .from("posts")
          .select("id, author_id, category, content, created_at, author_nickname, gif_id")
          .in("id", postIds)
          .eq("status", "published");

        if (!active) return;

        if (postsError) throw postsError;

        // Preserve the order in which the user saved the posts.
        const postsById = new Map(
          (postsData ?? []).map((post) => [
            post.id,
            {
              ...post,
              author_avatar_url: null as string | null,
              category: post.category as PostCategory,
            },
          ])
        );

        const orderedPostsWithoutAvatars = postIds
          .map((id) => postsById.get(id))
          .filter((post): post is Post => post !== undefined);
        const avatarUrls = await fetchAvatarUrls(
          supabase,
          [...new Set(orderedPostsWithoutAvatars.map((post) => post.author_id))]
        );
        if (!active) return;

        const orderedPosts = orderedPostsWithoutAvatars.map((post) => ({
          ...post,
          author_avatar_url: avatarUrls[post.author_id] ?? null,
        }));

        setPosts(orderedPosts);

        if (orderedPosts.length === 0) {
          setPostStats({});
          setReactionsByPostId({});
          setGifMedia({});
          setPollsByPostId({});
          return;
        }

        const visiblePostIds = orderedPosts.map((post) => post.id);

        // Load reaction/comment counts and the user's own reactions.
        const [statsResult, reactionsResult, pollsResult] = await Promise.all([
          supabase.rpc("get_post_reaction_stats", {
            p_post_ids: visiblePostIds,
          }),

          supabase
            .from("likes")
            .select("post_id, reaction")
            .in("post_id", visiblePostIds)
            .eq("author_id", authData.user.id),

          supabase
            .from("post_polls")
            .select("post_id, options")
            .in("post_id", visiblePostIds),
        ]);

        if (!active) return;

        if (statsResult.error) throw statsResult.error;
        if (reactionsResult.error) {
  console.warn(
    "Could not load saved-post reactions:",
    reactionsResult.error.message
  );
}

        const nextStats: Record<
          string,
          { likes: number; dislikes: number; comments: number }
        > = {};

        for (const item of statsResult.data ?? []) {
          nextStats[item.post_id] = {
            likes: Number(item.like_count ?? 0),
            dislikes: Number(item.dislike_count ?? 0),
            comments: Number(item.comment_count ?? 0),
          };
        }

        setPostStats(nextStats);

        const nextReactions: Record<string, PostReaction | null> = {};

        for (const item of reactionsResult.data ?? []) {
          nextReactions[item.post_id] = item.reaction;
        }

        setReactionsByPostId(nextReactions);
        const pollPostIds = (pollsResult.data ?? []).map((item) => item.post_id);
        let pollResults: PollOptionResult[] = [];

        if (pollsResult.error) {
          console.warn("Could not load saved polls:", pollsResult.error.message);
        } else if (pollPostIds.length > 0) {
          const { data: results, error: resultsError } = await supabase.rpc(
            "get_post_poll_results",
            { p_post_ids: pollPostIds }
          );

          if (!active) return;

          if (resultsError) {
            console.warn("Could not load saved poll results:", resultsError.message);
          } else {
            pollResults = results ?? [];
          }
        }

        const nextPolls: Record<string, PollData> = {};
        for (const item of pollsResult.data ?? []) {
          nextPolls[item.post_id] = {
            options: item.options,
            results: pollResults.filter(
              (result) => result.post_id === item.post_id
            ),
          };
        }
        setPollsByPostId(nextPolls);

        // Load GIFs separately so a GIF service issue doesn't hide the posts.
        const gifIds = orderedPosts
          .map((post) => post.gif_id)
          .filter((id): id is string => Boolean(id));

        if (gifIds.length > 0) {
          try {
            const resolvedGifs = await fetchGiphyByIds(gifIds);

            if (active) {
              setGifMedia(resolvedGifs);
            }
          } catch {
            if (active) {
              setGifMedia({});
            }
          }
        } else {
          setGifMedia({});
        }
          } catch (caughtError: unknown) {
        console.error("Saved page loading error:", caughtError);

        if (active) {
          let message = "Unknown error";

          if (caughtError instanceof Error) {
            message = caughtError.message;
          } else if (
            typeof caughtError === "object" &&
            caughtError !== null &&
            "message" in caughtError
          ) {
            message = String(caughtError.message);
          }

          setPageError(message);
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }

    }

    void loadSavedPosts();

    return () => {
      active = false;
    };
  }, [router]);

  function removeSavedPost(postId: string) {
    setPosts((currentPosts) =>
      currentPosts.filter((post) => post.id !== postId)
    );
  }

  return (
    <main className="min-h-[100svh] bg-[#F3F6FA] text-[#24344D]">
      <header className="sticky top-0 z-30 bg-[#3B5998] pt-[env(safe-area-inset-top)] text-white shadow-sm">
        <div className="mx-auto flex min-h-[64px] max-w-4xl items-center justify-between gap-3 px-3 sm:min-h-[68px] sm:px-6">
          <Link
            href="/"
            className="shrink-0 text-2xl font-extrabold tracking-tight sm:text-3xl"
          >
            alias<span className="text-[#B8D2FF]">.</span>
          </Link>

          <nav className="flex items-center gap-4 text-xs font-semibold text-blue-100 sm:gap-6 sm:text-sm">
  <Link href="/" className="transition hover:text-white">
    Home
  </Link>

  <Link href="/rules" className="transition hover:text-white">
    Rules
  </Link>

  <Link href="/profile" className="transition hover:text-white">Profile</Link>
  <NotificationLink />
</nav>
        </div>
      </header>

      <div className="mx-auto w-full max-w-3xl px-3 py-6 sm:px-6 sm:py-10">
        <section className="mb-6 rounded-2xl border border-[#DCE5F0] bg-white p-5 shadow-sm sm:mb-8 sm:p-8">
          <p className="mb-2 text-xs font-bold uppercase tracking-[0.18em] text-[#6684B2]">
            Your personal collection
          </p>

          <h1 className="text-2xl font-extrabold tracking-tight text-[#24344D] sm:text-3xl">
            Saved posts
          </h1>

          <p className="mt-3 text-sm leading-6 text-[#75849A]">
            Posts you save are private. Only you can see this collection.
          </p>
        </section>

        <section>
          <div className="mb-5 flex items-center justify-between gap-3">
            <h2 className="text-lg font-bold text-[#34445D]">
              Your bookmarks
            </h2>

            {!loading && !pageError && (
              <span className="rounded-lg border border-[#DCE5F0] bg-white px-3 py-2 text-xs font-semibold text-[#3B5998]">
                {posts.length} {posts.length === 1 ? "post" : "posts"}
              </span>
            )}
          </div>

          <div className="space-y-4">
            {loading && (
              <div className="rounded-xl border border-[#DCE5F0] bg-white p-8 text-center text-sm text-[#8492A5]">
                Loading your saved posts...
              </div>
            )}

            {!loading && pageError && (
              <div className="rounded-xl border border-[#DCE5F0] bg-white p-6 text-center">
                <p role="alert" className="text-sm text-red-600">
                  {pageError}
                </p>

                <button
                  type="button"
                  onClick={() => window.location.reload()}
                  className="mt-3 inline-flex min-h-10 items-center px-3 text-xs font-bold text-[#3B5998]"
                >
                  Try again
                </button>
              </div>
            )}

            {!loading && !pageError && posts.length === 0 && (
              <div className="rounded-xl border border-dashed border-[#C9D6E8] bg-white p-8 text-center sm:p-10">
                <p className="text-base font-bold text-[#34445D]">
                  Nothing saved yet.
                </p>

                <p className="mt-2 text-sm leading-6 text-[#8492A5]">
                  Browse the community feed and save posts you'd like to keep.
                </p>

                <Link
                  href="/"
                  className="mt-5 inline-flex min-h-11 items-center rounded-lg bg-[#3B5998] px-5 py-2.5 text-sm font-bold text-white transition hover:bg-[#304B85]"
                >
                  Explore the feed
                </Link>
              </div>
            )}

            {!loading &&
              !pageError &&
              posts.map((post) => (
                <PostCard
                  key={post.id}
                  post={post}
                  initialLikeCount={postStats[post.id]?.likes ?? 0}
                  initialDislikeCount={postStats[post.id]?.dislikes ?? 0}
                  initialCommentCount={postStats[post.id]?.comments ?? 0}
                  initialReaction={reactionsByPostId[post.id] ?? null}
                  initialSaved={true}
                  onUnsave={removeSavedPost}
                  gif={post.gif_id ? gifMedia[post.gif_id] ?? null : null}
                  poll={pollsByPostId[post.id] ?? null}
                />
              ))}
          </div>
        </section>

        <footer className="py-8 text-center text-xs text-[#9AA6B6]">
          <Link
            href="/"
            className="font-semibold hover:text-[#3B5998]"
          >
            ← Back to community feed
          </Link>
        </footer>
      </div>
    </main>
  );
}
