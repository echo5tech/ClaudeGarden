import { containsAny } from "@/lib/search";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";
import {
  LIBRARY_PAGE_SIZE,
  QUICK_HARVEST_DAYS,
  type LibraryPaging,
  type LibraryRequest,
} from "./library";
import { PLANT_COLUMNS } from "./load";
import type { Plant } from "./types";

/** One page of the catalog, searched and filtered in the database. */
export async function loadLibrary(
  request: LibraryRequest,
): Promise<{ plants: Plant[]; paging: LibraryPaging }> {
  const empty = { ...request, total: 0, totalPages: 1 };
  if (!isSupabaseConfigured()) return { plants: [], paging: empty };

  const db = await createClient();
  const from = (request.page - 1) * LIBRARY_PAGE_SIZE;
  let query = db
    .from("plants")
    .select(PLANT_COLUMNS, { count: "exact" })
    .order("common_name")
    // Names repeat across sources; the id keeps pages from overlapping.
    .order("id")
    .range(from, from + LIBRARY_PAGE_SIZE - 1);
  if (request.query)
    query = query.or(
      containsAny(["common_name", "scientific_name"], request.query),
    );
  if (request.filter === "quick")
    query = query.lte("days_to_harvest", QUICK_HARVEST_DAYS);
  if (request.filter === "sun")
    query = query.ilike("sun_exposure", "%full sun%");
  if (request.filter === "shade")
    query = query.ilike("sun_exposure", "%shade%");

  const { data, count, error } = await query;
  // A page past the end is an empty page, not a failure.
  if (error?.code === "PGRST103") return { plants: [], paging: empty };
  if (error)
    throw new Error("The plant library could not be loaded. Please try again.");
  const total = count ?? 0;
  return {
    plants: (data ?? []) as Plant[],
    paging: {
      ...request,
      total,
      totalPages: Math.max(1, Math.ceil(total / LIBRARY_PAGE_SIZE)),
    },
  };
}
