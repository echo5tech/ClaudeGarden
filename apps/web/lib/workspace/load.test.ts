import { beforeEach, describe, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({ createClient: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({ createClient: mocks.createClient }));
vi.mock("@/lib/supabase/config", () => ({ isSupabaseConfigured: () => true }));
vi.mock("react", async (original) => ({
  ...(await original<typeof import("react")>()),
  cache: (fn: unknown) => fn,
}));
import { loadWorkspace } from "./load";
import { dayKeyInZone, shiftDay } from "./types";

type Call = [method: string, ...args: unknown[]];

/** A chainable stand-in that records each query and answers from `rows`. */
function fakeDb(rows: (table: string, calls: Call[]) => unknown) {
  const queries: { table: string; calls: Call[] }[] = [];
  return {
    queries,
    auth: { getUser: async () => ({ data: { user: { id: "me" } } }) },
    from(table: string) {
      const calls: Call[] = [];
      queries.push({ table, calls });
      const query: unknown = new Proxy(
        {},
        {
          get: (_target, method: string) =>
            method === "then"
              ? (resolve: (value: unknown) => void) =>
                  resolve({ data: rows(table, calls), error: null })
              : (...args: unknown[]) => {
                  calls.push([method, ...args]);
                  return query;
                },
        },
      );
      return query;
    },
  };
}

const task = (id: string, due_date: string, status: string) => ({
  id,
  task_type: "water",
  due_date,
  status,
  bed_plants: null,
});

beforeEach(() => {
  vi.useFakeTimers();
  // 9 PM on December 25 in Los Angeles is already December 26 in UTC.
  vi.setSystemTime(new Date("2026-12-26T05:00:00Z"));
  return () => vi.useRealTimers();
});

describe("loadWorkspace", () => {
  it("uses the gardener's day and loads pending plus 30 days of done tasks", async () => {
    const db = fakeDb((table, calls) => {
      if (table === "profiles")
        return { display_name: "Ana", hardiness_zone: "9b", timezone: "America/Los_Angeles" };
      if (table === "tasks")
        return calls.some((c) => c[1] === "status" && c[2] === "pending")
          ? [task("new", "2026-12-25", "pending"), task("old", "2026-10-01", "pending")]
          : [task("done", "2026-12-20", "done")];
      return [];
    });
    mocks.createClient.mockResolvedValue(db);

    const workspace = await loadWorkspace();
    expect(workspace.today).toBe("2026-12-25");
    expect(workspace.tasks.map((t) => t.id)).toEqual(["old", "done", "new"]);

    const taskQueries = db.queries.filter((q) => q.table === "tasks");
    expect(
      taskQueries.map((q) => q.calls.find((c) => c[1] === "status")?.[2]),
    ).toEqual(["pending", "done"]);
    for (const { calls } of taskQueries) {
      expect(calls).toContainEqual(["eq", "user_id", "me"]);
      expect(calls).toContainEqual(["order", "due_date", { ascending: false }]);
    }
    expect(taskQueries[1].calls).toContainEqual(["gte", "due_date", "2026-11-25"]);
  });

  it("greets visitors without the catalog, but tells a gardener it failed", async () => {
    const failing = (user: { id: string } | null) => {
      const answer = Promise.resolve({ data: null, error: { message: "down" } });
      const query = { select: () => query, order: () => query, limit: () => answer };
      return { auth: { getUser: async () => ({ data: { user } }) }, from: () => query };
    };
    mocks.createClient.mockResolvedValue(failing(null));
    expect(await loadWorkspace()).toMatchObject({ mode: "guest", plants: [] });
    mocks.createClient.mockResolvedValue(failing({ id: "me" }));
    await expect(loadWorkspace()).rejects.toThrow("plant library");
  });

  it("asks only for the gardener's own gardens, without removed plants", async () => {
    const db = fakeDb((table) => (table === "profiles" ? null : []));
    mocks.createClient.mockResolvedValue(db);
    await loadWorkspace();
    const gardens = db.queries.find((q) => q.table === "gardens")!;
    expect(gardens.calls).toContainEqual(["eq", "user_id", "me"]);
    expect(gardens.calls).toContainEqual(["is", "beds.bed_plants.removed_at", null]);
  });
});

describe("days", () => {
  it("reads the day in the given zone and falls back to UTC", () => {
    const now = new Date();
    expect(dayKeyInZone(now, "America/Los_Angeles")).toBe("2026-12-25");
    expect(dayKeyInZone(now, "Asia/Tokyo")).toBe("2026-12-26");
    expect(dayKeyInZone(now, null)).toBe("2026-12-26");
    expect(dayKeyInZone(now, "Not/AZone")).toBe("2026-12-26");
  });
  it("shifts across months and clock changes", () => {
    expect(shiftDay("2026-03-01", -1)).toBe("2026-02-28");
    expect(shiftDay("2026-11-15", -30)).toBe("2026-10-16");
  });
});
