"use client";

import { AdminSelect } from "./admin-select";
import { AdminHighlightsField } from "./admin-highlights-field";
import { AdminRichField } from "./admin-rich-fields";
import { AdminCheckbox } from "./admin-checkbox";
import { AdminAuthoringForm } from "./admin-authoring-form";
import { AdminContentEditor } from "./admin-content-editor";
import { DestinationPicker, type DestinationOption } from "./admin-destination-picker";
import { AdminPageUrl } from "./admin-page-url";
import { CoverPhotoField, MobileCoverPhotoField, OptionalPhotoField } from "./admin-photo-upload";
import { AdminTourTiers } from "./admin-tour-tiers";
import { DEFAULT_PRIVATE_LEAD_DAYS, type TourType } from "@/lib/tour-tiers";
import { useId, useRef, useState, type RefObject } from "react";
import Link from "next/link";
import { GripVertical, Plus, Trash2 } from "lucide-react";
import { DndContext, KeyboardSensor, PointerSensor, closestCenter, useSensor, useSensors } from "@dnd-kit/core";
import { SortableContext, arrayMove, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { autosaveTourAction, saveTourAction } from "@/app/admin/actions";
import { TourSection, TourSectionLayout } from "./admin-tour-sections";
import { AdminTourFaqs } from "./admin-tour-faqs";
import type { Faq } from "@/lib/faqs";
import type { AdminTour } from "@/lib/types";
import type { TourCity } from "@/lib/tour-cities";
import { defaultTourCities } from "@/lib/tour-cities";
import { AdminTourAddons } from "./admin-tour-addons";
import { AdminTourPayments } from "./admin-tour-payments";
import type { LibraryHotel } from "@/lib/tour-hotels";
import { AdminTourGallery } from "./admin-tour-gallery";
import { AdminTourExperiences, type ExperienceOption } from "./admin-tour-experiences";

type CityDraft = TourCity & { id: number };

function SortableCityRow({ city, index, focusIdRef, onChange, onRemove }: {
  city: CityDraft;
  index: number;
  focusIdRef: RefObject<number | null>;
  onChange: (name: string) => void;
  onRemove: () => void;
}) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } =
    useSortable({ id: city.id });

  return (
    <li ref={setNodeRef} className="admin-highlight-row" data-dragging={isDragging || undefined}
      style={{ transform: CSS.Translate.toString(transform), transition }}>
      <button type="button" ref={setActivatorNodeRef} className="admin-icon-button admin-drag-handle"
        {...attributes} {...listeners} title="Drag to reorder"
        aria-label={`Drag departure city ${index + 1} to reorder`}><GripVertical size={15} aria-hidden /></button>
      <label className="admin-highlight-input">
        <span className="sr-only">Departure city {index + 1}</span>
        <input value={city.name} maxLength={120} className="field"
          ref={(input) => {
            if (input && focusIdRef.current === city.id) {
              focusIdRef.current = null;
              input.focus();
            }
          }}
          onChange={(event) => onChange(event.target.value)} />
      </label>
      <div className="admin-highlight-actions">
        <button type="button" className="admin-icon-button admin-button-danger" title="Remove city"
          aria-label={`Remove departure city ${index + 1}`} onClick={onRemove}><Trash2 size={15} aria-hidden /></button>
      </div>
    </li>
  );
}

function DepartureCitiesEditor({ initial }: { initial: TourCity[] }) {
  const dndId = useId();
  const start = initial.length ? initial : defaultTourCities;
  const [cities, setCities] = useState<CityDraft[]>(() =>
    start.map((city, id) => ({ id, name: city.name })),
  );
  const nextId = useRef(start.length);
  const focusIdRef = useRef<number | null>(null);
  const add = useRef<HTMLButtonElement>(null);
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  return (
    <div className="admin-rich-list admin-highlights-field">
      <input
        type="hidden"
        name="departureCities"
        value={JSON.stringify(cities.map(({ name }) => ({ name })))}
      />
      <div className="admin-rich-list-heading">
        <span className="field-label">Departure cities</span>
        <button ref={add} type="button" className="btn-outline" disabled={cities.length >= 12}
          onClick={() => {
            const id = nextId.current++;
            focusIdRef.current = id;
            setCities((current) => (current.length >= 12 ? current : [...current, { id, name: "" }]));
          }}><Plus size={15} aria-hidden /> Add city</button>
      </div>
      {cities.length ? (
        <DndContext id={dndId} sensors={sensors} collisionDetection={closestCenter}
          onDragEnd={({ active, over }) => {
            if (!over || active.id === over.id) return;
            setCities((current) => arrayMove(
              current,
              current.findIndex((city) => city.id === active.id),
              current.findIndex((city) => city.id === over.id),
            ));
          }}>
          <SortableContext items={cities.map((city) => city.id)} strategy={verticalListSortingStrategy}>
            <ol className="admin-highlight-list">
              {cities.map((city, index) => (
                <SortableCityRow key={city.id} city={city} index={index} focusIdRef={focusIdRef}
                  onChange={(name) => setCities((current) => current.map((entry) =>
                    entry.id === city.id ? { ...entry, name } : entry))}
                  onRemove={() => {
                    setCities((current) => current.filter((entry) => entry.id !== city.id));
                    add.current?.focus();
                  }} />
              ))}
            </ol>
          </SortableContext>
        </DndContext>
      ) : <p className="admin-editor-help">No departure cities yet.</p>}
    </div>
  );
}

export function AdminTourForm({
  tour,
  experienceOptions,
  destinationOptions,
  hotelLibrary = [],
  standardFaqs,
  testimonialOptions,
}: {
  standardFaqs: Faq[];
  testimonialOptions: { id: string; label: string }[];
  hotelLibrary?: LibraryHotel[];
  tour?: AdminTour;
  experienceOptions: ExperienceOption[];
  destinationOptions: DestinationOption[];
}) {
  const [pageTitle, setPageTitle] = useState(tour?.title ?? "");
  const [tourType, setTourType] = useState<TourType>(tour?.tourType ?? "group");
  const isPrivate = tourType === "private";
  const [hideTestimonial, setHideTestimonial] = useState(Boolean(tour?.hideTestimonial));
  const status = tour?.status ?? "draft";
  return (
    <AdminAuthoringForm action={saveTourAction} autosave={autosaveTourAction}
      onAutosaved={(id) => {
        if (!tour) window.history.replaceState(null, "", `/admin/tours/${id}/edit`);
      }}
      submitLabel={status === "draft" ? "Publish" : "Save changes"}
      draftLabel={status === "published" ? "Save as draft" : status === "draft" ? "Save draft" : undefined}
      cancel={
      <Link href="/admin/tours" className="btn-outline">Cancel</Link>
    }>
      <input type="hidden" name="id" defaultValue={tour?._id ?? ""} />

      <TourSectionLayout isPrivate={isPrivate}>
      <TourSection id="details" title="Package details">
        <div className="admin-details-layout">
          <div className="grid min-w-0 gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label htmlFor="title" className="field-label">
                Title
              </label>
              <input
                id="title"
                name="title"
                required
                value={pageTitle}
                maxLength={190}
                onChange={(event) => setPageTitle(event.target.value)}
                className="field"
              />
            </div>

            <fieldset className="sm:col-span-2">
              <legend className="field-label">Package type</legend>
              <input type="hidden" name="tourType" value={tourType} />
              <div className="grid gap-2 sm:grid-cols-2">
                {([
                  ["group", "Group tour", "Fixed departure dates with limited seats."],
                  ["private", "Private tour", "Any day, in Standard, Deluxe and Premium categories."],
                ] as const).map(([value, label, hint]) => (
                  <label key={value} className={`flex cursor-pointer items-start gap-3 rounded-2xl border p-3.5 transition ${tourType === value ? "border-(--studio-text) bg-sand-50" : "border-stone-200 hover:border-stone-300"}`}>
                    <input type="radio" name="tourTypeChoice" value={value} checked={tourType === value}
                      onChange={() => {
                        setTourType(value);
                        const cutoff = document.getElementById("bookingCutoffDays");
                        if (cutoff instanceof HTMLInputElement && value === "private" && cutoff.value === "0") cutoff.value = String(DEFAULT_PRIVATE_LEAD_DAYS);
                      }}
                      className="mt-1 h-4 w-4 accent-(--studio-pine)" />
                    <span>
                      <span className="block text-sm font-medium text-(--studio-text)">{label}</span>
                      <span className="block text-[13px] text-stone-600">{hint}</span>
                    </span>
                  </label>
                ))}
              </div>
            </fieldset>

            <div className="sm:col-span-2">
              <AdminPageUrl prefix="/tours/" title={pageTitle} savedSlug={tour?.slug} />
            </div>

            <DestinationPicker options={destinationOptions} initial={tour && {
              slug: tour.destinationSlug, name: tour.destinationName, region: tour.region,
            }} />

            <div>
              <label htmlFor="badge" className="field-label">
                Badge
              </label>
              <input
                id="badge"
                name="badge"
                defaultValue={tour?.badge ?? ""}
                placeholder="Best Seller"
                className="field"
              />
            </div>

            <div className="sm:col-span-2">
              <AdminRichField name="summary" label="Short summary"
                initial={tour?.summary} editor={tour?.richFields?.summary} />
            </div>
          </div>
          <div className="min-w-0">
            <CoverPhotoField initialValue={tour?.image} />
            <MobileCoverPhotoField initialValue={tour?.mobileImage} />
          </div>
        </div>

      </TourSection>

      <TourSection id="facts" title="Trip facts">
        <div className="admin-detail-groups">
          <div className="admin-detail-group">
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <label htmlFor="nights" className="field-label">Nights</label>
                <input id="nights" name="nights" type="number" min="0"
                  defaultValue={tour?.nights ?? 5} className="field" />
              </div>
              <div>
                <label htmlFor="days" className="field-label">Days</label>
                <input id="days" name="days" type="number" min="1"
                  defaultValue={tour?.days ?? 6} className="field" />
              </div>
              <div>
                <label htmlFor="groupSize" className="field-label">{isPrivate ? "Ideal for" : "Group size"}</label>
                <input id="groupSize" name="groupSize" defaultValue={tour?.groupSize ?? ""}
                  placeholder={isPrivate ? "2–6 guests" : "16–26 guests"} className="field" />
              </div>
              <div>
                <label htmlFor="bookingCutoffDays" className="field-label">{isPrivate ? "Book at least (days ahead)" : "Close bookings (days before)"}</label>
                <input id="bookingCutoffDays" name="bookingCutoffDays" type="number" min="0" max="365"
                  defaultValue={tour?.bookingCutoffDays ?? 0} className="field" />
              </div>
            </div>
          </div>

          <div className="admin-detail-group">
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <label htmlFor="rating" className="field-label">Rating (out of 5)</label>
                <input id="rating" name="rating" type="number" min="0" max="5" step="0.1"
                  defaultValue={tour?.rating ?? 4.8} className="field" />
              </div>
              <div>
                <label htmlFor="reviews" className="field-label">Number of reviews</label>
                <input id="reviews" name="reviews" type="number" min="0"
                  defaultValue={tour?.reviews ?? 0} className="field" />
              </div>
              <label className="block">
                <span className="field-label">Featured card width</span>
                <AdminSelect name="featuredWidth" defaultValue={tour?.featuredWidth ?? "normal"}>
                  <option value="normal">Normal</option>
                  <option value="two">2 columns</option>
                  <option value="full">Full row</option>
                </AdminSelect>
              </label>
              <div className="lg:pt-7">
                <AdminCheckbox name="featured" defaultChecked={Boolean(tour?.featured)}
                  label="Featured package" />
              </div>
            </div>
          </div>
        </div>
      </TourSection>

      <TourSection id="banner" title="Banner photos">
        <AdminTourGallery initial={tour?.gallery} />
      </TourSection>

      <TourSection id="content" title="Page content">
        <AdminContentEditor initialBlocks={tour?.contentBlocks} />
      </TourSection>

      <TourSection id="highlights" title="Highlights">
        <AdminHighlightsField initial={tour?.highlights} />
      </TourSection>

      <TourSection id="faqs" title="Good to know">
        <AdminTourFaqs initial={tour?.faqs} standard={standardFaqs} type={tourType} hidden={tour?.hideFaqs} />
      </TourSection>

      <TourSection id="testimonial" title="Testimonial">
        <p className="admin-editor-help">The review quoted on this package page. Add or edit reviews under Testimonials.</p>
        <div className="mt-3">
          <AdminCheckbox name="hideTestimonial" checked={hideTestimonial} onCheckedChange={setHideTestimonial}
            label="Hide this section on the package page" />
        </div>
        {/* Stays in the form while hidden, so saving keeps the chosen review. */}
        <label className="mt-3 block max-w-xl" hidden={hideTestimonial}>
          <span className="field-label">Testimonial to show</span>
          <AdminSelect name="testimonialId" defaultValue={String(tour?.testimonialId ?? "")}>
            <option value="">Automatic: one written for this package, if any</option>
            {testimonialOptions.map(({ id, label }) => <option key={id} value={id}>{label}</option>)}
          </AdminSelect>
        </label>
      </TourSection>

      <AdminTourTiers
        isPrivate={isPrivate}
        tiers={tour?.tiers}
        nights={tour?.nights ?? 5}
        library={hotelLibrary}
        destinationName={tour?.destinationName ?? ""}
        standard={{
          price: tour?.price,
          childPrice: tour?.childPrice,
          oldPrice: tour?.oldPrice,
          inclusions: tour?.inclusions ?? [],
          exclusions: tour?.exclusions ?? [],
          itinerary: tour?.itinerary ?? [],
          hotels: tour?.hotels ?? [],
        }}
      />

      <TourSection id="addons" title="Add-ons">
        <AdminTourAddons initial={tour?.addons} />
      </TourSection>

      <TourSection id="payments" title="Payment options">
        <AdminTourPayments initial={tour?.paymentPlans} />
      </TourSection>

      <TourSection id="cities" title="Departure cities">
        <DepartureCitiesEditor
          initial={tour?.departureCities ?? defaultTourCities}
        />
      </TourSection>

      <TourSection id="experiences" title="Experiences">
        <AdminTourExperiences options={experienceOptions} selected={tour?.experiences} />
      </TourSection>

      <TourSection id="pdf" title="Itinerary PDF">
        <div className="grid gap-5 md:grid-cols-2">
          <OptionalPhotoField name="pdfCover" label="Cover page" initialValue={tour?.pdfCover}
            hint="Fills the whole first page (A4 portrait). Use a tall photo or a finished cover design, 1240 × 1754 px or larger." />
          <OptionalPhotoField name="pdfBackImage" label="Last page photo" initialValue={tour?.pdfBackImage}
            hint="Shown on the closing page, behind the contact details." />
        </div>
      </TourSection>
      </TourSectionLayout>

    </AdminAuthoringForm>
  );
}
