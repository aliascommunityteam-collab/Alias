"use client";

import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { RouterProvider } from "@tanstack/react-router";
import { createClient } from "@/lib/supabase/client";
import { getRouter } from "@/router";
import { Logo } from "@/components/admin/logo";

type AccessState = "checking" | "signed-out" | "student" | "not-moderator" | "authorized";

function AuthorizedRouter() {
  const [router] = useState(() => getRouter());
  return <RouterProvider router={router} />;
}

export default function NextAdminRouter() {
  const supabase = useMemo(() => createClient(), []);
  const [state, setState] = useState<AccessState>("checking");
  const [userId, setUserId] = useState<string | null>(null);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const inspectSession = useCallback(async (): Promise<{
    state: AccessState;
    userId: string | null;
  }> => {
    const { data, error: authError } = await supabase.auth.getUser();

    if (authError || !data.user) {
      return { userId: null, state: "signed-out" };
    }

    const currentUserId = data.user.id;
    const anonymous =
      Boolean((data.user as unknown as { is_anonymous?: boolean }).is_anonymous) ||
      data.user.app_metadata?.provider === "anonymous";

    if (anonymous) {
      return { userId: currentUserId, state: "student" };
    }

    const { data: moderator, error: roleError } = await supabase.rpc("alias_is_moderator");

    return {
      userId: currentUserId,
      state: !roleError && Boolean(moderator) ? "authorized" : "not-moderator",
    };
  }, [supabase]);

  useEffect(() => {
    let active = true;

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event) => {
      if (event === "SIGNED_OUT") {
        setUserId(null);
        setPassword("");
        setError("");
        setState("signed-out");
      }
    });

    void inspectSession()
      .then((session) => {
        if (!active) return;
        setUserId(session.userId);
        setState(session.state);
      })
      .catch(() => {
        if (active) {
          setError("We could not verify moderator access. Refresh the page and try again.");
          setState("signed-out");
        }
      });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, [inspectSession, supabase]);

  async function signIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const { error: signInError } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });
      if (signInError) throw signInError;
      const session = await inspectSession();
      setUserId(session.userId);
      setState(session.state);
    } catch {
      setError("Sign-in failed. Check the moderator email and password.");
      setState("signed-out");
    } finally {
      setBusy(false);
    }
  }

  async function signOut() {
    await supabase.auth.signOut();
    setUserId(null);
    setPassword("");
    setState("signed-out");
  }

  async function copyUserId() {
    if (!userId) return;
    try {
      await navigator.clipboard.writeText(userId);
    } catch {
      setError("Clipboard access was blocked. Select and copy the account ID manually.");
    }
  }

  if (state === "authorized") return <AuthorizedRouter />;

  return (
    <main className="alias-admin-root flex min-h-[100svh] items-center justify-center bg-background px-4 py-8 text-foreground">
      <section className="w-full max-w-md rounded-xl border border-border bg-card p-5 shadow-panel sm:p-8">
        <Logo />
        <p className="mt-7 text-xs font-medium uppercase tracking-[0.16em] text-primary-text">Restricted area</p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight">Moderator sign-in</h1>
        {error && <p role="alert" className="mt-4 rounded-md border border-destructive/30 bg-danger-soft p-3 text-sm text-danger-text">{error}</p>}

        {state === "checking" ? (
          <p className="mt-6 text-sm text-muted-foreground">Checking moderator access...</p>
        ) : state === "signed-out" ? (
          <form onSubmit={signIn} className="mt-6 space-y-4">
            <p className="text-sm leading-6 text-muted-foreground">Moderators use a dedicated email-and-password account. Student anonymous sessions cannot access this console.</p>
            <label className="block text-xs font-medium text-muted-foreground">
              Moderator email
              <input
                type="email"
                autoComplete="username"
                required
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                className="mt-1.5 h-10 w-full rounded-md border border-input bg-background px-3 text-sm text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring"
              />
            </label>
            <label className="block text-xs font-medium text-muted-foreground">
              Password
              <input
                type="password"
                autoComplete="current-password"
                required
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                className="mt-1.5 h-10 w-full rounded-md border border-input bg-background px-3 text-sm text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring"
              />
            </label>
            <button disabled={busy} className="h-10 w-full rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground disabled:opacity-50">
              {busy ? "Signing in..." : "Sign in"}
            </button>
          </form>
        ) : state === "student" ? (
          <div className="mt-6 space-y-4">
            <p className="text-sm leading-6 text-muted-foreground">A student anonymous session is signed in. Sign out, then use the separate moderator account.</p>
            <button onClick={() => void signOut()} className="h-10 rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground">Sign out student session</button>
          </div>
        ) : (
          <div className="mt-6">
            <p className="text-sm leading-6 text-muted-foreground">This account is not authorized as a moderator. A project owner must explicitly approve the dedicated moderator account.</p>
            <p className="mt-4 text-xs font-medium text-muted-foreground">ACCOUNT ID</p>
            <p className="mt-1 break-all rounded-md border border-border bg-muted p-3 font-mono text-xs">{userId}</p>
            <button onClick={() => void copyUserId()} className="mt-2 h-9 rounded-md border border-border px-3 text-xs font-medium">Copy account ID</button>
            <pre className="mt-4 overflow-x-auto rounded-md bg-zinc-950 p-3 text-xs text-zinc-100">{`insert into private.alias_moderators (user_id)
values ('${userId}')
on conflict (user_id) do nothing;`}</pre>
            <p className="mt-3 text-xs leading-5 text-muted-foreground">Run this SQL in the Alias Supabase SQL Editor only after confirming this is the intended moderator account, then sign in again.</p>
            <button onClick={() => void signOut()} className="mt-4 h-9 rounded-md border border-border px-3 text-xs font-medium">Sign out</button>
          </div>
        )}
      </section>
    </main>
  );
}
