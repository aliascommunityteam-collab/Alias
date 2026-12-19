import { Link } from "@tanstack/react-router";
import { ShieldCheck } from "lucide-react";

import { formatDate, formatFull, formatShort } from "@/lib/admin/format";
import { HISTORY_TYPE_LABEL } from "@/lib/admin/labels";
import { isPending, standingFor } from "@/lib/admin/moderation";
import { useAdminStore } from "@/lib/admin/store";
import type { User } from "@/lib/admin/types";

import { AliasAvatar } from "./alias-avatar";
import { DetailSheet } from "./detail-sheet";
import { ActionButton, useModeration } from "./moderation-actions";
import { Field, SectionLabel } from "./page";
import { AccountStatusBadge, ContentStatusBadge, StandingBadge } from "./status-badge";

export function UserSheet({ user, onClose }: { user: User | undefined; onClose: () => void }) {
  const { posts, reports, history } = useAdminStore();
  const { accountItems, dialog } = useModeration();

  const userPosts = user ? posts.filter((p) => p.authorId === user.id) : [];
  const postIds = new Set(userPosts.map((p) => p.id));
  const userReports = reports.filter((r) => r.targetAuthorId === user?.id || postIds.has(r.postId));
  const pending = userReports.filter(isPending).length;
  const userHistory = user
    ? history.filter((h) => h.targetUserId === user.id || h.targetId === user.id || postIds.has(h.targetId)).slice(0, 6)
    : [];

  return (
    <>
      <DetailSheet
        open={user !== undefined}
        onClose={onClose}
        title={
          <>
            <AliasAvatar alias={user?.alias ?? ""} className="size-7 text-[11px]" />
            {user?.alias}
          </>
        }
        description={<span className="font-mono">{user?.id}</span>}
        footer={
          user && (
            <div className="flex flex-wrap items-center gap-2">
              {accountItems(user).map((item) => (
                <ActionButton key={item.key} item={item} />
              ))}
            </div>
          )
        }
      >
        {user && (
          <>
            <div className="space-y-1.5">
              <SectionLabel>Account</SectionLabel>
              <dl>
                <Field label="Alias">{user.alias}</Field>
                <Field label="Account ID">
                  <span className="font-mono text-xs">{user.id}</span>
                </Field>
                <Field label="Account status">
                  <AccountStatusBadge status={user.status} />
                </Field>
                <Field label="Registered">{formatDate(user.joinedAt)}</Field>
                <Field label="Last sign-in">{user.lastActiveAt ? formatShort(user.lastActiveAt) : "Not available"}</Field>
              </dl>
            </div>

            <div className="space-y-1.5">
              <SectionLabel>Moderation</SectionLabel>
              <dl>
                <Field label="Moderation status">
                  <StandingBadge standing={standingFor(user, pending)} />
                </Field>
                <Field label="Posts">
                  {userPosts.length} total ·{" "}
                  {userPosts.filter((p) => p.status === "removed").length} removed
                </Field>
                <Field label="Reports received">
                  {userReports.length} total · {pending} pending
                </Field>
                <Field label="Recorded actions">{user.strikes}</Field>
                {user.sanction && (
                  <>
                    <Field label={user.status === "banned" ? "Ban reason" : "Suspension reason"}>
                      {user.sanction.reason}
                    </Field>
                    <Field label="Date of action">{formatFull(user.sanction.at)}</Field>
                    <Field label="Ends">
                      {user.sanction.until ? formatFull(user.sanction.until) : "No end date"}
                    </Field>
                  </>
                )}
              </dl>
            </div>

            <div className="space-y-2">
              <SectionLabel>Recent posts</SectionLabel>
              {userPosts.length === 0 ? (
                <p className="text-[13px] text-muted-foreground">This account hasn&apos;t posted yet.</p>
              ) : (
                <ul className="divide-y divide-border rounded-md border border-border">
                  {userPosts.slice(0, 4).map((p) => (
                    <li key={p.id}>
                      <Link
                        to="/posts"
                        search={{ id: p.id }}
                        className="flex items-center gap-2 px-3 py-2 text-[13px] transition-colors hover:bg-surface-hover"
                      >
                        <span className="min-w-0 flex-1 truncate">{p.body}</span>
                        <ContentStatusBadge status={p.status} />
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="space-y-2">
              <SectionLabel>Moderation history</SectionLabel>
              {userHistory.length === 0 ? (
                <p className="text-[13px] text-muted-foreground">
                  No moderation actions on this account.
                </p>
              ) : (
                <ul className="space-y-1.5">
                  {userHistory.map((h) => (
                    <li key={h.id} className="flex items-baseline gap-2 text-[13px]">
                      <span className="min-w-0 flex-1 truncate">
                        {HISTORY_TYPE_LABEL[h.type]}
                        <span className="text-muted-foreground"> · {h.targetId}</span>
                      </span>
                      <span className="shrink-0 text-xs text-subtle-foreground">
                        {formatShort(h.at)}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <p className="flex gap-2 rounded-md border border-border bg-surface px-3 py-2.5 text-xs text-muted-foreground">
              <ShieldCheck className="mt-0.5 size-3.5 shrink-0" />
              Alias accounts are anonymous. Names, emails and other personal details are never shown
              to moderators. Audit history begins when this backend is installed; earlier actions
              cannot be reconstructed.
            </p>
          </>
        )}
      </DetailSheet>
      {dialog}
    </>
  );
}
