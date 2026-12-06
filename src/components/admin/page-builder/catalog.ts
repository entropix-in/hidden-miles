import "server-only";
import { loadDestinations, loadExperiences, loadTours } from "@/lib/content";
import { loadSavedBlocks } from "@/lib/pages";
import { imageUrl } from "@/lib/utils";
import type { BuilderCatalog } from "./block-fields";

export async function loadBuilderContext() {
  const [tours, destinations, experiences, library] = await Promise.all([
    loadTours(), loadDestinations(), loadExperiences(), loadSavedBlocks(),
  ]);
  const thumb = (src: string) => imageUrl(src, 80, { height: 60 });
  const catalog: BuilderCatalog = {
    tours: tours.map((tour) => ({ slug: tour.slug, label: `${tour.title} · ${tour.destinationName}`, image: thumb(tour.image) })),
    destinations: destinations.map((item) => ({ slug: item.slug, label: item.name, image: thumb(item.image) })),
    experiences: experiences.map((item) => ({ slug: item.slug, label: item.title, image: thumb(item.image) })),
  };
  return { catalog, library: library.map(({ id, name, type, data }) => ({ id, name, type, data })) };
}
