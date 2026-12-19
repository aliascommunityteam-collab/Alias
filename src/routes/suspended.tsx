import { Link, createFileRoute } from "@tanstack/react-router";
import { ShieldCheck, UserRound } from "lucide-react";
import { z } from "zod";

import { AliasAvatar } from "@/components/admin/alias-avatar";
import { DataTable, type Column } from "@/components/admin/data-table";
import { EmptyState } from "@/components/admin/empty-state";
import { ActionButton, ActionMenu, useModeration } from "@/components/admin/moderation-actions";
import { Page, PageHeader, Panel } from "@/components/admin/page";
import { AccountStatusBadge } from "@/components/admin/status-badge";
import { DropdownMenuItem } from "@/components/ui/dropdown-menu";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { formatDate, formatShort } from "@/lib/admin/format";
import { pageHead } from "@/lib/admin/head";
import { useAdminStore } from "@/lib/admin/store";
import type { User } from "@/lib/admin/types";

const searchSchema = z.object({ status: z.string().optional() });

export const Route = createFileRoute("/suspended")({
  validateSearch: searchSchema,
  head: () =>
    pageHead("Suspended Users", "Suspended and banned Alias accounts, with reasons, dates and restore controls."),
  component: SuspendedPage,
});

const TABS = [
  { value: "all", label: "All" },
  { value: "suspended", label: "Suspended" },
  { value: "banned", label: "Banned" },
] as const;

function SuspendedPage() {
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const { users } = useAdminStore();
  const { accountItems, dialog } = useModeration();

  const tab = TABS.find((t) => t.value === search.status)?.value ?? "all";
  const restricted = users
    .filter((u) => u.status !== "active")
    .sort((a, b) => (b.sanction?.at ?? "").localeCompare(a.sanction?.at ?? ""));
  const rows = restricted.filter((u) => tab === "all" || u.status === tab);

  const columns: Column<User>[] = [
    {
      id: "account",
      header: "Account",
      cell: (u) => (
        <span className="flex items-center gap-2 whitespace-nowrap">
          <AliasAvatar alias={u.alias} />
          <span className="font-medium">{u.alias}</span>
          <span className="font-mono text-xs text-subtle-foreground">{u.id}</span>
        </span>
      ),
    },
    {
      id: "reason",
      header: "Reason",
      className: "w-full max-w-0 min-w-48",
      cell: (u) => <span className="block truncate text-muted-foreground">{u.sanction?.reason}</span>,
    },
    {
      id: "date",
      header: "Date of action",
      className: "hidden whitespace-nowrap text-muted-foreground md:table-cell",
      cell: (u) => (u.sanction ? formatShort(u.sanction.at) : "—"),
    },
    {
      id: "status",
      header: "Status",
      cell: (u) => (
        <span className="flex items-center gap-2 whitespace-nowrap">
          <AccountStatusBadge status={u.status} />
          <span className="hidden text-xs text-subtle-foreground lg:inline">
            {u.sanction?.until ? `until ${formatDate(u.sanction.until)}` : "no end date"}
          </span>
        </span>
      ),
    },
    {
      id: "controls",
      header: <span className="sr-only">Controls</span>,
      className: "px-2 text-right",
      cell: (u) => {
        const items = accountItems(u);
        const restore = items.find((i) => i.key === "restore-access");
        return (
          <span className="flex items-center justify-end gap-1">
            {restore && (
              <ActionButton
                item={{ ...restore, label: "Restore access" }}
                className="h-7 whitespace-nowrap px-2 text-xs"
              />
            )}
            <ActionMenu
              label={`More for ${u.alias}`}
              groups={[{ title: "Account", items: items.filter((i) => i.key !== "restore-access") }]}
            >
              <DropdownMenuItem asChild className="gap-2 text-[13px]">
                <Link to="/users" search={{ id: u.id }}>
                  <UserRound className="size-3.5" />
                  Inspect account
                </Link>
              </DropdownMenuItem>
            </ActionMenu>
          </span>
        );
      },
    },
  ];

  return (
    <Page>
      <PageHeader
        title="Suspended Users"
        description="Accounts that currently can't post. Restore access when a restriction no longer applies."
      />

      <Tabs
        value={tab}
        onValueChange={(v) =>
          navigate({ to: ".", search: { status: v === "all" ? undefined : v }, replace: true })
        }
      >
        <TabsList className="h-8 gap-0.5 border border-border bg-surface p-0.5">
          {TABS.map((t) => (
            <TabsTrigger
              key={t.value}
              value={t.value}
              className="h-6.5 gap-1.5 rounded-sm px-2.5 text-[13px] font-normal data-[state=active]:bg-muted data-[state=active]:font-medium data-[state=active]:shadow-none"
            >
              {t.label}
              <span className="text-[11px] tabular-nums text-subtle-foreground">
                {t.value === "all"
                  ? restricted.length
                  : restricted.filter((u) => u.status === t.value).length}
              </span>
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>

      <Panel>
        <DataTable
          label="Suspended and banned accounts"
          columns={columns}
          rows={rows}
          rowKey={(u) => u.id}
          empty={
            <EmptyState
              icon={ShieldCheck}
              title={tab === "banned" ? "No banned accounts" : tab === "suspended" ? "No suspended accounts" : "No restricted accounts"}
              description="Every account in this view currently has full access."
            />
          }
        />
      </Panel>
      {dialog}
    </Page>
  );
}
