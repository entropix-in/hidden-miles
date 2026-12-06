import Image from "next/image";
import Link from "next/link";
import { Fragment, type ReactNode } from "react";
import { Mail, MapPin, MessageCircle, Minus, Phone, Plus, Link2 } from "lucide-react";
import type { SerializedEditorState } from "lexical";
import { BlockIcon } from "./block-icon";
import { ContactForm } from "./contact-form";
import { Contours } from "./contours";
import { CorporateProposalForm } from "./corporate-proposal-form";
import { CtaBand } from "./cta-band";
import { DestinationCard } from "./destination-card";
import { EnquiryForm } from "./enquiry-form";
import { FeatureTile } from "./feature-tile";
import { NewsletterForm } from "./newsletter-form";
import { PageContentBlocks, RichFieldText } from "./page-content-blocks";
import { PersonalisedPlanner } from "./personalised-planner";
import { Stamp } from "./stamp";
import { TestimonialCarousel } from "./testimonial-carousel";
import { TourCard } from "./tour-card";
import type { Destination } from "@/data/destinations";
import type { Experience } from "@/data/experiences";
import type { Testimonial } from "@/data/site";
import type { Tour } from "@/data/tours";
import type { ContentBlock } from "@/lib/content-blocks";
import { ACCENT_FORMAT, richPlainText, type LinkValue, type PageBlock } from "@/lib/page-blocks";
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
          <p className={cn("type-body mt-2.5 max-w-xl", dark ? "text-navy-200" : "text-navy-700")}>{s(data.description)}</p>
        ) : null}
      </div>
      {action}
    </div>
  );
}

/* ---------------------------------------------------------------- blocks */

function HeroBlock({ data, ctx }: { data: Data; ctx: Ctx }) {
  const layout = s(data.layout) || "split";
  const Title = ctx.first ? "h1" : "h2";
  const buttons = list(data.buttons).map((item) => link(item.link)).filter((item): item is LinkValue => Boolean(item));
  const main = photo(data.image, ctx.catalog, ctx.index);
  const description = rich(data.description);

  const text = (
    <div className={layout === "text" ? "max-w-3xl" : "max-w-[600px]"}>
      <Title className={cn("type-h1", "text-ink")}>
        <HeadingText value={data.heading} />
      </Title>
      {description ? (
        <div className="type-lead mt-5 max-w-[480px] text-navy-700"><RichFieldText editor={description} fallback="" /></div>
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
    </div>
  );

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

function StatsBlock({ data }: { data: Data }) {
  const dark = data.tone === "ink";
  return (
    <Section tone={data.tone} inner="py-10 md:py-12">
      <div className="grid grid-cols-2 gap-x-6 gap-y-8 md:grid-cols-4 md:gap-x-0">
        {list(data.items).map((stat, index) => (
          <div key={index} className={cn("md:pr-8", index > 0 && (dark ? "md:border-l md:border-white/15 md:pl-8" : "md:border-l md:border-sand-300 md:pl-8"))}>
            <p className={cn("type-h2", dark ? "text-paper" : "text-ink")}>{s(stat.value)}</p>
            <p className={cn("type-small mt-2", dark ? "text-navy-200" : "text-navy-500")}>{s(stat.label)}</p>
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
      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
        {items.map((tour) => <TourCard key={tour.slug} tour={tour} />)}
      </div>
    </Section>
  );
}

function ExperiencesBlock({ data, ctx }: { data: Data; ctx: Ctx }) {
  const items = pick(ctx.catalog.experiences, data.items, 4);
  const dark = data.tone === "ink";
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
              <p className={cn("type-small mt-1", dark ? "text-navy-200" : "text-navy-500")}>{count} {count === 1 ? "trip" : "trips"}</p>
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
            <span className={cn("type-small mt-1 block", dark ? "text-navy-200" : "text-navy-700")}>{s(point.description)}</span>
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
              <span className={cn("type-small mt-1 block", dark ? "text-navy-200" : "text-navy-700")}>{s(step.description)}</span>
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
                  <p className={cn("type-small mt-1", dark ? "text-navy-200" : "text-navy-500")}>{s(stat.label)}</p>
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
              <p className={cn("type-small mt-2", dark ? "text-navy-200" : "text-navy-700")}>{s(item.text)}</p>
            </div>
          );
        })}
      </div>
    </Section>
  );
}

function PhotosBlock({ data, ctx }: { data: Data; ctx: Ctx }) {
  const items = list(data.items).slice(0, 3);
  return (
    <section className="container-page pb-10">
      <div className={cn("relative grid gap-4 md:items-end", items.length === 3 ? "md:grid-cols-3" : items.length === 2 ? "md:grid-cols-2" : "")}>
        {items.map((item, index) => (
          <div key={index} className="relative aspect-[420/440] overflow-hidden rounded-[20px] bg-ink">
            <Image src={imageUrl(photo(item.image, ctx.catalog, index + 3), 1000)} alt={s(item.alt)} fill
              sizes="(max-width: 768px) 100vw, 33vw" className="object-cover" />
          </div>
        ))}
        {data.stamp ? <span className="absolute bottom-6 left-1/2 hidden -translate-x-1/2 md:block lg:left-[62%]"><Stamp size={150} /></span> : null}
      </div>
    </section>
  );
}

function RichTextBlock({ data }: { data: Data }) {
  const blocks = list<ContentBlock>(data.content);
  if (!blocks.length) return null;
  return (
    <Section tone={data.tone} inner="py-10 md:py-14">
      <div className={cn("mx-auto max-w-3xl", data.tone === "ink" && "text-paper")}>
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
                <span className="mt-0.5 block text-[13px] font-medium leading-5 text-navy-500">{testimonial.tour} · {testimonial.city}</span>
              </span>
            </div>
          </article>
        ))}
      </div>
    </Section>
  );
}

function FaqBlock({ data }: { data: Data }) {
  const dark = data.tone === "ink";
  return (
    <Section tone={data.tone}>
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
                <div className={cn("type-small mt-4 max-w-2xl page-rich-text", dark ? "text-navy-200" : "text-navy-700")}>
                  <PageContentBlocks blocks={[{ type: "text", editor: rich(faq.answer)! }]} />
                </div>
              ) : null}
            </details>
          ))}
        </div>
      </div>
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
    <section className="container-page pb-12">
      <div className={cn("grid gap-5", items.length >= 4 ? "md:grid-cols-2 lg:grid-cols-4" : "md:grid-cols-3")}>
        {items.map((item, index) => {
          const style = channelStyle[s(item.kind) as keyof typeof channelStyle] ?? channelStyle.other;
          const custom = s(item.kind) === "other";
          const button = link(item.link);
          const content = (
            <>
              <span className={`grid h-[52px] w-[52px] place-items-center rounded-[14px] text-paper ${style.bg}`}>{custom ? <BlockIcon name={item.icon} className="h-6 w-6" /> : <style.icon className="h-6 w-6" />}</span>
              <p className="type-small mt-4 text-navy-500">{s(item.label)}</p>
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
  const form = {
    enquiry: <EnquiryForm destinations={ctx.catalog.destinations} />,
    contact: <ContactForm />,
    corporate: <CorporateProposalForm />,
    planner: <PersonalisedPlanner />,
    newsletter: <div className={cn("rounded-[20px] p-6", dark ? "bg-white/[0.04]" : "border border-sand-300 bg-paper")}><NewsletterForm /></div>,
  }[s(data.form)] ?? <ContactForm />;
  return (
    <Section tone={data.tone}>
      <div className="grid gap-8 xl:grid-cols-[1fr_520px] xl:items-start xl:gap-16">
        <div>
          <Heading data={data} dark={dark} />
          <IconList items={list(data.points)} dark={dark} />
        </div>
        {form}
      </div>
    </Section>
  );
}

function OfficeBlock({ data }: { data: Data }) {
  const button = link(data.link);
  return (
    <section className="container-page pb-12">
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
  richText: RichTextBlock,
  testimonials: TestimonialsBlock,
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

export function PageBlocks({ blocks, catalog, title }: { blocks: PageBlock[]; catalog: BlockCatalog; title: string }) {
  const firstHero = blocks[0]?.type === "hero";
  return blocks.map((block, index) => {
    const View = views[block.type];
    return View ? (
      <div key={block.id} data-block={block.type} data-block-id={block.id}>
        <View data={{ ...block.data, tone: toneFor(block) }} ctx={{ catalog, first: firstHero && index === 0, pageTitle: title, index }} />
      </div>
    ) : null;
  });
}
