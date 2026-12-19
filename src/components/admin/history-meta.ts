import {
  Ban,
  CheckCircle2,
  Clock,
  EyeOff,
  RotateCcw,
  Trash2,
  Undo2,
  UserCheck,
  XCircle,
  type LucideIcon,
} from "lucide-react";

import type { HistoryType } from "@/lib/admin/types";

import type { Tone } from "./status-badge";

export const HISTORY_META: Record<HistoryType, { icon: LucideIcon; tone: Tone }> = {
  post_hidden: { icon: EyeOff, tone: "warning" },
  post_removed: { icon: Trash2, tone: "danger" },
  post_restored: { icon: RotateCcw, tone: "success" },
  account_suspended: { icon: Clock, tone: "warning" },
  account_banned: { icon: Ban, tone: "danger" },
  access_restored: { icon: UserCheck, tone: "success" },
  report_resolved: { icon: CheckCircle2, tone: "success" },
  report_dismissed: { icon: XCircle, tone: "neutral" },
  report_reopened: { icon: Undo2, tone: "primary" },
};

export const TONE_TEXT: Record<Tone, string> = {
  neutral: "text-muted-foreground",
  primary: "text-primary-text",
  success: "text-success-text",
  warning: "text-warning-text",
  danger: "text-danger-text",
};
