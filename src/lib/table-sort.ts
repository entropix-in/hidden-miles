type Params = Record<string, string | string[] | undefined>;
type Value = string | number;

/**
 * Header sorting for server-rendered tables, kept in the URL. Without a chosen
 * column the rows stay in the order they were loaded.
 */
export function tableSort<T, K extends string>({ path, params, columns, param = "sort", pageParam = "page" }: {
  path: string;
  params: Params;
  /** What each column sorts by, keyed by its name in the URL. */
  columns: Record<K, { label: string; value: (row: T) => Value }>;
  param?: string;
  pageParam?: string;
}) {
  const names = Object.keys(columns) as K[];
  const raw = params[param];
  const [requested, requestedOrder] = typeof raw === "string" ? raw.split("-") : [];
  const column = names.find((name) => name === requested);
  const order: "asc" | "desc" = requestedOrder === "desc" ? "desc" : "asc";
  const current = column ? `${column}-${order}` : "";
  // Everything else in the URL is kept; a new order starts from the first page.
  const others = Object.entries(params).filter((entry): entry is [string, string] =>
    typeof entry[1] === "string" && Boolean(entry[1]) && entry[0] !== param && entry[0] !== pageParam);

  return {
    path,
    param,
    current,
    others,
    options: names.map((name) => ({ name, label: columns[name].label })),
    direction: (name: K) => column === name ? order : undefined,
    href(name: K) {
      const query = new URLSearchParams(others);
      query.set(param, `${name}-${column === name && order === "asc" ? "desc" : "asc"}`);
      return `${path}?${query}`;
    },
    sort(rows: T[]) {
      if (!column) return rows;
      const { value } = columns[column];
      return [...rows].sort((a, b) => {
        const [first, second] = [value(a), value(b)];
        const difference = typeof first === "number" && typeof second === "number"
          ? first - second : String(first).localeCompare(String(second), "en", { numeric: true });
        return difference * (order === "asc" ? 1 : -1);
      });
    },
  };
}
