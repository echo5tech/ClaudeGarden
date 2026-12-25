// In-app account deletion, shared by web and mobile. Storage files have to go
// through the Storage API (direct SQL deletes are rejected), and only while the
// caller is still signed in, so they are removed before the account itself.

/** Buckets that key objects as `<user_id>/<filename>`. */
export const USER_FILE_BUCKETS = ["plant-photos", "avatars", "post-images"] as const;

const LIST_PAGE_SIZE = 100;

type Result<T> = PromiseLike<{ data: T | null; error: { message: string } | null }>;

/** The slice of a Supabase client this needs, so either app's client fits. */
export interface AccountClient {
  storage: {
    from(bucket: string): {
      list(path: string, options: { limit: number }): Result<{ name: string }[]>;
      remove(paths: string[]): Result<{ name: string }[]>;
    };
  };
  rpc(fn: "delete_own_account"): Result<unknown>;
}

async function removeUserFiles(
  client: AccountClient,
  bucket: string,
  userId: string,
): Promise<string | null> {
  const files = client.storage.from(bucket);
  // Always read the first page: each pass removes what it listed.
  for (;;) {
    const { data: page, error: listError } = await files.list(userId, {
      limit: LIST_PAGE_SIZE,
    });
    if (listError) return listError.message;
    if (!page || page.length === 0) return null;

    const { data: removed, error: removeError } = await files.remove(
      page.map((file) => `${userId}/${file.name}`),
    );
    if (removeError) return removeError.message;
    // Storage skips files it may not delete without reporting an error, so an
    // empty result means the next pass would list the same files forever.
    if (!removed || removed.length === 0) return "Some files could not be removed.";
  }
}

/**
 * Permanently delete the signed-in user's files, then their account. Stops
 * before the account if any file remains, so a retry can finish the job.
 */
export async function deleteAccount(
  client: AccountClient,
  userId: string,
): Promise<{ error: string | null }> {
  for (const bucket of USER_FILE_BUCKETS) {
    const error = await removeUserFiles(client, bucket, userId);
    if (error) {
      return { error: `Your photos could not be deleted, so your account was kept. ${error}` };
    }
  }
  const { error } = await client.rpc("delete_own_account");
  return { error: error?.message ?? null };
}
