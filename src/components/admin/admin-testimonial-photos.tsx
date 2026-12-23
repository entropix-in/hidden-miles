"use client";

import { useState } from "react";
import Image from "next/image";
import { X } from "lucide-react";
import { AdminPhotoUpload } from "./admin-photo-upload";
import { MAX_REVIEW_PHOTOS } from "@/lib/media-path";

/** Trip photos shown on the review, posted as a JSON list of URLs under `media`. */
export function AdminTestimonialPhotos({ initial = [] }: { initial?: string[] }) {
  const [photos, setPhotos] = useState(initial);

  return (
    <div data-field="media">
      <input type="hidden" name="media" value={JSON.stringify(photos)} />
      <AdminPhotoUpload label={`Trip photos (${photos.length}/${MAX_REVIEW_PHOTOS})`} multiple
        disabled={photos.length >= MAX_REVIEW_PHOTOS}
        onUpload={(urls) => setPhotos((current) => [...new Set([...current, ...urls])].slice(0, MAX_REVIEW_PHOTOS))} />
      {photos.length ? (
        <ol className="admin-gallery-photos mt-3">
          {photos.map((photo, index) => (
            <li key={photo}>
              <Image src={photo} alt="" width={160} height={112} unoptimized />
              <div className="admin-gallery-tools">
                <button type="button" aria-label={`Remove photo ${index + 1}`}
                  onClick={() => setPhotos((current) => current.filter((item) => item !== photo))}><X size={14} aria-hidden /></button>
              </div>
            </li>
          ))}
        </ol>
      ) : null}
    </div>
  );
}
