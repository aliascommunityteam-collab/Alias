import { createFileRoute } from "@tanstack/react-router";
import { History as HistoryIcon } from "lucide-react";
import { z } from "zod";

import { FilterSelect, SearchInput } from "@/components/admin/controls";
import { EmptyState } from "@/components/admin/empty-state";
import { HISTORY_META, TONE_TEXT } from "@/components/admin/history-meta";
import { Page, PageHeader, Panel, Toolbar } from "@/components/admin/page";
import { formatDate, formatTime } from "@/lib/admin/format";
import { pageHead } from "@/lib/admin/head";
import { HISTORY_TYPES, HISTORY_TYPE_LABEL } from "@/lib/admin/labels";
import { useAdminStore } from "@/lib/admin/store";
import type { HistoryEntry } from "@/lib/admin/types";
import { cn } from "@/lib/utils";

const searchSchema = z.object({
  q: z.string().optional(),
  type: z.string().optional(),
  target: z.string().optional(),
});

export const Route = createFileRoute("/history")({
  validateSearch: searchSchema,
  head: () =>
    pageHead("Moderation History", "Chronological log of administrator actions on Alias posts, accounts and reports."),
  component: HistoryPage,
});

const TARGETS = [
  { value: "all", label: "All" },
  { value: "post", label: "Posts" },
  { value: "account", label: "Accounts" },
  { value: "report", label: "Reports" },
];

function HistoryPage() {
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const { history } = useAdminStore();

  const setSearch = (patch: z.infer<typeof searchSchema>) =>
    navigate({ to: ".", search: (prev) => ({ ...prev, ...patch }), replace: true });

  const type = HISTORY_TYPES.find((t) => t === search.type) ?? "all";
  const target = TARGETS.find((t) => t.value === search.target)?.value ?? "all";
  const q = search.q ?? "";
  const needle = q.trim().toLowerCase();

  const rows = history.filter((h) => {
    if (type !== "all" && h.type !== type) return false;
    if (target !== "all" && h.targetKind !== target) return false;
    return (
      !needle ||
      [h.targetId, h.detail, h.actor, HISTORY_TYPE_LABEL[h.type]].join(" ").toLowerCase().includes(needle)
    );
  });

  const days: { day: string; entries: HistoryEntry[] }[] = [];
  for (const entry of rows) {
    const day = formatDate(entry.at);
    const last = days[days.length - 1];
    if (last && last.day === day) last.entries.push(entry);
    else days.push({ day, entries: [entry] });
  }

  return (
    <Page className="max-w-4xl">
      <PageHeader
        title="Moderation History"
        description="Every action administrators have taken, newest first. Times are shown in UTC."
      />

      <Toolbar>
        <SearchInput
          value={q}
          onChange={(v) => setSearch({ q: v || undefined })}
          placeholder="Search by ID, alias or action"
        />
        <FilterSelect
          label="Action"
          value={type}
          onChange={(v) => setSearch({ type: v === "all" ? undefined : v })}
          options={[
            { value: "all", label: "All" },
            ...HISTORY_TYPES.map((t) => ({ value: t, label: HISTORY_TYPE_LABEL[t] })),
          ]}
        />
        <FilterSelect
          label="Target"
          value={target}
          onChange={(v) => setSearch({ target: v === "all" ? undefined : v })}
          options={TARGETS}
        />
      </Toolbar>

      <Panel>
        {days.length === 0 ? (
          <EmptyState
            icon={HistoryIcon}
            title="No actions match"
            description="Try a different search or filter."
          />
        ) : (
          days.map((group) => (
            <div key={group.day}>
              <div className="border-b border-border bg-background/50 px-3.5 py-1.5 text-[11px] font-medium uppercase tracking-wider text-subtle-foreground">
                {group.day}
              </div>
              <ol>
                {group.entries.map((h) => {
                  const meta = HISTORY_META[h.type];
                  return (
                    <li
                      key={h.id}
                      className="grid grid-cols-[4.25rem_auto_minmax(0,1fr)] items-center gap-x-3 border-b border-border px-3.5 py-2 text-[13px] transition-colors hover:bg-surface-hover sm:grid-cols-[4.25rem_auto_11rem_5rem_minmax(0,1fr)_auto]"
                    >
                      <time className="text-xs tabular-nums text-subtle-foreground">{formatTime(h.at)}</time>
                      <meta.icon className={cn("size-3.5", TONE_TEXT[meta.tone])} />
                      <span className="truncate font-medium">{HISTORY_TYPE_LABEL[h.type]}</span>
                      <span className="hidden font-mono text-xs text-muted-foreground sm:inline">{h.targetId}</span>
                      <span className="col-start-3 truncate text-xs text-muted-foreground sm:col-start-auto sm:text-[13px]">
                        <span className="font-mono sm:hidden">{h.targetId} · </span>
                        {h.detail}
                      </span>
                      <span className="hidden whitespace-nowrap text-xs text-subtle-foreground sm:inline">
                        by {h.actor}
                      </span>
                    </li>
                  );
                })}
              </ol>
            </div>
          ))
        )}
        <div className="px-3.5 py-2 text-xs text-subtle-foreground">
          {rows.length} of {history.length} actions
        </div>
      </Panel>
    </Page>
  );
}
