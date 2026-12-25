import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import type { CareTask, Garden, Plant, Workspace } from "./types";
import { dayKeyInZone, shiftDay } from "./types";

export const PLANT_COLUMNS =
  "id, common_name, scientific_name, days_to_harvest, spacing_inches, sun_exposure, water_needs, zones";

/** Plants shown on Today. The library pages through the catalog itself. */
const DASHBOARD_PLANTS = 3;
/** How far back completed tasks stay in the workspace. */
const COMPLETED_TASK_DAYS = 30;
/** Per status, newest first, so today's tasks survive a long backlog. */
const TASK_LIMIT = 500;

interface TaskRow {
  id: string;
  task_type: CareTask["task_type"];
  due_date: string;
  status: string;
  bed_plants: {
    plants: { common_name: string } | null;
    beds: { gardens: { name: string } | null } | null;
  } | null;
}

export const loadWorkspace = cache(async (): Promise<Workspace> => {
  const now = new Date();
  const result: Workspace = {
    mode: "guest",
    today: dayKeyInZone(now, "UTC"),
    name: "",
    zone: null,
    plants: [],
    gardens: [],
    tasks: [],
  };
  if (!isSupabaseConfigured()) return result;
  const db = await createClient();
  const {
    data: { user },
  } = await db.auth.getUser();
  const plants = await db
    .from("plants")
    .select(PLANT_COLUMNS)
    .order("common_name")
    .limit(DASHBOARD_PLANTS);
  // The welcome page only decorates itself with plants, so visitors still get it
  // when the catalog is out of reach.
  if (plants.error && user)
    throw new Error("The plant library could not be loaded. Please try again.");
  result.plants = (plants.data ?? []) as Plant[];
  if (!user) return result;

  // The gardener's own time zone decides what "today" is, as it does for the
  // task generator and the reminder push.
  const profile = await db
    .from("profiles")
    .select("display_name, hardiness_zone, timezone")
    .eq("user_id", user.id)
    .maybeSingle();
  const today = dayKeyInZone(now, profile.data?.timezone);

  // Skipped tasks (removed plants) are never loaded, so no screen can count,
  // complete or reopen them.
  const taskQuery = (status: "pending" | "done") =>
    db
      .from("tasks")
      .select(
        "id, task_type, due_date, status, bed_plants(plants(common_name), beds(gardens(name)))",
      )
      .eq("user_id", user.id)
      .eq("status", status)
      .order("due_date", { ascending: false })
      .limit(TASK_LIMIT);

  const [gardens, pending, done] = await Promise.all([
    db
      .from("gardens")
      .select(
        "id, name, visibility, beds(id, width_inches, height_inches, bed_plants(id, plant_id))",
      )
      .eq("user_id", user.id)
      .is("beds.bed_plants.removed_at", null)
      .order("created_at", { ascending: false }),
    taskQuery("pending"),
    taskQuery("done").gte("due_date", shiftDay(today, -COMPLETED_TASK_DAYS)),
  ]);
  if (profile.error || gardens.error || pending.error || done.error)
    throw new Error(
      "Your garden workspace could not be loaded. Please try again.",
    );

  const tasks = [...(pending.data ?? []), ...(done.data ?? [])] as TaskRow[];
  return {
    ...result,
    mode: "live",
    today,
    name: profile.data?.display_name ?? "gardener",
    zone: profile.data?.hardiness_zone ?? null,
    gardens: (gardens.data ?? []) as Garden[],
    tasks: tasks
      .map((task) => ({
        id: task.id,
        task_type: task.task_type,
        due_date: task.due_date,
        status: task.status,
        plantName: task.bed_plants?.plants?.common_name ?? "Plant",
        gardenName: task.bed_plants?.beds?.gardens?.name ?? "Garden",
      }))
      .sort((a, b) => a.due_date.localeCompare(b.due_date)),
  };
});
