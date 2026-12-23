import type { SerializedEditorState } from "lexical";
import { parseContentBlocks } from "@/lib/content-blocks";
import { isSafeHref } from "@/lib/nav-menu";
import { headingState } from "@/lib/page-blocks";
import { normalizeDots } from "@/lib/text";

export type FooterMenuItem = { id: string; label: string; href: string };
export type FooterColumn = { id: string; title: string; items: FooterMenuItem[] };
export const SOCIAL_PLATFORMS = ["Instagram", "Facebook", "YouTube", "LinkedIn", "X"] as const;
export type SocialPlatform = (typeof SOCIAL_PLATFORMS)[number];
export type FooterSocial = { id: string; platform: SocialPlatform; href: string };

/** Every editable line in the footer. An empty value hides it. */
export const defaultFooterText = {
  newsletterTitle: "Postcards, once a month",
  newsletterPlaceholder: "you@email.com",
  newsletterButton: "Subscribe",
  newsletterThanks: "You're on the list. We'll write when there's something worth reading.",
  brandName: "Hidden Miles",
  tagline: "Offbeat journeys, thoughtfully planned.",
  contactTitle: "Visit us",
  contactLines: "302, Meridian House\nAndheri East, Mumbai\nMon–Sat\n9:30 am – 7:00 pm",
  phone: "+91 98204 12345",
  email: "hello@hiddenmiles.in",
  /** One item per line. {year} becomes the current year. */
  notes: "© {year} Hidden Miles travel Agency\nIATA accredited\nGSTIN 27AAACH1234F1Z5",
};
export type FooterText = typeof defaultFooterText;

export type FooterMenu = {
  columns: FooterColumn[];
  /** The large line at the top, with the same accent marking as block headings. */
  heading: SerializedEditorState | null;
  text: FooterText;
  socials: FooterSocial[];
  bottomLinks: FooterMenuItem[];
};

export const FOOTER_LIMITS = {
  columns: 4,
  items: 10,
  title: 40,
  label: 40,
  href: 300,
  socials: 8,
  line: 160,
  block: 600,
} as const;

export const newFooterId = () => Math.random().toString(36).slice(2, 10);

export const defaultFooterMenu: FooterMenu = {
  heading: headingState("Wander well,\n*we'll handle the rest.*"),
  text: defaultFooterText,
  socials: [
    { id: "social-instagram", platform: "Instagram", href: "https://instagram.com" },
    { id: "social-facebook", platform: "Facebook", href: "https://facebook.com" },
    { id: "social-youtube", platform: "YouTube", href: "https://youtube.com" },
    { id: "social-linkedin", platform: "LinkedIn", href: "https://linkedin.com" },
  ],
  bottomLinks: [
    { id: "legal-privacy", label: "Privacy", href: "/privacy-policy" },
    { id: "legal-terms", label: "Terms", href: "/terms" },
    { id: "legal-cancellations", label: "Cancellations", href: "/cancellation-policy" },
  ],
  columns: [
    {
      id: "col-travel",
      title: "Travel",
      items: [
        { id: "travel-group", label: "Group tours", href: "/tours" },
        { id: "travel-destinations", label: "Destinations", href: "/destinations" },
        { id: "travel-speciality", label: "Speciality tours", href: "/speciality-tours" },
        { id: "travel-personalised", label: "Personalised holidays", href: "/personalised" },
        { id: "travel-experiences", label: "Experiences", href: "/experiences" },
      ],
    },
    {
      id: "col-business",
      title: "Business",
      items: [
        { id: "business-corporate", label: "Corporate travel", href: "/corporate" },
        { id: "business-mice", label: "MICE", href: "/mice" },
        { id: "business-partnerships", label: "B2B partnerships", href: "/b2b-partnerships" },
        { id: "business-agent", label: "Travel agent registration", href: "/travel-agent-registration" },
      ],
    },
    {
      id: "col-company",
      title: "Company",
      items: [
        { id: "company-about", label: "About us", href: "/about" },
        { id: "company-stories", label: "Guest stories", href: "/testimonials" },
        { id: "company-careers", label: "Careers", href: "/about" },
        { id: "company-contact", label: "Contact", href: "/contact" },
      ],
    },
    {
      id: "col-help",
      title: "Help",
      items: [
        { id: "help-booking", label: "Booking & payments", href: "/contact" },
        { id: "help-cancellations", label: "Cancellations", href: "/cancellation-policy" },
        { id: "help-visa", label: "Visa assistance", href: "/contact" },
        { id: "help-insurance", label: "Travel insurance", href: "/contact" },
        { id: "help-faqs", label: "FAQs", href: "/contact" },
      ],
    },
  ],
};

const str = (value: unknown, max: number) =>
  typeof value === "string" ? value.trim().slice(0, max) : "";
const obj = (value: unknown): Record<string, unknown> =>
  value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};

function parseItems(value: unknown): FooterMenuItem[] {
  if (!Array.isArray(value)) return [];
  return value.slice(0, FOOTER_LIMITS.items).flatMap((raw) => {
    const item = obj(raw);
    const label = str(item.label, FOOTER_LIMITS.label);
    const href = str(item.href, FOOTER_LIMITS.href);
    if (!label || !href || !isSafeHref(href)) return [];
    return [{
      id: str(item.id, 40) || newFooterId(),
      label,
      href,
    }];
  });
}

/** Footers saved before a field existed fall back to its default. */
function parseText(value: unknown): FooterText {
  const data = obj(value);
  const text = { ...defaultFooterText };
  for (const key of Object.keys(text) as Array<keyof FooterText>) {
    const raw = data[key];
    if (typeof raw !== "string") continue;
    const max = key === "contactLines" || key === "notes" ? FOOTER_LIMITS.block : FOOTER_LIMITS.line;
    text[key] = normalizeDots(str(raw, max));
  }
  return text;
}

function parseHeading(value: unknown): SerializedEditorState | null {
  if (value === undefined) return defaultFooterMenu.heading;
  if (!value) return null;
  const [block] = parseContentBlocks(JSON.stringify([{ type: "text", editor: value }]));
  return block?.type === "text" ? block.editor : null;
}

function parseSocials(value: unknown): FooterSocial[] {
  if (!Array.isArray(value)) return defaultFooterMenu.socials.map((social) => ({ ...social }));
  return value.slice(0, FOOTER_LIMITS.socials).flatMap((raw) => {
    const social = obj(raw);
    const platform = SOCIAL_PLATFORMS.find((name) => name === social.platform);
    const href = str(social.href, FOOTER_LIMITS.href);
    if (!platform || !href || !isSafeHref(href)) return [];
    return [{ id: str(social.id, 40) || newFooterId(), platform, href }];
  });
}

export function parseFooterMenu(raw: unknown): FooterMenu {
  const data = obj(raw);
  const rest = {
    heading: parseHeading(data.heading),
    text: parseText(data.text),
    socials: parseSocials(data.socials),
    bottomLinks: Array.isArray(data.bottomLinks)
      ? parseItems(data.bottomLinks)
      : defaultFooterMenu.bottomLinks.map((item) => ({ ...item })),
  };
  if (!Array.isArray(data.columns)) {
    return { ...rest, columns: defaultFooterMenu.columns.map((column) => ({ ...column, items: column.items.map((item) => ({ ...item })) })) };
  }
  const columns = data.columns.slice(0, FOOTER_LIMITS.columns).flatMap((rawColumn) => {
    const column = obj(rawColumn);
    const title = str(column.title, FOOTER_LIMITS.title);
    if (!title) return [];
    return [{
      id: str(column.id, 40) || newFooterId(),
      title,
      items: parseItems(column.items),
    }];
  });
  return { ...rest, columns };
}
