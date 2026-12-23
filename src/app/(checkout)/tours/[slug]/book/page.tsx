import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BookingFlow } from "@/components/site/booking-flow";
import { loadAutomaticDiscounts, loadDepartures, loadTour } from "@/lib/content";
import { loadSiteOptions } from "@/lib/site-options";
import { resolveTourCities } from "@/lib/tour-cities";
import { requireUser } from "@/lib/user-auth";
import { earliestPrivateDate, isPrivateTour, leadDays, resolveTiers } from "@/lib/tour-tiers";
import { normalizePaymentPlans } from "@/lib/payment-plans";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const tour = await loadTour(slug);
  return {
    title: tour ? `Book ${tour.title}` : "Book a tour",
    robots: { index: false, follow: false },
  };
}

export default async function BookTourPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const [{ slug }, query] = await Promise.all([params, searchParams]);
  const tour = await loadTour(slug);
  if (!tour) notFound();

  const nextParams = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (typeof value === "string") nextParams.set(key, value);
    else if (Array.isArray(value)) value.forEach((item) => nextParams.append(key, item));
  }
  const nextPath = `/tours/${slug}/book${nextParams.size ? `?${nextParams}` : ""}`;
  const user = await requireUser(nextPath);

  const isPrivate = isPrivateTour(tour);
  const [{ departures, hasHidden }, automaticDiscounts, options] = await Promise.all([
    isPrivate ? Promise.resolve({ departures: [], hasHidden: false }) : loadDepartures(tour.slug),
    loadAutomaticDiscounts(tour.slug),
    loadSiteOptions(),
  ]);

  const readParam = (key: string) => {
    const value = query[key];
    return typeof value === "string" ? value : undefined;
  };
  const readNumber = (key: string) => {
    const value = readParam(key);
    if (!value) return undefined;
    const number = Number(value);
    return Number.isFinite(number) ? number : undefined;
  };

  return (
    <BookingFlow
      tour={{
        slug: tour.slug,
        title: tour.title,
        image: tour.image,
        price: tour.price,
        childPrice: tour.childPrice,
        oldPrice: tour.oldPrice,
        nights: tour.nights,
        days: tour.days,
        rating: tour.rating,
        reviews: tour.reviews,
        destinationName: tour.destinationName,
      }}
      departures={departures}
      sampleDates={!hasHidden}
      addons={tour.addons ?? []}
      paymentPlans={normalizePaymentPlans(tour.paymentPlans)}
      automaticDiscounts={automaticDiscounts}
      gstPercent={options.gstPercent}
      cities={resolveTourCities(tour.departureCities)}
      initialDate={readParam("date")}
      initialCity={readParam("city")}
      initialAdults={readNumber("adults")}
      initialChildren={readNumber("children")}
      tourType={isPrivate ? "private" : "group"}
      tiers={isPrivate ? resolveTiers(tour).map(({ key, label, price, childPrice }) => ({ key, label, price, childPrice })) : []}
      initialTier={readParam("tier")}
      minDate={isPrivate ? earliestPrivateDate(leadDays(tour)) : undefined}
      account={{
        name: user.name,
        email: user.email,
        phone: user.phone,
      }}
    />
  );
}
