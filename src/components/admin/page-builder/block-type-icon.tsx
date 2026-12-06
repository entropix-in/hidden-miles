"use client";

import { createElement } from "react";
import { LayoutGrid } from "lucide-react";
import { blockDefinitionMap } from "@/lib/page-blocks";
import { builderIcons } from "./page-builder";

/** The same icon the page builder shows for a block type. */
export function BlockTypeIcon({ type }: { type: string }) {
  const icon = builderIcons[blockDefinitionMap.get(type)?.icon ?? ""] ?? LayoutGrid;
  return <span className="admin-pb-icon" aria-hidden>{createElement(icon, { size: 17 })}</span>;
}
