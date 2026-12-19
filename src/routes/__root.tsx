import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouterState,
} from "@tanstack/react-router";

import { AppSidebar, NAV_ITEMS } from "@/components/admin/app-sidebar";
import { ThemeToggle } from "@/components/admin/theme-toggle";
import { Separator } from "@/components/ui/separator";
import { SidebarInset, SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { Toaster } from "@/components/ui/sonner";
import { AdminStoreProvider } from "@/lib/admin/store";
import { ThemeProvider, useTheme } from "@/lib/theme-provider";

function NotFoundComponent() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-7xl font-bold text-foreground">404</h1>
        <h2 className="mt-4 text-xl font-semibold text-foreground">Page not found</h2>
        <p className="mt-2 text-sm text-muted-foreground">The requested admin page does not exist.</p>
        <Link to="/" className="mt-6 inline-flex rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground">
          Return to overview
        </Link>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
});

function RootComponent() {
  const { queryClient } = Route.useRouteContext();
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const normalizedPath = pathname.startsWith("/admin") ? pathname.slice("/admin".length) || "/" : pathname;
  const title = NAV_ITEMS.find((item) => item.url === normalizedPath)?.title ?? "Alias Admin";

  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider>
        <AdminStoreProvider>
          <div className="alias-admin-root min-h-svh bg-background text-foreground">
          <SidebarProvider>
            <AppSidebar />
            <SidebarInset className="h-svh min-w-0 overflow-hidden">
              <header className="flex h-12 shrink-0 items-center gap-2 border-b border-border px-3">
                <SidebarTrigger className="size-7 text-muted-foreground hover:text-foreground" />
                <Separator orientation="vertical" className="mr-1 h-4" />
                <span className="min-w-0 truncate text-[13px] font-medium text-foreground">{title}</span>
                <div className="ml-auto flex shrink-0 items-center gap-2">
                  <ThemeToggle />
                  <span className="rounded-sm border border-border px-1.5 py-0.5 text-[11px] text-muted-foreground">
                    Live Supabase data
                  </span>
                </div>
              </header>
              <div className="min-h-0 flex-1 overflow-y-auto">
                <Outlet />
              </div>
            </SidebarInset>
          </SidebarProvider>
          </div>
          <ThemeAwareToaster />
        </AdminStoreProvider>
      </ThemeProvider>
    </QueryClientProvider>
  );
}

function ThemeAwareToaster() {
  const { resolvedTheme } = useTheme();
  return <Toaster theme={resolvedTheme} position="bottom-right" />;
}
