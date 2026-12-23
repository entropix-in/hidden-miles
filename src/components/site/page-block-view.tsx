import Image from "next/image";
import Link from "next/link";
import { Fragment, type ReactNode } from "react";
import { Mail, MapPin, MessageCircle, Minus, Phone, Plus, Link2 } from "lucide-react";
import type { SerializedEditorState } from "lexical";
import { AgentRegistrationForm } from "./agent-registration-form";
import { BlockIcon } from "./block-icon";
import { Breadcrumbs } from "./breadcrumbs";
import { ContactForm } from "./contact-form";
import { Contours } from "./contours";
import { CorporateProposalForm } from "./corporate-proposal-form";
import { CtaBand } from "./cta-band";
import { DestinationCard } from "./destination-card";
import { EnquiryForm } from "./enquiry-form";
import { FeatureTile } from "./feature-tile";
import { HeroSlider } from "./hero-slider";
import { SearchWidget } from "./search-widget";
import { NewsletterForm } from "./newsletter-form";
import { PageContentBlocks, RichFieldText } from "./page-content-blocks";
import { PersonalisedPlanner } from "./personalised-planner";
import { ReviewAvatar } from "./review-author";
import { ReviewMedia } from "./review-media";
import { Stamp } from "./stamp";
import { TestimonialCarousel } from "./testimonial-carousel";
import { LightboxGroup } from "./lightbox";
import { TourGridCard } from "./tour-card";
import type { Destination } from "@/data/destinations";
import type { Experience } from "@/data/experiences";
import type { Testimonial } from "@/data/site";
import type { Tour } from "@/data/tours";
import type { ContentBlock } from "@/lib/content-blocks";
import { ACCENT_FORMAT, richPlainText, toHeading, toRich, type LinkValue, type PageBlock } from "@/lib/page-blocks";
import { commaJoin } from "@/lib/text";
import { cn, imageUrl } from "@/lib/utils";

export type BlockCatalog = {
  tours: Tour[];
  destinations: Destination[];
  experiences: Experience[];
  testimonials: Testimonial[];
};

type Data = Record<string, unknown>;
type Ctx = { catalog: BlockCatalog; first: boolean; pageTitle: string; index: number };

const s = (value: unknown) => (typeof value === "string" ? value : "");
const list = <T = Data,>(value: unknown) => (Array.isArray(value) ? (value as T[]) : []);
const link = (value: unknown): LinkValue | null => {
  const item = value as LinkValue | undefined;
  return item?.label && item.href ? item : null;
};
const external = (href: string) => /^https?:\/\//.test(href);
const rich = (value: unknown) => value as SerializedEditorState | undefined;

function A({ href, className, children }: { href: string; className?: string; children: ReactNode }) {
  return external(href)
    ? <a href={href} target="_blank" rel="noopener noreferrer" className={className}>{children}</a>
    : <Link href={href} className={className}>{children}</Link>;
}

/** Falls back to a destination photo so a block never renders an empty frame. */
function photo(value: unknown, catalog: BlockCatalog, index = 0) {
  const own = s(value);
  if (own) return own;
  const pool = catalog.destinations.filter((item) => item.image);
  return pool.length ? pool[index % pool.length].image : "";
}

function Section({ tone, children, className, inner = "section-major" }: {
  tone: unknown; children: ReactNode; className?: string; inner?: string;
}) {
  if (tone === "ink") {
    return (
      <section className={cn("on-ink relative isolate overflow-hidden bg-ink", className)}>
        <Contours cx={0.82} cy={0.3} count={9} color="rgba(255,255,255,0.055)" />
        <div className={cn("container-page relative", inner)}>{children}</div>
      </section>
    );
  }
  return (
    <section className={cn(tone === "sand" && "bg-sand-100", className)}>
      <div className={cn("container-page", inner)}>{children}</div>
    </section>
  );
}

type HeadingNode = { type?: string; text?: string; format?: number; children?: HeadingNode[] };

/** Renders a heading value: one line per paragraph, accent-marked words in the script style. */
export function HeadingText({ value }: { value: unknown }) {
  const paragraphs = ((value as { root?: HeadingNode } | null)?.root?.children ?? []);
  const inline = (node: HeadingNode, key: number): ReactNode => {
    if (node.type === "linebreak") return <br key={key} />;
    if (typeof node.text === "string") {
      return (node.format ?? 0) & ACCENT_FORMAT ? <span key={key} className="accent-line">{node.text}</span> : <Fragment key={key}>{node.text}</Fragment>;
    }
    return <Fragment key={key}>{(node.children ?? []).map(inline)}</Fragment>;
  };
  return paragraphs.map((paragraph, index) => (
    <Fragment key={index}>{index ? <br /> : null}{(paragraph.children ?? []).map(inline)}</Fragment>
  ));
}

function Heading({ data, dark, right }: { data: Data; dark: boolean; right?: ReactNode }) {
  const button = link(data.link);
  const hasHeading = Boolean(richPlainText(data.heading));
  if (!hasHeading && !s(data.description) && !button) return null;
  const action = right ?? (button ? (
    <A href={button.href} className={dark ? "btn btn-ghost" : "btn btn-outline"}>
      {button.label}<span className="btn-dot">→</span>
    </A>
  ) : null);
  return (
    <div className="mb-8 flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
      <div className="max-w-2xl">
        {hasHeading ? <h2 className={cn("type-h2", dark ? "text-paper" : "text-ink")}><HeadingText value={data.heading} /></h2> : null}
        {s(data.description) ? (
          <p className={cn("type-body mt-2.5 max-w-xl", dark ? "text-navy-200" : "text-stone-600")}>{s(data.description)}</p>
        ) : null}
      </div>
      {action}
    </div>
  );
}

/* ---------------------------------------------------------------- blocks */

function EmbeddedForm({ name, ctx, dark }: { name: unknown; ctx: Ctx; dark: boolean }) {
  switch (name) {
    case "enquiry": return <EnquiryForm destinations={ctx.catalog.destinations} />;
    case "corporate": return <CorporateProposalForm />;
    case "planner": return <PersonalisedPlanner />;
    case "agent": return <AgentRegistrationForm />;
    case "newsletter": return <div className={cn("rounded-[20px] p-6", dark ? "bg-white/[0.04]" : "border border-sand-300 bg-paper")}><NewsletterForm /></div>;
    default: return <ContactForm />;
  }
}

/** The opening header gets a breadcrumb trail back home. */
function PageCrumbs({ ctx }: { ctx: Ctx }) {
  return ctx.first && ctx.pageTitle ? <Breadcrumbs className="mb-5" items={[{ label: "Home", href: "/" }, { label: ctx.pageTitle }]} /> : null;
}

function HeroBlock({ data, ctx }: { data: Data; ctx: Ctx }) {
  const layout = s(data.layout) || "split";
  const Title = ctx.first ? "h1" : "h2";
  const buttons = list(data.buttons).map((item) => link(item.link)).filter((item): item is LinkValue => Boolean(item));
  const main = photo(data.image, ctx.catalog, ctx.index);
  const description = rich(data.description);
  const stats = list(data.stats).filter((stat) => s(stat.value));
  const steps = list(data.steps).filter((step) => s(step.title));

  const text = (
    <div className={layout === "text" ? "max-w-3xl" : "max-w-[600px]"}>
      <PageCrumbs ctx={ctx} />
      <Title className={cn("type-h1", "text-ink")}>
        <HeadingText value={data.heading} />
      </Title>
      {description ? (
        <div className="type-lead mt-5 max-w-[480px] text-stone-600"><RichFieldText editor={description} fallback="" /></div>
      ) : null}
      {buttons.length ? (
        <div className="mt-8 grid gap-3 sm:flex sm:flex-wrap sm:items-center">
          {buttons.map((button, index) => (
            <A key={index} href={button.href} className={cn("btn btn-lg", index ? "btn-outline" : "btn-ink")}>
              {button.label}{index ? null : <span className="btn-dot">→</span>}
            </A>
          ))}
        </div>
      ) : null}
      {stats.length ? (
        <dl className={cn("mt-8 grid max-w-[560px] overflow-hidden rounded-2xl border border-sand-300 bg-paper",
          stats.length === 4 ? "grid-cols-2 sm:grid-cols-4" : stats.length === 2 ? "grid-cols-2" : "grid-cols-3")}>
          {stats.map((stat, index) => (
            <div key={index} className={cn("flex flex-col-reverse px-4 py-4 sm:px-5", index > 0 && "border-l border-sand-300")}>
              <dt className="mt-1 text-[13px] font-medium text-stone-500">{s(stat.label)}</dt>
              <dd className="text-2xl font-semibold tracking-tight text-ink">{s(stat.value)}</dd>
            </div>
          ))}
        </dl>
      ) : null}
      {layout === "form" && steps.length ? (
        <ol className={cn("grid max-w-[560px] gap-5", stats.length ? "mt-8" : "mt-8 border-t border-sand-300 pt-6")}>
          {steps.map((step, index) => (
            <li key={index} className="flex gap-4">
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-ink text-sm font-semibold text-gold-400">{index + 1}</span>
              <span>
                <span className="type-title block text-ink">{s(step.title)}</span>
                <span className="type-small mt-1 block text-stone-600">{s(step.description)}</span>
              </span>
            </li>
          ))}
        </ol>
      ) : null}
    </div>
  );

  if (layout === "form") {
    return (
      <section className="container-page pt-8 pb-10 md:pt-12 md:pb-14">
        <div className="grid items-start gap-8 lg:grid-cols-[1fr_480px] lg:gap-12">
          {text}
          <div id="form" className="scroll-mt-24 lg:sticky lg:top-24"><EmbeddedForm name={data.form} ctx={ctx} dark={false} /></div>
        </div>
      </section>
    );
  }

  if (layout === "text") {
    return <section className="container-page pt-8 pb-10 md:pt-12 md:pb-12">{text}</section>;
  }



  return (
    <section className="container-page pt-8 pb-10 md:pt-12 md:pb-14">
      <div className="grid items-center gap-8 xl:grid-cols-[1fr_500px] xl:gap-12">
        {text}
        {main ? (
          <div className="relative aspect-[16/10] w-full overflow-hidden rounded-[20px] bg-ink xl:aspect-[16/11]">
            <Image src={imageUrl(main, 1200)} alt={richPlainText(data.heading)} fill priority={ctx.first}
              sizes="(max-width: 1280px) 100vw, 500px" className="object-cover" />
          </div>
        ) : null}
      </div>
    </section>
  );
}

function SliderBlock({ data, ctx }: { data: Data; ctx: Ctx }) {
  const slides = list(data.items).map((item, index) => {
    const text = toRich(item.text);
    return {
      image: photo(item.image, ctx.catalog, index), mobileImage: s(item.mobileImage), title: toHeading(item.title),
      text: richPlainText(text) ? <RichFieldText editor={text!} fallback="" /> : null,
      link: link(item.link), secondary: link(item.secondary),
    };
  }).filter((slide) => slide.image);
  if (!slides.length) return null;
  return (
    <>
      <HeroSlider slides={slides} autoplay={data.autoplay === true} heading={ctx.first} />
      {data.search === true ? (
        <div className="container-page pt-5">
          <SearchWidget destinations={ctx.catalog.destinations} experiences={ctx.catalog.experiences} />
        </div>
      ) : null}
    </>
  );
}

function StatsBlock({ data }: { data: Data }) {
  const dark = data.tone === "ink";
  return (
    <Section tone={data.tone} inner="py-10 md:py-12">
      <div className="grid grid-cols-2 gap-x-6 gap-y-8 md:grid-cols-4 md:gap-x-0">
        {list(data.items).map((stat, index) => (
          <div key={index} className={cn("md:pr-8", index > 0 && (dark ? "md:border-l md:border-white/15 md:pl-8" : "md:border-l md:border-sand-300 md:pl-8"))}>
            <p className={cn("type-h2", dark ? "text-paper" : "text-ink")}>{s(stat.value)}</p>
            <p className={cn("type-small mt-2", dark ? "text-navy-200" : "text-stone-500")}>{s(stat.label)}</p>
          </div>
        ))}
      </div>
    </Section>
  );
}

function pick<T extends { slug: string }>(all: T[], slugs: unknown, fallback: number) {
  const chosen = list<string>(slugs).flatMap((slug) => all.filter((item) => item.slug === slug));
  return chosen.length ? chosen : all.slice(0, fallback);
}

function DestinationsBlock({ data, ctx }: { data: Data; ctx: Ctx }) {
  const items = pick(ctx.catalog.destinations, data.items, 5);
  const count = (slug: string) => ctx.catalog.tours.filter((tour) => tour.destinationSlug === slug).length;
  const dark = data.tone === "ink";
  if (!items.length) return null;
  return (
    <Section tone={data.tone}>
      <Heading data={data} dark={dark} />
      {items.length === 5 ? (
        <div className="grid gap-6 lg:grid-cols-[588px_1fr]">
          <DestinationCard destination={items[0]} tourCount={count(items[0].slug)} big />
          <div className="grid gap-6 sm:grid-cols-2">
            {items.slice(1, 5).map((item) => <DestinationCard key={item.slug} destination={item} tourCount={count(item.slug)} />)}
          </div>
        </div>
      ) : (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((item) => <DestinationCard key={item.slug} destination={item} tourCount={count(item.slug)} />)}
        </div>
      )}
    </Section>
  );
}

function ToursBlock({ data, ctx }: { data: Data; ctx: Ctx }) {
  const limit = Number(data.limit) || 3;
  const { tours } = ctx.catalog;
  let items: Tour[];
  switch (data.source) {
    case "manual": items = pick(tours, data.items, 0); break;
    case "destination": items = tours.filter((tour) => tour.destinationSlug === list<string>(data.destination)[0]); break;
    case "experience": items = tours.filter((tour) => tour.experiences.includes(list<string>(data.experience)[0])); break;
    default: {
      const featured = tours.filter((tour) => tour.featured);
      items = featured.length ? featured : tours;
    }
  }
  items = items.slice(0, limit);
  if (!items.length) return null;
  return (
    <Section tone={data.tone}>
      <Heading data={data} dark={data.tone === "ink"} />
      <div className="grid grid-flow-row-dense gap-6 md:grid-cols-2 lg:grid-cols-3">
        {items.map((tour) => <TourGridCard key={tour.slug} tour={tour} />)}
      </div>
    </Section>
  );
}

function ExperiencesBlock({ data, ctx }: { data: Data; ctx: Ctx }) {
  const grid = data.layout === "grid";
  const items = pick(ctx.catalog.experiences, data.items, grid ? ctx.catalog.experiences.length : 4);
  const dark = data.tone === "ink";
  if (grid) {
    return (
      <Section tone={data.tone} >
        <Heading data={data} dark={dark} />
        <div className="grid gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((experience) => (
            <Link key={experience.slug} href={`/speciality-tours/${experience.slug}`} className="group">
              <div className="relative aspect-[4/3] overflow-hidden rounded-[20px] bg-ink">
                <Image src={imageUrl(experience.image, 900)} alt={experience.title} fill
                  sizes="(max-width: 768px) 100vw, 33vw" className="object-cover transition duration-700 group-hover:scale-[1.04]" />
              </div>
              <h3 className={cn("type-h4 mt-4 transition", dark ? "text-paper" : "text-ink group-hover:text-stone-600")}>{experience.title}</h3>
              <p className={cn("type-small mt-1.5 line-clamp-2", dark ? "text-navy-200" : "text-stone-500")}>{experience.description}</p>
            </Link>
          ))}
        </div>
      </Section>
    );
  }
  return (
    <Section tone={data.tone}>
      <Heading data={data} dark={dark} />
      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
        {items.map((experience) => {
          const count = ctx.catalog.tours.filter((tour) => tour.experiences.includes(experience.slug)).length;
          return (
            <Link key={experience.slug} href={`/speciality-tours/${experience.slug}`} className="group">
              <div className="relative aspect-[4/3] overflow-hidden rounded-[20px] bg-ink sm:aspect-[282/360]">
                <Image src={imageUrl(experience.image, 900)} alt={experience.title} fill
                  sizes="(max-width: 768px) 100vw, 25vw" className="object-cover transition duration-700 group-hover:scale-[1.04]" />
                <div className="absolute inset-0 bg-gradient-to-t from-ink/40 via-transparent to-transparent" />
              </div>
              <h3 className={cn("type-h4 mt-4", dark ? "text-paper" : "text-ink")}>{experience.shortTitle} tours</h3>
              <p className={cn("type-small mt-1", dark ? "text-navy-200" : "text-stone-500")}>{count} {count === 1 ? "trip" : "trips"}</p>
            </Link>
          );
        })}
      </div>
    </Section>
  );
}

function IconList({ items, dark }: { items: Data[]; dark: boolean }) {
  return (
    <div className="space-y-6">
      {items.map((point, index) => (
        <div key={index} className="flex items-start gap-4">
          <span className={cn("grid h-10 w-10 shrink-0 place-items-center rounded-[12px]", dark ? "bg-gold-400 text-ink" : "bg-sand-200 text-ink")}>
            <BlockIcon name={point.icon} />
          </span>
          <span>
            <span className={cn("type-title block", dark ? "text-paper" : "text-ink")}>{s(point.title)}</span>
            <span className={cn("type-small mt-1 block", dark ? "text-navy-200" : "text-stone-600")}>{s(point.description)}</span>
          </span>
        </div>
      ))}
    </div>
  );
}

function FeaturesBlock({ data, ctx }: { data: Data; ctx: Ctx }) {
  const dark = data.tone === "ink";
  const items = list(data.items);
  const aside = data.testimonials && ctx.catalog.testimonials.length;
  const columns = aside || items.length === 2 ? "sm:grid-cols-2" : items.length === 4 ? "sm:grid-cols-2 lg:grid-cols-4" : "sm:grid-cols-2 lg:grid-cols-3";
  const body = (
    <div className={cn("grid gap-5", columns)}>
      {items.map((item, index) => (
        <FeatureTile key={index} dark={dark} icon={<BlockIcon name={item.icon} />} title={s(item.title)} description={s(item.description)} />
      ))}
    </div>
  );
  return (
    <Section tone={data.tone} inner={aside ? "py-12 md:py-16" : undefined}>
      {aside ? (
        <div className="grid gap-8 lg:grid-cols-[1fr_440px] lg:gap-14">
          <div><Heading data={data} dark={dark} />{body}</div>
          <TestimonialCarousel testimonials={ctx.catalog.testimonials} />
        </div>
      ) : <><Heading data={data} dark={dark} />{body}</>}
    </Section>
  );
}

function StepsBlock({ data }: { data: Data }) {
  const dark = data.tone === "ink";
  return (
    <Section tone={data.tone}>
      <Heading data={data} dark={dark} />
      <ol className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
        {list(data.items).map((step, index) => (
          <li key={index} className="flex gap-4">
            <span className={cn("grid h-9 w-9 shrink-0 place-items-center rounded-full text-sm font-semibold", dark ? "bg-gold-400 text-ink" : "bg-ink text-gold-400")}>
              {index + 1}
            </span>
            <span>
              <span className={cn("type-title block", dark ? "text-paper" : "text-ink")}>{s(step.title)}</span>
              <span className={cn("type-small mt-1 block", dark ? "text-navy-200" : "text-stone-600")}>{s(step.description)}</span>
            </span>
          </li>
        ))}
      </ol>
    </Section>
  );
}

function StoryBlock({ data }: { data: Data }) {
  const dark = data.tone === "ink";
  const button = link(data.link);
  const body = rich(data.body);
  const stats = list(data.stats);
  return (
    <Section tone={data.tone}>
      <div className="grid gap-8 lg:grid-cols-[460px_1fr] lg:items-start lg:gap-16">
        <h2 className={cn("type-h2", dark ? "text-paper" : "text-ink")}>
          <HeadingText value={data.heading} />
        </h2>
        <div>
          {body ? <div className={cn("type-lead page-rich-text", dark ? "text-paper" : "text-ink")}><PageContentBlocks blocks={[{ type: "text", editor: body }]} /></div> : null}
          {stats.length ? (
            <div className={cn("mt-6 grid grid-cols-2 gap-6 border-t pt-6 sm:grid-cols-4", dark ? "border-white/15" : "border-sand-300")}>
              {stats.map((stat, index) => (
                <div key={index}>
                  <p className={cn("type-h3", dark ? "text-paper" : "text-ink")}>{s(stat.value)}</p>
                  <p className={cn("type-small mt-1", dark ? "text-navy-200" : "text-stone-500")}>{s(stat.label)}</p>
                </div>
              ))}
            </div>
          ) : null}
          {button ? <A href={button.href} className={cn("btn mt-6", dark ? "btn-ghost" : "btn-outline")}>{button.label}<span className="btn-dot">→</span></A> : null}
        </div>
      </div>
    </Section>
  );
}

function TimelineBlock({ data }: { data: Data }) {
  const dark = data.tone === "ink";
  const items = list(data.items);
  const columns = items.length >= 5 ? "lg:grid-cols-5" : items.length === 4 ? "lg:grid-cols-4" : "lg:grid-cols-3";
  return (
    <Section tone={data.tone}>
      <Heading data={data} dark={dark} />
      <div className={cn("grid gap-8 sm:grid-cols-2 lg:gap-0", columns)}>
        {items.map((item, index) => {
          const last = index === items.length - 1;
          return (
            <div key={index} className="lg:pr-6">
              <div className="flex items-center">
                <span className={cn("h-3 w-3 shrink-0 rounded-full", last ? "bg-gold-400" : dark ? "bg-paper" : "bg-ink")} />
                <span className={cn("h-px flex-1 border-t-[1.5px] border-dashed", last ? "border-transparent" : "border-navy-300")} />
              </div>
              <p className={cn("mt-4 text-[22px] font-semibold leading-7", last ? "text-gold-700" : dark ? "text-paper" : "text-ink")}>{s(item.year)}</p>
              <p className={cn("type-small mt-2", dark ? "text-navy-200" : "text-stone-600")}>{s(item.text)}</p>
            </div>
          );
        })}
      </div>
    </Section>
  );
}

function PhotosBlock({ data, ctx }: { data: Data; ctx: Ctx }) {
  const items = list(data.items).slice(0, 3);
  const photos = items.map((item, index) => ({
    src: imageUrl(photo(item.image, ctx.catalog, index + 3), 1920),
    alt: s(item.alt),
  }));
  return (
    <section className="container-page py-10">
      <LightboxGroup photos={photos} className={cn("relative grid gap-4 md:items-end", items.length === 3 ? "md:grid-cols-3" : items.length === 2 ? "md:grid-cols-2" : "")}>
        {items.map((item, index) => (
          <button type="button" key={index} data-lightbox={index} aria-label={`View ${s(item.alt) || `photo ${index + 1}`} full screen`}
            className="relative block aspect-[420/440] overflow-hidden rounded-[20px] bg-ink">
            <Image src={imageUrl(photo(item.image, ctx.catalog, index + 3), 1000)} alt={s(item.alt)} fill
              sizes="(max-width: 768px) 100vw, 33vw" className="object-cover" />
          </button>
        ))}
        {data.stamp ? <span className="absolute bottom-6 left-1/2 hidden -translate-x-1/2 md:block lg:left-[62%]"><Stamp size={150} /></span> : null}
      </LightboxGroup>
    </section>
  );
}

function RichTextBlock({ data }: { data: Data }) {
  const blocks = list<ContentBlock>(data.content);
  if (!blocks.length) return null;
  return (
    <Section tone={data.tone} inner="py-10 md:py-14">
      <div className={cn("max-w-3xl", data.tone === "ink" && "text-paper")}>
        <PageContentBlocks blocks={blocks} />
      </div>
    </Section>
  );
}

const avatarColours = ["bg-blue-500", "bg-gold-600", "bg-navy-700", "bg-whatsapp"];

function TestimonialsBlock({ data, ctx }: { data: Data; ctx: Ctx }) {
  const dark = data.tone === "ink";
  const items = [...ctx.catalog.testimonials].sort((a, b) => (b.createdAt ?? 0) - (a.createdAt ?? 0)).slice(0, 3);
  if (!items.length) return null;
  if (data.layout === "carousel") {
    return (
      <section className="on-ink relative isolate overflow-hidden bg-ink">
        <Contours cx={0.82} cy={0.3} count={9} color="rgba(255,255,255,0.055)" />
        <div className="container-page relative grid gap-8 py-12 md:py-16 lg:grid-cols-[1fr_440px] lg:items-center lg:gap-14">
          <Heading data={data} dark />
          <TestimonialCarousel testimonials={items} />
        </div>
      </section>
    );
  }
  return (
    <Section tone={data.tone}>
      <Heading data={data} dark={dark} />
      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
        {items.map((testimonial, index) => (
          <article key={index} className="flex flex-col rounded-[20px] border border-sand-300 bg-paper p-6">
            <span className="text-sm font-semibold tracking-[0.1em] text-gold-400">{"★".repeat(testimonial.rating)}</span>
            <blockquote className="mt-3 flex-1 text-[16px] leading-[1.55] text-ink">
              “<RichFieldText editor={testimonial.richFields?.quote} fallback={testimonial.quote} />”
            </blockquote>
            <div className="route-line my-5" />
            <div className="flex items-center gap-3.5">
              <span className={`grid h-11 w-11 place-items-center rounded-full text-xs font-semibold text-white ${avatarColours[index % avatarColours.length]}`}>
                {testimonial.name.split(" ").map((word) => word[0]).join("").slice(0, 2)}
              </span>
              <span>
                <span className="block text-[15px] font-semibold text-ink">{testimonial.name}</span>
                <span className="mt-0.5 block text-[13px] font-medium leading-5 text-stone-500">{commaJoin([testimonial.tour, testimonial.city])}</span>
              </span>
            </div>
          </article>
        ))}
      </div>
    </Section>
  );
}

const wallColours = ["bg-blue-600", "bg-danger", "bg-gold-700", "bg-success", "bg-navy-500", "bg-blue-700"];

function ReviewsBlock({ data, ctx }: { data: Data; ctx: Ctx }) {
  const Title = ctx.first ? "h1" : "h2";
  const { testimonials, destinations } = ctx.catalog;
  const bars = list(data.bars).filter((bar) => s(bar.stars));
  // A review's photo comes from the destination named in its tour, so it always matches.
  const photoFor = (tour: string) => destinations.find((item) => tour.toLowerCase().includes(item.name.toLowerCase()))?.image ?? null;
  const columns = [0, 1, 2].map((column) => testimonials.filter((_, index) => index % 3 === column));
  return (
    <section className="container-page py-10 md:py-12">
      <div className="flex flex-col gap-8 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <PageCrumbs ctx={ctx} />
          <Title className={cn(ctx.first ? "type-h1" : "type-h2", "max-w-3xl text-ink")}><HeadingText value={data.heading} /></Title>
        </div>
        {s(data.score) ? (
          <div className="on-ink flex w-full shrink-0 items-center gap-6 rounded-[20px] bg-ink p-6 sm:gap-8 sm:p-7 lg:w-auto">
            <div>
              <p className="text-[40px] font-semibold leading-none text-paper">{s(data.score)}</p>
              <p className="mt-2 text-sm font-semibold tracking-[0.1em] text-gold-400">★★★★★</p>
              {s(data.count) ? <p className="mt-1 whitespace-nowrap text-[13px] font-medium text-navy-200">{s(data.count)}</p> : null}
            </div>
            {bars.length ? (
              <div className="min-w-0 flex-1 space-y-2.5 sm:w-[220px] sm:flex-none">
                {bars.map((bar, index) => (
                  <div key={index} className="flex items-center gap-2.5">
                    <span className="w-6 text-xs font-semibold text-navy-200">{s(bar.stars)}★</span>
                    <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/10">
                      <span className="block h-full rounded-full bg-gold-400" style={{ width: `${Math.min(100, Math.max(Number(s(bar.share)) || 0, 1))}%` }} />
                    </span>
                    <span className="w-9 text-right text-xs font-medium text-navy-200">{s(bar.count)}</span>
                  </div>
                ))}
              </div>
            ) : null}
          </div>
        ) : null}
      </div>

      <div className="mt-10 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
        {columns.map((column, columnIndex) => (
          <div key={columnIndex} className="flex flex-col gap-6">
            {column.map((testimonial, index) => {
              const image = (columnIndex === 0 && index === 0) || (columnIndex === 2 && index === 1) ? photoFor(testimonial.tour) : null;
              return (
                <article key={`${testimonial.name}-${index}`} className="flex flex-col rounded-[20px] border border-sand-300 bg-paper p-6 lg:flex-1">
                  {image ? (
                    <div className="relative mb-5 aspect-[320/200] overflow-hidden rounded-[20px] bg-ink">
                      <Image src={imageUrl(image, 700)} alt={testimonial.tour} fill sizes="(max-width: 768px) 100vw, 33vw" className="object-cover" />
                    </div>
                  ) : null}
                  <span className="text-sm font-semibold tracking-[0.1em] text-gold-400">{"★".repeat(testimonial.rating)}</span>
                  <blockquote className="mt-3 text-[16px] leading-[1.55] text-ink">
                    “<RichFieldText editor={testimonial.richFields?.quote} fallback={testimonial.quote} />”
                  </blockquote>
                  <ReviewMedia review={testimonial} />
                  <div className="flex-1" aria-hidden="true" />
                  <div className="route-line my-5" />
                  <div className="flex items-center gap-3.5">
                    <ReviewAvatar review={testimonial} colour={wallColours[(columnIndex + index) % wallColours.length]} />
                    <span>
                      <span className="block text-[15px] font-semibold text-ink">{testimonial.name}</span>
                      <span className="mt-0.5 block text-[13px] font-medium leading-5 text-stone-500">{commaJoin([testimonial.tour, testimonial.city])}</span>
                    </span>
                  </div>
                </article>
              );
            })}
          </div>
        ))}
      </div>
    </section>
  );
}

function FaqBlock({ data }: { data: Data }) {
  const dark = data.tone === "ink";
  const image = s(data.image);
  const questions = (
      <div className="grid max-w-3xl gap-2">
        <Heading data={data} dark={dark} />
        <div>
          {list(data.items).map((faq, index) => (
            <details key={index} open={index === 0} className={cn("group border-t py-6 last:border-b", dark ? "border-white/15" : "border-sand-300")}>
              <summary className="flex cursor-pointer list-none items-center justify-between gap-6 [&::-webkit-details-marker]:hidden">
                <span className={cn("type-title", dark ? "text-paper" : "text-ink")}>{s(faq.question)}</span>
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-sand-200 text-ink transition group-open:bg-ink group-open:text-gold-400">
                  <Plus className="h-4 w-4 group-open:hidden" />
                  <Minus className="hidden h-4 w-4 group-open:block" />
                </span>
              </summary>
              {rich(faq.answer) ? (
                <div className={cn("type-small mt-4 max-w-2xl page-rich-text", dark ? "text-navy-200" : "text-stone-600")}>
                  <PageContentBlocks blocks={[{ type: "text", editor: rich(faq.answer)! }]} />
                </div>
              ) : null}
            </details>
          ))}
        </div>
      </div>
  );
  return (
    <Section tone={data.tone}>
      {image ? (
        <div className="grid gap-10 lg:grid-cols-[1fr_400px] lg:items-start lg:gap-16">
          {questions}
          <div className="relative hidden aspect-[4/5] overflow-hidden rounded-[20px] bg-ink lg:sticky lg:top-24 lg:block">
            <Image src={imageUrl(image, 900)} alt="" fill sizes="400px" className="object-cover" />
          </div>
        </div>
      ) : questions}
    </Section>
  );
}

const channelStyle = {
  phone: { icon: Phone, bg: "bg-ink" },
  whatsapp: { icon: MessageCircle, bg: "bg-whatsapp" },
  email: { icon: Mail, bg: "bg-blue-500" },
  other: { icon: Link2, bg: "bg-navy-700" },
};

function ContactCardsBlock({ data }: { data: Data }) {
  const items = list(data.items);
  return (
    <section className="container-page py-12">
      <div className={cn("grid gap-5", items.length >= 4 ? "md:grid-cols-2 lg:grid-cols-4" : "md:grid-cols-3")}>
        {items.map((item, index) => {
          const style = channelStyle[s(item.kind) as keyof typeof channelStyle] ?? channelStyle.other;
          const custom = s(item.kind) === "other";
          const button = link(item.link);
          const content = (
            <>
              <span className={`grid h-[52px] w-[52px] place-items-center rounded-[14px] text-paper ${style.bg}`}>{custom ? <BlockIcon name={item.icon} className="h-6 w-6" /> : <style.icon className="h-6 w-6" />}</span>
              <p className="type-small mt-4 text-stone-500">{s(item.label)}</p>
              <p className="type-title mt-1 text-ink">{s(item.value)}</p>
              {button ? <p className="mt-4 text-sm font-semibold text-blue-700 group-hover:text-blue-800">{button.label} →</p> : null}
            </>
          );
          const className = "group rounded-[20px] border border-sand-300 bg-paper p-6 transition hover:border-navy-300";
          return button ? <A key={index} href={button.href} className={className}>{content}</A> : <div key={index} className={className}>{content}</div>;
        })}
      </div>
    </section>
  );
}

function FormBlock({ data, ctx }: { data: Data; ctx: Ctx }) {
  const dark = data.tone === "ink";
  return (
    <Section tone={data.tone}>
      <div className="grid gap-8 xl:grid-cols-[1fr_520px] xl:items-start xl:gap-16">
        <div>
          <Heading data={data} dark={dark} />
          <IconList items={list(data.points)} dark={dark} />
        </div>
        <div id="form" className="scroll-mt-24"><EmbeddedForm name={data.form} ctx={ctx} dark={dark} /></div>
      </div>
    </Section>
  );
}

function OfficeBlock({ data }: { data: Data }) {
  const button = link(data.link);
  return (
    <section className="container-page py-12">
      <div className="grid gap-6 md:grid-cols-[1fr_420px]">
        <div className="relative min-h-[240px] overflow-hidden rounded-[20px] bg-navy-100">
          <Contours color="rgba(25,103,133,0.28)" count={8} cx={0.5} cy={0.5} seed={2.4} />
          {s(data.pin) ? (
            <span className="absolute left-1/2 top-1/2 flex -translate-x-1/2 -translate-y-1/2 items-center gap-2.5 rounded-full bg-ink py-2.5 pl-2.5 pr-4 text-[13px] font-semibold text-paper shadow-lg">
              <span className="grid h-7 w-7 place-items-center rounded-full bg-gold-400 text-ink"><MapPin className="h-3.5 w-3.5" /></span>
              {s(data.pin)}
            </span>
          ) : null}
        </div>
        <div className="flex flex-col justify-center rounded-[20px] bg-ink p-7 text-paper">
          <p className="type-h4 text-paper">{s(data.title)}</p>
          <p className="type-small mt-2 whitespace-pre-line text-navy-200">{s(data.address)}</p>
          {button ? <A href={button.href} className="mt-5 inline-flex min-h-8 items-center text-sm font-semibold text-gold-400 hover:text-gold-300">{button.label}</A> : null}
        </div>
      </div>
    </section>
  );
}

function CtaBlock({ data }: { data: Data }) {
  const primary = link(data.primary);
  const secondary = link(data.secondary);
  return (
    <div className="pt-10 md:pt-14">
      <CtaBand heading={<HeadingText value={data.heading} />} description={s(data.description)}
        image={s(data.image) || null} imageAlt={richPlainText(data.heading)}
        primary={primary} secondary={secondary} />
    </div>
  );
}

const views: Record<string, (props: { data: Data; ctx: Ctx }) => ReactNode> = {
  hero: HeroBlock,
  stats: StatsBlock,
  destinations: DestinationsBlock,
  tours: ToursBlock,
  experiences: ExperiencesBlock,
  features: FeaturesBlock,
  steps: StepsBlock,
  story: StoryBlock,
  timeline: TimelineBlock,
  photos: PhotosBlock,
  slider: SliderBlock,
  richText: RichTextBlock,
  testimonials: TestimonialsBlock,
  reviews: ReviewsBlock,
  faq: FaqBlock,
  contactCards: ContactCardsBlock,
  form: FormBlock,
  office: OfficeBlock,
  cta: CtaBlock,
};

/** Backgrounds are fixed per block so pages stay on-brand without style settings. */
function toneFor(block: PageBlock) {
  if (block.type === "features") return block.data.testimonials ? "ink" : "paper";
  return ({ tours: "sand", timeline: "sand", testimonials: "sand", faq: "sand", steps: "ink", form: "ink" } as Record<string, string>)[block.type] ?? "paper";
}

/**
 * Background at a block's top and bottom edge. The CTA band starts on paper
 * (its own gap above) but ends on its dark band.
 */
function edges(block: PageBlock) {
  // A full-bleed slider never shares a gap with its neighbour.
  if (block.type === "slider") return { top: "band", bottom: "slider" };
  return block.type === "cta" ? { top: "paper", bottom: "band" } : { top: toneFor(block), bottom: toneFor(block) };
}

export function PageBlocks({ blocks, catalog, title }: { blocks: PageBlock[]; catalog: BlockCatalog; title: string }) {
  const firstHero = blocks[0]?.type === "slider" || blocks[0]?.type === "hero" || blocks[0]?.type === "reviews";
  const known = blocks.filter((block) => views[block.type]);
  return known.map((block, index) => {
    const View = views[block.type];
    // Two blocks on the same background share one gap: the lower one drops its top padding.
    const join = index > 0 && edges(known[index - 1]).bottom === edges(block).top;
    const joinBelow = index < known.length - 1 && edges(block).bottom === edges(known[index + 1]).top;
    return View ? (
      <div key={block.id} data-block={block.type} data-block-id={block.id} data-join={join || undefined} data-join-below={joinBelow || undefined} className="page-block">
        <View data={{ ...block.data, tone: toneFor(block) }} ctx={{ catalog, first: firstHero && index === 0, pageTitle: title, index }} />
      </div>
    ) : null;
  });
}
