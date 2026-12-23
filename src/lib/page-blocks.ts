/**
 * Page builder block catalogue. Shared by the admin editor (field forms,
 * defaults) and the server (validation) so both agree on every block's shape.
 */
import type { SerializedEditorState } from "lexical";
import type { ContentBlock } from "./content-blocks";
import { plainTextEditorState } from "./rich-fields";

export const blockIconNames = [
  "wallet", "badge", "headset", "shield", "phone", "heart", "rupee", "users", "mountain",
  "sparkles", "crown", "flower", "plane", "map", "calendar", "concierge", "check", "star",
  "camera", "compass", "globe", "sun", "leaf", "utensils", "bed", "bus", "gift", "clock",
  "briefcase", "building", "handshake", "presentation", "trophy", "percent", "layers", "flag", "mail", "message",
] as const;
export type BlockIconName = (typeof blockIconNames)[number];

export type LinkValue = { label: string; href: string };
export type RichValue = SerializedEditorState | null;

type BaseField = {
  key: string; label: string; help?: string; half?: boolean;
  /** Only show this field when another field matches (or doesn't). */
  showIf?: { key: string; is?: string; not?: string };
};
export type BlockField = BaseField & (
  | { kind: "text"; placeholder?: string; max?: number; required?: boolean }
  | { kind: "textarea"; placeholder?: string; max?: number }
  | { kind: "rich"; placeholder?: string }
  | { kind: "document" }
  | { kind: "image"; optional?: boolean }
  | { kind: "heading"; placeholder?: string }
  | { kind: "select"; options: Array<{ value: string; label: string }> }
  | { kind: "choice"; options: Array<{ value: string; label: string }> }
  | { kind: "toggle" }
  | { kind: "link"; placeholder?: string }
  | { kind: "icon" }
  | { kind: "refs"; source: "destinations" | "tours" | "experiences"; max: number }
  | { kind: "list"; itemLabel: string; max: number; fields: BlockField[]; titleKey: string }
);

export type BlockCategory = "Headers" | "Content" | "Travel" | "Social proof" | "Contact & forms";

export type BlockDefinition = {
  type: string;
  label: string;
  description: string;
  category: BlockCategory;
  /** Lucide icon name for the picker (mapped in the admin UI). */
  icon: string;
  fields: BlockField[];
  defaults: () => Record<string, unknown>;
};

const r = (text: string) => plainTextEditorState(text);

/**
 * Builds a heading value. Each line is a paragraph; wrap words in *stars*
 * to mark them as the accent (the highlighted script style).
 */
export function headingState(source: string): SerializedEditorState {
  const paragraphs = source.split("\n").map((line) => ({
    type: "paragraph", version: 1, direction: null, format: "", indent: 0, textFormat: 0, textStyle: "",
    children: line.split(/(\*[^*]+\*)/).filter(Boolean).map((part) => ({
      type: "text", version: 1, detail: 0, mode: "normal", style: "",
      format: part.startsWith("*") ? ACCENT_FORMAT : 0,
      text: part.startsWith("*") ? part.slice(1, -1) : part,
    })),
  }));
  return { root: { type: "root", version: 1, direction: null, format: "", indent: 0, children: paragraphs } } as unknown as SerializedEditorState;
}

/** A heading value from the editor, or from a headline saved as plain text before it had accents. */
export function toHeading(value: unknown): SerializedEditorState | null {
  if (typeof value === "string") return value.trim() ? headingState(value.trim()) : null;
  return (value as SerializedEditorState | null | undefined) || null;
}

/** A rich value from the editor, or from a field saved as plain text before it had one. */
export function toRich(value: unknown): RichValue {
  if (typeof value === "string") return plainTextEditorState(value.trim());
  return (value as RichValue | undefined) || null;
}

/** Lexical's highlight bit — used as the accent style in headings. */
export const ACCENT_FORMAT = 128;

type RichJson = { text?: string; children?: RichJson[] };
export function richPlainText(value: unknown): string {
  const root = (value as { root?: RichJson } | null)?.root;
  const walk = (node: RichJson): string => node.text ?? (node.children ?? []).map(walk).join(" ");
  return root ? (root.children ?? []).map(walk).join(" ").replace(/\s+/g, " ").trim() : "";
}

const heading = (placeholder = "Write a heading"): BlockField => ({
  key: "heading", label: "Heading", kind: "heading", placeholder,
});
const intro: BlockField = { key: "description", label: "Intro", kind: "textarea", placeholder: "Optional short line under the heading", max: 400 };
const sectionLink: BlockField = { key: "link", label: "Button beside the heading", kind: "link", placeholder: "/tours" };

/** Forms a page can embed. Shared by the header and form blocks. */
export const pageForms = [
  { value: "enquiry", label: "Tour enquiry" }, { value: "contact", label: "Contact message" },
  { value: "corporate", label: "Corporate / MICE proposal" }, { value: "planner", label: "Personalised trip planner" },
  { value: "agent", label: "Travel agent registration" }, { value: "newsletter", label: "Newsletter sign-up" },
];

export const blockDefinitions: BlockDefinition[] = [
  {
    type: "slider",
    label: "Banner slider",
    description: "Full-width photo slides with a headline and button.",
    category: "Headers",
    icon: "GalleryHorizontal",
    fields: [
      { key: "items", label: "Slides", kind: "list", itemLabel: "slide", max: 8, titleKey: "title", fields: [
        { key: "image", label: "Photo", kind: "image" },
        { key: "mobileImage", label: "Mobile photo (optional)", kind: "image", optional: true },
        { key: "title", label: "Headline", kind: "heading", placeholder: "Offbeat India and the world" },
        { key: "text", label: "Text", kind: "rich", placeholder: "One short line under the headline." },
        { key: "link", label: "Button", kind: "link", placeholder: "/tours" },
        { key: "secondary", label: "Second button", kind: "link", placeholder: "/contact" },
      ] },
      { key: "autoplay", label: "Change slides automatically", kind: "toggle" },
      { key: "search", label: "Show the tour search under the slider", kind: "toggle" },
    ],
    defaults: () => ({
      items: [{ image: "", title: "A new journey", text: "", link: { label: "Explore tours", href: "/tours" } }],
      autoplay: true, search: false,
    }),
  },
  {
    type: "hero",
    label: "Page header",
    description: "Big title with intro, buttons and a photo.",
    category: "Headers",
    icon: "PanelTop",
    fields: [
      { key: "layout", label: "Layout", kind: "choice", options: [
        { value: "split", label: "Text + photo" },
        { value: "form", label: "Text + form" },
        { value: "text", label: "Text only" },
      ] },
      heading("A holiday built around you."),
      { key: "description", label: "Intro", kind: "rich", placeholder: "Tell visitors what this page is about." },
      { key: "image", label: "Photo", kind: "image", showIf: { key: "layout", is: "split" } },
      { key: "form", label: "Form", kind: "select", options: pageForms.filter((form) => form.value !== "newsletter"), showIf: { key: "layout", is: "form" } },
      { key: "buttons", label: "Buttons", kind: "list", itemLabel: "button", max: 2, titleKey: "link",
        fields: [{ key: "link", label: "Button", kind: "link", placeholder: "/tours" }] },
      { key: "stats", label: "Quick facts", kind: "list", itemLabel: "fact", max: 4, titleKey: "value", help: "Optional numbers under the intro.",
        fields: [
          { key: "value", label: "Number", kind: "text", placeholder: "24 hrs", max: 20, half: true },
          { key: "label", label: "Label", kind: "text", placeholder: "first itinerary", max: 40, half: true },
        ] },
      { key: "steps", label: "Steps beside the form", kind: "list", itemLabel: "step", max: 5, titleKey: "title", showIf: { key: "layout", is: "form" },
        fields: [
          { key: "title", label: "Title", kind: "text", placeholder: "Tell us your dream", max: 80 },
          { key: "description", label: "Description", kind: "text", placeholder: "A ten-minute call or a two-minute form.", max: 160 },
        ] },
    ],
    defaults: () => ({
      layout: "split", heading: headingState("A new page\n*worth exploring.*"),
      description: r("Thoughtfully planned journeys across India and the world."), image: "", form: "planner",
      buttons: [{ link: { label: "Explore tours", href: "/tours" } }], stats: [], steps: [],
    }),
  },
  {
    type: "stats",
    label: "Stats row",
    description: "Big numbers with short labels.",
    category: "Social proof",
    icon: "ChartNoAxesColumn",
    fields: [
      { key: "items", label: "Stats", kind: "list", itemLabel: "stat", max: 6, titleKey: "value", fields: [
        { key: "value", label: "Number", kind: "text", placeholder: "1.2M+", max: 20, half: true },
        { key: "label", label: "Label", kind: "text", placeholder: "Travellers hosted", max: 60, half: true },
      ] },
    ],
    defaults: () => ({
      items: [
        { value: "42 years", label: "Crafting holidays" },
        { value: "1.2M+", label: "Travellers hosted" },
        { value: "500+", label: "Expert tour leaders" },
        { value: "60+", label: "Destinations worldwide" },
      ],
    }),
  },
  {
    type: "destinations",
    label: "Destinations",
    description: "Destination photo cards, picked by you or automatic.",
    category: "Travel",
    icon: "MapPin",
    fields: [
      heading(), intro, sectionLink,
      { key: "items", label: "Destinations", kind: "refs", source: "destinations", max: 9,
        help: "Leave empty to show the first five." },
    ],
    defaults: () => ({
      heading: headingState("Where will you\n*wander next?*"), description: "",
      link: { label: "All destinations", href: "/destinations" }, items: [],
    }),
  },
  {
    type: "tours",
    label: "Tour cards",
    description: "Featured, hand-picked, or filtered tour cards.",
    category: "Travel",
    icon: "Package",
    fields: [
      heading(), intro, sectionLink,
      { key: "source", label: "Which tours", kind: "choice", options: [
        { value: "featured", label: "Featured" },
        { value: "manual", label: "Pick tours" },
        { value: "destination", label: "By destination" },
        { value: "experience", label: "By speciality" },
      ] },
      { key: "items", label: "Tours", kind: "refs", source: "tours", max: 9, showIf: { key: "source", is: "manual" } },
      { key: "destination", label: "Destination", kind: "refs", source: "destinations", max: 1, showIf: { key: "source", is: "destination" } },
      { key: "experience", label: "Speciality", kind: "refs", source: "experiences", max: 1, showIf: { key: "source", is: "experience" } },
      { key: "limit", label: "Show up to", kind: "choice", showIf: { key: "source", not: "manual" },
        options: ["3", "6", "9"].map((value) => ({ value, label: `${value} tours` })) },
    ],
    defaults: () => ({
      heading: headingState("Most-loved *tours*"), description: "", source: "featured", limit: "3",
      link: { label: "View all tours", href: "/tours" }, items: [], destination: [], experience: [],
    }),
  },
  {
    type: "experiences",
    label: "Speciality tours",
    description: "Tall photo cards for honeymoons, women's specials and more.",
    category: "Travel",
    icon: "Sparkles",
    fields: [
      { key: "layout", label: "Layout", kind: "choice", options: [
        { value: "cards", label: "Tall cards" },
        { value: "grid", label: "Grid with descriptions" },
      ] },
      heading(), intro, sectionLink,
      { key: "items", label: "Specialities", kind: "refs", source: "experiences", max: 12, help: "Leave empty to show them automatically." },
    ],
    defaults: () => ({
      layout: "cards", heading: headingState("Travel that fits\n*the way you live.*"), description: "",
      link: { label: "All speciality tours", href: "/speciality-tours" }, items: [],
    }),
  },
  {
    type: "features",
    label: "Feature tiles",
    description: "Icon tiles for promises, services or reasons to book.",
    category: "Content",
    icon: "LayoutGrid",
    fields: [
      heading(), intro,
      { key: "items", label: "Features", kind: "list", itemLabel: "feature", max: 9, titleKey: "title", fields: [
        { key: "icon", label: "Icon", kind: "icon" },
        { key: "title", label: "Title", kind: "text", placeholder: "Honest, all-inclusive prices", max: 80 },
        { key: "description", label: "Description", kind: "textarea", placeholder: "Flights, stays, meals and guides — no add-ons.", max: 240 },
      ] },
      { key: "testimonials", label: "Show guest stories beside the tiles", kind: "toggle",
        help: "Turns the section dark, like the home page." },
    ],
    defaults: () => ({
      heading: headingState("Three promises\n*we keep.*"), description: "", testimonials: false,
      items: [
        { icon: "phone", title: "Real humans, always", description: "Call, WhatsApp or email. The same team answers before and during your trip." },
        { icon: "heart", title: "Care for every traveller", description: "Elders, kids, solo travellers — we plan for the people, not just the places." },
        { icon: "rupee", title: "Honest by default", description: "All-inclusive prices. What you see is exactly what you pay." },
      ],
    }),
  },
  {
    type: "steps",
    label: "How it works",
    description: "Numbered steps on a dark band.",
    category: "Content",
    icon: "ListOrdered",
    fields: [
      heading(), intro,
      { key: "items", label: "Steps", kind: "list", itemLabel: "step", max: 6, titleKey: "title", fields: [
        { key: "title", label: "Title", kind: "text", placeholder: "Tell us your dream", max: 80 },
        { key: "description", label: "Description", kind: "textarea", placeholder: "A ten-minute call or a two-minute form.", max: 200 },
      ] },
    ],
    defaults: () => ({
      heading: headingState("How it *works.*"), description: "",
      items: [
        { title: "Tell us your dream", description: "A ten-minute call or a two-minute form." },
        { title: "We design it around you", description: "A tailored itinerary within 24 hours." },
        { title: "We fine-tune together", description: "Unlimited changes, never a fee." },
        { title: "You travel, we handle the rest", description: "24×7 support throughout." },
      ],
    }),
  },
  {
    type: "story",
    label: "Story with stats",
    description: "Heading beside a paragraph, stats and a button.",
    category: "Content",
    icon: "BookOpen",
    fields: [
      heading(),
      { key: "body", label: "Story", kind: "rich", placeholder: "It started with a single bus to Kashmir…" },
      { key: "stats", label: "Stats", kind: "list", itemLabel: "stat", max: 4, titleKey: "value", fields: [
        { key: "value", label: "Number", kind: "text", placeholder: "500+", max: 20, half: true },
        { key: "label", label: "Label", kind: "text", placeholder: "tour leaders", max: 40, half: true },
      ] },
      { key: "link", label: "Button", kind: "link", placeholder: "/contact" },
    ],
    defaults: () => ({
      heading: headingState("A family business,\n*grown one trip at a time.*"),
      body: r("It started with a single bus to Kashmir and 32 travellers. Four decades later we've hosted 1.2 million guests — and we still answer the phone like it's our very first trip."),
      stats: [{ value: "1.2M+", label: "travellers" }, { value: "500+", label: "tour leaders" }, { value: "60+", label: "destinations" }, { value: "4.9", label: "rating" }],
      link: { label: "Come say hello", href: "/contact" },
    }),
  },
  {
    type: "timeline",
    label: "Timeline",
    description: "Milestones on a dotted line.",
    category: "Content",
    icon: "Milestone",
    fields: [
      heading(), intro,
      { key: "items", label: "Milestones", kind: "list", itemLabel: "milestone", max: 8, titleKey: "year", fields: [
        { key: "year", label: "Year", kind: "text", placeholder: "1984", max: 12, half: true },
        { key: "text", label: "What happened", kind: "text", placeholder: "First group tour to Kashmir", max: 120, half: true },
      ] },
    ],
    defaults: () => ({
      heading: headingState("Four decades,\n*a few milestones.*"), description: "",
      items: [
        { year: "1984", text: "First group tour to Kashmir — one bus, 32 travellers" },
        { year: "1996", text: "Our first international departure, to Europe" },
        { year: "2008", text: "Launched Women's Special departures" },
        { year: "2026", text: "Opened the Personalised Holidays studio" },
      ],
    }),
  },
  {
    type: "photos",
    label: "Photo trio",
    description: "Three tall photos side by side.",
    category: "Content",
    icon: "Images",
    fields: [
      { key: "items", label: "Photos", kind: "list", itemLabel: "photo", max: 3, titleKey: "alt", fields: [
        { key: "image", label: "Photo", kind: "image" },
        { key: "alt", label: "Describe the photo", kind: "text", placeholder: "Ladakh", max: 120 },
      ] },
      { key: "stamp", label: "Show the Hidden Miles stamp", kind: "toggle" },
    ],
    defaults: () => ({ stamp: true, items: [{ image: "", alt: "" }, { image: "", alt: "" }, { image: "", alt: "" }] }),
  },
  {
    type: "richText",
    label: "Text & gallery",
    description: "Free-form writing with headings, lists, links and photo galleries.",
    category: "Content",
    icon: "Type",
    fields: [{ key: "content", label: "Content", kind: "document" }],
    defaults: () => ({ content: [{ type: "text", editor: r("Start writing here…") }] }),
  },
  {
    type: "testimonials",
    label: "Guest stories",
    description: "The three latest guest reviews.",
    category: "Social proof",
    icon: "MessageSquareQuote",
    fields: [heading(), intro],
    defaults: () => ({ heading: headingState("Guests who've\n*been there.*"), description: "" }),
  },
  {
    type: "reviews",
    label: "Guest stories wall",
    description: "Every guest review with a rating summary card.",
    category: "Social proof",
    icon: "Star",
    fields: [
      heading("12,400 travellers, in their own words."),
      { key: "score", label: "Average rating", kind: "text", placeholder: "4.9", max: 8, half: true },
      { key: "count", label: "Under the rating", kind: "text", placeholder: "12,400+ reviews", max: 40, half: true },
      { key: "bars", label: "Rating breakdown", kind: "list", itemLabel: "row", max: 5, titleKey: "stars", fields: [
        { key: "stars", label: "Stars", kind: "text", placeholder: "5", max: 2, half: true },
        { key: "share", label: "Share of reviews (%)", kind: "text", placeholder: "91", max: 4, half: true },
        { key: "count", label: "Count shown", kind: "text", placeholder: "11.3k", max: 12, half: true },
      ] },
    ],
    defaults: () => ({
      heading: headingState("12,400 travellers,\n*in their own words.*"), score: "4.9", count: "12,400+ reviews",
      bars: [
        { stars: "5", share: "91", count: "11.3k" }, { stars: "4", share: "7", count: "900" },
        { stars: "3", share: "1", count: "140" }, { stars: "2", share: "0", count: "40" }, { stars: "1", share: "0", count: "20" },
      ],
    }),
  },
  {
    type: "faq",
    label: "FAQ",
    description: "Questions that expand to show the answer.",
    category: "Content",
    icon: "CircleHelp",
    fields: [
      heading(), intro,
      { key: "items", label: "Questions", kind: "list", itemLabel: "question", max: 16, titleKey: "question", fields: [
        { key: "question", label: "Question", kind: "text", placeholder: "Are flights included?", max: 160 },
        { key: "answer", label: "Answer", kind: "rich", placeholder: "Write the answer…" },
      ] },
      { key: "image", label: "Photo beside the questions", kind: "image", help: "Optional. Leave empty for a single column." },
    ],
    defaults: () => ({
      heading: headingState("Questions, *answered.*"), description: "Can't find yours? Call us — it's what we're here for.",
      items: [
        { question: "Are flights included in the price?", answer: r("Yes — for group tours, return economy flights from the listed departure cities are included.") },
        { question: "Can I change my travel dates?", answer: r("Free date changes up to 30 days before departure, subject to availability.") },
      ],
      image: "",
    }),
  },
  {
    type: "contactCards",
    label: "Contact channels",
    description: "Call, WhatsApp and email cards.",
    category: "Contact & forms",
    icon: "Phone",
    fields: [
      { key: "items", label: "Channels", kind: "list", itemLabel: "channel", max: 4, titleKey: "label", fields: [
        { key: "kind", label: "Type", kind: "choice", options: [
          { value: "phone", label: "Phone" }, { value: "whatsapp", label: "WhatsApp" },
          { value: "email", label: "Email" }, { value: "other", label: "Other" }] },
        { key: "icon", label: "Icon", kind: "icon", showIf: { key: "kind", is: "other" } },
        { key: "label", label: "Label", kind: "text", placeholder: "Call us", max: 40, half: true },
        { key: "value", label: "Shown as", kind: "text", placeholder: "+91 98204 12345", max: 80, half: true },
        { key: "link", label: "Button", kind: "link", placeholder: "tel:+919820412345" },
      ] },
    ],
    defaults: () => ({
      items: [
        { kind: "phone", label: "Call us", value: "+91 98204 12345", link: { label: "Call now", href: "tel:+919820412345" } },
        { kind: "whatsapp", label: "WhatsApp", value: "+91 98204 12345", link: { label: "Start a chat", href: "https://wa.me/919820412345" } },
        { kind: "email", label: "Email", value: "hello@hiddenmiles.in", link: { label: "Write to us", href: "mailto:hello@hiddenmiles.in" } },
      ],
    }),
  },
  {
    type: "form",
    label: "Form",
    description: "Enquiry, contact, proposal, planner or agent form with selling points.",
    category: "Contact & forms",
    icon: "ClipboardList",
    fields: [
      { key: "form", label: "Form", kind: "select", options: pageForms },
      heading(), intro,
      { key: "points", label: "Selling points", kind: "list", itemLabel: "point", max: 5, titleKey: "title", fields: [
        { key: "icon", label: "Icon", kind: "icon" },
        { key: "title", label: "Title", kind: "text", placeholder: "One team, end to end", max: 80 },
        { key: "description", label: "Description", kind: "text", placeholder: "A dedicated manager from brief to wrap-up.", max: 160 },
      ] },
    ],
    defaults: () => ({
      form: "enquiry", heading: headingState("Tell us where\n*you'd like to go.*"),
      description: "A specialist replies within 24 hours with ideas and prices.",
      points: [
        { icon: "concierge", title: "One expert, end to end", description: "The same person plans and supports your trip." },
        { icon: "wallet", title: "No planning fee", description: "Ideas and itineraries are always free." },
      ],
    }),
  },
  {
    type: "office",
    label: "Office & map",
    description: "Address card with hours and a directions link.",
    category: "Contact & forms",
    icon: "Building2",
    fields: [
      { key: "title", label: "Address heading", kind: "text", placeholder: "302, Meridian House", max: 80, half: true },
      { key: "pin", label: "Map pin label", kind: "text", placeholder: "Meridian House", max: 60, half: true },
      { key: "address", label: "Address & hours", kind: "textarea", placeholder: "Andheri East, Mumbai 400069", max: 300 },
      { key: "link", label: "Directions link", kind: "link", placeholder: "https://maps.google.com/?q=…" },
    ],
    defaults: () => ({
      pin: "Meridian House", title: "302, Meridian House", address: "Andheri East, Mumbai 400069\nMon–Sat, 9:30 am – 7:00 pm",
      link: { label: "Get directions ↗", href: "https://maps.google.com/?q=Meridian+House+Andheri+East+Mumbai" },
    }),
  },
  {
    type: "cta",
    label: "Call-to-action band",
    description: "Dark band with a photo and two buttons.",
    category: "Contact & forms",
    icon: "Megaphone",
    fields: [
      heading(),
      { key: "description", label: "Text", kind: "textarea", placeholder: "Get a free personalised itinerary within 24 hours.", max: 300 },
      { key: "image", label: "Photo", kind: "image", help: "Optional." },
      { key: "primary", label: "Main button", kind: "link", placeholder: "/contact" },
      { key: "secondary", label: "Second button", kind: "link", placeholder: "https://wa.me/…" },
    ],
    defaults: () => ({
      heading: headingState("Not sure where to go?\n*Let's talk it through.*"), description: "Get a free personalised itinerary within 24 hours.",
      image: "", primary: { label: "Plan my trip", href: "/contact" },
      secondary: { label: "Chat on WhatsApp", href: "https://wa.me/919820412345" },
    }),
  },
];

export const blockDefinitionMap = new Map(blockDefinitions.map((definition) => [definition.type, definition]));
export const blockCategories: BlockCategory[] = ["Headers", "Content", "Travel", "Social proof", "Contact & forms"];

export type PageBlock = {
  id: string;
  type: string;
  hidden?: boolean;
  data: Record<string, unknown>;
  /** A synced block from the library: content lives in `saved_blocks`. */
  ref?: number;
};

export function newBlockId() {
  return Math.random().toString(36).slice(2, 10);
}

export function createBlock(type: string): PageBlock {
  const definition = blockDefinitionMap.get(type);
  if (!definition) throw new Error(`Unknown block: ${type}`);
  return { id: newBlockId(), type, data: definition.defaults() };
}

/* ------------------------------------------------------------ validation */

const linkPattern = /^(\/(?![\\/])[^\s\\]*|#[\w-]*|(mailto:|tel:)\S+|https?:\/\/[^\s\\]+)$/i;
const imagePattern = /^(\/api\/media\/[a-f0-9]{64}|\/images\/[\w-]+\.(?:jpe?g|png|webp)|https:\/\/images\.unsplash\.com\/[^\s"'()\\]+)$/;

export function isBlockLink(value: string) {
  return linkPattern.test(value);
}

export function isBlockImage(value: string) {
  return imagePattern.test(value);
}

type Cleaners = {
  rich: (value: unknown) => RichValue;
  document: (value: unknown) => ContentBlock[];
};

function text(value: unknown, max = 400) {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

function cleanField(field: BlockField, value: unknown, cleaners: Cleaners, where: string): unknown {
  switch (field.kind) {
    case "text": case "textarea": return text(value, field.max);
    case "rich": {
      const content = toRich(value);
      return content ? cleaners.rich(content) : null;
    }
    case "heading": {
      const heading = toHeading(value);
      return heading ? cleaners.rich(heading) : null;
    }
    case "document": return cleaners.document(value);
    case "image": {
      const url = text(value, 1000);
      if (url && !isBlockImage(url)) throw new Error(`${where}: “${field.label}” has an invalid photo.`);
      return url;
    }
    case "select": case "choice": {
      const choice = text(value);
      return field.options.some((option) => option.value === choice) ? choice : field.options[0].value;
    }
    case "toggle": return value === true;
    case "icon": {
      const icon = text(value);
      return (blockIconNames as readonly string[]).includes(icon) ? icon : "sparkles";
    }
    case "link": {
      const link = (value ?? {}) as Partial<LinkValue>;
      const label = text(link.label, 60);
      const href = text(link.href, 500);
      if (label && !href) throw new Error(`${where}: add a link for “${label}”.`);
      if (href && !isBlockLink(href)) throw new Error(`${where}: “${href}” is not a valid link. Use /page, https://…, mailto: or tel:.`);
      return { label, href };
    }
    case "refs": {
      const list = Array.isArray(value) ? value : [];
      return [...new Set(list.map((item) => text(item, 190)).filter((slug) => /^[a-z0-9-]+$/.test(slug)))].slice(0, field.max);
    }
    case "list": {
      const list = Array.isArray(value) ? value.slice(0, field.max) : [];
      return list.map((item, index) => Object.fromEntries(field.fields.map((sub) =>
        [sub.key, cleanField(sub, (item as Record<string, unknown>)?.[sub.key], cleaners, `${where}, ${field.itemLabel} ${index + 1}`)])));
    }
  }
}

export function cleanBlockData(type: string, data: unknown, cleaners: Cleaners, where: string) {
  const definition = blockDefinitionMap.get(type);
  if (!definition) throw new Error(`${where}: unknown block type.`);
  const source = (data && typeof data === "object" ? data : {}) as Record<string, unknown>;
  return Object.fromEntries(definition.fields.map((field) => [field.key, cleanField(field, source[field.key], cleaners, where)]));
}

export function blockSummary(block: PageBlock) {
  return richPlainText(block.data.heading) || (typeof block.data.title === "string" ? block.data.title : "");
}

export const reservedPageSlugs = new Set([
  "account", "admin", "api", "design-system", "destinations",
  "forgot-password", "page-preview", "login", "reset-password", "signup", "speciality-tours",
  "tours", "verify-email", "sitemap.xml", "robots.txt", "icon.png",
]);
