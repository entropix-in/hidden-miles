import type { Metadata } from "next";
import { Breadcrumbs } from "@/components/site/breadcrumbs";
import { ToursExplorer } from "@/components/site/tours-explorer";
import { loadDestinations, loadExperiences, loadTours } from "@/lib/content";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

const typeTitles = { all: "Tours", group: "Group Tours", private: "Private Tours" } as const;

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
  const destination =
    typeof params.destination === "string" ? params.destination : "";
  const experience =
    typeof params.experience === "string" ? params.experience : "";
  const month = typeof params.month === "string" ? params.month : "";
  const query = typeof params.q === "string" ? params.q : "";
  const priceParam = typeof params.price === "string" ? params.price : "";
  const initialPriceMax =
    priceParam === "under50"
      ? 49999
      : priceParam === "50to100"
        ? 100000
        : priceParam === "100to200"
          ? 200000
          : 300000;
  const initialRegion =
    params.region === "India" || params.region === "International"
      ? params.region
      : "All";

  const [tours, destinations, experiences] = await Promise.all([
    loadTours(),
    loadDestinations(),
    loadExperiences(),
  ]);

  function resolveFilter(options: { slug: string; urlAliases?: string[] }[], value: string) {
    if (options.some((item) => item.slug === value)) return value;
    return options.find((item) => item.urlAliases?.includes(value))?.slug ?? value;
  }

  return (
    <>
      <section className="container-page pt-6 md:pt-8">
        <Breadcrumbs items={[{ label: "Home", href: "/" }, { label: typeTitles[type] }]} />
        <h1 className="type-h1 mt-3 text-ink">{typeTitles[type]}</h1>
        {type === "private" ? (
          <p className="type-body mt-2 max-w-2xl text-navy-700">Any day you like, just your group. Choose Standard, Deluxe or Premium stays.</p>
        ) : null}
      </section>

      <ToursExplorer
        tours={tours}
        destinations={destinations}
        experiences={experiences}
        initialDestination={resolveFilter(destinations, destination)}
        initialExperience={resolveFilter(experiences, experience)}
        initialMonth={month}
        initialRegion={initialRegion}
        initialQuery={query}
        initialPriceMax={initialPriceMax}
        tourType={type}
      />
    </>
  );
}
