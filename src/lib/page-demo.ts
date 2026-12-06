import { plainTextEditorState } from "./rich-fields";
import { blockDefinitions, createBlock, headingState, type PageBlock } from "./page-blocks";

type Photos = { destinations: Array<{ slug: string; image: string; name: string }> };

/** One block of every type, filled with sensible content, for the “Demo page”. */
export function demoPageBlocks({ destinations }: Photos, ctaRef?: { id: number; type: string }): PageBlock[] {
  const photo = (slug: string, fallback = 0) =>
    destinations.find((item) => item.slug === slug)?.image ?? destinations[fallback]?.image ?? "";
  const with_ = (type: string, data: Record<string, unknown>): PageBlock => {
    const block = createBlock(type);
    return { ...block, data: { ...block.data, ...data } };
  };
  const doc = (text: string) => plainTextEditorState(text);

  const blocks: PageBlock[] = [
    with_("hero", {
      layout: "split", heading: headingState("Every block,\n*on one page.*"),
      description: doc("A tour of every section the page builder offers — mix and match them to launch a new landing page in minutes."),
      image: photo("kashmir"),
      buttons: [{ link: { label: "Explore tours", href: "/tours" } }, { link: { label: "Talk to an expert", href: "/contact" } }],
    }),
    with_("stats", {}),
    with_("destinations", { description: "Big-card bento layout, picked automatically." }),
    with_("tours", { description: "Featured departures — or pick by destination, speciality, or by hand." }),
    with_("features", {
      heading: headingState("Four decades of\n*the little things.*"), testimonials: true,
      items: [
        { icon: "wallet", title: "Honest, all-inclusive prices", description: "Flights, stays, meals and guides — no add-ons at checkout." },
        { icon: "badge", title: "A leader on every trip", description: "500+ trained leaders travel with you, day one to home." },
        { icon: "headset", title: "24×7 real-person support", description: "WhatsApp a human, whatever the hour or the time zone." },
        { icon: "shield", title: "Flexible, protected bookings", description: "Free date changes up to 30 days out. Payments protected." },
      ],
    }),
    with_("experiences", {}),
    with_("hero", {
      layout: "split", heading: headingState("A second header,\n*with a photo.*"),
      description: doc("Page headers come in three layouts: arched collage, text + photo, and text only."),
      image: photo("ladakh", 3), buttons: [{ link: { label: "Plan my trip", href: "/personalised" } }],
    }),
    with_("photos", {
      items: [
        { image: photo("ladakh", 3), alt: "Ladakh" }, { image: photo("kashmir"), alt: "Kashmir" }, { image: photo("kerala", 1), alt: "Kerala" },
      ],
    }),
    with_("story", {}),
    with_("timeline", {}),
    with_("features", {}),
    with_("steps", {}),
    with_("richText", {
      content: [{ type: "text", editor: doc("Rich text blocks hold free-form writing.\nUse headings, lists, quotes and links from the toolbar, and drop photo galleries between paragraphs.") }],
    }),
    with_("testimonials", {}),
    with_("hero", {
      layout: "text", heading: headingState("Get in touch,\n*any way you like.*"),
      description: doc("Contact blocks: channels, an office card, forms and FAQs."), buttons: [],
    }),
    with_("contactCards", {
      items: [
        ...(createBlock("contactCards").data.items as unknown[]),
        { kind: "other", icon: "map", label: "Visit us", value: "Andheri East, Mumbai", link: { label: "Get directions", href: "https://maps.google.com/?q=Andheri+East+Mumbai" } },
      ],
    }),
    with_("office", {}),
    with_("form", {
      form: "corporate", heading: headingState("The details are\n*the difference.*"), description: "",
      points: [
        { icon: "concierge", title: "One team, end to end", description: "A dedicated account manager from brief to wrap-up." },
        { icon: "check", title: "Risk handled quietly", description: "Insurance, medical cover and contingency plans built in." },
        { icon: "calendar", title: "Clean, compliant billing", description: "GST invoices, cost centres and one consolidated bill." },
      ],
    }),
    with_("faq", {}),
    with_("cta", { image: photo("europe", 4) }),
  ];

  if (ctaRef) {
    blocks.push({ id: createBlock("cta").id, type: ctaRef.type, ref: ctaRef.id, data: {} });
  }

  const missing = blockDefinitions.filter((definition) => !blocks.some((block) => block.type === definition.type));
  if (missing.length) throw new Error(`Demo page is missing: ${missing.map((item) => item.type).join(", ")}`);
  return blocks;
}

export function demoReusableCta(photo: string) {
  const block = createBlock("cta");
  return {
    name: "Footer CTA — Monsoon offer",
    type: "cta",
    data: {
      ...block.data, heading: headingState("Reusable blocks\n*stay in sync.*"),
      description: "This band lives in the block library. Edit it once and every page using it updates.",
      image: photo, primary: { label: "See monsoon tours", href: "/tours" }, secondary: { label: "", href: "" },
    },
  };
}
