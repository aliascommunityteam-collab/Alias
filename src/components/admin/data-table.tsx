import type { ReactNode } from "react";

import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

export interface Column<T> {
  id: string;
  header: ReactNode;
  cell: (row: T) => ReactNode;
  /** Applied to both the header and the body cell. */
  className?: string;
}

interface DataTableProps<T> {
  label: string;
  columns: Column<T>[];
  rows: T[];
  rowKey: (row: T) => string;
  onRowClick?: ((row: T) => void) | undefined;
  selectedKey?: string | undefined;
  /** Shown instead of rows when there are none. */
  empty: ReactNode;
  loading?: boolean;
}

/** Compact table used across the admin console. */
export function DataTable<T>({
  label,
  columns,
  rows,
  rowKey,
  onRowClick,
  selectedKey,
  empty,
  loading = false,
}: DataTableProps<T>) {
  if (!loading && rows.length === 0) return <>{empty}</>;

  return (
    <div className="overflow-x-auto">
      <table aria-label={label} className="w-full border-collapse text-left text-[13px]">
        <thead>
          <tr className="border-b border-border">
            {columns.map((c) => (
              <th
                key={c.id}
                scope="col"
                className={cn(
                  "h-9 whitespace-nowrap px-3.5 text-[11px] font-medium uppercase tracking-wider text-subtle-foreground",
                  c.className,
                )}
              >
                {c.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {loading
            ? Array.from({ length: 6 }, (_, i) => (
                <tr key={i} className="border-b border-border last:border-0">
                  {columns.map((c) => (
                    <td key={c.id} className={cn("h-10 px-3.5", c.className)}>
                      <Skeleton className="h-3.5 w-full max-w-32" />
                    </td>
                  ))}
                </tr>
              ))
            : rows.map((row) => {
                const key = rowKey(row);
                const selected = key === selectedKey;
                return (
                  <tr
                    key={key}
                    data-selected={selected || undefined}
                    tabIndex={onRowClick ? 0 : undefined}
                    onClick={onRowClick ? () => onRowClick(row) : undefined}
                    onKeyDown={
                      onRowClick
                        ? (e) => {
                            if (e.key === "Enter" && e.target === e.currentTarget) onRowClick(row);
                          }
                        : undefined
                    }
                    className={cn(
                      "border-b border-border outline-hidden transition-colors last:border-0",
                      onRowClick &&
                        "cursor-pointer hover:bg-surface-hover focus-visible:bg-surface-hover",
                      selected && "bg-primary-soft hover:bg-primary-soft",
                    )}
                  >
                    {columns.map((c) => (
                      <td key={c.id} className={cn("h-10 px-3.5 align-middle", c.className)}>
                        {c.cell(row)}
                      </td>
                    ))}
                  </tr>
                );
              })}
        </tbody>
      </table>
    </div>
  );
}
