import type { Plant } from "./types";

export const LIBRARY_PAGE_SIZE = 48;

export const LIBRARY_FILTERS = [
  { id: "all", label: "All plants" },
  { id: "quick", label: "Quick harvests" },
  { id: "sun", label: "Full sun" },
  { id: "shade", label: "Part shade" },
] as const;
export type LibraryFilter = (typeof LIBRARY_FILTERS)[number]["id"];

/** Longest wait, in days, that still counts as a quick harvest. */
export const QUICK_HARVEST_DAYS = 45;

export interface LibraryRequest {
  query: string;
  filter: LibraryFilter;
  page: number;
}
/** Where a server-paged library stands. The demo filters in the browser. */
export interface LibraryPaging extends LibraryRequest {
  total: number;
  totalPages: number;
}

type Param = string | string[] | undefined;
const first = (value: Param) => (Array.isArray(value) ? value[0] : value) ?? "";

export function parseLibraryRequest(params: {
  q?: Param;
  filter?: Param;
  page?: Param;
}): LibraryRequest {
  const filter = first(params.filter);
  const page = Number.parseInt(first(params.page), 10);
  return {
    query: first(params.q).trim().slice(0, 80),
    filter: LIBRARY_FILTERS.find((item) => item.id === filter)?.id ?? "all",
    page: page > 0 ? Math.min(page, 10_000) : 1,
  };
}

export function libraryHref({ query, filter, page }: LibraryRequest) {
  const params = new URLSearchParams();
  if (query) params.set("q", query);
  if (filter !== "all") params.set("filter", filter);
  if (page > 1) params.set("page", String(page));
  const search = params.toString();
  return search ? `/plants?${search}` : "/plants";
}

/** The same rules the server query applies, for the demo's sample plants. */
export function matchesLibrary(plant: Plant, query: string, filter: LibraryFilter) {
  const text = `${plant.common_name} ${plant.scientific_name}`.toLowerCase();
  if (!text.includes(query.toLowerCase())) return false;
  if (filter === "quick")
    return (
      plant.days_to_harvest !== null &&
      plant.days_to_harvest <= QUICK_HARVEST_DAYS
    );
  if (filter === "sun") return /full sun/i.test(plant.sun_exposure ?? "");
  if (filter === "shade") return /shade/i.test(plant.sun_exposure ?? "");
  return true;
}
