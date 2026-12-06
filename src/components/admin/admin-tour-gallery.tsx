"use client";

import { useState } from "react";
import Image from "next/image";
import { ChevronLeft, ChevronRight, Images, X } from "lucide-react";
import { AdminPhotoUpload } from "./admin-photo-upload";

const MAX_PHOTOS = 24;

/** Extra photos for the tour page banner. The cover photo always comes first; these follow in order. */
export function AdminTourGallery({ initial = [] }: { initial?: string[] }) {
  const [photos, setPhotos] = useState<string[]>(initial);

  function move(index: number, by: number) {
    setPhotos((current) => {
      const next = [...current];
      const [photo] = next.splice(index, 1);
      next.splice(Math.max(0, Math.min(next.length, index + by)), 0, photo);
      return next;
    });
  }

  return (
    <section className="admin-form-panel" data-field="gallery">
      <h2 className="text-base font-medium text-(--studio-text)">Banner photos</h2>
      <p className="mt-1 text-sm text-stone-600">
        When added, these make up the tour page banner and the cover photo is used on listing cards only.
        Use the arrows to change the order.
      </p>
      <input type="hidden" name="gallery" value={JSON.stringify(photos)} />

      <div className="mt-4">
        <AdminPhotoUpload label={`Photos (${photos.length}/${MAX_PHOTOS})`} multiple
          disabled={photos.length >= MAX_PHOTOS}
          onUpload={(urls) => setPhotos((current) => [...new Set([...current, ...urls])].slice(0, MAX_PHOTOS))} />
      </div>

      {photos.length ? (
        <ol className="admin-gallery-photos mt-3">
          {photos.map((photo, index) => (
            <li key={photo}>
              <Image src={photo} alt="" width={160} height={112} unoptimized />
              <span className="admin-gallery-position">{index + 1}</span>
              <div className="admin-gallery-tools">
                <button type="button" aria-label={`Move photo ${index + 1} earlier`} disabled={index === 0}
                  onClick={() => move(index, -1)}><ChevronLeft size={14} aria-hidden /></button>
                <button type="button" aria-label={`Move photo ${index + 1} later`} disabled={index === photos.length - 1}
                  onClick={() => move(index, 1)}><ChevronRight size={14} aria-hidden /></button>
                <button type="button" aria-label={`Remove photo ${index + 1}`}
                  onClick={() => setPhotos((current) => current.filter((item) => item !== photo))}><X size={14} aria-hidden /></button>
              </div>
            </li>
          ))}
        </ol>
      ) : (
        <p className="admin-editor-help mt-3 flex items-center gap-2">
          <Images size={16} aria-hidden /> No banner photos yet. The banner shows the cover and photos from the destination.
        </p>
      )}
    </section>
  );
}
