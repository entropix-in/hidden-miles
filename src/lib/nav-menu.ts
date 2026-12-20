import { navLinks } from "@/data/site";

/** Icons a menu link can show. Keys are stored in the database; see components/site/nav-icon.tsx. */
export const navIconLabels = {
  mapPinned: "Map pin",
  globe: "Globe",
  sparkles: "Sparkles",
  heart: "Heart",
  landmark: "Temple",
  usersRound: "Family",
  mountain: "Mountain",
  gem: "Gem",
  car: "Car",
  plane: "Plane",
  briefcase: "Briefcase",
  presentation: "Presentation",
  handshake: "Handshake",
  userPlus: "Sign up",
  camera: "Camera",
  compass: "Compass",
  quote: "Quote",
  phone: "Phone",
  ship: "Ship",
  palmtree: "Palm tree",
  tent: "Tent",
  utensils: "Food",
  gift: "Gift",
  star: "Star",
} as const;

export type NavIcon = keyof typeof navIconLabels;

export type NavMenuItem = { id: string; label: string; href: string; description: string; icon: NavIcon };
export type NavMenuColumn = { id: string; title: string; href: string; items: NavMenuItem[] };
export type NavMenuDropdown = { label: string; href: string; items: NavMenuItem[] };

export type NavMenu = {
  tours: {
    label: string;
    href: string;
    columns: NavMenuColumn[];
    cta: { show: boolean; label: string; description: string; href: string };
  };
  destinations: { label: string; href: string; perRegion: number; featuredSlug: string };
  business: NavMenuDropdown;
  more: NavMenuDropdown;
};

export const NAV_LIMITS = { columns: 4, items: 10, label: 40, href: 300, description: 80 } as const;

const iconByHref: Record<string, NavIcon> = {
  "/speciality-tours/honeymoon": "heart",
  "/speciality-tours/spiritual": "landmark",
  "/speciality-tours/family": "usersRound",
  "/speciality-tours/adventure": "mountain",
  "/speciality-tours/luxury": "gem",
  "/tours?type=group&region=India": "mapPinned",
  "/tours?type=group&region=International": "globe",
  "/tours?experience=women": "sparkles",
  "/tours?type=private&region=India": "car",
  "/tours?type=private&region=International": "plane",
  "/corporate": "briefcase",
  "/mice": "presentation",
  "/b2b-partnerships": "handshake",
  "/travel-agent-registration": "userPlus",
  "/experiences": "camera",
  "/about": "compass",
  "/testimonials": "quote",
  "/contact": "phone",
};

export const newNavId = () => Math.random().toString(36).slice(2, 10);

const toItems = (
  children: Array<{ label: string; href: string; description?: string }> = [],
): NavMenuItem[] =>
  children.map((child, index) => ({
    id: `d${index}-${child.href}`,
    label: child.label,
    href: child.href,
    description: child.description ?? "",
    icon: iconByHref[child.href] ?? "mapPinned",
  }));

const link = (label: string) => navLinks.find((entry) => entry.label === label);
const toursLink = link("Tours");
const tourColumn = (title: string, href: string): NavMenuColumn => ({
  id: `col-${title}`,
  title,
  href,
  items: toItems(toursLink?.children?.filter((child) => child.group === title && child.href !== href)),
});

export const defaultNavMenu: NavMenu = {
  tours: {
    label: "Tours",
    href: "/tours",
    columns: [
      tourColumn("Speciality Tours", "/speciality-tours"),
      tourColumn("Group Tours", "/tours?type=group"),
      tourColumn("Private Tours", "/tours?type=private"),
    ],
    cta: {
      show: true,
      label: "Personalise your tour",
      description: "Tell us your plans, we design it",
      href: "/personalised",
    },
  },
  destinations: { label: "Destinations", href: "/destinations", perRegion: 7, featuredSlug: "kashmir" },
  business: { label: "Business", href: "/corporate", items: toItems(link("Business")?.children) },
  more: { label: "More", href: "/about", items: toItems(link("More")?.children) },
};

/* ---------- Parsing: anything stored or posted is cleaned before use. ---------- */

const str = (value: unknown, max: number, fallback = "") =>
  typeof value === "string" ? value.trim().slice(0, max) : fallback;
const obj = (value: unknown): Record<string, unknown> =>
  value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
const isIcon = (value: unknown): value is NavIcon => typeof value === "string" && value in navIconLabels;

/** Internal paths, anchors, tel:, mailto: and http(s) links only. */
export function isSafeHref(href: string) {
  return /^(\/|#|https?:\/\/|tel:|mailto:)/i.test(href) && !/^\/\//.test(href);
}

function parseItems(value: unknown): NavMenuItem[] {
  if (!Array.isArray(value)) return [];
  return value.slice(0, NAV_LIMITS.items).flatMap((raw) => {
    const item = obj(raw);
    const label = str(item.label, NAV_LIMITS.label);
    const href = str(item.href, NAV_LIMITS.href);
    if (!label || !href || !isSafeHref(href)) return [];
    return [{
      id: str(item.id, 40) || newNavId(),
      label,
      href,
      description: str(item.description, NAV_LIMITS.description),
      icon: isIcon(item.icon) ? item.icon : "mapPinned",
    }];
  });
}

function parseTop<T extends { label: string; href: string }>(value: Record<string, unknown>, fallback: T) {
  const href = str(value.href, NAV_LIMITS.href);
  return {
    label: str(value.label, NAV_LIMITS.label) || fallback.label,
    href: href && isSafeHref(href) ? href : fallback.href,
  };
}

export function parseNavMenu(raw: unknown): NavMenu {
  const data = obj(raw);
  const d = defaultNavMenu;
  const tours = obj(data.tours);
  const cta = obj(tours.cta);
  const destinations = obj(data.destinations);
  const business = obj(data.business);
  const more = obj(data.more);
  const perRegion = Number(destinations.perRegion);
  const ctaHref = str(cta.href, NAV_LIMITS.href);

  return {
    tours: {
      ...parseTop(tours, d.tours),
      columns: Array.isArray(tours.columns)
        ? tours.columns.slice(0, NAV_LIMITS.columns).flatMap((rawColumn) => {
            const column = obj(rawColumn);
            const title = str(column.title, NAV_LIMITS.label);
            if (!title) return [];
            const href = str(column.href, NAV_LIMITS.href);
            return [{
              id: str(column.id, 40) || newNavId(),
              title,
              href: href && isSafeHref(href) ? href : "",
              items: parseItems(column.items),
            }];
          })
        : d.tours.columns,
      cta: {
        show: typeof cta.show === "boolean" ? cta.show : d.tours.cta.show,
        label: str(cta.label, NAV_LIMITS.label) || d.tours.cta.label,
        description: str(cta.description, NAV_LIMITS.description),
        href: ctaHref && isSafeHref(ctaHref) ? ctaHref : d.tours.cta.href,
      },
    },
    destinations: {
      ...parseTop(destinations, d.destinations),
      perRegion: Number.isInteger(perRegion) && perRegion >= 3 && perRegion <= 12 ? perRegion : d.destinations.perRegion,
      featuredSlug: str(destinations.featuredSlug, 120),
    },
    business: { ...parseTop(business, d.business), items: Array.isArray(business.items) ? parseItems(business.items) : d.business.items },
    more: { ...parseTop(more, d.more), items: Array.isArray(more.items) ? parseItems(more.items) : d.more.items },
  };
}
