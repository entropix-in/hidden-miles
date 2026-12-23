"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CalendarDays, Compass, MapPin, Users } from "lucide-react";
import Image from "next/image";
import { cn, imageUrl } from "@/lib/utils";
import { Select } from "@/components/ui/select";
import { DestinationPicker } from "@/components/site/destination-picker";
import type { Destination } from "@/data/destinations";
import type { Experience } from "@/data/experiences";

const months = [
  "Any month",
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

const inlineTriggerClassName =
  "flex min-h-6 w-full cursor-pointer items-center justify-between gap-2 bg-transparent text-left text-sm font-semibold text-ink outline-none";

export function SearchWidget({
  destinations,
  experiences,
  className,
}: {
  destinations: Destination[];
  experiences: Experience[];
  className?: string;
}) {
  const router = useRouter();
  const [destination, setDestination] = useState("");
  // A tour type ("group" or "private") or an experience slug.
  const [style, setStyle] = useState("group");
  const [month, setMonth] = useState("Any month");
  const [travellers, setTravellers] = useState("2");
  const selectedDestination = destinations.find((item) => item.slug === destination);

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const params = new URLSearchParams();
    if (destination) params.set("destination", destination);
    if (style === "group" || style === "private") params.set("type", style);
    else params.set("experience", style);
    if (month !== "Any month") params.set("month", month);
    if (travellers) params.set("travellers", travellers);
    router.push(`/tours${params.size ? `?${params.toString()}` : ""}`);
  }

  return (
    <form
      onSubmit={handleSubmit}
      className={cn(
        "flex flex-col gap-1 rounded-[20px] border border-sand-300 bg-paper p-2.5 shadow-[0_24px_56px_-36px_rgba(11,39,53,0.35)] lg:flex-row lg:items-center lg:gap-0",
        className,
      )}
    >
      <div className="grid flex-1 gap-1 md:grid-cols-2 lg:flex lg:items-center">
        <div
          data-picker-field
          // Whole field opens the picker, like the label-wrapped fields beside it. Portal clicks bubble here through React, so only DOM descendants count.
          onClick={(event) => {
            const field = event.currentTarget;
            const target = event.target as Node;
            const trigger = field.querySelector("button");
            if (!field.contains(target) || trigger?.contains(target)) return;
            trigger?.click();
          }}
          className="group flex flex-1 cursor-pointer items-center gap-3 rounded-[14px] px-4 py-2.5 transition hover:bg-sand-100"
        >
          <span className="relative grid h-9 w-9 shrink-0 place-items-center overflow-hidden rounded-full bg-sand-200 text-ink">
            {selectedDestination ? (
              <Image src={imageUrl(selectedDestination.image, 96)} alt="" fill sizes="36px" className="object-cover" />
            ) : (
              <MapPin className="h-4 w-4" />
            )}
          </span>
          <span className="min-w-0 flex-1">
            <span className="type-label block text-navy-500">
              Where to
            </span>
            <span className="relative mt-0.5 block">
              <DestinationPicker destinations={destinations} value={destination} onValueChange={setDestination} />
            </span>
          </span>
        </div>

        <span className="route-line my-1 hidden lg:block lg:h-9 lg:w-0 lg:border-l lg:border-t-0" />

        <label className="group flex flex-1 items-center gap-3 rounded-[14px] px-4 py-2.5 transition hover:bg-sand-100">
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-sand-200 text-ink">
            <CalendarDays className="h-4 w-4" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="type-label block text-navy-500">When</span>
            <span className="relative mt-0.5 block">
              <Select
                value={month}
                onValueChange={setMonth}
                aria-label="Travel month"
                triggerClassName={inlineTriggerClassName}
              >
                {months.map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </Select>
            </span>
          </span>
        </label>

        <span className="route-line my-1 hidden lg:block lg:h-9 lg:w-0 lg:border-l lg:border-t-0" />

        <label className="group flex flex-1 items-center gap-3 rounded-[14px] px-4 py-2.5 transition hover:bg-sand-100">
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-sand-200 text-ink">
            <Compass className="h-4 w-4" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="type-label block text-navy-500">
              Trip style
            </span>
            <span className="relative mt-0.5 block">
              <Select
                value={style}
                onValueChange={setStyle}
                aria-label="Travel style"
                triggerClassName={inlineTriggerClassName}
              >
                <option value="group">Group tour</option>
                <option value="private">Private tour</option>
                {experiences.map((item) => (
                  <option key={item.slug} value={item.slug}>
                    {item.shortTitle}
                  </option>
                ))}
              </Select>
            </span>
          </span>
        </label>

        <span className="route-line my-1 hidden lg:block lg:h-9 lg:w-0 lg:border-l lg:border-t-0" />

        <label className="group flex flex-1 items-center gap-3 rounded-[14px] px-4 py-2.5 transition hover:bg-sand-100">
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-sand-200 text-ink">
            <Users className="h-4 w-4" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="type-label block text-navy-500">
              Travellers
            </span>
            <span className="relative mt-0.5 block">
              <Select
                value={travellers}
                onValueChange={setTravellers}
                aria-label="Number of travellers"
                triggerClassName={inlineTriggerClassName}
              >
                {["1", "2", "3", "4", "5", "6", "7", "8", "9", "10+"].map(
                  (item) => (
                    <option key={item} value={item}>
                      {item} {item === "1" ? "adult" : "adults"}
                    </option>
                  ),
                )}
              </Select>
            </span>
          </span>
        </label>
      </div>

      <button type="submit" className="btn btn-primary btn-lg mt-1 w-full lg:ml-2 lg:mt-0 lg:w-auto">
        Search trips
        <span className="btn-dot">→</span>
      </button>
    </form>
  );
}
