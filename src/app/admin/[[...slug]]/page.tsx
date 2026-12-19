"use client";

import dynamic from "next/dynamic";

const NextAdminRouter = dynamic(() => import("@/components/admin/next-admin-router"), {
  ssr: false,
  loading: () => (
    <main className="flex min-h-[100svh] items-center justify-center bg-background text-sm text-muted-foreground">
      Loading Alias Admin...
    </main>
  ),
});

export default function AdminCatchAllPage() {
  return <NextAdminRouter />;
}
