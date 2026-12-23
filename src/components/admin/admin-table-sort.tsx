import Link from "next/link";
import { ArrowDown, ArrowDownUp, ArrowUp } from "lucide-react";
import { AdminSelect } from "@/components/admin/admin-select";

type Sorting<K extends string> = {
  path: string;
  param: string;
  current: string;
  others: [string, string][];
  options: { name: K; label: string }[];
  direction: (name: K) => "asc" | "desc" | undefined;
  href: (name: K) => string;
};

export function AdminSortHeader<K extends string>({ sorting, column, className }: {
  sorting: Sorting<K>; column: K; className?: string;
}) {
  const direction = sorting.direction(column);
  const Icon = direction === "asc" ? ArrowUp : direction === "desc" ? ArrowDown : ArrowDownUp;
  return (
    <th scope="col" role="columnheader" className={className}
      aria-sort={direction ? direction === "asc" ? "ascending" : "descending" : undefined}>
      <Link className="admin-sort-link" href={sorting.href(column)} scroll={false}>
        {sorting.options.find((option) => option.name === column)?.label}<Icon size={14} aria-hidden />
      </Link>
    </th>
  );
}

/** Stands in for the headers on small screens, where stacked rows hide them. */
export function AdminMobileSort<K extends string>({ sorting }: { sorting: Sorting<K> }) {
  return (
    <form method="get" action={sorting.path} className="admin-departure-mobile-sort" key={sorting.current}>
      {sorting.others.map(([name, value]) => <input key={name} type="hidden" name={name} value={value} />)}
      <label><span className="field-label">Sort by</span>
        <AdminSelect name={sorting.param} defaultValue={sorting.current}>
          <option value="">Default order</option>
          {sorting.options.map(({ name, label }) => [
            <option key={`${name}-asc`} value={`${name}-asc`}>{label}, ascending</option>,
            <option key={`${name}-desc`} value={`${name}-desc`}>{label}, descending</option>,
          ])}
        </AdminSelect>
      </label>
      <button className="btn-outline" type="submit">Sort</button>
    </form>
  );
}
