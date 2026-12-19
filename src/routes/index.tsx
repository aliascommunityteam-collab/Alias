import { Link, createFileRoute, useNavigate } from "@tanstack/react-router";
import { ArrowRight, FileText, Flag, Inbox, UserX, Users, type LucideIcon } from "lucide-react";

import { DataTable, type Column } from "@/components/admin/data-table";
import { EmptyState } from "@/components/admin/empty-state";
import { HISTORY_META, TONE_TEXT } from "@/components/admin/history-meta";
import { Page, PageHeader, Panel, PanelHeader } from "@/components/admin/page";
import { ReportStatusBadge } from "@/components/admin/status-badge";
import { formatNumber, formatShort } from "@/lib/admin/format";
import { pageHead } from "@/lib/admin/head";
import { HISTORY_TYPE_LABEL, REPORT_CATEGORY_LABEL } from "@/lib/admin/labels";
import { isPending } from "@/lib/admin/moderation";
import { useAdminStore } from "@/lib/admin/store";
import type { Report } from "@/lib/admin/types";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/")({
  head: () =>
    pageHead("Overview", "Moderation overview for Alias: users, posts, pending reports and recent activity."),
  component: Overview,
});

function Stat({
  icon: Icon,
  label,
  value,
  hint,
}: {
  icon: LucideIcon;
  label: string;
  value: string;
  hint: string;
}) {
  return (
    <div className="bg-surface px-4 py-3.5">
      <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
        <Icon className="size-3.5" />
        {label}
      </div>
      <p className="mt-1.5 text-2xl font-semibold tracking-tight tabular-nums text-foreground">{value}</p>
      <p className="mt-0.5 text-xs text-subtle-foreground">{hint}</p>
    </div>
  );
}

const viewAll = "inline-flex items-center gap-1 text-xs text-muted-foreground transition-colors hover:text-foreground";

function Overview() {
  const { reports, users, history, getPost, totals } = useAdminStore();
  const navigate = useNavigate();

  const open = reports.filter((r) => r.status === "open").length;
  const reviewing = reports.filter((r) => r.status === "reviewing").length;
  const suspended = users.filter((u) => u.status === "suspended").length;
  const banned = users.filter((u) => u.status === "banned").length;

  const recent = [...reports].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 8);

  const columns: Column<Report>[] = [
    {
      id: "category",
      header: "Category",
      cell: (r) => <span className="whitespace-nowrap font-medium">{REPORT_CATEGORY_LABEL[r.category]}</span>,
    },
    {
      id: "content",
      header: "Content",
      className: "w-full max-w-0",
      cell: (r) => <span className="block truncate text-muted-foreground">{getPost(r.postId)?.body}</span>,
    },
    {
      id: "count",
      header: "Reports",
      className: "text-right tabular-nums",
      cell: (r) => r.count,
    },
    {
      id: "submitted",
      header: "Submitted",
      className: "hidden whitespace-nowrap text-muted-foreground 2xl:table-cell",
      cell: (r) => formatShort(r.createdAt),
    },
    { id: "status", header: "Status", cell: (r) => <ReportStatusBadge status={r.status} /> },
  ];

  return (
    <Page>
      <PageHeader
        title="Overview"
        description="What needs attention across the Alias community right now."
      />

      <div className="grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-border bg-border shadow-panel lg:grid-cols-4">
        <Stat
          icon={Users}
          label="Total Users"
          value={formatNumber(totals.users)}
          hint={`+${totals.usersThisWeek} this week`}
        />
        <Stat
          icon={FileText}
          label="Total Posts"
          value={formatNumber(totals.posts)}
          hint={`+${totals.postsThisWeek} this week`}
        />
        <Stat
          icon={Flag}
          label="Pending Reports"
          value={String(reports.filter(isPending).length)}
          hint={`${open} open · ${reviewing} reviewing`}
        />
        <Stat
          icon={UserX}
          label="Suspended Users"
          value={String(totals.suspendedUsers)}
          hint={`${suspended} suspended · ${banned} banned`}
        />
      </div>

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]">
        <Panel>
          <PanelHeader
            title="Recent Reports"
            aside={
              <Link to="/reports" className={viewAll}>
                Open queue <ArrowRight className="size-3" />
              </Link>
            }
          />
          <DataTable
            label="Recent reports"
            columns={columns}
            rows={recent}
            rowKey={(r) => r.id}
            onRowClick={(r) => navigate({ to: "/reports", search: { id: r.id } })}
            empty={
              <EmptyState icon={Inbox} title="No reports yet" description="New reports from students will appear here." />
            }
          />
        </Panel>

        <Panel>
          <PanelHeader
            title="Recent Moderation Activity"
            aside={
              <Link to="/history" className={viewAll}>
                View all <ArrowRight className="size-3" />
              </Link>
            }
          />
          <ul className="divide-y divide-border">
            {history.slice(0, 7).map((h) => {
              const meta = HISTORY_META[h.type];
              return (
                <li key={h.id} className="flex items-start gap-2.5 px-3.5 py-2.5">
                  <meta.icon className={cn("mt-0.5 size-3.5 shrink-0", TONE_TEXT[meta.tone])} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[13px] text-foreground">
                      {HISTORY_TYPE_LABEL[h.type]}{" "}
                      <span className="font-mono text-xs text-muted-foreground">{h.targetId}</span>
                    </p>
                    <p className="truncate text-xs text-subtle-foreground">{h.detail}</p>
                  </div>
                  <span className="shrink-0 whitespace-nowrap text-xs text-subtle-foreground">
                    {formatShort(h.at)}
                  </span>
                </li>
              );
            })}
          </ul>
        </Panel>
      </div>
    </Page>
  );
}
