import { describe, expect, it } from "vitest";
import { containsAny } from "./search";

describe("containsAny", () => {
  it("matches the term in every column", () => {
    expect(containsAny(["common_name", "scientific_name"], "basil")).toBe(
      'common_name.ilike."%basil%",scientific_name.ilike."%basil%"',
    );
  });
  it("keeps separators inside the quoted value", () => {
    expect(containsAny(["name"], 'a,b.eq.(c)"d')).toBe(
      'name.ilike."%a,b.eq.(c)\\"d%"',
    );
  });
  it("matches wildcards literally", () => {
    expect(containsAny(["name"], "50%_a")).toBe('name.ilike."%50\\\\%\\\\_a%"');
  });
});
