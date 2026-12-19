import { initials } from "@/lib/admin/format";
import { cn } from "@/lib/utils";

/** Initials of an anonymous alias. Alias has no profile photos. */
export function AliasAvatar({ alias, className }: { alias: string; className?: string }) {
  return (
    <span
      aria-hidden
      className={cn(
        "inline-flex size-6 shrink-0 items-center justify-center rounded-full border border-border bg-muted text-[10px] font-semibold text-muted-foreground",
        className,
      )}
    >
      {initials(alias)}
    </span>
  );
}
