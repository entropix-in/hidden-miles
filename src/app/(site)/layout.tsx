import { ViewTransition } from "react";
import { FloatingActions } from "@/components/site/floating-actions";
import { ScrollToTop } from "@/components/site/scroll-to-top";
import { SiteHeader } from "@/components/site/site-header";
import { SiteFooter } from "@/components/site/site-footer";
import { loadDestinations, loadTours } from "@/lib/content";
import { getSessionUser } from "@/lib/user-auth";
import { loadFooterMenu } from "@/lib/footer-menu-store";
import { loadNavMenu } from "@/lib/nav-menu-store";
import { loadSiteOptions } from "@/lib/site-options";

export const dynamic = "force-dynamic";

export default async function SiteLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const [destinations, tours, user, menu, footerMenu, options] = await Promise.all([
    loadDestinations(),
    loadTours(),
    getSessionUser(),
    loadNavMenu(),
    loadFooterMenu(),
    loadSiteOptions(),
  ]);
  const tourCounts = tours.reduce<Record<string, number>>((counts, tour) => {
    counts[tour.destinationSlug] = (counts[tour.destinationSlug] ?? 0) + 1;
    return counts;
  }, {});

  return (
    <>
      <SiteHeader
        menu={menu}
        destinations={destinations}
        tourCounts={tourCounts}
        user={user}
      />
      {/* Route changes crossfade + rise the page body; header/footer stay put. */}
      <ScrollToTop />
      <ViewTransition default="page">
        <main>{children}</main>
      </ViewTransition>
      <SiteFooter menu={footerMenu} />
      <FloatingActions whatsappNumber={options.whatsappNumber} />
    </>
  );
}
