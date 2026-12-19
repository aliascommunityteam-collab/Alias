import type { ReactNode } from "react";

import {
  ACCOUNT_STATUS_LABEL,
  CONTENT_STATUS_LABEL,
  REPORT_STATUS_LABEL,
} from "@/lib/admin/labels";
import { STANDING_LABEL, type Standing } from "@/lib/admin/moderation";
import type { AccountStatus, ContentStatus, ReportStatus } from "@/lib/admin/types";
import { cn } from "@/lib/utils";

export type Tone = "neutral" | "primary" | "success" | "warning" | "danger";

const TONE_CLASS: Record<Tone, string> = {
  neutral: "bg-muted text-muted-foreground",
  primary: "bg-primary-soft text-primary-text",
  success: "bg-success-soft text-success-text",
  warning: "bg-warning-soft text-warning-text",
  danger: "bg-danger-soft text-danger-text",
};

export function StatusBadge({
  tone,
  children,
  dot = true,
  className,
}: {
  tone: Tone;
  children: ReactNode;
  dot?: boolean;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex h-5 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-sm px-1.5 text-[11px] font-medium leading-none",
        TONE_CLASS[tone],
        className,
      )}
    >
      {dot && <span className="size-1.5 rounded-full bg-current opacity-80" aria-hidden />}
      {children}
    </span>
  );
}

export const CONTENT_TONE: Record<ContentStatus, Tone> = {
  active: "success",
  hidden: "warning",
  removed: "danger",
};

export const REPORT_TONE: Record<ReportStatus, Tone> = {
  open: "primary",
  reviewing: "warning",
  resolved: "success",
  dismissed: "neutral",
};

export const ACCOUNT_TONE: Record<AccountStatus, Tone> = {
  active: "success",
  suspended: "warning",
  banned: "danger",
};

const STANDING_TONE: Record<Standing, Tone> = {
  good: "neutral",
  review: "primary",
  strikes: "warning",
  restricted: "danger",
};

export function ContentStatusBadge({ status }: { status: ContentStatus }) {
  return <StatusBadge tone={CONTENT_TONE[status]}>{CONTENT_STATUS_LABEL[status]}</StatusBadge>;
}

export function ReportStatusBadge({ status }: { status: ReportStatus }) {
  return <StatusBadge tone={REPORT_TONE[status]}>{REPORT_STATUS_LABEL[status]}</StatusBadge>;
}

export function AccountStatusBadge({ status }: { status: AccountStatus }) {
  return <StatusBadge tone={ACCOUNT_TONE[status]}>{ACCOUNT_STATUS_LABEL[status]}</StatusBadge>;
}

export function StandingBadge({ standing }: { standing: Standing }) {
  return (
    <StatusBadge tone={STANDING_TONE[standing]} dot={false}>
      {STANDING_LABEL[standing]}
    </StatusBadge>
  );
}
