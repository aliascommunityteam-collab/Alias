import { Link } from "@tanstack/react-router";

import { formatFull, formatNumber } from "@/lib/admin/format";
import { POST_CATEGORY_LABEL, REPORT_CATEGORY_LABEL } from "@/lib/admin/labels";
import { useAdminStore } from "@/lib/admin/store";
import type { Post } from "@/lib/admin/types";

import { DetailSheet } from "./detail-sheet";
import { ActionButton, ActionMenu, useModeration } from "./moderation-actions";
import { Field, SectionLabel } from "./page";
import { PostContent } from "./post-content";
import { AccountStatusBadge, ContentStatusBadge, ReportStatusBadge } from "./status-badge";

export function PostSheet({ post, onClose }: { post: Post | undefined; onClose: () => void }) {
  const { getUser, reports } = useAdminStore();
  const { contentItems, accountItems, dialog } = useModeration();
  const author = post ? getUser(post.authorId) : undefined;
  const postReports = post ? reports.filter((r) => r.postId === post.id) : [];

  return (
    <>
      <DetailSheet
        open={post !== undefined}
        onClose={onClose}
        title={<span className="font-mono text-[13px]">{post?.id}</span>}
        description="Post details and moderation"
        footer={
          post && (
            <div className="flex flex-wrap items-center gap-2">
              {contentItems(post).map((item) => (
                <ActionButton key={item.key} item={item} />
              ))}
              {author && (
                <span className="ml-auto">
                  <ActionMenu
                    label="Account actions"
                    groups={[{ title: `Account · ${author.alias}`, items: accountItems(author) }]}
                  />
                </span>
              )}
            </div>
          )
        }
      >
        {post && (
          <>
            <PostContent post={post} author={author} />
            <div className="space-y-1.5">
              <SectionLabel>Details</SectionLabel>
              <dl>
                <Field label="Content status">
                  <ContentStatusBadge status={post.status} />
                </Field>
                <Field label="Category">{POST_CATEGORY_LABEL[post.category]}</Field>
                <Field label="Author alias">
                  {author ? (
                    <Link
                      to="/users"
                      search={{ id: author.id }}
                      className="text-primary-text underline-offset-4 hover:underline"
                    >
                      {author.alias}
                    </Link>
                  ) : (
                    "Unknown"
                  )}
                </Field>
                {author && (
                  <Field label="Account status">
                    <AccountStatusBadge status={author.status} />
                  </Field>
                )}
                <Field label="Posted">{formatFull(post.createdAt)}</Field>
                <Field label="Engagement">
                  {formatNumber(post.likes)} {post.likes === 1 ? "like" : "likes"} ·{" "}
                  {formatNumber(post.replies)} {post.replies === 1 ? "reply" : "replies"}
                </Field>
              </dl>
            </div>
            <div className="space-y-2">
              <SectionLabel>Reports on this post</SectionLabel>
              {postReports.length === 0 ? (
                <p className="text-[13px] text-muted-foreground">Nobody has reported this post.</p>
              ) : (
                <ul className="divide-y divide-border rounded-md border border-border">
                  {postReports.map((r) => (
                    <li key={r.id}>
                      <Link
                        to="/reports"
                        search={{ id: r.id }}
                        className="flex items-center gap-2 px-3 py-2 text-[13px] transition-colors hover:bg-surface-hover"
                      >
                        <span className="font-mono text-xs text-muted-foreground">{r.id}</span>
                        <span className="min-w-0 flex-1 truncate">
                          {REPORT_CATEGORY_LABEL[r.category]} · {r.count}{" "}
                          {r.count === 1 ? "report" : "reports"}
                        </span>
                        <ReportStatusBadge status={r.status} />
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </>
        )}
      </DetailSheet>
      {dialog}
    </>
  );
}
