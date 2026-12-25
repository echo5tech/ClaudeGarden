"use client";
import { useState } from "react";
import Link from "next/link";
import { ArrowRight, Droplets, Ruler, Search, Sun } from "lucide-react";
import type { Plant, Workspace } from "@/lib/workspace/types";
import { workspacePath } from "@/lib/workspace/types";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  LIBRARY_FILTERS,
  libraryHref,
  matchesLibrary,
  type LibraryFilter,
  type LibraryPaging,
} from "@/lib/workspace/library";
import {
  EmptyState,
  PageHeading,
  Pagination,
  PlantArtwork,
  PlantCard,
} from "./primitives";
export function PlantDetailDialog({
  plant,
  onClose,
  mode,
}: {
  plant: Plant | null;
  onClose: () => void;
  mode: Workspace["mode"];
}) {
  return (
    <Dialog
      open={!!plant}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent className="plant-dialog">
        {plant && (
          <>
            <PlantArtwork name={plant.common_name} />
            <DialogTitle className="dialog-title">
              {plant.common_name}
            </DialogTitle>
            <DialogDescription className="italic">
              {plant.scientific_name}
            </DialogDescription>
            <div className="plant-care-facts">
              <div>
                <Sun size={19} />
                <span>Sunlight</span>
                <strong>{plant.sun_exposure ?? "Not recorded"}</strong>
              </div>
              <div>
                <Droplets size={19} />
                <span>Water needs</span>
                <strong>{plant.water_needs ?? "Not recorded"}</strong>
              </div>
              <div>
                <Ruler size={19} />
                <span>Spacing</span>
                <strong>
                  {plant.spacing_inches
                    ? `${plant.spacing_inches} inches`
                    : "Not recorded"}
                </strong>
              </div>
            </div>
            <p className="muted">
              {plant.days_to_harvest
                ? `About ${plant.days_to_harvest} days to harvest. Timing varies with your variety and growing conditions.`
                : "Explore this plant as part of your garden plan."}
            </p>
            <p className="muted">
              Growing zones: {plant.zones.join(", ") || "Not recorded"}
            </p>
            <Link
              className="button-primary full-width"
              href={workspacePath(mode, "/gardens")}
              onClick={onClose}
            >
              Choose a garden to plant in
              <ArrowRight size={16} />
            </Link>
            {mode !== "demo" && (
              <Link
                className="text-link"
                href={`/plants/${plant.id}`}
                onClick={onClose}
              >
                View the full plant profile
                <ArrowRight size={14} />
              </Link>
            )}
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
/**
 * The plant library. With `paging`, the server has already searched, filtered
 * and cut one page, and every control is a link or a form. Without it (the
 * demo), the sample plants are filtered here.
 */
export function LibraryScreen({
  plants,
  mode,
  paging,
  initialQuery = "",
}: {
  plants: Plant[];
  mode: Workspace["mode"];
  paging?: LibraryPaging;
  initialQuery?: string;
}) {
  const [query, setQuery] = useState(initialQuery);
  const [filter, setFilter] = useState<LibraryFilter>("all");
  const [selected, setSelected] = useState<Plant | null>(null);
  const shown = paging
    ? plants
    : plants.filter((plant) => matchesLibrary(plant, query, filter));
  const total = paging ? paging.total : shown.length;
  const searching = paging && (paging.query || paging.filter !== "all");
  return (
    <main className="page-wrap">
      <PageHeading
        eyebrow="GET TO KNOW YOUR NEXT FAVORITE"
        title="Good things are growing."
        description="Find a plant you love. Learn what it needs. Make a little space."
      />
      <div className="library-toolbar">
        {paging ? (
          <form action="/plants" role="search" className="library-search">
            <label className="search-field">
              <Search size={18} />
              <input
                key={paging.query}
                type="search"
                name="q"
                defaultValue={paging.query}
                aria-label="Search plants"
                placeholder="Search plants by name…"
              />
            </label>
            {paging.filter !== "all" && (
              <input type="hidden" name="filter" value={paging.filter} />
            )}
          </form>
        ) : (
          <label className="search-field library-search">
            <Search size={18} />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              aria-label="Search plants"
              placeholder="Search plants by name…"
            />
          </label>
        )}
        <span className="muted">
          {total} {total === 1 ? "plant" : "plants"} to explore
        </span>
      </div>
      <div className="filter-chips">
        {LIBRARY_FILTERS.map(({ id, label }) =>
          paging ? (
            <Link
              key={id}
              href={libraryHref({ query: paging.query, filter: id, page: 1 })}
              aria-current={id === paging.filter ? "true" : undefined}
              className={id === paging.filter ? "selected" : ""}
            >
              {label}
            </Link>
          ) : (
            <button
              key={id}
              aria-pressed={id === filter}
              className={id === filter ? "selected" : ""}
              onClick={() => setFilter(id)}
            >
              {label}
            </button>
          ),
        )}
      </div>
      {shown.length ? (
        <div className="plant-grid">
          {shown.map((plant) => (
            <PlantCard
              key={plant.id}
              plant={plant}
              onSelect={() => setSelected(plant)}
            />
          ))}
        </div>
      ) : (
        <EmptyState
          title="Nothing growing here just yet."
          {...(paging && paging.page > 1
            ? {
                description: "That page is past the end of the library.",
                href: libraryHref({ ...paging, page: 1 }),
                action: "Back to the first page",
              }
            : searching || plants.length
              ? { description: "Try another plant name or filter." }
              : {
                  description:
                    "The plant library will appear once your catalog is connected. Explore the sample garden to try it out.",
                  href: "/demo/plants",
                  action: "Explore the sample library",
                })}
        />
      )}
      {paging && paging.totalPages > 1 && shown.length > 0 && (
        <Pagination
          page={paging.page}
          totalPages={paging.totalPages}
          href={(page) => libraryHref({ ...paging, page })}
        />
      )}
      <PlantDetailDialog
        plant={selected}
        onClose={() => setSelected(null)}
        mode={mode}
      />
    </main>
  );
}
