import type { AccountStatus, ContentStatus, Report, User } from "./types";

export type ContentAction = "hide" | "remove" | "restore";
export type AccountAction = "suspend" | "ban" | "restore";

/** Length of a suspension, as in the current Alias admin page. */
export const SUSPENSION_DAYS = 7;

/** Which content actions make sense for a post in the given state. */
export function contentActionsFor(status: ContentStatus): ContentAction[] {
  switch (status) {
    case "active":
      return ["hide", "remove"];
    case "hidden":
      return ["restore", "remove"];
    case "removed":
      return ["restore"];
  }
}

/** Which account actions make sense for an account in the given state. */
export function accountActionsFor(status: AccountStatus): AccountAction[] {
  switch (status) {
    case "active":
      return ["suspend", "ban"];
    case "suspended":
      return ["restore", "ban"];
    case "banned":
      return ["restore"];
  }
}

export function contentStatusAfter(action: ContentAction): ContentStatus {
  return action === "hide" ? "hidden" : action === "remove" ? "removed" : "active";
}

export function isPending(report: Report): boolean {
  return report.status === "open" || report.status === "reviewing";
}

export type Standing = "good" | "review" | "strikes" | "restricted";

export const STANDING_LABEL: Record<Standing, string> = {
  good: "No recorded actions",
  review: "Under review",
  strikes: "Prior strikes",
  restricted: "Restricted",
};

export function standingFor(user: User, pendingReports: number): Standing {
  if (user.status !== "active") return "restricted";
  if (pendingReports > 0) return "review";
  if (user.strikes > 0) return "strikes";
  return "good";
}
