"use client";

/* eslint-disable @next/next/no-img-element */

import { useEffect, useState, type ChangeEvent, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

const MAX_AVATAR_BYTES = 300 * 1024;
const AVATAR_EXTENSIONS: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

export default function ProfilePage() {
  const router = useRouter();
  const [userId, setUserId] = useState<string | null>(null);
  const [nickname, setNickname] = useState("Anonymous student");
  const [avatarPath, setAvatarPath] = useState<string | null>(null);
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [checkingProfile, setCheckingProfile] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    let active = true;

    async function loadProfile() {
      try {
        const supabase = createClient();
        const { data: authData, error: authError } = await supabase.auth.getUser();

        if (authError || !authData.user) {
          router.replace("/auth?next=%2Fprofile");
          return;
        }

        const isAnonymous =
          Boolean((authData.user as unknown as { is_anonymous?: boolean }).is_anonymous) ||
          authData.user.app_metadata?.provider === "anonymous";

        if (!isAnonymous) {
          setError("Please use your anonymous student account.");
          return;
        }

        const [profileResult, inviteResult] = await Promise.all([
          supabase
            .from("private_profiles")
            .select("nickname")
            .eq("user_id", authData.user.id)
            .maybeSingle(),
          supabase.rpc("alias_has_active_invite"),
        ]);

        if (!active) return;
        if (profileResult.error || inviteResult.error) {
          throw new Error("We couldn't verify your student account.");
        }
        if (!profileResult.data || !inviteResult.data) {
          router.replace("/auth?next=%2Fprofile");
          return;
        }

        setUserId(authData.user.id);
        setNickname(profileResult.data.nickname);

        const { data: avatar, error: avatarError } = await supabase
          .from("profile_avatars")
          .select("avatar_path")
          .eq("user_id", authData.user.id)
          .maybeSingle();

        if (avatarError) throw avatarError;
        if (avatar?.avatar_path) {
          setAvatarPath(avatar.avatar_path);
          const { data: signedAvatar, error: signedError } = await supabase.storage
            .from("avatars")
            .createSignedUrl(avatar.avatar_path, 3600);
          if (signedError) throw signedError;
          if (active) setAvatarUrl(signedAvatar.signedUrl);
        }
      } catch (caughtError) {
        if (active) {
          setError(
            caughtError instanceof Error
              ? caughtError.message
              : "We couldn't load your profile. Please try again."
          );
        }
      } finally {
        if (active) setCheckingProfile(false);
      }
    }

    void loadProfile();
    return () => {
      active = false;
    };
  }, [router]);

  function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    setSelectedFile(event.target.files?.[0] ?? null);
    setError("");
    setNotice("");
  }

  async function uploadAvatar(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedFile || !userId || uploading) return;

    if (!Object.prototype.hasOwnProperty.call(AVATAR_EXTENSIONS, selectedFile.type)) {
      setError("Choose a JPG, PNG or WebP image.");
      return;
    }
    if (selectedFile.size > MAX_AVATAR_BYTES) {
      setError("Your image must be 300 KB or smaller.");
      return;
    }

    setUploading(true);
    setError("");
    setNotice("");

    const supabase = createClient();
    const extension = AVATAR_EXTENSIONS[selectedFile.type];
    const newPath = `${userId}/${crypto.randomUUID()}.${extension}`;
    let uploadedPath: string | null = null;

    try {
      const { data: uploaded, error: uploadError } = await supabase.storage
        .from("avatars")
        .upload(newPath, selectedFile, {
          cacheControl: "3600",
          contentType: selectedFile.type,
          upsert: false,
        });

      if (uploadError) throw uploadError;
      uploadedPath = uploaded.path;

      const { data: signedAvatar, error: signedError } = await supabase.storage
        .from("avatars")
        .createSignedUrl(uploaded.path, 3600);
      if (signedError) throw signedError;

      const { error: profileUpdateError } = await supabase
        .from("profile_avatars")
        .upsert(
          {
            user_id: userId,
            avatar_path: uploaded.path,
            updated_at: new Date().toISOString(),
          },
          { onConflict: "user_id" }
        );

      if (profileUpdateError) throw profileUpdateError;

      const previousPath = avatarPath;
      setAvatarPath(uploaded.path);
      setAvatarUrl(signedAvatar.signedUrl);
      setSelectedFile(null);
      setNotice("Your profile picture has been updated.");

      if (previousPath && previousPath !== uploaded.path) {
        const { error: cleanupError } = await supabase.storage
          .from("avatars")
          .remove([previousPath]);
        if (cleanupError) {
          console.warn("Old avatar cleanup failed:", cleanupError.message);
        }
      }
    } catch (caughtError) {
      if (uploadedPath) {
        await supabase.storage.from("avatars").remove([uploadedPath]);
      }
      setError(
        caughtError instanceof Error
          ? caughtError.message
          : "We couldn't upload your picture. Please try again."
      );
    } finally {
      setUploading(false);
    }
  }

  return (
    <main className="min-h-[100svh] bg-[#F3F6FA] text-[#24344D]">
      <header className="sticky top-0 z-30 bg-[#3B5998] pt-[env(safe-area-inset-top)] text-white shadow-sm">
        <div className="mx-auto flex min-h-[64px] max-w-4xl items-center justify-between gap-3 px-3 sm:min-h-[68px] sm:px-6">
          <Link href="/" className="shrink-0 text-2xl font-extrabold tracking-tight sm:text-3xl">
            alias<span className="text-[#B8D2FF]">.</span>
          </Link>
          <nav className="flex items-center gap-4 text-xs font-semibold text-blue-100 sm:gap-6 sm:text-sm">
            <Link href="/" className="transition hover:text-white">Home</Link>
            <Link href="/saved" className="transition hover:text-white">Saved</Link>
            <Link href="/notifications" className="transition hover:text-white">Alerts</Link>
          </nav>
        </div>
      </header>

      <div className="mx-auto w-full max-w-2xl px-3 py-6 sm:px-6 sm:py-10">
        <section className="rounded-2xl border border-[#DCE5F0] bg-white p-5 shadow-sm sm:p-8">
          <p className="mb-2 text-xs font-bold uppercase tracking-[0.18em] text-[#6684B2]">
            Account settings
          </p>
          <h1 className="text-2xl font-extrabold tracking-tight text-[#24344D] sm:text-3xl">
            Profile picture
          </h1>
          <p className="mt-3 text-sm leading-6 text-[#75849A]">
            Your picture appears beside your posts and comments. Invited members can view it through time-limited image links. Your private onboarding details remain private.
          </p>

          {checkingProfile ? (
            <p className="mt-8 text-sm text-[#8492A5]">Loading your profile...</p>
          ) : (
            <>
              <div className="mt-8 flex items-center gap-4">
                {avatarUrl ? (
                  <img
                    src={avatarUrl}
                    alt="Your profile picture"
                    className="h-20 w-20 rounded-full border border-[#DCE5F0] object-cover"
                  />
                ) : (
                  <div className="flex h-20 w-20 items-center justify-center rounded-full bg-[#E7EEF9] text-2xl font-extrabold text-[#3B5998]">
                    {nickname.charAt(0).toUpperCase() || "A"}
                  </div>
                )}
                <div className="min-w-0">
                  <p className="truncate text-base font-bold text-[#34445D]">{nickname}</p>
                  <p className="mt-1 text-xs text-[#8492A5]">
                    {avatarUrl ? "Your current picture" : "No picture uploaded yet"}
                  </p>
                </div>
              </div>

              <form onSubmit={uploadAvatar} className="mt-8 border-t border-[#EDF0F4] pt-6">
                <label htmlFor="profile-avatar" className="mb-2 block text-sm font-bold text-[#34445D]">
                  Choose a picture
                </label>
                <input
                  id="profile-avatar"
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handleFileChange}
                  disabled={uploading}
                  className="block w-full rounded-lg border border-[#DCE5F0] bg-white p-2 text-sm text-[#4B5C74] file:mr-3 file:rounded-md file:border-0 file:bg-[#EDF2FA] file:px-3 file:py-2 file:text-xs file:font-bold file:text-[#3B5998]"
                />
                <p className="mt-2 text-xs text-[#8492A5]">JPG, PNG or WebP. Maximum file size: 300 KB.</p>
                {selectedFile && (
                  <p className="mt-2 truncate text-xs font-semibold text-[#5272A4]">
                    Selected: {selectedFile.name}
                  </p>
                )}

                {error && <p role="alert" className="mt-4 text-sm text-red-600">{error}</p>}
                {notice && <p role="status" className="mt-4 text-sm text-green-700">{notice}</p>}

                <div className="mt-6 flex flex-wrap gap-3">
                  <button
                    type="submit"
                    disabled={!selectedFile || uploading}
                    className="min-h-11 rounded-lg bg-[#3B5998] px-5 py-2.5 text-sm font-bold text-white transition hover:bg-[#304B85] disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {uploading ? "Uploading..." : avatarUrl ? "Update picture" : "Upload picture"}
                  </button>
                  <Link
                    href="/"
                    className="inline-flex min-h-11 items-center rounded-lg border border-[#DCE5F0] px-5 py-2.5 text-sm font-bold text-[#52647D] transition hover:bg-[#F7F9FC]"
                  >
                    Back to feed
                  </Link>
                </div>
              </form>
            </>
          )}
        </section>
      </div>
    </main>
  );
}