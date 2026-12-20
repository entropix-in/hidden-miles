"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { cn } from "@/lib/utils";

/** Standard / Deluxe / Premium switch for a private tour. The choice lives in ?tier= so the page re-renders that category. */
export function TourTierTabs({ tiers, selected }: { tiers: Array<{ key: string; label: string }>; selected: string }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  return (
    <div role="group" aria-label="Tour category" className="inline-flex rounded-full border border-sand-300 bg-paper p-1">
      {tiers.map((tier) => {
        const active = tier.key === selected;
        return (
          <button key={tier.key} type="button" aria-pressed={active}
            onClick={() => {
              if (active) return;
              const params = new URLSearchParams(searchParams.toString());
              params.set("tier", tier.key);
              router.replace(`?${params.toString()}`, { scroll: false });
            }}
            className={cn("rounded-full px-3.5 py-1.5 text-[13px] font-semibold transition",
              active ? "bg-ink text-gold-400" : "text-stone-600 hover:text-ink")}>
            {tier.label}
          </button>
        );
      })}
    </div>
  );
}
