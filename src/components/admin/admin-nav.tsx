"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BedDouble,
  CalendarCheck,
  ChevronDown,
  CreditCard,
  FileText,
  Handshake,
  Inbox,
  LayoutDashboard,
  Library,
  MapPin,
  MessageSquareQuote,
  PanelBottom,
  PanelTop,
  Package,
  Percent,
  Settings,
  Sparkles,
  Ticket,
  TrendingUp,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useLocalSetting } from "./use-local-setting";

type NavLink = { href: string; label: string; icon: LucideIcon; exact?: boolean };
type NavSection = { id: string; label: string; links: NavLink[] };

const dashboard: NavLink = { href: "/admin", label: "Dashboard", icon: LayoutDashboard, exact: true };

const sections: NavSection[] = [
  {
    id: "sales",
    label: "Sales",
    links: [
      { href: "/admin/bookings", label: "Booking requests", icon: Ticket },
      { href: "/admin/payments", label: "Payments", icon: CreditCard },
      { href: "/admin/departures", label: "Departures", icon: CalendarCheck },
      { href: "/admin/discounts", label: "Discounts", icon: Percent },
    ],
  },
  {
    id: "crm",
    label: "CRM",
    links: [
      { href: "/admin/enquiries", label: "Enquiries", icon: Inbox },
      { href: "/admin/agents", label: "Travel agents", icon: Handshake },
      { href: "/admin/reports", label: "Reports", icon: TrendingUp },
    ],
  },
  {
    id: "catalog",
    label: "Catalog",
    links: [
      { href: "/admin/tours", label: "Packages", icon: Package },
      { href: "/admin/destinations", label: "Destinations", icon: MapPin },
      { href: "/admin/experiences", label: "Experiences", icon: Sparkles },
      { href: "/admin/hotels", label: "Hotel library", icon: BedDouble },
    ],
  },
  {
    id: "website",
    label: "Website",
    links: [
      { href: "/admin/pages", label: "Pages", icon: FileText },
      { href: "/admin/blocks", label: "Block library", icon: Library },
      { href: "/admin/navigation", label: "Navigation", icon: PanelTop },
      { href: "/admin/footer", label: "Footer", icon: PanelBottom },
      { href: "/admin/testimonials", label: "Testimonials", icon: MessageSquareQuote },
      { href: "/admin/settings", label: "Settings", icon: Settings },
    ],
  },
];

const STORAGE_KEY = "admin-nav-closed-sections";

function isActive(link: NavLink, pathname: string) {
  return link.exact
    ? pathname === link.href
    : pathname === link.href || pathname.startsWith(`${link.href}/`);
}

export function AdminNav({ onNavigate, collapsed = false }: { onNavigate: () => void; collapsed?: boolean }) {
  const pathname = usePathname();
  const [stored, setStored] = useLocalSetting(STORAGE_KEY);
  const closed = stored ? stored.split(",") : [];

  function toggle(id: string) {
    const next = closed.includes(id) ? closed.filter((s) => s !== id) : [...closed, id];
    setStored(next.join(","));
  }

  function renderLink(link: NavLink) {
    const active = isActive(link, pathname);
    return (
      <li key={link.href}>
        <Link
          href={link.href}
          onNavigate={onNavigate}
          title={collapsed ? link.label : undefined}
          aria-current={active ? (pathname === link.href ? "page" : "location") : undefined}
          className={cn("admin-nav-link", active && "admin-nav-active")}
        >
          <link.icon className="h-4 w-4 shrink-0" aria-hidden />
          <span className="admin-nav-label">{link.label}</span>
        </Link>
      </li>
    );
  }

  return (
    <nav aria-label="Admin navigation" className="admin-nav">
      <ul className="grid gap-0.5">{renderLink(dashboard)}</ul>
      {sections.map((section) => {
        const hasActive = section.links.some((l) => isActive(l, pathname));
        const open = collapsed || !closed.includes(section.id);
        const listId = `admin-nav-${section.id}`;
        return (
          <div key={section.id} className="admin-nav-section">
            <button
              type="button"
              className="admin-nav-heading"
              aria-expanded={open}
              aria-controls={listId}
              onClick={() => toggle(section.id)}
            >
              <span>{section.label}</span>
              {!open && hasActive && <span className="admin-nav-dot" aria-label="(current page inside)" />}
              <ChevronDown className={cn("ml-auto h-3.5 w-3.5 transition-transform", !open && "-rotate-90")} aria-hidden />
            </button>
            <div id={listId} className="admin-nav-collapse" data-open={open || undefined} inert={!open}>
              <ul className="grid min-h-0 gap-0.5">
                {section.links.map(renderLink)}
              </ul>
            </div>
          </div>
        );
      })}
    </nav>
  );
}
