import { createFileRoute } from "@tanstack/react-router";
import { Film, ImageIcon, SearchX } from "lucide-react";
import { z } from "zod";

import { AliasAvatar } from "@/components/admin/alias-avatar";
import { FilterSelect, SearchInput } from "@/components/admin/controls";
import { DataTable, type Column } from "@/components/admin/data-table";
import { EmptyState } from "@/components/admin/empty-state";
import { ActionMenu, useModeration } from "@/components/admin/moderation-actions";
import { Page, PageHeader, Panel, Toolbar } from "@/components/admin/page";
import { PostSheet } from "@/components/admin/post-sheet";
import { ContentStatusBadge } from "@/components/admin/status-badge";
import { formatShort } from "@/lib/admin/format";
import { pageHead } from "@/lib/admin/head";
import {
  CONTENT_STATUSES,
  CONTENT_STATUS_LABEL,
  POST_CATEGORIES,
  POST_CATEGORY_LABEL,
} from "@/lib/admin/labels";
import { formatNumber } from "@/lib/admin/format";
import { useAdminStore } from "@/lib/admin/store";
import type { Post } from "@/lib/admin/types";

const searchSchema = z.object({
  q: z.string().optional(),
  category: z.string().optional(),
  status: z.string().optional(),
  id: z.string().optional(),
});

export const Route = createFileRoute("/posts")({
  validateSearch: searchSchema,
  head: () => pageHead("Posts", "Browse Alias posts, filter by category and status, and moderate content."),
  component: PostsPage,
});

function PostsPage() {
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const { posts, reports, getUser, totals } = useAdminStore();
  const { contentItems, accountItems, dialog } = useModeration();

  const setSearch = (patch: z.infer<typeof searchSchema>) =>
    navigate({ to: ".", search: (prev) => ({ ...prev, ...patch }), replace: true });

  const category = POST_CATEGORIES.find((c) => c === search.category) ?? "all";
  const status = CONTENT_STATUSES.find((s) => s === search.status) ?? "all";
  const q = search.q ?? "";
  const needle = q.trim().toLowerCase();

  const rows = posts.filter((p) => {
    if (category !== "all" && p.category !== category) return false;
    if (status !== "all" && p.status !== status) return false;
    if (!needle) return true;
    return [p.id, p.body, getUser(p.authorId)?.alias ?? ""].join(" ").toLowerCase().includes(needle);
  });

  const reportCount = (postId: string) =>
    reports.filter((r) => r.postId === postId).reduce((sum, r) => sum + r.count, 0);

  const columns: Column<Post>[] = [
    {
      id: "post",
      header: "Post",
      className: "w-full max-w-0 min-w-56",
      cell: (p) => (
        <span className="flex items-center gap-2">
          <span className="shrink-0 font-mono text-xs text-subtle-foreground">{p.id}</span>
          <span className="min-w-0 truncate">{p.body}</span>
          {p.attachment === "gif" && <Film className="size-3.5 shrink-0 text-subtle-foreground" aria-label="GIF attached" />}
          {p.attachment === "image" && <ImageIcon className="size-3.5 shrink-0 text-subtle-foreground" aria-label="Image attached" />}
        </span>
      ),
    },
    {
      id: "author",
      header: "Author",
      cell: (p) => {
        const alias = getUser(p.authorId)?.alias ?? "Unknown";
        return (
          <span className="flex items-center gap-2 whitespace-nowrap">
            <AliasAvatar alias={alias} className="size-5 text-[9px]" />
            {alias}
          </span>
        );
      },
    },
    {
      id: "category",
      header: "Category",
      className: "hidden whitespace-nowrap text-muted-foreground md:table-cell",
      cell: (p) => POST_CATEGORY_LABEL[p.category],
    },
    { id: "status", header: "Status", cell: (p) => <ContentStatusBadge status={p.status} /> },
    {
      id: "reports",
      header: "Reports",
      className: "hidden text-right tabular-nums sm:table-cell",
      cell: (p) => {
        const n = reportCount(p.id);
        return n === 0 ? <span className="text-subtle-foreground">—</span> : n;
      },
    },
    {
      id: "posted",
      header: "Posted",
      className: "hidden whitespace-nowrap text-muted-foreground lg:table-cell",
      cell: (p) => formatShort(p.createdAt),
    },
    {
      id: "actions",
      header: <span className="sr-only">Actions</span>,
      className: "w-10 px-2 text-right",
      cell: (p) => {
        const author = getUser(p.authorId);
        return (
          <ActionMenu
            label={`Actions for ${p.id}`}
            groups={[
              { title: "Content", items: contentItems(p) },
              { title: "Account", items: author ? accountItems(author) : [] },
            ]}
          />
        );
      },
    },
  ];

  const filtersActive = category !== "all" || status !== "all" || needle !== "";

  return (
    <Page>
      <PageHeader title="Posts" description="Browse what students have posted and moderate individual posts." />

      <Toolbar>
        <SearchInput value={q} onChange={(v) => setSearch({ q: v || undefined })} placeholder="Search posts" />
        <FilterSelect
          label="Category"
          value={category}
          onChange={(v) => setSearch({ category: v === "all" ? undefined : v })}
          options={[
            { value: "all", label: "All" },
            ...POST_CATEGORIES.map((c) => ({ value: c, label: POST_CATEGORY_LABEL[c] })),
          ]}
        />
        <FilterSelect
          label="Status"
          value={status}
          onChange={(v) => setSearch({ status: v === "all" ? undefined : v })}
          options={[
            { value: "all", label: "All" },
            ...CONTENT_STATUSES.map((s) => ({ value: s, label: CONTENT_STATUS_LABEL[s] })),
          ]}
        />
      </Toolbar>

      <Panel>
        <DataTable
          label="Posts"
          columns={columns}
          rows={rows}
          rowKey={(p) => p.id}
          selectedKey={search.id}
          onRowClick={(p) => setSearch({ id: p.id })}
          empty={
            <EmptyState
              icon={SearchX}
              title="No posts match"
              description={
                filtersActive ? "Try a different search, category or status." : "There are no posts yet."
              }
            />
          }
        />
        <div className="border-t border-border px-3.5 py-2 text-xs text-subtle-foreground">
          Showing {rows.length} of {posts.length} loaded posts · {formatNumber(totals.posts)} posts in the community
        </div>
      </Panel>

      <PostSheet post={posts.find((p) => p.id === search.id)} onClose={() => setSearch({ id: undefined })} />
      {dialog}
    </Page>
  );
}
