import { describe, expect, it } from "vitest";
import {
  libraryHref,
  matchesLibrary,
  parseLibraryRequest,
  type LibraryFilter,
} from "./library";
import { SAMPLE_PLANTS } from "./demo";

describe("library request", () => {
  it("falls back to the first page of everything", () => {
    for (const params of [{}, { page: "-2", filter: "nope" }, { page: "abc" }])
      expect(parseLibraryRequest(params)).toEqual({
        query: "",
        filter: "all",
        page: 1,
      });
  });
  it("survives a round trip through the address bar", () => {
    const request = { query: "bok choy & kale", filter: "sun" as const, page: 3 };
    const url = new URL(libraryHref(request), "http://localhost");
    expect(parseLibraryRequest(Object.fromEntries(url.searchParams))).toEqual(
      request,
    );
    expect(libraryHref({ query: "", filter: "all", page: 1 })).toBe("/plants");
  });
});

describe("sample library filters", () => {
  it.each<[LibraryFilter, number]>([
    ["all", 8],
    ["quick", 3],
    ["sun", 7],
    ["shade", 2],
  ])("%s keeps %i plants", (filter, count) => {
    expect(
      SAMPLE_PLANTS.filter((plant) => matchesLibrary(plant, "", filter)),
    ).toHaveLength(count);
  });
  it("searches common and scientific names", () => {
    const names = (query: string) =>
      SAMPLE_PLANTS.filter((plant) => matchesLibrary(plant, query, "all")).map(
        (plant) => plant.common_name,
      );
    expect(names("BASIL")).toEqual(["Sweet basil"]);
    expect(names("daucus")).toEqual(["Rainbow carrot"]);
  });
});
