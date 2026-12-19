import { Film, ImageIcon } from "lucide-react";

import { formatShort } from "@/lib/admin/format";
import { POST_CATEGORY_LABEL } from "@/lib/admin/labels";
import type { Post, User } from "@/lib/admin/types";
import { cn } from "@/lib/utils";

import { AliasAvatar } from "./alias-avatar";
import { ContentStatusBadge } from "./status-badge";

/** The post as students see it, with the author's alias and current status. */
export function PostContent({ post, author }: { post: Post; author: User | undefined }) {
  const withdrawn = post.status !== "active";
  return (
    <div className="rounded-md border border-border bg-background/60">
      <div className="flex items-center gap-2 border-b border-border px-3 py-2">
        <AliasAvatar alias={author?.alias ?? "??"} />
        <span className="min-w-0 truncate text-[13px] font-medium text-foreground">
          {author?.alias ?? "Unknown alias"}
        </span>
        <span className="hidden truncate text-xs text-subtle-foreground sm:inline">
          {POST_CATEGORY_LABEL[post.category]} · {formatShort(post.createdAt)}
        </span>
        <span className="ml-auto">
          <ContentStatusBadge status={post.status} />
        </span>
      </div>
      <div className="space-y-3 px-3 py-3">
        <p
          className={cn(
            "whitespace-pre-wrap text-sm leading-relaxed text-foreground",
            withdrawn && "text-muted-foreground",
          )}
        >
          {post.body}
        </p>
        {post.attachment && (
          <div className="flex items-center gap-2.5 rounded-md border border-dashed border-border-strong bg-muted/40 px-3 py-2.5 text-xs text-muted-foreground">
            {post.attachment === "gif" ? <Film className="size-4" /> : <ImageIcon className="size-4" />}
            <span>
              {post.attachment === "gif" ? "GIF from GIPHY attached" : "Image attached"}
              <span className="text-subtle-foreground"> · media isn&apos;t loaded in this prototype</span>
            </span>
          </div>
        )}
      </div>
    </div>
  );
}
