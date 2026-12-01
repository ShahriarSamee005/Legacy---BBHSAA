// The URL a filter change goes to (design.md 11.5 "Filters", step 2.8): the current query with
// one parameter set or removed. Any "page" (Show more) goes back to the first page.

export function filterHref(
  pathname: string,
  search: string,
  name: string,
  value: string | null,
): string {
  const params = new URLSearchParams(search);
  if (value) params.set(name, value);
  else params.delete(name);
  params.delete("page");
  const query = params.toString();
  return query ? `${pathname}?${query}` : pathname;
}
