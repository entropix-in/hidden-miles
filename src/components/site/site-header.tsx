"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ArrowRight,
  WandSparkles,
  ChevronDown,
  Menu,
  Phone,
  Search,
  UserRound,
  X,
} from "lucide-react";
import { Logo } from "@/components/site/logo";
import { WhatsAppIcon } from "@/components/site/whatsapp-icon";
import { site } from "@/data/site";
import { defaultNavMenu, type NavMenu, type NavMenuItem } from "@/lib/nav-menu";
import { NavIconView } from "@/components/site/nav-icon";
import type { Destination } from "@/data/destinations";
import { cn, imageUrl } from "@/lib/utils";

const destinationGroups = (destinations: Destination[]) => [
  {
    label: "India",
    items: destinations.filter((item) => item.region === "India"),
  },
  {
    label: "International",
    items: destinations.filter((item) => item.region === "International"),
  },
];

export function SiteHeader({
  destinations,
  tourCounts = {},
  user = null,
  menu = defaultNavMenu,
}: {
  menu?: NavMenu;
  destinations: Destination[];
  tourCounts?: Record<string, number>;
  user?: { name: string; email: string } | null;
}) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [openGroup, setOpenGroup] = useState<string | null>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [previewSlug, setPreviewSlug] = useState<string | null>(null);
  const [desktopMenu, setDesktopMenu] = useState<string | null>(null);
  const closeTimer = useRef<number | null>(null);
  const navRef = useRef<HTMLElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const mobileMenuRef = useRef<HTMLDivElement>(null);
  const mobileCloseRef = useRef<HTMLButtonElement>(null);
  const mobileToggleRef = useRef<HTMLButtonElement>(null);
  const firstName = user?.name.split(" ")[0] || "Account";

  const cancelClose = useCallback(() => {
    if (closeTimer.current !== null) {
      window.clearTimeout(closeTimer.current);
      closeTimer.current = null;
    }
  }, []);

  const openMenu = useCallback(
    (label: string) => {
      cancelClose();
      setDesktopMenu(label);
    },
    [cancelClose],
  );

  const closeMenu = useCallback(() => {
    cancelClose();
    setDesktopMenu(null);
    setPreviewSlug(null);
  }, [cancelClose]);

  // A short delay lets the pointer cross the gap between the bar and the panel.
  const scheduleClose = useCallback(() => {
    cancelClose();
    closeTimer.current = window.setTimeout(() => {
      setDesktopMenu(null);
      setPreviewSlug(null);
    }, 150);
  }, [cancelClose]);

  // Any navigation closes every menu.
  const [lastPathname, setLastPathname] = useState(pathname);
  if (pathname !== lastPathname) {
    setLastPathname(pathname);
    setDesktopMenu(null);
    setPreviewSlug(null);
    setMobileOpen(false);
    setOpenGroup(null);
    setSearchOpen(false);
  }

  useEffect(() => cancelClose, [cancelClose]);

  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    // Two thresholds: shrinking the header moves the page by 24px, so a single
    // one would flip straight back and flicker.
    const onScroll = () => setScrolled((current) => window.scrollY > (current ? 4 : 48));
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  const expanded = pathname === "/" && !scrolled && !searchOpen;

  useEffect(() => {
    if (!searchOpen) return;
    searchInputRef.current?.focus({ preventScroll: true });
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setSearchOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [searchOpen]);

  useEffect(() => {
    if (!desktopMenu) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      const trigger = navRef.current?.querySelector<HTMLElement>(
        `[data-menu-trigger="${desktopMenu}"]`,
      );
      closeMenu();
      trigger?.focus();
    };
    const handlePointerDown = (event: PointerEvent) => {
      if (!navRef.current?.contains(event.target as Node)) closeMenu();
    };
    window.addEventListener("keydown", handleKeyDown);
    document.addEventListener("pointerdown", handlePointerDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      document.removeEventListener("pointerdown", handlePointerDown);
    };
  }, [desktopMenu, closeMenu]);

  // Close after a link inside a panel is chosen, even when it points at the current page.
  const closeOnLinkClick = (event: React.MouseEvent<HTMLElement>) => {
    if ((event.target as HTMLElement).closest("a")) closeMenu();
  };

  useEffect(() => {
    if (!mobileOpen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const focusFrame = window.requestAnimationFrame(() => {
      mobileCloseRef.current?.focus({ preventScroll: true });
    });
    const desktopQuery = window.matchMedia("(min-width: 1024px)");
    const closeOnDesktop = () => {
      if (!desktopQuery.matches) return;
      setMobileOpen(false);
      setOpenGroup(null);
      mobileToggleRef.current?.focus({ preventScroll: true });
    };
    const focusable = () =>
      Array.from(
        mobileMenuRef.current?.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])',
        ) ?? [],
      ).filter((el) => el.getClientRects().length > 0);
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setMobileOpen(false);
        mobileToggleRef.current?.focus({ preventScroll: true });
        return;
      }
      if (event.key !== "Tab") return;
      const items = focusable();
      if (!items.length) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    desktopQuery.addEventListener("change", closeOnDesktop);
    closeOnDesktop();
    return () => {
      window.cancelAnimationFrame(focusFrame);
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKeyDown);
      desktopQuery.removeEventListener("change", closeOnDesktop);
    };
  }, [mobileOpen]);

  const isActive = (href: string) =>
    href === "/" ? pathname === "/" : pathname.startsWith(href);

  const groups = destinationGroups(destinations);
  const featured =
    destinations.find((item) => item.slug === menu.destinations.featuredSlug) ??
    destinations.find((item) => item.slug === "kashmir") ??
    destinations[0];
  const previewDestination =
    (previewSlug &&
      destinations.find((destination) => destination.slug === previewSlug)) ||
    featured;
  const perRegion = menu.destinations.perRegion;

  type NavEntry = {
    key: "tours" | "destinations" | "business" | "more";
    label: string;
    href: string;
    children: Array<Pick<NavMenuItem, "label" | "href"> & Partial<NavMenuItem>>;
  };
  const navItems: NavEntry[] = [
    {
      key: "tours",
      label: menu.tours.label,
      href: menu.tours.href,
      children: menu.tours.columns.flatMap((column) => column.items),
    },
    {
      key: "destinations",
      label: menu.destinations.label,
      href: menu.destinations.href,
      children: groups.flatMap((group) =>
        group.items.map((destination) => ({
          label: destination.name,
          href: `/destinations/${destination.slug}`,
        })),
      ),
    },
    { key: "business", ...menu.business, children: menu.business.items },
    { key: "more", ...menu.more, children: menu.more.items },
  ];
  const tourColumns = menu.tours.columns;
  const tourCta = menu.tours.cta.show ? menu.tours.cta : null;

  function submitSearch(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const value = query.trim().toLowerCase();
    const match = destinations.find(
      (destination) =>
        destination.name.toLowerCase().includes(value) ||
        destination.slug === value,
    );
    window.location.href = match
      ? `/tours?destination=${match.slug}`
      : `/tours${value ? `?q=${encodeURIComponent(value)}` : ""}`;
  }

  return (
    <header className="sticky top-0 z-50">
      {/* Utility bar */}
      <div className="hidden bg-ink text-paper lg:block">
        <div className="container-page flex h-8 items-center justify-between text-[12px]">
          <span className="font-medium text-navy-200">Offbeat journeys, thoughtfully planned</span>
          <div className="flex items-center gap-6 font-medium text-navy-100">
            <a
              href={site.phoneHref}
              className="flex items-center gap-1.5 transition hover:text-paper"
            >
              <Phone className="h-3.5 w-3.5 text-navy-300" />
              {site.phone}
            </a>
            <a
              href={site.whatsappHref}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-1.5 font-semibold text-gold-400 transition hover:text-gold-300"
            >
              <WhatsAppIcon className="h-3.5 w-3.5" />
              WhatsApp us
            </a>
          </div>
        </div>
      </div>

      {/* Main nav */}
      <div
        className={cn(
          // transform-gpu keeps this bar the frame for the `fixed` dropdown panels below.
          "relative transform-gpu border-b bg-paper transition-[border-color,box-shadow] duration-300 ease-out motion-reduce:transition-none",
          expanded
            ? "border-transparent shadow-none"
            : "border-sand-300/80 shadow-[0_4px_20px_-12px_rgba(15,35,50,0.18)]",
        )}
      >
        <div
          className={cn(
            "container-page flex items-center justify-between gap-6 transition-[height] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none",
            expanded ? "h-20" : "h-14",
          )}
        >
          <Logo compact />

          <nav
            ref={navRef}
            className="hidden flex-1 items-stretch justify-center gap-1 self-stretch lg:flex"
            aria-label="Main"
          >
            {navItems.map((link) => {
              const hasChildren = Boolean(link.children?.length);
              const active =
                link.key === "more"
                  ? link.children.some((child) => isActive(child.href))
                  : link.key === "tours"
                    ? isActive("/tours") || isActive("/speciality-tours")
                    : isActive(link.href);
              const menuOpen = hasChildren && desktopMenu === link.key;
              const panelState = menuOpen
                ? "visible translate-y-0 opacity-100 duration-200"
                : "pointer-events-none invisible -translate-y-1 opacity-0 duration-150";

              return (
                <div
                  key={link.key}
                  className="relative flex items-center"
                  onMouseEnter={hasChildren ? () => openMenu(link.key) : undefined}
                  onMouseLeave={hasChildren ? scheduleClose : undefined}
                  onBlur={
                    hasChildren
                      ? (event) => {
                          if (!event.currentTarget.contains(event.relatedTarget as Node)) {
                            closeMenu();
                          }
                        }
                      : undefined
                  }
                >
                  <Link
                    href={link.href}
                    data-menu-trigger={hasChildren ? link.key : undefined}
                    aria-haspopup={hasChildren ? "true" : undefined}
                    aria-expanded={hasChildren ? menuOpen : undefined}
                    onClick={hasChildren ? closeMenu : undefined}
                    onKeyDown={
                      hasChildren
                        ? (event) => {
                            if (event.key !== "ArrowDown") return;
                            event.preventDefault();
                            openMenu(link.key);
                            requestAnimationFrame(() => {
                              event.currentTarget.parentElement
                                ?.querySelector<HTMLElement>("[data-menu-panel] a")
                                ?.focus();
                            });
                          }
                        : undefined
                    }
                    className={cn("nav-link", active && "nav-link-active")}
                  >
                    <span className="flex items-center gap-1.5 whitespace-nowrap">
                      {link.label}
                      {hasChildren ? (
                        <ChevronDown
                          className={cn(
                            "h-3.5 w-3.5 text-stone-500 transition-transform duration-200",
                            menuOpen && "rotate-180",
                          )}
                        />
                      ) : null}
                    </span>
                  </Link>

                  {link.key === "tours" ? (
                    <div
                      data-menu-panel
                      onClick={closeOnLinkClick}
                      className={cn(
                        "fixed left-1/2 top-full -translate-x-1/2 pt-1.5 transition-[opacity,translate,visibility] ease-[cubic-bezier(0.2,0,0,1)] motion-reduce:transition-none",
                        tourColumns.length > 2 ? "w-[min(1040px,calc(100vw-40px))]" : tourColumns.length === 2 ? "w-[min(720px,calc(100vw-40px))]" : "w-[380px]",
                        panelState,
                      )}
                    >
                      <div className="rounded-[20px] border border-sand-300 bg-paper p-3 shadow-[0_32px_64px_-24px_rgba(11,39,53,0.25)]">
                        <div className="grid gap-3" style={{ gridTemplateColumns: `repeat(${Math.max(1, tourColumns.length)}, minmax(0, 1fr))` }}>
                          {tourColumns.map((column, index) => (
                            <div key={column.id} className="flex flex-col rounded-[16px] bg-sand-100 p-3">
                              <MegaMenuHeading label={column.title} href={column.href} />
                              <div className="mt-2 grid gap-0.5">
                                {column.items.map((child) => (
                                  <MegaMenuItem key={child.id} item={child} />
                                ))}
                              </div>
                              {tourCta && index === tourColumns.length - 1 ? <TourCta cta={tourCta} className="mt-auto" /> : null}
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  ) : null}

                  {hasChildren && (link.key === "business" || link.key === "more") ? (
                    <div
                      data-menu-panel
                      onClick={closeOnLinkClick}
                      className={cn(
                        "absolute left-1/2 top-full w-[340px] -translate-x-1/2 pt-1.5 transition-[opacity,translate,visibility] ease-[cubic-bezier(0.2,0,0,1)] motion-reduce:transition-none",
                        panelState,
                      )}
                    >
                      <div className="rounded-[20px] border border-sand-300 bg-paper p-3 shadow-[0_32px_64px_-24px_rgba(11,39,53,0.25)]">
                        <div className="grid gap-0.5 rounded-[16px] bg-sand-100 p-3">
                          {link.children.map((child) => (
                            <MegaMenuItem key={child.id ?? child.href} item={child} />
                          ))}
                        </div>
                      </div>
                    </div>
                  ) : null}

                  {link.key === "destinations" ? (
                    // The nav bar's backdrop blur makes this fixed panel relative to the bar, so
                    // top-full is the bar's bottom edge, the same edge the small dropdowns hang from.
                    <div
                      data-menu-panel
                      onClick={closeOnLinkClick}
                      className={cn(
                        "fixed left-1/2 top-full w-[min(1040px,calc(100vw-40px))] -translate-x-1/2 pt-1.5 transition-[opacity,translate,visibility] ease-[cubic-bezier(0.2,0,0,1)] motion-reduce:transition-none",
                        panelState,
                      )}
                    >
                      <div className="flex gap-3 rounded-[20px] border border-sand-300 bg-paper p-3 shadow-[0_32px_64px_-24px_rgba(11,39,53,0.25)]">
                        {groups.map((group) => (
                          <div
                            key={group.label}
                            className="flex min-w-0 flex-1 basis-0 flex-col rounded-[16px] bg-sand-100 p-3"
                          >
                            <MegaMenuHeading
                              label={group.label}
                              href={`/destinations#${group.label.toLowerCase()}`}
                              viewAllLabel={`All ${group.label} destinations`}
                            />
                            <div className="mt-2 grid gap-0.5">
                              {group.items.slice(0, perRegion).map((destination) => {
                                const count = tourCounts[destination.slug] ?? 0;
                                const active = previewDestination?.slug === destination.slug;
                                return (
                                  <Link
                                    key={destination.slug}
                                    href={`/destinations/${destination.slug}`}
                                    onMouseEnter={() => setPreviewSlug(destination.slug)}
                                    onFocus={() => setPreviewSlug(destination.slug)}
                                    className={cn(
                                      "flex items-center gap-3 rounded-[12px] p-2 transition",
                                      active
                                        ? "bg-paper shadow-[0_4px_14px_-6px_rgba(11,39,53,0.18)]"
                                        : "hover:bg-paper",
                                    )}
                                  >
                                    <span className="relative h-9 w-9 shrink-0 overflow-hidden rounded-[10px] bg-sand-200">
                                      <Image
                                        src={imageUrl(destination.image, 96)}
                                        alt=""
                                        fill
                                        sizes="36px"
                                        className="object-cover"
                                      />
                                    </span>
                                    <span className="min-w-0 flex-1 truncate text-sm font-semibold text-ink">
                                      {destination.name}
                                    </span>
                                    <span className="shrink-0 text-[12px] font-medium text-stone-500">
                                      {count} {count === 1 ? "tour" : "tours"}
                                    </span>
                                  </Link>
                                );
                              })}
                            </div>
                          </div>
                        ))}

                        {previewDestination ? (
                          <div className="relative hidden min-h-[300px] w-[340px] shrink-0 overflow-hidden rounded-[16px] bg-ink xl:block">
                            {destinations.map((destination) => (
                              <Image
                                key={destination.slug}
                                src={imageUrl(destination.image, 1100)}
                                alt={
                                  destination.slug === previewDestination.slug
                                    ? destination.name
                                    : ""
                                }
                                aria-hidden={
                                  destination.slug !== previewDestination.slug
                                }
                                fill
                                sizes="340px"
                                className={cn(
                                  "object-cover transition-opacity duration-500 ease-out",
                                  destination.slug === previewDestination.slug
                                    ? "opacity-100"
                                    : "opacity-0",
                                )}
                              />
                            ))}
                            <div className="absolute inset-0 bg-gradient-to-t from-ink via-ink/20 to-transparent" />
                            <div className="absolute inset-x-6 bottom-6">
                              <p className="type-h3 text-paper">
                                {previewDestination.name}
                              </p>
                              <p className="type-small mt-1 text-navy-200">
                                {previewDestination.tagline}
                              </p>
                              <Link
                                href={`/destinations/${previewDestination.slug}`}
                                className="mt-4 inline-flex items-center gap-2 text-sm font-semibold text-gold-400"
                              >
                                Explore {previewDestination.name} →
                              </Link>
                            </div>
                          </div>
                        ) : null}
                      </div>
                    </div>
                  ) : null}
                </div>
              );
            })}
          </nav>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setSearchOpen((open) => !open);
                setMobileOpen(false);
              }}
              className="grid h-9 w-9 place-items-center rounded-full text-ink transition hover:bg-sand-100"
              aria-label="Search tours and destinations"
              aria-expanded={searchOpen}
            >
              <Search className="h-[18px] w-[18px]" />
            </button>
            <Link href="/contact" className="btn btn-ink btn-sm hidden h-9 sm:inline-flex">
              <Phone className="h-4 w-4" aria-hidden="true" />
              Plan my trip
            </Link>
            {user ? (
              <Link
                href="/account"
                className="hidden h-9 items-center gap-2 rounded-full border border-sand-300 bg-paper pl-1 pr-3 transition hover:border-navy-300 hover:bg-sand-100 sm:flex"
                aria-label="My account"
              >
                <span className="grid h-7 w-7 place-items-center rounded-full bg-ink text-[12px] font-semibold uppercase text-gold-400">
                  {user.name.slice(0, 1) || "H"}
                </span>
                <span className="max-w-[92px] truncate text-[13px] font-semibold text-ink">
                  {firstName}
                </span>
              </Link>
            ) : (
              <Link
                href="/login"
                className="hidden h-9 items-center gap-1.5 shrink-0 whitespace-nowrap rounded-full px-3 text-[13px] font-semibold text-ink transition hover:bg-sand-100 sm:inline-flex"
              >
                <UserRound className="h-4 w-4" />
                Sign in
              </Link>
            )}
            <button
              ref={mobileToggleRef}
              type="button"
              onClick={() => setMobileOpen((open) => !open)}
              className="grid h-9 w-9 place-items-center rounded-full bg-ink text-gold-400 lg:hidden"
              aria-label={mobileOpen ? "Close menu" : "Open menu"}
              aria-expanded={mobileOpen}
              aria-controls="mobile-menu"
              aria-haspopup="dialog"
            >
              {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        <div
          inert={!searchOpen}
          className={cn(
            "grid transition-[grid-template-rows] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none",
            searchOpen ? "grid-rows-[1fr]" : "grid-rows-[0fr]",
          )}
        >
          <div className="overflow-hidden">
            <div
              className={cn(
                "border-t border-sand-300 bg-paper transition duration-300 ease-out motion-reduce:transition-none",
                searchOpen ? "translate-y-0 opacity-100" : "-translate-y-2 opacity-0",
              )}
            >
              <form
                onSubmit={submitSearch}
                className="container-page flex items-center gap-3 py-4"
              >
                <Search className="h-5 w-5 text-stone-500" />
                <input
                  ref={searchInputRef}
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="Search tours, destinations or a feeling…"
                  aria-label="Search tours and destinations"
                  className="min-w-0 flex-1 bg-transparent text-base font-medium text-ink outline-none sm:text-[15px]"
                />
                <button type="submit" className="btn btn-primary btn-sm h-9">
                  Search
                  <span className="btn-dot">→</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSearchOpen(false)}
                  className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-ink transition hover:bg-sand-100"
                  aria-label="Close search"
                >
                  <X className="h-[18px] w-[18px]" />
                </button>
              </form>
            </div>
          </div>
        </div>
      </div>

      {/* Mobile drawer */}
      {mobileOpen ? (
        <div
          ref={mobileMenuRef}
          id="mobile-menu"
          role="dialog"
          aria-modal="true"
          aria-label="Site menu"
          className="fixed inset-0 z-50 flex flex-col overflow-y-auto overscroll-contain bg-paper lg:hidden"
        >
          <div className="flex items-center justify-between border-b border-sand-300 px-5 py-3">
            <Logo compact />
            <button
              ref={mobileCloseRef}
              type="button"
              onClick={() => {
                setMobileOpen(false);
                mobileToggleRef.current?.focus({ preventScroll: true });
              }}
              className="grid h-9 w-9 place-items-center rounded-full bg-ink text-gold-400"
              aria-label="Close menu"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <div className="px-5 pt-4">
            <form
              onSubmit={submitSearch}
              className="flex items-center gap-3 rounded-full border border-sand-300 bg-paper px-4 py-3"
            >
              <Search className="h-4 w-4 text-ink" />
              <input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search tours & destinations"
                aria-label="Search tours and destinations"
                className="min-w-0 flex-1 bg-transparent text-base font-medium outline-none"
              />
            </form>
          </div>

          <nav className="grid gap-2 px-5 py-4" aria-label="Mobile">
            <Link
              href="/"
              onClick={() => setMobileOpen(false)}
              aria-current={isActive("/") ? "page" : undefined}
              className={cn(
                "flex h-12 items-center rounded-[14px] px-4 text-[15px] font-semibold transition",
                isActive("/") ? "bg-sand-100 text-gold-600" : "text-ink hover:bg-sand-100",
              )}
            >
              Home
            </Link>

            {navItems.map((section) => {
              const isOpen = openGroup === section.key;
              const panelId = `mobile-menu-${section.key}`;
              const sectionActive =
                section.key === "more"
                  ? section.children.some((child) => isActive(child.href))
                  : section.key === "tours"
                    ? isActive("/tours") || isActive("/speciality-tours")
                    : isActive(section.href);

              return (
                <div
                  key={section.key}
                  className={cn("rounded-[16px] transition-colors", isOpen && "bg-sand-100")}
                >
                  <button
                    type="button"
                    onClick={() => setOpenGroup(isOpen ? null : section.key)}
                    aria-expanded={isOpen}
                    aria-controls={panelId}
                    aria-current={sectionActive ? "true" : undefined}
                    className={cn(
                      "flex h-12 w-full items-center justify-between rounded-[14px] px-4 text-left text-[15px] font-semibold transition",
                      isOpen
                        ? "text-ink"
                        : sectionActive
                          ? "bg-sand-100 text-gold-600"
                          : "text-ink hover:bg-sand-100",
                    )}
                  >
                    {section.label}
                    <ChevronDown
                      className={cn("h-4 w-4 text-stone-500 transition duration-200", isOpen && "rotate-180")}
                      aria-hidden
                    />
                  </button>

                  {isOpen ? (
                    <div
                      id={panelId}
                      className="grid gap-3 px-2 pb-3"
                      onClick={(event) => {
                        if ((event.target as HTMLElement).closest("a")) setMobileOpen(false);
                      }}
                    >
                      {section.key === "tours"
                        ? tourColumns.map((column) => (
                            <div key={column.id}>
                              <MegaMenuHeading label={column.title} href={column.href} />
                              <div className="mt-1 grid gap-0.5">
                                {column.items.map((child) => <MegaMenuItem key={child.id} item={child} />)}
                              </div>
                            </div>
                          ))
                        : section.key === "destinations"
                          ? groups.map((group) => (
                              <div key={group.label}>
                                <MegaMenuHeading
                                  label={group.label}
                                  href={`/destinations#${group.label.toLowerCase()}`}
                                  viewAllLabel={`All ${group.label} destinations`}
                                />
                                <div className="mt-1 grid grid-cols-2 gap-1">
                                  {group.items.slice(0, perRegion).map((destination) => (
                                    <Link
                                      key={destination.slug}
                                      href={`/destinations/${destination.slug}`}
                                      className="flex items-center gap-2.5 rounded-[12px] p-1.5 transition hover:bg-paper"
                                    >
                                      <span className="relative h-9 w-9 shrink-0 overflow-hidden rounded-[10px] bg-sand-200">
                                        <Image src={imageUrl(destination.image, 96)} alt="" fill sizes="36px" className="object-cover" />
                                      </span>
                                      <span className="min-w-0">
                                        <span className="block truncate text-[13px] font-semibold text-ink">{destination.name}</span>
                                        <span className="block text-[11px] font-medium text-stone-500">
                                          {tourCounts[destination.slug] ?? 0}{" "}
                                          {(tourCounts[destination.slug] ?? 0) === 1 ? "tour" : "tours"}
                                        </span>
                                      </span>
                                    </Link>
                                  ))}
                                </div>
                              </div>
                            ))
                          : (
                              <div className="grid gap-0.5">
                                {section.children.map((child) => (
                                  <MegaMenuItem key={child.id ?? child.href} item={child} />
                                ))}
                              </div>
                            )}
                    </div>
                  ) : null}
                </div>
              );
            })}

            {tourCta ? (
              <div className="mt-2" onClick={() => setMobileOpen(false)}>
                <TourCta cta={tourCta} />
              </div>
            ) : null}
          </nav>

          <div className="sticky bottom-0 mt-auto border-t border-sand-300 bg-paper/95 px-5 py-3 backdrop-blur">
            <div className="flex items-center gap-2">
              {user ? (
                <Link
                  href="/account"
                  onClick={() => setMobileOpen(false)}
                  aria-label={`Open ${firstName}'s profile`}
                  className="flex min-w-0 items-center gap-2 rounded-full border border-sand-300 bg-paper py-1 pl-1 pr-3 transition hover:bg-sand-100"
                >
                  <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-ink text-[12px] font-semibold uppercase text-gold-400">
                    {user.name.slice(0, 1) || "H"}
                  </span>
                  <span className="max-w-[92px] truncate text-[13px] font-semibold text-ink">{firstName}</span>
                </Link>
              ) : (
                <Link
                  href="/login"
                  onClick={() => setMobileOpen(false)}
                  className="btn btn-outline btn-sm h-10"
                >
                  <UserRound className="h-4 w-4" aria-hidden />
                  Sign in
                </Link>
              )}
              <a
                href={site.whatsappHref}
                target="_blank"
                rel="noreferrer"
                aria-label="WhatsApp us"
                className="ml-auto grid h-10 w-10 shrink-0 place-items-center rounded-full border border-sand-300 text-ink transition hover:bg-sand-100"
              >
                <WhatsAppIcon className="h-4 w-4" />
              </a>
              <a
                href={site.phoneHref}
                className="btn btn-ink btn-sm h-10"
              >
                <Phone className="h-4 w-4" aria-hidden />
                Call us
              </a>
            </div>
          </div>
        </div>
      ) : null}
    </header>
  );
}

function MegaMenuHeading({
  label,
  href,
  viewAllLabel = `View all ${label}`,
}: {
  label: string;
  href: string;
  viewAllLabel?: string;
}) {
  if (!href) return <span className="block px-2 py-1.5 type-label text-gold-600">{label}</span>;
  return (
    <Link
      href={href}
      aria-label={viewAllLabel}
      className="group/heading flex items-center justify-between gap-2 rounded-[12px] px-2 py-1.5 transition hover:bg-paper"
    >
      <span className="type-label text-gold-600">{label}</span>
      <ArrowRight
        className="h-3.5 w-3.5 text-gold-600 opacity-0 transition group-hover/heading:translate-x-0.5 group-hover/heading:opacity-100 group-focus-visible/heading:opacity-100"
        aria-hidden
      />
    </Link>
  );
}

function MegaMenuItem({ item }: { item: Pick<NavMenuItem, "label" | "href"> & Partial<NavMenuItem> }) {
  return (
    <Link
      href={item.href}
      className="group/item flex items-center gap-3 rounded-[12px] p-2 transition hover:bg-paper hover:shadow-[0_4px_14px_-6px_rgba(11,39,53,0.18)]"
    >
      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-[10px] bg-paper text-gold-600 ring-1 ring-sand-200 transition group-hover/item:bg-ink group-hover/item:text-gold-400 group-hover/item:ring-ink">
        <NavIconView icon={item.icon ?? "mapPinned"} className="h-4 w-4" />
      </span>
      <span className="min-w-0">
        <span className="block truncate text-sm font-semibold text-ink">{item.label}</span>
        {item.description ? (
          <span className="block truncate text-[12px] font-medium text-stone-500">{item.description}</span>
        ) : null}
      </span>
    </Link>
  );
}

function TourCta({ cta, className }: { cta: NavMenu["tours"]["cta"]; className?: string }) {
  return (
    <Link
      href={cta.href}
      className={cn("group/cta flex items-center gap-3 rounded-[12px] bg-ink p-3 text-paper transition hover:bg-navy-900", className)}
    >
      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-[10px] bg-gold-400 text-ink">
        <WandSparkles className="h-4 w-4" aria-hidden />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-semibold">{cta.label}</span>
        {cta.description ? <span className="block text-[12px] font-medium text-paper/70">{cta.description}</span> : null}
      </span>
      <ArrowRight className="h-4 w-4 shrink-0 text-gold-400 transition-transform group-hover/cta:translate-x-0.5" aria-hidden />
    </Link>
  );
}
