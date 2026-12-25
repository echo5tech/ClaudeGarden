import { describe, expect, it } from "vitest";
import { deleteAccount, USER_FILE_BUCKETS, type AccountClient } from "./index";

const USER = "user-1";

function fakeClient(
  files: Record<string, string[]>,
  options: { listError?: string; removeError?: string; stuck?: boolean; rpcError?: string } = {},
) {
  const calls: string[] = [];
  const client: AccountClient = {
    storage: {
      from: (bucket) => ({
        async list(path, { limit }) {
          calls.push(`list ${bucket}`);
          if (options.listError) return { data: null, error: { message: options.listError } };
          const names = (files[bucket] ?? [])
            .filter((name) => name.startsWith(`${path}/`))
            .slice(0, limit)
            .map((name) => ({ name: name.slice(path.length + 1) }));
          return { data: names, error: null };
        },
        async remove(paths) {
          calls.push(`remove ${bucket} ${paths.length}`);
          if (options.removeError) return { data: null, error: { message: options.removeError } };
          if (options.stuck) return { data: [], error: null };
          files[bucket] = (files[bucket] ?? []).filter((name) => !paths.includes(name));
          return { data: paths.map((name) => ({ name })), error: null };
        },
      }),
    },
    async rpc(fn) {
      calls.push(fn);
      return { data: null, error: options.rpcError ? { message: options.rpcError } : null };
    },
  };
  return { client, calls };
}

describe("deleteAccount", () => {
  it("empties every bucket before deleting the account", async () => {
    const files: Record<string, string[]> = Object.fromEntries(
      USER_FILE_BUCKETS.map((bucket) => [bucket, [`${USER}/a.jpg`, "user-2/keep.jpg"]]),
    );
    const { client, calls } = fakeClient(files);

    expect(await deleteAccount(client, USER)).toEqual({ error: null });
    for (const bucket of USER_FILE_BUCKETS) expect(files[bucket]).toEqual(["user-2/keep.jpg"]);
    expect(calls.at(-1)).toBe("delete_own_account");
  });

  it("keeps going past the first page of files", async () => {
    const files = {
      "plant-photos": Array.from({ length: 250 }, (_, i) => `${USER}/${i}.jpg`),
    };
    const { client } = fakeClient(files);

    expect((await deleteAccount(client, USER)).error).toBeNull();
    expect(files["plant-photos"]).toEqual([]);
  });

  it.each([
    ["listing fails", { listError: "offline" }],
    ["removing fails", { removeError: "denied" }],
    ["storage silently removes nothing", { stuck: true }],
  ])("keeps the account when %s", async (_name, options) => {
    const { client, calls } = fakeClient({ avatars: [`${USER}/me.png`] }, options);

    expect((await deleteAccount(client, USER)).error).toContain("your account was kept");
    expect(calls).not.toContain("delete_own_account");
  });

  it("reports a failed account deletion", async () => {
    const { client } = fakeClient({}, { rpcError: "not authenticated" });
    expect(await deleteAccount(client, USER)).toEqual({ error: "not authenticated" });
  });
});
