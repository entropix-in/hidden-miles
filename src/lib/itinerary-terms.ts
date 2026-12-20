import type { SerializedEditorState } from "lexical";
import { termsSections } from "@/lib/site-text";

/**
 * Itinerary terms are stored as a rich-text editor document (JSON). Older values are plain text:
 * sections separated by blank lines, the first line of each being its heading.
 */

/** A run of text with its emphasis, so the PDF can keep bold and italic. */
export type TermsRun = { text: string; bold?: boolean; italic?: boolean };
export type TermsBlock =
  | { kind: "heading"; runs: TermsRun[] }
  | { kind: "paragraph"; runs: TermsRun[] }
  /** A list item; `marker` is "•" or "1.", `depth` counts nested lists from 0. */
  | { kind: "item"; runs: TermsRun[]; marker: string; depth: number };

type LexicalNode = {
  type?: string; text?: string; format?: number; listType?: string; tag?: string;
  children?: LexicalNode[];
};

/** The stored document, or null when the value is legacy plain text. */
export function parseTermsState(value: string): SerializedEditorState | null {
  const trimmed = value.trim();
  if (!trimmed.startsWith("{")) return null;
  try {
    const state = JSON.parse(trimmed) as SerializedEditorState;
    return state?.root && Array.isArray(state.root.children) ? state : null;
  } catch {
    return null;
  }
}

/** True when the editor document has any text in it. */
export function termsHaveText(value: string) {
  return termsBlocks(value).some((block) => block.runs.some((run) => run.text.trim()));
}

function runs(node: LexicalNode): TermsRun[] {
  if (node.type === "linebreak") return [{ text: "\n" }];
  if (typeof node.text === "string") {
    const format = node.format ?? 0;
    return [{ text: node.text, ...(format & 1 ? { bold: true } : {}), ...(format & 2 ? { italic: true } : {}) }];
  }
  return (node.children ?? []).flatMap(runs);
}

function hasText(parts: TermsRun[]) {
  return parts.some((part) => part.text.trim());
}

function listBlocks(list: LexicalNode, depth: number): TermsBlock[] {
  const out: TermsBlock[] = [];
  let number = 0;
  for (const item of list.children ?? []) {
    const nested = (item.children ?? []).filter((child) => child.type === "list");
    const own = runs({ children: (item.children ?? []).filter((child) => child.type !== "list") });
    if (hasText(own)) {
      number += 1;
      out.push({ kind: "item", runs: own, marker: list.listType === "number" ? `${number}.` : "•", depth });
    }
    for (const child of nested) out.push(...listBlocks(child, depth + 1));
  }
  return out;
}

/** The terms as headings, paragraphs and list items, ready to lay out in the PDF. */
export function termsBlocks(value: string): TermsBlock[] {
  const state = parseTermsState(value);
  if (!state) {
    return termsSections(value).flatMap((section): TermsBlock[] => [
      ...(section.title ? [{ kind: "heading" as const, runs: [{ text: section.title }] }] : []),
      ...(section.body ? [{ kind: "paragraph" as const, runs: [{ text: section.body }] }] : []),
    ]);
  }
  const out: TermsBlock[] = [];
  for (const node of state.root.children as LexicalNode[]) {
    if (node.type === "list") {
      out.push(...listBlocks(node, 0));
      continue;
    }
    const parts = runs(node);
    if (!hasText(parts)) continue;
    out.push({ kind: node.type === "heading" ? "heading" : "paragraph", runs: parts });
  }
  return out;
}
