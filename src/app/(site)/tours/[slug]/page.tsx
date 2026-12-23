import { TourSectionTabs } from "@/components/site/tour-section-tabs";
import { PageContentBlocks, RichFieldText } from "@/components/site/page-content-blocks";
import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import {
  Check,
  Clock,
  MapPin,
  Minus,
  Mountain,
  Plane,
  Plus,
  Star,
  Sun,
  X,
} from "lucide-react";
import { BookingCard, BookingCardDock } from "@/components/site/booking-card";
import { ReserveNowButton } from "@/components/site/reserve-now-button";
import { Breadcrumbs } from "@/components/site/breadcrumbs";
import { ItineraryTimeline } from "@/components/site/itinerary-timeline";
import { SaveTourButton } from "@/components/site/save-tour-button";
import { ShareButton } from "@/components/site/share-button";
import { DownloadItineraryButton } from "@/components/site/download-itinerary-button";
import { TourHotels } from "@/components/site/tour-hotels";
import { SectionHeading } from "@/components/site/section-heading";
import { TourGridCard } from "@/components/site/tour-card";
import {
  loadAutomaticDiscounts,
  loadDepartures,
  loadDestination,
  loadTestimonials,
  loadTour,
  loadTours,
} from "@/lib/content";
import { resolveTourCities } from "@/lib/tour-cities";
import { earliestPrivateDate, isPrivateTour, leadDays, resolveTier, resolveTiers } from "@/lib/tour-tiers";
import { loadSiteOptions } from "@/lib/site-options";
import { TourTierTabs } from "@/components/site/tour-tier-tabs";
import { cn, imageUrl } from "@/lib/utils";
import { commaJoin, normalizeDots } from "@/lib/text";
import { TourHeroGallery } from "@/components/site/tour-hero-gallery";
import { normalizePaymentPlans, paymentPlansSentence } from "@/lib/payment-plans";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const tour = await loadTour(slug);
  if (!tour) return { title: "Tour not found" };

  return {
    title: tour.title,
    description: tour.summary,
    openGraph: {
      title: `${tour.title} — Hidden Miles`,
      description: tour.summary,
      images: [imageUrl(tour.image, 1200)],
    },
  };
}

export default async function TourDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const [{ slug }, query] = await Promise.all([params, searchParams]);
  const tour = await loadTour(slug);
  if (!tour) notFound();
  if (tour.slug !== slug) redirect(`/tours/${tour.slug}`);
  const isPrivate = isPrivateTour(tour);
  const tiers = resolveTiers(tour);
  const tier = resolveTier(tour, typeof query.tier === "string" ? query.tier : undefined);
  const paymentPlans = normalizePaymentPlans(tour.paymentPlans);
  const itinerary = tier.itinerary;
  const hotels = tier.hotels;

  const [allTours, { departures, hasHidden }, destination, testimonials, automaticDiscounts, options] = await Promise.all([
    loadTours(),
    isPrivate ? Promise.resolve({ departures: [], hasHidden: false }) : loadDepartures(tour.slug),
    loadDestination(tour.destinationSlug),
    loadTestimonials(),
    loadAutomaticDiscounts(tour.slug),
    loadSiteOptions(),
  ]);

  const related = allTours
    .filter(
      (candidate) =>
        candidate.slug !== tour.slug &&
        (candidate.destinationSlug === tour.destinationSlug ||
          candidate.region === tour.region),
    )
    .slice(0, 3);

  // Only photos of this tour's own destination, without repeats, so the gallery
  // never shows another place.
  // The package's own banner photos win, and then the cover stays on listing cards only.
  // Without them, fall back to the cover plus photos of the same destination.
  const ownBanner = Boolean(tour.gallery?.length);
  const gallery = ownBanner ? tour.gallery! : [
    tour.image,
    destination?.image,
    ...allTours
      .filter(
        (candidate) =>
          candidate.slug !== tour.slug &&
          candidate.destinationSlug === tour.destinationSlug,
      )
      .map((candidate) => candidate.image),
  ].filter(
    (image, index, all): image is string =>
      Boolean(image) && all.indexOf(image) === index,
  );

  const quote =
    testimonials.find((item) => item.tour === tour.title) ?? testimonials[0];

  const tabs = [
    { label: "Overview", href: "#overview" },
    { label: "Itinerary", href: "#itinerary" },
    ...(hotels.length ? [{ label: "Stays", href: "#stays" }] : []),
    { label: "Inclusions", href: "#inclusions" },
    ...(quote ? [{ label: "Reviews", href: "#reviews" }] : []),
    { label: "FAQs", href: "#faqs" },
  ];

  return (
    <>
      <section className="container-page pt-6 md:pt-8">
        <Breadcrumbs
          items={[
            { label: "Home", href: "/" },
            isPrivate ? { label: "Private Tours", href: "/tours?type=private" } : { label: "Group Tours", href: "/tours?type=group" },
            {
              label: tour.destinationName,
              href: `/destinations/${tour.destinationSlug}`,
            },
            { label: tour.title },
          ]}
        />

        <div className="mt-6 flex flex-col gap-6 lg:flex-row lg:items-start lg:justify-between">
          <div>
            <div className="flex flex-wrap gap-2">
              {tour.badge ? (
                <span className="badge badge-gold">{tour.badge}</span>
              ) : null}
              <span className="badge badge-blue">{tour.region} {isPrivate ? "private tour" : "group tour"}</span>
              <span className="badge badge-success">Family friendly</span>
            </div>
            <h1 className="type-h1 mt-4 text-ink">{tour.title}</h1>
            <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-[13px] font-medium text-stone-600">
              <span className="inline-flex items-center gap-1.5">
                <Star className="h-3.5 w-3.5 fill-gold-400 text-gold-400" />
                <span className="font-semibold text-ink">
                  {tour.rating.toFixed(1)}
                </span>
                <span className="text-stone-500">({tour.reviews} reviews)</span>
              </span>
              <span>
                {tour.days} days, {tour.nights} nights
              </span>
              <span className="inline-flex items-center gap-1.5">
                <MapPin className="h-3.5 w-3.5 text-stone-500" />
                {commaJoin([tour.destinationName, tour.groupSize])}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap gap-2.5">
            <SaveTourButton slug={tour.slug} title={tour.title} variant="button" />
            <ShareButton title={tour.title} text={tour.summary} />
            <DownloadItineraryButton tour={{
              slug: tour.slug, title: tour.title, destinationName: tour.destinationName, days: tour.days,
              nights: tour.nights, image: tour.image, itinerary, hotels, paymentPlans,
              summary: tour.summary, contentBlocks: tour.contentBlocks, highlights: tier.highlights, inclusions: tier.inclusions, exclusions: tier.exclusions,
              region: tour.region, groupSize: tour.groupSize, tourType: tour.tourType ?? "group",
              tierLabel: isPrivate ? tier.label : undefined,
              pricing: isPrivate
                ? tiers.map((item) => ({ label: item.label, price: item.price, childPrice: item.childPrice ?? item.price, selected: item.key === tier.key }))
                : [{ label: "Group tour", price: tour.price, childPrice: tour.childPrice ?? tour.price, selected: true,
                    dates: departures.filter((date) => date.bookable).slice(0, 6).map((date) => ({ date: date.startDate, price: date.price })) }],
              cover: tour.pdfCover, backImage: tour.pdfBackImage, terms: options.itineraryTerms,
              contact: { phone: options.expertPhone, whatsapp: options.whatsappNumber },
            }} />
          </div>
        </div>
      </section>

      <section className="container-page mt-6">
        <TourHeroGallery
          photos={(gallery.length ? gallery : [tour.image]).map((image, index) => ({
            thumb: imageUrl(image, 480),
            large: imageUrl(image, 1600),
            full: imageUrl(image, 1920),
            alt: index === 0 ? tour.title : `${tour.title}, photo ${index + 1}`,
            mobile: index === 0 && !ownBanner && tour.mobileImage ? imageUrl(tour.mobileImage, 900) : undefined,
          }))}
        />
      </section>

      <div id="tour-content" className="container-page mt-12 pb-16 md:pb-20">
        <div className="flex flex-col gap-6 lg:grid lg:grid-cols-[1fr_392px] lg:items-start lg:gap-8">
          <div className="min-w-0 max-lg:contents">
            <TourSectionTabs tabs={tabs} className="max-lg:order-2" />

            <div className="grid grid-cols-1 gap-0 rounded-[20px] border border-sand-300 bg-paper py-5 sm:grid-cols-2 md:grid-cols-4 max-lg:order-3 lg:mt-6">
              {[
                {
                  icon: Clock,
                  label: "Duration",
                  value: `${tour.days}D / ${tour.nights}N`,
                },
                { icon: Mountain, label: "Activity", value: "Moderate" },
                {
                  icon: Sun,
                  label: "Best time",
                  // Short month names keep this on one line, aligned with the other facts.
                  value: (normalizeDots(destination?.bestTime ?? "").split(",")[0] || "Apr – Oct")
                    .trim()
                    .replace(/\b([A-Z][a-z]{2})[a-z]+\b/g, "$1")
                    .replace(" to ", " – "),
                },
                {
                  icon: Plane,
                  label: "Starts in",
                  value: tour.destinationName,
                },
              ].map((fact, index) => (
                <div
                  key={fact.label}
                  className={cn(
                    "flex items-center gap-3.5 px-5",
                    index ? "md:border-l md:border-sand-300" : "",
                    index % 2 === 1 ? "sm:border-l sm:border-sand-300" : "",
                    index < 3 ? "max-sm:border-b max-sm:border-sand-300 max-sm:pb-4" : "",
                    index > 0 ? "max-sm:pt-4" : "",
                    index < 2
                      ? "sm:border-b sm:border-sand-300 sm:pb-5 md:border-b-0 md:pb-0"
                      : "sm:pt-5 md:pt-0",
                  )}
                >
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-[14px] bg-sand-200 text-ink">
                    <fact.icon className="h-4.5 w-4.5" />
                  </span>
                  <span>
                    <span className="type-label block text-navy-500">
                      {fact.label}
                    </span>
                    <span className="mt-0.5 block text-sm font-semibold text-ink">
                      {fact.value}
                    </span>
                  </span>
                </div>
              ))}
            </div>

            <div className="max-lg:order-4">
            <section id="overview" className="scroll-mt-40 pt-12 max-lg:pt-0">
              <h2 className="type-h3 text-ink">Why you&apos;ll love it</h2>
              <p className="type-body mt-4 leading-[1.8] text-stone-600"><RichFieldText editor={tour.richFields?.summary} fallback={tour.summary} /></p>
              <PageContentBlocks blocks={tour.contentBlocks} />

              <div className="mt-8 grid gap-x-6 gap-y-5 sm:grid-cols-2">
                {tier.highlights.map((highlight, index) => (
                  <div key={index} className="flex items-center gap-3.5">
                    <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-gold-100 text-gold-600">
                      <Check className="h-3.5 w-3.5" strokeWidth={3} />
                    </span>
                    <span className="text-sm font-semibold text-ink">
                      <RichFieldText editor={tier.richFields?.highlights?.[index]} fallback={highlight} />
                    </span>
                  </div>
                ))}
              </div>
            </section>

            <section id="itinerary" className="scroll-mt-40 pt-12">
              <div className="flex flex-wrap items-end justify-between gap-3">
                <h2 className="type-h3 text-ink">Day by day</h2>
                {isPrivate && tiers.length > 1 ? <TourTierTabs tiers={tiers.map(({ key, label }) => ({ key, label }))} selected={tier.key} /> : null}
              </div>
              <ItineraryTimeline days={itinerary} hotels={hotels} />
            </section>

            {!!hotels.length && (
              <section id="stays" className="scroll-mt-40 pt-12">
                <div className="flex flex-wrap items-end justify-between gap-3">
                  <h2 className="type-h3 text-ink">Where you&apos;ll stay</h2>
                  {isPrivate && tiers.length > 1 ? <TourTierTabs tiers={tiers.map(({ key, label }) => ({ key, label }))} selected={tier.key} /> : null}
                </div>
                <TourHotels hotels={hotels} />
              </section>
            )}

            <section id="inclusions" className="scroll-mt-40 pt-12">
              <div className="grid gap-6 md:grid-cols-2">
                <div className="rounded-[20px] border border-sand-300 bg-paper p-6">
                  <h2 className="type-title text-ink">What&apos;s included</h2>
                  <ul className="mt-4 space-y-3">
                    {tier.inclusions.map((item, index) => (
                      <li key={index} className="flex items-start gap-3">
                        <span className="mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full bg-success-soft text-success">
                          <Check className="h-3 w-3" strokeWidth={3} />
                        </span>
                        <span className="text-sm leading-6 text-stone-600">
                          <RichFieldText editor={tier.richFields?.inclusions?.[index]} fallback={item} />
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
                <div className="rounded-[20px] border border-sand-300 bg-sand-100 p-6">
                  <h2 className="type-title text-ink">Not included</h2>
                  <ul className="mt-4 space-y-3">
                    {tier.exclusions.map((item, index) => (
                      <li key={index} className="flex items-start gap-3">
                        <span className="mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full bg-danger-soft text-danger">
                          <X className="h-3 w-3" strokeWidth={3} />
                        </span>
                        <span className="text-sm leading-6 text-stone-600">
                          <RichFieldText editor={tier.richFields?.exclusions?.[index]} fallback={item} />
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </section>

            {quote ? (
              <section id="reviews" className="scroll-mt-40 pt-12">
                <div className="on-ink relative overflow-hidden rounded-[20px] bg-ink p-6 sm:p-7">
                  <div className="grid items-center gap-8 sm:grid-cols-[auto_1fr]">
                    <div>
                      <p className="type-h1 text-paper">{tour.rating.toFixed(1)}</p>
                      <p className="text-sm font-semibold tracking-[0.1em] text-gold-400">
                        ★★★★★
                      </p>
                      <p className="mt-1 text-[13px] font-medium text-navy-200">
                        {tour.reviews} verified reviews
                      </p>
                    </div>
                    <div>
                      <p className="text-[17px] leading-[1.6] text-paper">
                        “<RichFieldText editor={quote.richFields?.quote} fallback={quote.quote} />”
                      </p>
                      <p className="mt-3 text-sm font-semibold text-gold-400">
                        {commaJoin([quote.name, quote.city])}
                      </p>
                    </div>
                  </div>
                </div>
              </section>
            ) : null}

            <section id="faqs" className="scroll-mt-40 pt-12">
              <h2 className="type-h3 text-ink">Good to know</h2>
              <div className="mt-6 border-t border-sand-300">
                {[
                  {
                    question: "What is the pace of this journey?",
                    answer:
                      "Moderately paced with a few early starts. Free time is built into every itinerary, and your leader will always share the plan the night before.",
                  },
                  {
                    question: "Who is this tour best for?",
                    answer:
                      "Families, couples, solo travellers and friend groups. If you can walk comfortably for an hour, you will love it.",
                  },
                  {
                    question: "Can you customise this itinerary?",
                    answer:
                      isPrivate
                        ? "Yes. This is a private tour, so we can add or remove days, change hotels within your category or adjust the pace. Ask us on WhatsApp."
                        : "Yes. We run private departures for groups of six or more — any date, any route, and we can add or remove days.",
                  },
                  {
                    question: "How do payments work?",
                    answer:
                      `${paymentPlansSentence(paymentPlans)} UPI, cards and net banking are accepted.`,
                  },
                ].map((faq, index) => (
                  <details
                    key={faq.question}
                    open={index === 0}
                    className="accordion group border-b border-sand-300 py-5"
                  >
                    <summary className="flex cursor-pointer list-none items-center justify-between gap-4 [&::-webkit-details-marker]:hidden">
                      <span className="type-title text-ink">
                        {faq.question}
                      </span>
                      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-sand-200 text-ink transition group-open:bg-ink group-open:text-gold-400">
                        <Plus className="h-4 w-4 group-open:hidden" />
                      <Minus className="hidden h-4 w-4 group-open:block" />
                      </span>
                    </summary>
                    <p className="type-body max-w-2xl pt-3 text-stone-600">
                      {faq.answer}
                    </p>
                  </details>
                ))}
              </div>
            </section>
            </div>
          </div>

          <aside id="book" className="order-1 scroll-mt-40 lg:order-none lg:col-start-2 lg:row-start-1 lg:self-stretch">
            <BookingCardDock>
              <BookingCard
                tourSlug={tour.slug}
                basePrice={tour.price}
                oldPrice={tour.oldPrice}
                tourType={tour.tourType ?? "group"}
                tiers={tiers.map(({ key, label, price, childPrice, oldPrice }) => ({ key, label, price, childPrice, oldPrice }))}
                selectedTier={tier.key}
                minDate={isPrivate ? earliestPrivateDate(leadDays(tour)) : undefined}
                contact={{ phone: options.expertPhone, whatsapp: options.whatsappNumber }}
                childPrice={tour.childPrice}
                departures={departures}
                sampleDates={!hasHidden}
                offerDepartureIds={automaticDiscounts.flatMap((rule) => rule.departureIds ?? [])}
                tourTitle={tour.title}
                cities={resolveTourCities(tour.departureCities)}
              />
            </BookingCardDock>
          </aside>
        </div>
      </div>

      <ReserveNowButton />

      {related.length ? (
        <section className="bg-sand-100">
          <div className="container-page section-major">
            <SectionHeading
              label="You might also love"
              title="You might also like"
              href="/tours"
              linkLabel="View all tours"
            />
            <div className="mt-8 grid grid-flow-row-dense gap-6 md:grid-cols-2 lg:grid-cols-3 lg:gap-7">
              {related.map((item) => (
                <TourGridCard key={item.slug} tour={item} />
              ))}
            </div>
          </div>
        </section>
      ) : null}
    </>
  );
}
