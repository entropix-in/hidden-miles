import "server-only";
import { loadAdminTestimonials } from "@/lib/content";
import { loadSiteOptions } from "@/lib/site-options";
import { commaJoin } from "@/lib/text";

/** Settings and testimonials the package form offers. */
export async function loadTourFormChoices() {
  const [options, testimonials] = await Promise.all([loadSiteOptions(), loadAdminTestimonials()]);
  return {
    standardFaqs: options.defaultFaqs,
    testimonialOptions: testimonials.data.map((item) => ({
      id: item._id,
      label: commaJoin([item.name, item.city, item.tour, item.hidden ? "hidden from website" : ""]),
    })),
  };
}
