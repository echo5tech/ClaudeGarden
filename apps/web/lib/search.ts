/**
 * A PostgREST `or` filter matching a search term anywhere in any column.
 * The value is quoted, so commas, dots and parentheses in what someone types
 * cannot break out of it, and % and _ match literally.
 */
export function containsAny(columns: string[], term: string) {
  const pattern = `%${term.replace(/[\\%_]/g, "\\$&")}%`;
  const quoted = `"${pattern.replace(/[\\"]/g, "\\$&")}"`;
  return columns.map((column) => `${column}.ilike.${quoted}`).join(",");
}
