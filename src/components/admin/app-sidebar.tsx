import { Link, useRouterState } from "@tanstack/react-router";
import {
  ChevronsUpDown,
  FileText,
  Flag,
  History,
  LayoutDashboard,
  LogOut,
  Settings,
  UserX,
  Users,
} from "lucide-react";

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
  useSidebar,
} from "@/components/ui/sidebar";
import { createClient } from "@/lib/supabase/client";
import { isPending } from "@/lib/admin/moderation";
import { useAdminStore } from "@/lib/admin/store";

import { AliasAvatar } from "./alias-avatar";
import { Logo } from "./logo";

export const NAV_ITEMS = [
  { title: "Overview", url: "/", icon: LayoutDashboard, group: "Moderation" },
  { title: "Reports", url: "/reports", icon: Flag, group: "Moderation" },
  { title: "Posts", url: "/posts", icon: FileText, group: "Moderation" },
  { title: "Users", url: "/users", icon: Users, group: "Accounts" },
  { title: "Suspended Users", url: "/suspended", icon: UserX, group: "Accounts" },
  { title: "Moderation History", url: "/history", icon: History, group: "Accounts" },
  { title: "Settings", url: "/settings", icon: Settings, group: "Workspace" },
] as const;

const GROUPS = ["Moderation", "Accounts", "Workspace"] as const;

export function AppSidebar() {
  const { state, isMobile, setOpenMobile } = useSidebar();
  const collapsed = state === "collapsed" && !isMobile;
  const routePathname = useRouterState({ select: (s) => s.location.pathname });
  const pathname = routePathname.startsWith("/admin") ? routePathname.slice("/admin".length) || "/" : routePathname;
  const { reports, users, admin } = useAdminStore();

  const signOut = async () => {
    const { error } = await createClient().auth.signOut();
    if (error) {
      window.alert("Sign out failed. Please try again.");
      return;
    }

  };

  const badges: Partial<Record<string, number>> = {
    "/reports": reports.filter(isPending).length,
    "/suspended": users.filter((u) => u.status !== "active").length,
  };

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader className="h-12 justify-center px-3">
        <Link to="/" className="flex items-center gap-2 px-1" onClick={() => setOpenMobile(false)}>
          <Logo compact={collapsed} />
          {!collapsed && (
            <span className="rounded-sm border border-sidebar-border px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
              Admin
            </span>
          )}
        </Link>
      </SidebarHeader>

      <SidebarContent>
        {GROUPS.map((group) => (
          <SidebarGroup key={group} className="py-1">
            <SidebarGroupLabel className="h-7 text-[11px] font-medium text-subtle-foreground">
              {group}
            </SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu className="gap-0.5">
                {NAV_ITEMS.filter((item) => item.group === group).map((item) => {
                  const badge = badges[item.url];
                  return (
                    <SidebarMenuItem key={item.url}>
                      <SidebarMenuButton
                        asChild
                        isActive={pathname === item.url}
                        tooltip={item.title}
                        className="h-8 text-[13px] text-sidebar-foreground transition-colors data-[active=true]:font-medium"
                      >
                        <Link to={item.url} onClick={() => setOpenMobile(false)}>
                          <item.icon className="text-muted-foreground" />
                          <span>{item.title}</span>
                        </Link>
                      </SidebarMenuButton>
                      {badge ? (
                        <SidebarMenuBadge className="text-[11px] text-muted-foreground">
                          {badge}
                        </SidebarMenuBadge>
                      ) : null}
                    </SidebarMenuItem>
                  );
                })}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        ))}
      </SidebarContent>

      <SidebarFooter className="border-t border-sidebar-border p-2">
        <SidebarMenu>
          <SidebarMenuItem>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <SidebarMenuButton
                  size="lg"
                  aria-label="Administrator account"
                  className="h-11 data-[state=open]:bg-sidebar-accent"
                >
                  <AliasAvatar alias={admin.alias} className="size-7 text-[11px]" />
                  <span className="grid min-w-0 flex-1 text-left leading-tight">
                    <span className="truncate text-[13px] font-medium text-foreground">
                      {admin.alias}
                    </span>
                    <span className="truncate text-[11px] text-muted-foreground">{admin.role}</span>
                  </span>
                  <ChevronsUpDown className="ml-auto size-3.5 text-muted-foreground" />
                </SidebarMenuButton>
              </DropdownMenuTrigger>
              <DropdownMenuContent side="top" align="start" className="w-56">
                <DropdownMenuLabel className="font-normal">
                  <p className="text-[13px] font-medium text-foreground">{admin.alias}</p>
                  <p className="text-xs text-muted-foreground">
                    {admin.role} · {admin.id} · placeholder account
                  </p>
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem asChild className="gap-2 text-[13px]">
                  <Link to="/settings" onClick={() => setOpenMobile(false)}>
                    <Settings className="size-3.5" />
                    Settings
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem onSelect={() => void signOut()} className="gap-2 text-[13px]">
                  <LogOut className="size-3.5" />
                  Sign out
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  );
}
