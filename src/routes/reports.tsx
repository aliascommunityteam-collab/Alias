import { Link, createFileRoute } from "@tanstack/react-router";
import { ArrowLeft, Flag, Info, RefreshCw, SearchX, UserRound, FileText } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { z } from "zod";

import { AliasAvatar } from "@/components/admin/alias-avatar";
import { FilterSelect, SearchInput } from "@/components/admin/controls";
import { EmptyState } from "@/components/admin/empty-state";
import { ActionButton, ActionMenu, useModeration } from "@/components/admin/moderation-actions";
import { Field, SectionLabel } from "@/components/admin/page";
import { PostContent } from "@/components/admin/post-content";
import {
  AccountStatusBadge,
  ContentStatusBadge,
  ReportStatusBadge,
} from "@/components/admin/status-badge";
import { Button } from "@/components/ui/button";
import { DropdownMenuItem } from "@/components/ui/dropdown-menu";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { formatFull, formatShort } from "@/lib/admin/format";
import { pageHead } from "@/lib/admin/head";
import {
  POST_CATEGORY_LABEL,
  REPORT_CATEGORIES,
  REPORT_CATEGORY_LABEL,
  REPORT_STATUSES,
  REPORT_STATUS_LABEL,
} from "@/lib/admin/labels";
import { useAdminStore } from "@/lib/admin/store";
import type { Report, ReportStatus } from "@/lib/admin/types";
import { cn } from "@/lib/utils";

const searchSchema = z.object({
  q: z.string().optional(),
  status: z.string().optional(),
  category: z.string().optional(),
  sort: z.string().optional(),
  id: z.string().optional(),
});

export const Route = createFileRoute("/reports")({
  validateSearch: searchSchema,
  head: () =>
    pageHead("Reports", "Review the Alias report queue: inspect reported content and take moderation action."),
  component: ReportsPage,
});

const SORTS = [
  { value: "newest", label: "Newest" },
  { value: "oldest", label: "Oldest" },
  { value: "most", label: "Most reported" },
];

function ReportsPage() {
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const { reports, getPost, getUser, refresh: refreshDashboard } = useAdminStore();
  const [loading, setLoading] = useState(false);

  const setSearch = (patch: z.infer<typeof searchSchema>) =>
    navigate({ to: ".", search: (prev) => ({ ...prev, ...patch }), replace: true });

  const status = REPORT_STATUSES.find((s) => s === search.status) ?? "all";
  const category = REPORT_CATEGORIES.find((c) => c === search.category) ?? "all";
  const sort = SORTS.find((s) => s.value === search.sort)?.value ?? "newest";
  const q = search.q ?? "";

  const needle = q.trim().toLowerCase();
  const matching = reports.filter((r) => {
    if (category !== "all" && r.category !== category) return false;
    if (!needle) return true;
    const parent = getPost(r.postId);
    const target = getPost(r.targetId) ?? parent;
    const alias = getUser(r.targetAuthorId)?.alias ?? (target ? getUser(target.authorId)?.alias ?? "" : "");
    return [r.id, r.reason, REPORT_CATEGORY_LABEL[r.category], target?.body ?? "", alias]
      .join(" ")
      .toLowerCase()
      .includes(needle);
  });
  const filtered = matching
    .filter((r) => status === "all" || r.status === status)
    .sort((a, b) =>
      sort === "most"
        ? b.count - a.count || b.createdAt.localeCompare(a.createdAt)
        : sort === "oldest"
          ? a.createdAt.localeCompare(b.createdAt)
          : b.createdAt.localeCompare(a.createdAt),
    );

  // On wide screens the first report is shown when none has been picked yet.
  const explicit = reports.find((r) => r.id === search.id);
  const selected = explicit ?? filtered[0];

  const refresh = () => {
    setLoading(true);
    void refreshDashboard()
      .then(() => toast.success("Report queue refreshed"))
      .catch(() => toast.error("The report queue could not be refreshed."))
      .finally(() => setLoading(false));
  };

  const filtersActive = status !== "all" || category !== "all" || needle !== "";

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex min-h-0 flex-1">
        {/* Queue */}
        <section
          aria-label="Report queue"
          className={cn(
            "min-w-0 flex-col border-border lg:flex lg:w-[27rem] lg:shrink-0 lg:border-r",
            explicit ? "hidden" : "flex w-full",
          )}
        >
          <div className="space-y-2.5 border-b border-border px-3.5 py-3">
            <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
              <div className="min-w-0">
                <h1 className="truncate text-[15px] font-semibold tracking-tight">Report queue</h1>
                <p className="truncate text-xs text-muted-foreground">
                  Only authorized moderators can load or act on these reports.
                </p>
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={refresh}
                disabled={loading}
                className="h-7 gap-1.5 bg-surface px-2 text-xs shadow-none hover:bg-surface-hover"
              >
                <RefreshCw className={cn("size-3!", loading && "animate-spin")} />
                Refresh
              </Button>
            </div>

            <Tabs
              value={status}
              onValueChange={(v) => setSearch({ status: v === "all" ? undefined : v, id: undefined })}
            >
              <TabsList className="h-8 w-full justify-start gap-0.5 overflow-x-auto bg-transparent p-0">
                {(["all", ...REPORT_STATUSES] as const).map((s) => (
                  <TabsTrigger
                    key={s}
                    value={s}
                    className="h-7 gap-1.5 rounded-md px-2 text-[13px] font-normal text-muted-foreground transition-colors hover:text-foreground data-[state=active]:bg-muted data-[state=active]:font-medium data-[state=active]:shadow-none"
                  >
                    {s === "all" ? "All" : REPORT_STATUS_LABEL[s]}
                    <span className="text-[11px] tabular-nums text-subtle-foreground">
                      {s === "all" ? matching.length : matching.filter((r) => r.status === s).length}
                    </span>
                  </TabsTrigger>
                ))}
              </TabsList>
            </Tabs>

            <SearchInput
              value={q}
              onChange={(v) => setSearch({ q: v || undefined, id: undefined })}
              placeholder="Search reports"
              className="sm:max-w-none"
            />
            <div className="flex flex-wrap gap-2">
              <FilterSelect
                label="Category"
                value={category}
                onChange={(v) => setSearch({ category: v === "all" ? undefined : v, id: undefined })}
                options={[
                  { value: "all", label: "All" },
                  ...REPORT_CATEGORIES.map((c) => ({ value: c, label: REPORT_CATEGORY_LABEL[c] })),
                ]}
              />
              <FilterSelect
                label="Sort"
                value={sort}
                onChange={(v) => setSearch({ sort: v === "newest" ? undefined : v })}
                options={SORTS}
              />
            </div>
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto">
            {loading ? (
              <ul aria-label="Loading reports">
                {Array.from({ length: 7 }, (_, i) => (
                  <li key={i} className="space-y-2 border-b border-border px-3.5 py-3">
                    <Skeleton className="h-3 w-28" />
                    <Skeleton className="h-3.5 w-full" />
                    <Skeleton className="h-3 w-40" />
                  </li>
                ))}
              </ul>
            ) : filtered.length === 0 ? (
              <EmptyState
                icon={filtersActive ? SearchX : Flag}
                title={filtersActive ? "No reports match" : "The queue is clear"}
                description={
                  filtersActive
                    ? "Try a different search, status or category."
                    : "New reports from students will appear here."
                }
                action={
                  filtersActive && (
                    <Button
                      variant="outline"
                      size="sm"
                      className="h-7 bg-surface text-xs shadow-none"
                      onClick={() =>
                        setSearch({ q: undefined, status: undefined, category: undefined, id: undefined })
                      }
                    >
                      Clear filters
                    </Button>
                  )
                }
              />
            ) : (
              <ul>
                {filtered.map((r) => (
                  <QueueItem
                    key={r.id}
                    report={r}
                    selected={r.id === selected?.id}
                    onSelect={() => setSearch({ id: r.id })}
                  />
                ))}
              </ul>
            )}
          </div>
          <div className="border-t border-border px-3.5 py-2 text-xs text-subtle-foreground">
            {filtered.length} of {reports.length} reports
          </div>
        </section>

        {/* Details */}
        <section
          aria-label="Report details"
          className={cn("min-w-0 flex-1 flex-col lg:flex", explicit ? "flex" : "hidden")}
        >
          {selected ? (
            <ReportDetail report={selected} onBack={() => setSearch({ id: undefined })} />
          ) : (
            <div className="flex flex-1 items-center justify-center">
              <EmptyState
                icon={Flag}
                title="No report selected"
                description="Pick a report from the queue to see its details and moderation actions."
              />
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

function QueueItem({
  report,
  selected,
  onSelect,
}: {
  report: Report;
  selected: boolean;
  onSelect: () => void;
}) {
  const { getPost, getUser } = useAdminStore();
  const parentPost = getPost(report.postId);
  const post = report.targetType === "comment" ? getPost(report.targetId) : parentPost;
  const author = getUser(report.targetAuthorId) ?? (post ? getUser(post.authorId) : undefined);

  return (
    <li>
      <button
        type="button"
        onClick={onSelect}
        aria-current={selected ? "true" : undefined}
        className={cn(
          "relative block w-full border-b border-border px-3.5 py-2.5 text-left outline-hidden transition-colors hover:bg-surface-hover focus-visible:bg-surface-hover",
          selected && "bg-primary-soft hover:bg-primary-soft",
        )}
      >
        {selected && <span className="absolute inset-y-0 left-0 w-0.5 bg-primary" aria-hidden />}
        <span className="flex items-center gap-2">
          <span className="min-w-0 truncate text-[11px] font-medium uppercase tracking-wider text-primary-text">
            {REPORT_CATEGORY_LABEL[report.category]}
          </span>
          <span className="ml-auto shrink-0 text-xs tabular-nums text-subtle-foreground">
            {formatShort(report.createdAt)}
          </span>
        </span>
        <span className="mt-1 block truncate text-[13px] text-foreground">{post?.body}</span>
        <span className="mt-1.5 flex items-center gap-1.5">
          <span className="min-w-0 truncate text-xs text-muted-foreground">
            {author?.alias} · {report.count} {report.count === 1 ? "report" : "reports"}
          </span>
          <span className="ml-auto flex shrink-0 items-center gap-1.5">
            {post && <ContentStatusBadge status={post.status} />}
            <ReportStatusBadge status={report.status} />
          </span>
        </span>
      </button>
    </li>
  );
}

const CONTENT_NOTE = {
  hidden: "This content is hidden from students while it's reviewed. Restore it or remove it.",
  removed: "This content has been removed and is no longer visible to students. It can still be restored.",
} as const;

function ReportDetail({ report, onBack }: { report: Report; onBack: () => void }) {
  const { getPost, getUser, setReportStatus } = useAdminStore();
  const { contentItems, accountItems, dialog } = useModeration();
  const parentPost = getPost(report.postId);
  const post = report.targetType === "comment" ? getPost(report.targetId) : parentPost;
  const author = getUser(report.targetAuthorId) ?? (post ? getUser(post.authorId) : undefined);

  const accountAll = author ? accountItems(author) : [];
  const accountPrimary = accountAll.filter((i) => i.key !== "ban");
  const accountMore = accountAll.filter((i) => i.key === "ban");

  return (
    <>
      <header className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 border-b border-border px-4 py-3 sm:px-5">
        <div className="flex min-w-0 items-center gap-2">
          <Button
            variant="ghost"
            size="icon"
            onClick={onBack}
            aria-label="Back to queue"
            className="size-7 shrink-0 text-muted-foreground lg:hidden"
          >
            <ArrowLeft />
          </Button>
          <div className="min-w-0">
            <h2 className="truncate text-[15px] font-semibold tracking-tight">
              {REPORT_CATEGORY_LABEL[report.category]}
            </h2>
            <p className="truncate text-xs text-muted-foreground">
              <span className="font-mono">{report.id}</span> ·{" "}
              {report.targetType === "post" ? "Post report" : "Comment report"} ·{" "}
              {formatShort(report.createdAt)}
            </p>
          </div>
        </div>
        <Select
          value={report.status}
          onValueChange={(v) => setReportStatus(report.id, v as ReportStatus)}
        >
          <SelectTrigger
            aria-label="Report status"
            className="h-8 w-32 bg-surface text-[13px] shadow-none hover:bg-surface-hover"
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent align="end">
            {REPORT_STATUSES.map((s) => (
              <SelectItem key={s} value={s} className="text-[13px]">
                {REPORT_STATUS_LABEL[s]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto max-w-2xl space-y-6 px-4 py-5 sm:px-5">
          <div className="space-y-2">
            <SectionLabel>Reported content</SectionLabel>
            {post ? (
              <PostContent post={post} author={author} />
            ) : (
              <p className="text-[13px] text-muted-foreground">This content is no longer available.</p>
            )}
            {post && post.status !== "active" && (
              <p className="flex gap-2 text-xs text-muted-foreground">
                <Info className="mt-0.5 size-3.5 shrink-0" />
                {CONTENT_NOTE[post.status]}
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <SectionLabel>Report</SectionLabel>
            <dl className="divide-y divide-border">
              <Field label="Report reason">
                <span className="font-medium">{REPORT_CATEGORY_LABEL[report.category]}</span>
                <span className="mt-0.5 block text-muted-foreground">“{report.reason}”</span>
              </Field>
              <Field label="Number of reports">
                {report.count} {report.count === 1 ? "student" : "students"} reported this
              </Field>
              <Field label="Submitted">{formatFull(report.createdAt)}</Field>
              <Field label="Report status">
                <ReportStatusBadge status={report.status} />
              </Field>
            </dl>
          </div>

          {post && (
            <div className="space-y-1.5">
              <SectionLabel>Content and author</SectionLabel>
              <dl className="divide-y divide-border">
                <Field label="Content category">{POST_CATEGORY_LABEL[post.category]}</Field>
                <Field label="Content status">
                  <ContentStatusBadge status={post.status} />
                </Field>
                <Field label="Alias identity">
                  <span className="inline-flex items-center gap-2">
                    <AliasAvatar alias={author?.alias ?? "??"} className="size-5 text-[9px]" />
                    {author?.alias ?? "Unknown"}
                    <span className="font-mono text-xs text-subtle-foreground">{author?.id}</span>
                  </span>
                </Field>
                {author && (
                  <Field label="Account status">
                    <AccountStatusBadge status={author.status} />
                  </Field>
                )}
              </dl>
            </div>
          )}
        </div>
      </div>

      {post && (
        <footer className="border-t border-border bg-surface px-4 py-3 sm:px-5">
          <div className="mx-auto flex max-w-2xl flex-wrap items-end gap-x-6 gap-y-3">
            <div className="space-y-1.5">
              <p className="text-[11px] font-medium uppercase tracking-wider text-subtle-foreground">
                Content
              </p>
              <div className="flex flex-wrap gap-2">
                {contentItems(post).map((item) => (
                  <ActionButton key={item.key} item={item} />
                ))}
              </div>
            </div>
            {author && (
              <div className="space-y-1.5">
                <p className="text-[11px] font-medium uppercase tracking-wider text-subtle-foreground">
                  Account
                </p>
                <div className="flex flex-wrap gap-2">
                  {accountPrimary.map((item) => (
                    <ActionButton key={item.key} item={item} />
                  ))}
                </div>
              </div>
            )}
            <div className="ml-auto">
              <ActionMenu
                label="More actions"
                groups={[{ title: "Escalate", items: accountMore }]}
              >
                <DropdownMenuItem asChild className="gap-2 text-[13px]">
                  <Link to="/posts" search={{ id: parentPost?.id ?? post.parentPostId ?? post.id }}>
                    <FileText className="size-3.5" />
                    Open post
                  </Link>
                </DropdownMenuItem>
                {author && (
                  <DropdownMenuItem asChild className="gap-2 text-[13px]">
                    <Link to="/users" search={{ id: author.id }}>
                      <UserRound className="size-3.5" />
                      Open account
                    </Link>
                  </DropdownMenuItem>
                )}
              </ActionMenu>
            </div>
          </div>
        </footer>
      )}
      {dialog}
    </>
  );
}
