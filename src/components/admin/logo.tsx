import { cn } from "@/lib/utils";

/** The Alias wordmark: lowercase, heavy, with the accent dot. */
export function Logo({ compact = false, className }: { compact?: boolean; className?: string }) {
  return (
    <span
      className={cn("select-none text-[17px] font-extrabold tracking-tight text-foreground", className)}
      aria-label="Alias"
    >
      {compact ? "a" : "alias"}
      <span className="text-primary">.</span>
    </span>
  );
}
