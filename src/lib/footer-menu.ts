import { isSafeHref } from "@/lib/nav-menu";

export type FooterMenuItem = { id: string; label: string; href: string };
export type FooterColumn = { id: string; title: string; items: FooterMenuItem[] };
export type FooterMenu = { columns: FooterColumn[] };

export const FOOTER_LIMITS = {
  columns: 4,
  items: 10,
  title: 40,
  label: 40,
  href: 300,
} as const;

export const newFooterId = () => Math.random().toString(36).slice(2, 10);

export const defaultFooterMenu: FooterMenu = {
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

export function parseFooterMenu(raw: unknown): FooterMenu {
  const data = obj(raw);
  if (!Array.isArray(data.columns)) {
    return { columns: defaultFooterMenu.columns.map((column) => ({ ...column, items: column.items.map((item) => ({ ...item })) })) };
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
  return { columns };
}
