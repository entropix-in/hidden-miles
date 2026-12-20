/** Join non-empty parts with a comma for inline meta, lists and labels. */
export function commaJoin(parts: Array<string | false | null | undefined>): string {
  return parts
    .filter((part): part is string => Boolean(part))
    .map(normalizeDots)
    .join(", ");
}

/** Render authored content that still uses a middle dot as a comma instead. */
export function normalizeDots(value: string): string {
  return value.replace(/\s*·\s*/g, ", ");
}
