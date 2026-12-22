/** "3 (2 adults, 1 child)". Falls back to the total when the split was never recorded. */
export function guestLabel(travellers: number, children?: number | null, noun?: string) {
  const total = noun ? `${travellers} ${noun}${travellers === 1 ? "" : "s"}` : String(travellers);
  if (children === undefined || children === null) return total;
  const adults = Math.max(0, travellers - children);
  const parts = [`${adults} ${adults === 1 ? "adult" : "adults"}`];
  if (children) parts.push(`${children} ${children === 1 ? "child" : "children"}`);
  return `${total} (${parts.join(", ")})`;
}
