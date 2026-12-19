import {
  Ban,
  Clock,
  EyeOff,
  MoreHorizontal,
  RotateCcw,
  Trash2,
  UserCheck,
  type LucideIcon,
} from "lucide-react";
import { useState, type ReactNode } from "react";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { SUSPENSION_DAYS, accountActionsFor, contentActionsFor } from "@/lib/admin/moderation";
import { useAdminStore } from "@/lib/admin/store";
import type { Post, User } from "@/lib/admin/types";
import { cn } from "@/lib/utils";

export type ActionTone = "neutral" | "warning" | "danger";

export interface ActionItem {
  key: string;
  label: string;
  icon: LucideIcon;
  tone: ActionTone;
  onSelect: () => void;
}

interface Pending {
  title: string;
  description: string;
  confirmLabel: string;
  tone: ActionTone;
  run: () => void;
}

/**
 * Builds the moderation actions that are valid for a post or an account in its
 * current state. Destructive actions ask for confirmation first; render
 * `dialog` once in the component that uses the hook.
 */
export function useModeration() {
  const store = useAdminStore();
  const [pending, setPending] = useState<Pending | null>(null);

  const contentItems = (post: Post): ActionItem[] => {
    const alias = store.getUser(post.authorId)?.alias ?? "this author";
    return contentActionsFor(post.status).map((action): ActionItem => {
      if (action === "hide")
        return {
          key: "hide",
          label: "Hide content",
          icon: EyeOff,
          tone: "warning",
          onSelect: () => store.applyContentAction(post.id, "hide"),
        };
      if (action === "remove")
        return {
          key: "remove",
          label: "Remove content",
          icon: Trash2,
          tone: "danger",
          onSelect: () =>
            setPending({
              title: "Remove this content?",
              description: `${post.id} by ${alias} will be removed from Alias for everyone. You can restore it later.`,
              confirmLabel: "Remove content",
              tone: "danger",
              run: () => store.applyContentAction(post.id, "remove"),
            }),
        };
      return {
        key: "restore",
        label: "Restore content",
        icon: RotateCcw,
        tone: "neutral",
        onSelect: () => store.applyContentAction(post.id, "restore"),
      };
    });
  };

  const accountItems = (user: User): ActionItem[] =>
    accountActionsFor(user.status).map((action): ActionItem => {
      if (action === "suspend")
        return {
          key: "suspend",
          label: `Suspend account · ${SUSPENSION_DAYS} days`,
          icon: Clock,
          tone: "warning",
          onSelect: () =>
            setPending({
              title: `Suspend ${user.alias} for ${SUSPENSION_DAYS} days?`,
              description: `${user.alias} won't be able to post or reply until the suspension ends. You can restore access at any time.`,
              confirmLabel: "Suspend account",
              tone: "warning",
              run: () => store.suspendAccount(user.id),
            }),
        };
      if (action === "ban")
        return {
          key: "ban",
          label: "Ban account",
          icon: Ban,
          tone: "danger",
          onSelect: () =>
            setPending({
              title: `Ban ${user.alias}?`,
              description: `${user.alias} will be unable to post, reply, react or report. This restriction has no end date until restored.`,
              confirmLabel: "Ban account",
              tone: "danger",
              run: () => store.banAccount(user.id),
            }),
        };
      return {
        key: "restore-access",
        label: "Restore account access",
        icon: UserCheck,
        tone: "neutral",
        onSelect: () => store.restoreAccount(user.id),
      };
    });

  const dialog = (
    <AlertDialog open={pending !== null} onOpenChange={(open) => !open && setPending(null)}>
      <AlertDialogContent className="max-w-md gap-3 border-border-strong bg-popover">
        <AlertDialogHeader>
          <AlertDialogTitle className="text-base">{pending?.title}</AlertDialogTitle>
          <AlertDialogDescription className="text-[13px]">
            {pending?.description}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel className="h-8 text-[13px]">Cancel</AlertDialogCancel>
          <AlertDialogAction
            onClick={() => pending?.run()}
            className={cn(
              "h-8 text-[13px]",
              pending?.tone === "danger" &&
                "bg-destructive text-destructive-foreground hover:bg-destructive/90",
            )}
          >
            {pending?.confirmLabel}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );

  return { contentItems, accountItems, dialog };
}

const BUTTON_TONE: Record<ActionTone, string> = {
  neutral: "border-border-strong bg-surface text-foreground hover:bg-surface-hover",
  warning: "border-warning-text/25 bg-warning-soft text-warning-text hover:bg-warning-text/20 hover:text-warning-text",
  danger: "border-danger-text/30 bg-danger-soft text-danger-text hover:bg-danger-text/20 hover:text-danger-text",
};

export function ActionButton({ item, className }: { item: ActionItem; className?: string }) {
  const Icon = item.icon;
  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      onClick={item.onSelect}
      className={cn("h-8 gap-1.5 px-2.5 text-[13px] shadow-none", BUTTON_TONE[item.tone], className)}
    >
      <Icon className="size-3.5!" />
      {item.label}
    </Button>
  );
}

const MENU_TONE: Record<ActionTone, string> = {
  neutral: "",
  warning: "text-warning-text focus:bg-warning-soft focus:text-warning-text",
  danger: "text-danger-text focus:bg-danger-soft focus:text-danger-text",
};

/** A "more" menu listing action groups, used in table rows and detail footers. */
export function ActionMenu({
  label,
  groups,
  children,
}: {
  label: string;
  groups: { title: string; items: ActionItem[] }[];
  children?: ReactNode;
}) {
  const visible = groups.filter((g) => g.items.length > 0);
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label={label}
          className="size-7 text-muted-foreground hover:text-foreground data-[state=open]:bg-accent"
          onClick={(e) => e.stopPropagation()}
        >
          <MoreHorizontal />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56" onClick={(e) => e.stopPropagation()}>
        {children}
        {visible.map((group, i) => (
          <div key={group.title}>
            {(i > 0 || children) && <DropdownMenuSeparator />}
            <DropdownMenuLabel className="text-[11px] font-medium uppercase tracking-wider text-subtle-foreground">
              {group.title}
            </DropdownMenuLabel>
            {group.items.map((item) => (
              <DropdownMenuItem
                key={item.key}
                onSelect={item.onSelect}
                className={cn("gap-2 text-[13px]", MENU_TONE[item.tone])}
              >
                <item.icon className="size-3.5" />
                {item.label}
              </DropdownMenuItem>
            ))}
          </div>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
