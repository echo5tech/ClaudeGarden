import type { Metadata } from "next";
import { LibraryScreen } from "@/components/workspace/library";
import { parseLibraryRequest } from "@/lib/workspace/library";
import { loadLibrary } from "@/lib/workspace/load-library";

export const metadata: Metadata = {
  title: "Plant library",
  description:
    "Browse vegetables, herbs, and flowers with spacing, zones, and harvest times.",
};

export default async function PlantsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; filter?: string; page?: string }>;
}) {
  const request = parseLibraryRequest(await searchParams);
  const { plants, paging } = await loadLibrary(request);
  return <LibraryScreen plants={plants} paging={paging} mode="live" />;
}
