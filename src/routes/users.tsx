import { createFileRoute } from "@tanstack/react-router";
import { SearchX } from "lucide-react";
import { z } from "zod";

import { AliasAvatar } from "@/components/admin/alias-avatar";
import { FilterSelect, SearchInput } from "@/components/admin/controls";
import { DataTable, type Column } from "@/components/admin/data-table";
import { EmptyState } from "@/components/admin/empty-state";
import { ActionMenu, useModeration } from "@/components/admin/moderation-actions";
import { Page, PageHeader, Panel, Toolbar } from "@/components/admin/page";
import { AccountStatusBadge, StandingBadge } from "@/components/admin/status-badge";
import { UserSheet } from "@/components/admin/user-sheet";
import { formatDate, formatNumber } from "@/lib/admin/format";
import { pageHead } from "@/lib/admin/head";
import { ACCOUNT_STATUSES, ACCOUNT_STATUS_LABEL } from "@/lib/admin/labels";
import { isPending, standingFor } from "@/lib/admin/moderation";
import { useAdminStore } from "@/lib/admin/store";
import type { User } from "@/lib/admin/types";

const searchSchema = z.object({
  q: z.string().optional(),
  status: z.string().optional(),
  id: z.string().optional(),
});

export const Route = createFileRoute("/users")({
  validateSearch: searchSchema,
  head: () => pageHead("Users", "Manage anonymous Alias accounts: status, registration and moderation standing."),
  component: UsersPage,
});

function UsersPage() {
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const { users, posts, reports, totals } = useAdminStore();
  const { accountItems, dialog } = useModeration();

  const setSearch = (patch: z.infer<typeof searchSchema>) =>
    navigate({ to: ".", search: (prev) => ({ ...prev, ...patch }), replace: true });

  const status = ACCOUNT_STATUSES.find((s) => s === search.status) ?? "all";
  const q = search.q ?? "";
  const needle = q.trim().toLowerCase();

  const rows = users.filter((u) => {
    if (status !== "all" && u.status !== status) return false;
    return !needle || `${u.alias} ${u.id}`.toLowerCase().includes(needle);
  });

  const postsOf = (userId: string) => posts.filter((p) => p.authorId === userId);
  const pendingFor = (userId: string) => {
    const ids = new Set(postsOf(userId).map((p) => p.id));
    return reports.filter((r) => (r.targetAuthorId === userId || ids.has(r.postId)) && isPending(r)).length;
  };

  const columns: Column<User>[] = [
    {
      id: "alias",
      header: "Alias",
      cell: (u) => (
        <span className="flex items-center gap-2 whitespace-nowrap font-medium">
          <AliasAvatar alias={u.alias} />
          {u.alias}
        </span>
      ),
    },
    {
      id: "id",
      header: "Account ID",
      className: "hidden sm:table-cell",
      cell: (u) => <span className="font-mono text-xs text-muted-foreground">{u.id}</span>,
    },
    { id: "status", header: "Account status", cell: (u) => <AccountStatusBadge status={u.status} /> },
    {
      id: "standing",
      header: "Moderation status",
      className: "hidden md:table-cell",
      cell: (u) => <StandingBadge standing={standingFor(u, pendingFor(u.id))} />,
    },
    {
      id: "joined",
      header: "Registered",
      className: "hidden whitespace-nowrap text-muted-foreground md:table-cell",
      cell: (u) => formatDate(u.joinedAt),
    },
    {
      id: "posts",
      header: "Posts",
      className: "hidden text-right tabular-nums lg:table-cell",
      cell: (u) => postsOf(u.id).length,
    },
    {
      id: "actions",
      header: <span className="sr-only">Actions</span>,
      className: "w-10 px-2 text-right",
      cell: (u) => (
        <ActionMenu label={`Actions for ${u.alias}`} groups={[{ title: "Account", items: accountItems(u) }]} />
      ),
    },
  ];

  return (
    <Page>
      <PageHeader
        title="Users"
        description="Anonymous accounts in the community. Select an account to inspect it."
      />

      <Toolbar>
        <SearchInput
          value={q}
          onChange={(v) => setSearch({ q: v || undefined })}
          placeholder="Search by alias or account ID"
        />
        <FilterSelect
          label="Status"
          value={status}
          onChange={(v) => setSearch({ status: v === "all" ? undefined : v })}
          options={[
            { value: "all", label: "All" },
            ...ACCOUNT_STATUSES.map((s) => ({ value: s, label: ACCOUNT_STATUS_LABEL[s] })),
          ]}
        />
      </Toolbar>

      <Panel>
        <DataTable
          label="Users"
          columns={columns}
          rows={rows}
          rowKey={(u) => u.id}
          selectedKey={search.id}
          onRowClick={(u) => setSearch({ id: u.id })}
          empty={
            <EmptyState
              icon={SearchX}
              title="No accounts match"
              description="Try a different alias, account ID or status."
            />
          }
        />
        <div className="border-t border-border px-3.5 py-2 text-xs text-subtle-foreground">
          Showing {rows.length} of {users.length} loaded accounts · {formatNumber(totals.users)} accounts in the community
        </div>
      </Panel>

      <UserSheet user={users.find((u) => u.id === search.id)} onClose={() => setSearch({ id: undefined })} />
      {dialog}
    </Page>
  );
}
