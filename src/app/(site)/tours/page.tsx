import type { Metadata } from "next";
import { Breadcrumbs } from "@/components/site/breadcrumbs";
import { ToursExplorer } from "@/components/site/tours-explorer";
import { loadDestinations, loadExperiences, loadTours } from "@/lib/content";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

const typeTitles = {
  all: "Our Tour Packages",
  group: "Group Tour Packages",
  private: "Private Tour Packages",
} as const;

const typeIntros = {
  all: "Handpicked journeys across India and the world, planned with care.",
  group: "Fixed departures with like-minded travellers and an expert tour leader.",
  private: "Just your group, on your dates, with Standard, Deluxe or Premium stays.",
} as const;

function readType(value: unknown): keyof typeof typeTitles {
  return value === "group" || value === "private" ? value : "all";
}

export async function generateMetadata({ searchParams }: { searchParams: SearchParams }): Promise<Metadata> {
  const type = readType((await searchParams).type);
  return {
    title: typeTitles[type],
    description: type === "private"
      ? "Private tours by Hidden Miles: any day you like, just your group, in Standard, Deluxe and Premium categories."
      : "Browse Hidden Miles group and private tours, family holidays, honeymoons and adventure journeys across India and the world. Transparent pricing, expert tour leaders and thoughtfully planned itineraries.",
  };
}

export const dynamic = "force-dynamic";

export default async function ToursPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const params = await searchParams;
  const type = readType(params.type);
  const [tours, destinations, experiences] = await Promise.all([
    loadTours(),
    loadDestinations(),
    loadExperiences(),
  ]);

  return (
    <>
      <section className="container-page pt-6 md:pt-8">
        <Breadcrumbs items={[{ label: "Home", href: "/" }, { label: typeTitles[type] }]} />
        <h1 className="type-h1 mt-3 text-ink">{typeTitles[type]}</h1>
        <p className="type-body mt-2 max-w-2xl text-stone-600">{typeIntros[type]}</p>
      </section>

      <ToursExplorer
        tours={tours}
        destinations={destinations}
        experiences={experiences}
        tourType={type}
      />
    </>
  );
}
