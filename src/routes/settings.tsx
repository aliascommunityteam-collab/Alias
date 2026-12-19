import { createFileRoute } from "@tanstack/react-router";
import { Info } from "lucide-react";
import { useState, type ReactNode } from "react";
import { toast } from "sonner";

import { Logo } from "@/components/admin/logo";
import { Page, PageHeader, Panel, PanelHeader } from "@/components/admin/page";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { pageHead } from "@/lib/admin/head";
import { useAdminStore } from "@/lib/admin/store";
import { ThemeToggle } from "@/components/admin/theme-toggle";
import { SUSPENSION_DAYS } from "@/lib/admin/moderation";

export const Route = createFileRoute("/settings")({
  head: () => pageHead("Settings", "Administrative settings for the Alias moderation console."),
  component: SettingsPage,
});

function Row({
  label,
  hint,
  htmlFor,
  children,
}: {
  label: string;
  hint: string;
  htmlFor?: string;
  children: ReactNode;
}) {
  return (
    <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4 border-b border-border px-3.5 py-3 last:border-0">
      <div className="min-w-0">
        <Label htmlFor={htmlFor} className="text-[13px] font-medium text-foreground">
          {label}
        </Label>
        <p className="mt-0.5 text-xs text-muted-foreground">{hint}</p>
      </div>
      <div className="shrink-0">{children}</div>
    </div>
  );
}

type SavedAdminSettings = {
  confirmDestructive: boolean;
  notify: boolean;
  showResolved: boolean;
  displayName: string;
};

function readSavedAdminSettings(): SavedAdminSettings {
  const defaults = {
    confirmDestructive: true,
    notify: true,
    showResolved: true,
    displayName: "Moderator",
  };
  if (typeof window === "undefined") return defaults;
  try {
    const saved = localStorage.getItem("alias-admin-settings");
    if (!saved) return defaults;
    const parsed = JSON.parse(saved) as Partial<SavedAdminSettings>;
    return {
      confirmDestructive: typeof parsed.confirmDestructive === "boolean" ? parsed.confirmDestructive : defaults.confirmDestructive,
      notify: typeof parsed.notify === "boolean" ? parsed.notify : defaults.notify,
      showResolved: typeof parsed.showResolved === "boolean" ? parsed.showResolved : defaults.showResolved,
      displayName: typeof parsed.displayName === "string" ? parsed.displayName : defaults.displayName,
    };
  } catch {
    return defaults;
  }
}

const readOnly = "rounded-sm border border-border bg-muted px-2 py-1 text-xs text-muted-foreground";

function SettingsPage() {
  const { admin } = useAdminStore();
  const [savedSettings] = useState(() => readSavedAdminSettings());
  const [confirmDestructive, setConfirmDestructive] = useState(savedSettings.confirmDestructive);
  const [notify, setNotify] = useState(savedSettings.notify);
  const [showResolved, setShowResolved] = useState(savedSettings.showResolved);
  const [displayName, setDisplayName] = useState<string>(savedSettings.displayName || admin.alias);

  return (
    <Page className="max-w-3xl">
      <PageHeader
        title="Settings"
        description="Basic preferences for the moderation console."
        actions={
          <Button
            size="sm"
            className="h-8 text-[13px] shadow-none"
            onClick={() => {
              try {
                localStorage.setItem("alias-admin-settings", JSON.stringify({
                  confirmDestructive, notify, showResolved, displayName,
                }));
                toast.success("Preferences saved on this device");
              } catch {
                toast.error("Could not save preferences in this browser");
              }
            }}
          >
            Save changes
          </Button>
        }
      />

      <p className="flex gap-2 rounded-md border border-border bg-surface px-3 py-2.5 text-xs text-muted-foreground">
        <Info className="mt-0.5 size-3.5 shrink-0" />
        Preferences are saved in this browser. Moderator authorization and moderation records are enforced by Supabase.
      </p>

      <Panel>
        <PanelHeader title="Community" />
        <Row label="Product" hint="The community this console moderates.">
          <Logo />
        </Row>
        <Row label="Community type" hint="As shown in the Alias page title.">
          <span className={readOnly}>Student Community</span>
        </Row>
        <Row label="Admin area label" hint="Heading used for the restricted moderation area.">
          <span className={readOnly}>Restricted area</span>
        </Row>
      </Panel>

      <Panel>
        <PanelHeader title="Moderation" />
        <Row label="Suspension length" hint="How long a suspended account is blocked from posting.">
          <span className={readOnly}>{SUSPENSION_DAYS} days</span>
        </Row>
        <Row
          htmlFor="confirm"
          label="Confirm destructive actions"
          hint="Ask before removing content, suspending or banning an account."
        >
          <Switch id="confirm" checked={confirmDestructive} onCheckedChange={setConfirmDestructive} />
        </Row>
        <Row
          htmlFor="resolved"
          label="Keep resolved reports in the queue"
          hint="Show resolved and dismissed reports alongside open ones."
        >
          <Switch id="resolved" checked={showResolved} onCheckedChange={setShowResolved} />
        </Row>
        <Row htmlFor="notify" label="New report alerts" hint="Show an alert in the console when a student submits a report.">
          <Switch id="notify" checked={notify} onCheckedChange={setNotify} />
        </Row>
      </Panel>

      <Panel>
        <PanelHeader title="Administrator" />
        <Row htmlFor="display-name" label="Display name" hint="A local display preference. Audit events remain tied to the authenticated moderator account.">
          <Input
            id="display-name"
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            className="h-8 w-44 bg-background text-[13px] shadow-none"
          />
        </Row>
        <Row label="Role" hint="Role assigned through Alias’s private moderator allowlist.">
          <span className={readOnly}>{admin.role}</span>
        </Row>
      </Panel>

      <Panel>
        <PanelHeader title="Appearance" />
        <Row label="Theme" hint="Choose system, light or dark appearance.">
          <ThemeToggle />
        </Row>
        <Row label="Accent" hint="Used for selection, links and primary buttons.">
          <span className="flex items-center gap-2 text-xs text-muted-foreground">
            <span className="size-3.5 rounded-full bg-primary" aria-hidden />
            Indigo
          </span>
        </Row>
      </Panel>
    </Page>
  );
}
