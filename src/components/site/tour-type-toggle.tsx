"use client";

import { UserRound, UsersRound } from "lucide-react";
import { cn } from "@/lib/utils";

export type TourTypeFilter = "all" | "group" | "private";

const options = [
  ["group", "Group", UsersRound],
  ["private", "Private", UserRound],
] as const;

export function TourTypeToggle({
  value,
  onChange,
}: {
  value: TourTypeFilter;
  onChange: (next: TourTypeFilter) => void;
}) {
  return (
    <div
      className="flex h-10 items-center gap-0.5 rounded-full bg-sand-200 p-1 sm:gap-1"
      role="group"
      aria-label="Tour type"
    >
      {options.map(([option, label, Icon]) => (
        <button
          key={option}
          type="button"
          onClick={() => onChange(value === option ? "all" : option)}
          aria-pressed={value === option}
          aria-label={label}
          title={label}
          className={cn(
            "grid h-8 w-8 cursor-pointer place-items-center rounded-full text-[13px] font-semibold transition sm:flex sm:w-auto sm:gap-1.5 sm:px-3.5",
            value === option
              ? "bg-ink text-paper"
              : "text-stone-600 hover:text-ink",
          )}
        >
          <Icon className="h-4 w-4" aria-hidden />
          <span className="hidden sm:inline">{label}</span>
        </button>
      ))}
    </div>
  );
}
