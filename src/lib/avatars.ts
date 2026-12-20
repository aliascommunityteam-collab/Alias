import { createClient } from "@/lib/supabase/client";

type AvatarClient = ReturnType<typeof createClient>;

export async function fetchAvatarUrls(
  supabase: AvatarClient,
  userIds: string[]
): Promise<Record<string, string>> {
  const uniqueUserIds = [...new Set(userIds.filter(Boolean))];
  if (uniqueUserIds.length === 0) return {};

  try {
    const { data: rows, error: rowsError } = await supabase
      .from("profile_avatars")
      .select("user_id, avatar_path")
      .in("user_id", uniqueUserIds);

    if (rowsError || !rows || rows.length === 0) return {};

    const { data: signedRows, error: signedError } = await supabase.storage
      .from("avatars")
      .createSignedUrls(
        rows.map((row) => row.avatar_path),
        3600
      );

    if (signedError || !signedRows) return {};

    const signedByPath = new Map<string, string>();
    for (const item of signedRows) {
      if (item.path && item.signedUrl) {
        signedByPath.set(item.path, item.signedUrl);
      }
    }

    const urls: Record<string, string> = {};
    for (const row of rows) {
      const signedUrl = signedByPath.get(row.avatar_path);
      if (signedUrl) urls[row.user_id] = signedUrl;
    }

    return urls;
  } catch {
    // Avatar failures must never prevent the feed or comments from loading.
    return {};
  }
}