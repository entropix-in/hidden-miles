import type { MetadataRoute } from "next";
import { loadDestinations, loadExperiences, loadTours } from "@/lib/content";
import { site } from "@/data/site";
import { loadPublishedPageSlugs } from "@/lib/pages";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [tours, destinations, experiences, customPages] = await Promise.all([
    loadTours(),
    loadDestinations(),
    loadExperiences(),
    loadPublishedPageSlugs().catch(() => []),
  ]);

  const staticPages = [
    "",
    "/tours",
    "/speciality-tours",
    "/personalised",
    "/corporate",
    "/destinations",
    "/experiences",
    "/testimonials",
    "/about",
    "/contact",
    "/mice",
    "/b2b-partnerships",
    "/travel-agent-registration",
    "/collaborate",
  ].map((path) => ({
    url: `${site.url}${path}`,
    lastModified: new Date(),
    changeFrequency: "weekly" as const,
    priority: path === "" ? 1 : 0.8,
  }));

  const tourPages = tours.map((tour) => ({
    url: `${site.url}/tours/${tour.slug}`,
    lastModified: new Date(),
    changeFrequency: "monthly" as const,
    priority: 0.7,
  }));

  const destinationPages = destinations.map((destination) => ({
    url: `${site.url}/destinations/${destination.slug}`,
    lastModified: new Date(),
    changeFrequency: "monthly" as const,
    priority: 0.7,
  }));

  const specialityPages = experiences.map((experience) => ({
    url: `${site.url}/speciality-tours/${experience.slug}`,
    lastModified: new Date(),
    changeFrequency: "monthly" as const,
    priority: 0.7,
  }));

  return [
    ...staticPages,
    ...tourPages,
    ...destinationPages,
    ...specialityPages,
    ...customPages.filter((page) => !staticPages.some((item) => item.url === `${site.url}/${page.slug}`)).map((page) => ({
      url: `${site.url}/${page.slug}`,
      lastModified: page.updatedAt,
      changeFrequency: "monthly" as const,
      priority: 0.6,
    })),
  ];
}
