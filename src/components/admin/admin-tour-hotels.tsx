"use client";

import { useEffect, useState, useTransition } from "react";
import { Popover } from "@base-ui/react/popover";
import Image from "next/image";
import { BedDouble, BookmarkPlus, ChevronDown, ExternalLink, Library, Plus, Search, Star, Trash2, Unlink, X } from "lucide-react";
import { createLibraryHotelAction } from "@/app/admin/hotel-actions";
import { AdminCheckbox } from "./admin-checkbox";
import { AdminSelect } from "./admin-select";
import { AdminPhotoUpload } from "./admin-photo-upload";
import { MAX_HOTEL_PHOTOS, MAX_HOTELS, newHotelId, nightsLabel, withLibraryFields, type LibraryHotel, type TourHotel } from "@/lib/tour-hotels";

const TONES = 6;

/** Follows the package's "Nights" field so the night picker always matches the trip length. */
function useNightCount(initial: number) {
  const [count, setCount] = useState(initial);
  useEffect(() => {
    const field = document.getElementById("nights");
    if (!(field instanceof HTMLInputElement)) return;
    const read = () => setCount(Math.min(60, Math.max(0, Math.floor(Number(field.value) || 0))));
    read();
    field.addEventListener("input", read);
    return () => field.removeEventListener("input", read);
  }, []);
  return count;
}

/**
 * Hotels for a package. Each hotel is tagged with the nights the group sleeps there, so a
 * multi-stop trip can change hotel along the way. The stay plan strip shows every night at a
 * glance, including nights that still need a hotel.
 */
export function AdminTourHotels({ initial = [], initialNights, library: initialLibrary = [], prefix = "", title = "Hotels & stays" }: {
  initial?: TourHotel[]; initialNights: number; library?: LibraryHotel[];
  /** Field-name prefix, for a private tour's Deluxe and Premium hotels. */
  prefix?: string; title?: string;
}) {
  const [hotels, setHotels] = useState<TourHotel[]>(initial);
  const [library, setLibrary] = useState(initialLibrary);
  const [saving, startSaving] = useTransition();
  const [saveError, setSaveError] = useState<{ id: string; message: string } | null>(null);
  // One hotel open at a time, like itinerary days. Start with the first one open.
  const [open, setOpen] = useState<string | null>(initial[0]?.id ?? null);
  const nightCount = useNightCount(initialNights);
  const nights = Array.from({ length: nightCount }, (_, index) => index + 1);
  const toneOf = (id: string) => hotels.findIndex((hotel) => hotel.id === id) % TONES;
  const ownerOf = (night: number) => hotels.find((hotel) => hotel.nights.includes(night));
  const unassigned = nights.filter((night) => !ownerOf(night));
  const beyondTrip = hotels.some((hotel) => hotel.nights.some((night) => night > nightCount));

  /** A library hotel's room types, plus the one already saved if the library no longer lists it. */
  function roomChoices(hotel: TourHotel) {
    const rooms = library.find((item) => item.id === hotel.libraryId)?.roomTypes ?? [];
    if (!rooms.length) return [];
    return hotel.roomType && !rooms.includes(hotel.roomType) ? [...rooms, hotel.roomType] : rooms;
  }

  function update<K extends keyof TourHotel>(id: string, field: K, value: TourHotel[K]) {
    setHotels((current) => current.map((hotel) => (hotel.id === id ? { ...hotel, [field]: value } : hotel)));
  }

  /** A night belongs to one hotel: picking it here moves it from wherever it was. */
  function toggleNight(id: string, night: number) {
    setHotels((current) => current.map((hotel) => {
      if (hotel.id === id) {
        const has = hotel.nights.includes(night);
        return { ...hotel, nights: has ? hotel.nights.filter((n) => n !== night) : [...hotel.nights, night].sort((a, b) => a - b) };
      }
      return hotel.nights.includes(night) ? { ...hotel, nights: hotel.nights.filter((n) => n !== night) } : hotel;
    }));
  }

  function add() {
    if (hotels.length >= MAX_HOTELS) return;
    // Start the new hotel on the nights nobody has claimed yet, which is what's usually wanted.
    const id = newHotelId();
    setOpen(id);
    requestAnimationFrame(() => document.getElementById(`hotel-name-${id}`)?.focus());
    setHotels((current) => [...current, {
      id, name: "", location: "", stars: 4, roomType: "", description: "",
      photos: [], nights: unassigned, orSimilar: true,
    }]);
  }

  /** Adds a library hotel on the nights nobody has claimed yet. */
  function addFromLibrary(item: LibraryHotel) {
    if (hotels.length >= MAX_HOTELS) return;
    const id = newHotelId();
    setOpen(id);
    setHotels((current) => [...current, withLibraryFields({
      id, name: "", location: "", stars: 0, roomType: item.roomTypes[0] ?? "", description: "", photos: [], nights: unassigned, orSimilar: true,
    }, item)]);
  }

  function saveToLibrary(hotel: TourHotel) {
    setSaveError(null);
    startSaving(async () => {
      const result = await createLibraryHotelAction(hotel);
      if ("error" in result) {
        setSaveError({ id: hotel.id, message: result.error });
        return;
      }
      setLibrary((current) => [...current, result].sort((a, b) => a.name.localeCompare(b.name)));
      setHotels((current) => current.map((item) => (item.id === hotel.id ? withLibraryFields(item, result) : item)));
    });
  }

  function unlink(id: string) {
    setHotels((current) => current.map((hotel) => {
      if (hotel.id !== id) return hotel;
      const own = { ...hotel };
      delete own.libraryId;
      return own;
    }));
  }

  return (
    <section className="admin-form-panel" data-field={`${prefix}hotels`}>
      <h2 className="text-base font-medium text-(--studio-text)">{title}</h2>
      <input type="hidden" name={`${prefix}hotels`} value={JSON.stringify(hotels.map((hotel) => ({
        ...hotel, nights: hotel.nights.filter((night) => night <= nightCount),
      })))} />

      {nightCount > 0 && (
        <div className="admin-stay-plan" aria-label="Stay plan">
          {nights.map((night) => {
            const owner = ownerOf(night);
            return (
              <div key={night} className="admin-stay-night" data-tone={owner ? toneOf(owner.id) : undefined}
                title={owner ? `Night ${night}: ${owner.name || "Unnamed hotel"}` : `Night ${night}: no hotel yet`}>
                <span>N{night}</span>
                <strong>{owner ? owner.name || "Unnamed" : "—"}</strong>
              </div>
            );
          })}
        </div>
      )}
      {!!hotels.length && !!unassigned.length && (
        <p className="admin-field-hint mt-2" data-tone="warn">
          {nightsLabel(unassigned)} {unassigned.length === 1 ? "has" : "have"} no hotel yet
          {unassigned.length === nightCount ? "" : " (fine for overnight trains, flights or camps you describe elsewhere)"}.
        </p>
      )}
      {beyondTrip && (
        <p className="admin-field-hint mt-2" data-tone="warn">
          Some nights are past the trip length ({nightCount} nights) and won&apos;t be saved.
        </p>
      )}

      {hotels.length ? (
        <ol className="mt-4 space-y-3">
          {hotels.map((hotel, index) => (
            <li key={hotel.id} className="admin-itinerary-day admin-hotel-card" data-tone={index % TONES}
              data-open={open === hotel.id || undefined}>
              <h3>
                <button type="button" className="admin-day-toggle" aria-expanded={open === hotel.id}
                  aria-controls={`hotel-panel-${hotel.id}`} onClick={() => setOpen(open === hotel.id ? null : hotel.id)}>
                  <span className="admin-day-number admin-hotel-nights">
                    {hotel.nights.length ? nightsLabel(hotel.nights) : "No nights"}
                  </span>
                  <span className="admin-day-title">
                    {hotel.name || <span className="text-(--studio-muted)">Unnamed hotel</span>}
                    {hotel.location && <span className="admin-hotel-location"> · {hotel.location}</span>}
                    {hotel.libraryId && <span className="admin-hotel-linked"><Library size={12} aria-hidden /> Library</span>}
                  </span>
                  <ChevronDown size={17} aria-hidden />
                </button>
              </h3>
              <div id={`hotel-panel-${hotel.id}`} hidden={open !== hotel.id} className="admin-hotel-body">
              {hotel.libraryId ? (
                <div className="admin-hotel-library-summary">
                  {hotel.photos[0] ? <Image src={hotel.photos[0]} alt="" width={96} height={68} unoptimized />
                    : <span className="admin-hotel-library-empty"><BedDouble size={18} aria-hidden /></span>}
                  <div className="min-w-0 flex-1">
                    <p className="font-medium text-(--studio-text)">{hotel.name}</p>
                    <p className="admin-editor-help">
                      {[hotel.stars ? `${hotel.stars}-star` : "Unrated", hotel.location, `${hotel.photos.length} photos`].filter(Boolean).join(" · ")}
                    </p>
                    {hotel.description && <p className="mt-1 line-clamp-2 text-sm text-stone-600">{hotel.description}</p>}
                    <p className="admin-editor-help mt-2">Name, photos and description come from the hotel library and stay in sync.</p>
                  </div>
                  <div className="flex shrink-0 flex-col items-stretch gap-2">
                    <a href={`/admin/hotels/${hotel.libraryId}`} target="_blank" rel="noreferrer" className="btn-outline">
                      <ExternalLink className="h-3.5 w-3.5" aria-hidden /> Edit in library
                    </a>
                    <button type="button" className="btn-outline" onClick={() => unlink(hotel.id)}
                      title="Keep a copy you can edit for this package only">
                      <Unlink className="h-3.5 w-3.5" aria-hidden /> Unlink
                    </button>
                  </div>
                </div>
              ) : null}
              <div className="grid gap-3 sm:grid-cols-[1.4fr_1fr_0.7fr] sm:items-end">
                {!hotel.libraryId && <>
                <div>
                  <label htmlFor={`hotel-name-${hotel.id}`} className="field-label">Hotel name</label>
                  <input id={`hotel-name-${hotel.id}`} value={hotel.name} maxLength={160}
                    placeholder="e.g. The Lalit Grand Palace" className="field h-10"
                    onChange={(event) => update(hotel.id, "name", event.target.value)} />
                </div>
                <div>
                  <label htmlFor={`hotel-location-${hotel.id}`} className="field-label">Location</label>
                  <input id={`hotel-location-${hotel.id}`} value={hotel.location} maxLength={120}
                    placeholder="Town or area" className="field h-10"
                    onChange={(event) => update(hotel.id, "location", event.target.value)} />
                </div>
                <label>
                  <span className="field-label">Category</span>
                  <AdminSelect value={String(hotel.stars)}
                    onValueChange={(value) => update(hotel.id, "stars", Number(value) || 0)}>
                    <option value="0">Unrated</option>
                    {[1, 2, 3, 4, 5].map((stars) => <option key={stars} value={String(stars)}>{stars}-star</option>)}
                  </AdminSelect>
                </label>
                </>}
                <div className={hotel.libraryId ? "mt-4" : undefined}>
                  {roomChoices(hotel).length ? (
                    <label>
                      <span className="field-label">Room type</span>
                      <AdminSelect value={hotel.roomType} onValueChange={(value) => update(hotel.id, "roomType", value)}>
                        <option value="">Not specified</option>
                        {roomChoices(hotel).map((room) => <option key={room} value={room}>{room}</option>)}
                      </AdminSelect>
                    </label>
                  ) : <>
                    <label htmlFor={`hotel-room-${hotel.id}`} className="field-label">Room type</label>
                    <input id={`hotel-room-${hotel.id}`} value={hotel.roomType} maxLength={120}
                      placeholder="e.g. Deluxe room" className="field h-10"
                      onChange={(event) => update(hotel.id, "roomType", event.target.value)} />
                  </>}
                </div>
                {!hotel.libraryId && <div className="sm:col-span-2">
                  <label htmlFor={`hotel-description-${hotel.id}`} className="field-label">Description</label>
                  <input id={`hotel-description-${hotel.id}`} value={hotel.description} maxLength={600}
                    placeholder="A line or two about the property and its setting" className="field h-10"
                    onChange={(event) => update(hotel.id, "description", event.target.value)} />
                </div>}
              </div>

              <fieldset className="mt-4">
                <legend className="field-label">
                  Nights here {hotel.nights.length ? <span className="admin-editor-help">· {nightsLabel(hotel.nights)}</span> : null}
                </legend>
                {nightCount ? (
                  <div className="admin-night-picker">
                    {nights.map((night) => {
                      const owner = ownerOf(night);
                      const mine = owner?.id === hotel.id;
                      return (
                        <button key={night} type="button" aria-pressed={mine}
                          data-taken={owner && !mine ? "" : undefined}
                          data-tone={owner && !mine ? toneOf(owner.id) : undefined}
                          title={owner && !mine ? `Move night ${night} from ${owner.name || "another hotel"}` : undefined}
                          onClick={() => toggleNight(hotel.id, night)}>
                          {night}
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  <p className="admin-editor-help">Set the number of nights above to assign them.</p>
                )}
              </fieldset>

              {!hotel.libraryId && <div className="mt-4">
                <AdminPhotoUpload label={`Photos (${hotel.photos.length}/${MAX_HOTEL_PHOTOS})`} multiple
                  disabled={hotel.photos.length >= MAX_HOTEL_PHOTOS}
                  onUpload={(urls) => setHotels((current) => current.map((item) => item.id === hotel.id
                    ? { ...item, photos: [...item.photos, ...urls].slice(0, MAX_HOTEL_PHOTOS) } : item))} />
                {!!hotel.photos.length && (
                  <ul className="admin-hotel-photos mt-3">
                    {hotel.photos.map((photo, photoIndex) => (
                      <li key={photo}>
                        <Image src={photo} alt="" width={120} height={84} unoptimized />
                        {photoIndex === 0 ? <span className="admin-hotel-cover">Cover</span> : (
                          <button type="button" className="admin-hotel-make-cover"
                            onClick={() => update(hotel.id, "photos", [photo, ...hotel.photos.filter((p) => p !== photo)])}>
                            <Star size={12} aria-hidden /> Cover
                          </button>
                        )}
                        <button type="button" className="admin-hotel-photo-remove" aria-label={`Remove photo ${photoIndex + 1}`}
                          onClick={() => update(hotel.id, "photos", hotel.photos.filter((p) => p !== photo))}>
                          <X size={14} aria-hidden />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>}

              {saveError?.id === hotel.id && <p className="admin-field-hint mt-3" data-tone="warn">{saveError.message}</p>}
              <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                <AdminCheckbox label={`Show "or similar"`} checked={hotel.orSimilar}
                  onCheckedChange={(checked) => update(hotel.id, "orSimilar", checked)} />
                <div className="flex items-center gap-2">
                {!hotel.libraryId && (
                  <button type="button" className="btn-outline" disabled={saving || !hotel.name.trim()}
                    title={hotel.name.trim() ? "Reuse this hotel in other packages" : "Name the hotel first"}
                    onClick={() => saveToLibrary(hotel)}>
                    <BookmarkPlus className="h-3.5 w-3.5" aria-hidden /> Save to library
                  </button>
                )}
                <button type="button" className="btn-outline admin-icon-button admin-button-danger"
                  aria-label={`Remove ${hotel.name || "hotel"}`}
                  onClick={() => setHotels((current) => current.filter((item) => item.id !== hotel.id))}>
                  <Trash2 className="h-4 w-4" />
                </button>
                </div>
              </div>
              </div>
            </li>
          ))}
        </ol>
      ) : (
        <p className="admin-editor-help mt-4 flex items-center gap-2"><BedDouble size={16} aria-hidden /> No hotels yet.</p>
      )}

      <div className="mt-3 flex flex-wrap justify-end gap-2">
        <LibraryPicker library={library} used={hotels.map((hotel) => hotel.libraryId)}
          disabled={hotels.length >= MAX_HOTELS} onPick={addFromLibrary} />
        <button type="button" onClick={add} disabled={hotels.length >= MAX_HOTELS} className="btn-outline">
          <Plus className="h-3.5 w-3.5" /> New hotel
        </button>
      </div>
    </section>
  );
}

/** "Add from library": a searchable list of saved hotels. */
function LibraryPicker({ library, used, disabled, onPick }: {
  library: LibraryHotel[]; used: (number | undefined)[]; disabled: boolean; onPick: (hotel: LibraryHotel) => void;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const needle = query.trim().toLowerCase();
  const matches = library.filter((hotel) => !needle || `${hotel.name} ${hotel.location}`.toLowerCase().includes(needle));

  return (
    <Popover.Root open={open} onOpenChange={(next) => { setOpen(next); if (next) setQuery(""); }}>
      <Popover.Trigger type="button" className="btn-outline" disabled={disabled}>
        <Library className="h-3.5 w-3.5" aria-hidden /> Add from library
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Positioner sideOffset={6} align="end" className="admin-editor-positioner">
          <Popover.Popup className="admin-studio admin-editor-popover admin-hotel-picker">
            {library.length ? (
              <>
                <label className="admin-hotel-picker-search">
                  <Search size={15} aria-hidden />
                  <input autoFocus value={query} onChange={(event) => setQuery(event.target.value)}
                    placeholder="Search hotels" aria-label="Search hotels" />
                </label>
                <ul>
                  {matches.map((hotel) => (
                    <li key={hotel.id}>
                      <button type="button" onClick={() => { onPick(hotel); setOpen(false); }}>
                        {hotel.photos[0] ? <Image src={hotel.photos[0]} alt="" width={48} height={36} unoptimized />
                          : <span className="admin-hotel-library-empty"><BedDouble size={14} aria-hidden /></span>}
                        <span className="min-w-0 flex-1">
                          <span className="block truncate font-medium">{hotel.name}</span>
                          <span className="admin-editor-help block truncate">
                            {[hotel.stars ? `${hotel.stars}-star` : "", hotel.location].filter(Boolean).join(" · ")}
                          </span>
                        </span>
                        {used.includes(hotel.id) && <span className="admin-editor-help">Added</span>}
                      </button>
                    </li>
                  ))}
                  {!matches.length && <li className="admin-editor-help px-2 py-3">No hotels match.</li>}
                </ul>
              </>
            ) : (
              <p className="admin-editor-help p-1">
                No saved hotels yet. Use <strong>Save to library</strong> on a hotel, or add one under Hotel library.
              </p>
            )}
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
}
