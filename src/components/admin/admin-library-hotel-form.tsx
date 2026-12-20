"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { Star, X } from "lucide-react";
import { saveLibraryHotelAction } from "@/app/admin/hotel-actions";
import { AdminAuthoringForm } from "./admin-authoring-form";
import { AdminSelect } from "./admin-select";
import { AdminPhotoUpload } from "./admin-photo-upload";
import { AdminHighlightsField } from "./admin-highlights-field";
import { MAX_ROOM_TYPES, MAX_HOTEL_PHOTOS, type LibraryHotel } from "@/lib/tour-hotels";

/** Edits a hotel in the library. Saving updates every package that uses it. */
export function AdminLibraryHotelForm({ hotel, usedBy = [] }: { hotel?: LibraryHotel; usedBy?: string[] }) {
  const [photos, setPhotos] = useState<string[]>(hotel?.photos ?? []);
  const [stars, setStars] = useState(String(hotel?.stars ?? 4));

  return (
    <AdminAuthoringForm requiresCover={false} action={saveLibraryHotelAction}
      submitLabel={hotel ? (usedBy.length ? "Save everywhere" : "Save hotel") : "Add to library"}
      cancel={<Link href="/admin/hotels" className="btn-outline">Back to library</Link>}>
      {hotel && <input type="hidden" name="id" value={hotel.id} />}
      <input type="hidden" name="photos" value={JSON.stringify(photos)} />
      <input type="hidden" name="stars" value={stars} />

      <section className="admin-form-panel space-y-4">
        {hotel && (
          <p className="admin-field-hint">
            {usedBy.length
              ? `Used in ${usedBy.join(", ")}. Changes apply to every package that uses this hotel.`
              : "Not used in any package yet."}
          </p>
        )}
        <div className="grid gap-4 sm:grid-cols-[1.4fr_1fr_0.7fr] sm:items-end">
          <div data-field="name" data-required>
            <label htmlFor="name" className="field-label">Hotel name</label>
            <input id="name" name="name" required maxLength={160} className="field" defaultValue={hotel?.name}
              placeholder="e.g. The Lalit Grand Palace" />
          </div>
          <div>
            <label htmlFor="location" className="field-label">Location</label>
            <input id="location" name="location" maxLength={120} className="field" defaultValue={hotel?.location}
              placeholder="Town or area" />
          </div>
          <label>
            <span className="field-label">Category</span>
            <AdminSelect value={stars} onValueChange={setStars}>
              <option value="0">Unrated</option>
              {[1, 2, 3, 4, 5].map((count) => <option key={count} value={String(count)}>{count}-star</option>)}
            </AdminSelect>
          </label>
        </div>
        <div>
          <label htmlFor="description" className="field-label">Description</label>
          <textarea id="description" name="description" maxLength={600} rows={3} className="field"
            defaultValue={hotel?.description} placeholder="A line or two about the property and its setting" />
        </div>
        <AdminHighlightsField name="roomTypes" label="Room types" itemLabel="room type" emptyText="No room types yet."
          initial={hotel?.roomTypes} limit={MAX_ROOM_TYPES} placeholder="e.g. Palace View room" />
      </section>

      <section className="admin-form-panel" data-field="photos">
        <AdminPhotoUpload label={`Photos (${photos.length}/${MAX_HOTEL_PHOTOS})`} multiple
          disabled={photos.length >= MAX_HOTEL_PHOTOS}
          onUpload={(urls) => setPhotos((current) => [...new Set([...current, ...urls])].slice(0, MAX_HOTEL_PHOTOS))} />
        {!!photos.length && (
          <ul className="admin-hotel-photos mt-3">
            {photos.map((photo, index) => (
              <li key={photo}>
                <Image src={photo} alt="" width={120} height={84} unoptimized />
                {index === 0 ? <span className="admin-hotel-cover">Cover</span> : (
                  <button type="button" className="admin-hotel-make-cover"
                    onClick={() => setPhotos([photo, ...photos.filter((item) => item !== photo)])}>
                    <Star size={12} aria-hidden /> Cover
                  </button>
                )}
                <button type="button" className="admin-hotel-photo-remove" aria-label={`Remove photo ${index + 1}`}
                  onClick={() => setPhotos(photos.filter((item) => item !== photo))}>
                  <X size={14} aria-hidden />
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </AdminAuthoringForm>
  );
}
