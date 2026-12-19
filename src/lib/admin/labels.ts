import type {
  AccountStatus,
  ContentStatus,
  HistoryType,
  PostCategory,
  ReportCategory,
  ReportStatus,
} from "./types";

export const REPORT_CATEGORY_LABEL: Record<ReportCategory, string> = {
  spam: "Spam",
  threats: "Threats or safety concern",
  inappropriate: "Inappropriate content",
  harassment: "Harassment or bullying",
  misinformation: "Misinformation",
  personal_information: "Personal information",
  other: "Other",
};

export const POST_CATEGORY_LABEL: Record<PostCategory, string> = {
  general: "General",
  academics: "Academics",
  campus: "Campus life",
  confessions: "Confessions",
  memes: "Memes",
  questions: "Questions",
};

export const CONTENT_STATUS_LABEL: Record<ContentStatus, string> = {
  active: "Active",
  hidden: "Hidden",
  removed: "Removed",
};

export const REPORT_STATUS_LABEL: Record<ReportStatus, string> = {
  open: "Open",
  reviewing: "Reviewing",
  resolved: "Resolved",
  dismissed: "Dismissed",
};

export const ACCOUNT_STATUS_LABEL: Record<AccountStatus, string> = {
  active: "Active",
  suspended: "Suspended",
  banned: "Banned",
};

export const HISTORY_TYPE_LABEL: Record<HistoryType, string> = {
  post_hidden: "Post hidden",
  post_removed: "Post removed",
  post_restored: "Post restored",
  account_suspended: "Account suspended",
  account_banned: "Account banned",
  access_restored: "Access restored",
  report_resolved: "Report resolved",
  report_dismissed: "Report dismissed",
  report_reopened: "Report reopened",
};

export const REPORT_CATEGORIES = Object.keys(REPORT_CATEGORY_LABEL) as ReportCategory[];
export const POST_CATEGORIES = Object.keys(POST_CATEGORY_LABEL) as PostCategory[];
export const CONTENT_STATUSES = Object.keys(CONTENT_STATUS_LABEL) as ContentStatus[];
export const REPORT_STATUSES = Object.keys(REPORT_STATUS_LABEL) as ReportStatus[];
export const ACCOUNT_STATUSES = Object.keys(ACCOUNT_STATUS_LABEL) as AccountStatus[];
export const HISTORY_TYPES = Object.keys(HISTORY_TYPE_LABEL) as HistoryType[];
