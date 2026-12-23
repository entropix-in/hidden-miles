"use client";

import { useEffect, useRef, useState } from "react";
import { Star, X } from "lucide-react";
import { RichFieldText } from "@/components/site/page-content-blocks";
import { ReviewAvatar } from "@/components/site/review-author";
import { ReviewMedia } from "@/components/site/review-media";
import type { Testimonial } from "@/data/site";
import { commaJoin } from "@/lib/text";
import { cn } from "@/lib/utils";

/**
 * A review card's words. Long ones are cut off after a few lines, with the whole
 * review a tap away, so one of them cannot stretch every card in the deck.
 */
export function ReviewQuote({ review, colour }: { review: Testimonial; colour: string }) {
  const text = useRef<HTMLDivElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const [cut, setCut] = useState(false);
  const roomy = !review.media?.length;
  const quote = <RichFieldText editor={review.richFields?.quote} fallback={review.quote} />;

  useEffect(() => {
    const element = text.current;
    if (!element) return;
    // Also runs on resize, where the same words wrap to a different number of lines.
    const observer = new ResizeObserver(() => setCut(element.scrollHeight > element.clientHeight + 1));
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  return (
    <blockquote
      className={cn(
        "review-rise font-medium break-words text-ink",
        // Without photos there is room to spare: larger words, centred in it.
        !roomy
          ? "mt-5 text-[19px] leading-[1.55] tracking-[-0.01em]"
          : cn(
              "my-auto pt-5 tracking-[-0.02em]",
              review.quote.length < 190
                ? "text-[23px] leading-[1.45] lg:text-[26px]"
                : "text-[20px] leading-[1.5]",
            ),
      )}
    >
      <div ref={text} className={roomy ? "line-clamp-7" : "line-clamp-6"}>{quote}</div>
      {cut ? (
        <button type="button" data-noswipe onClick={() => dialog.current?.showModal()}
          className="mt-2 cursor-pointer text-[15px] font-semibold text-blue-700 underline underline-offset-4">
          Read more
        </button>
      ) : null}
      {cut ? (
        // A larger copy of the card: stars, words, photos and who wrote them.
        <dialog ref={dialog} data-noswipe aria-label={`Review from ${review.name}`}
          className="m-auto max-h-[90dvh] w-[min(640px,calc(100vw-24px))] cursor-auto flex-col overflow-hidden rounded-[24px] bg-paper text-left text-ink open:flex backdrop:bg-ink/60 backdrop:backdrop-blur-sm"
          // A click on the dialog itself, not its contents, is a click on the backdrop.
          onClick={(event) => { if (event.target === event.currentTarget) event.currentTarget.close(); }}>
          <span aria-hidden="true" className="review-mark type-display" style={{ right: 84 }}>”</span>
          <div className="relative flex items-center justify-between gap-4 px-6 pt-6 lg:px-8 lg:pt-7">
            <span className="flex gap-1" role="img" aria-label={`${review.rating ?? 5} out of 5 stars`}>
              {Array.from({ length: review.rating ?? 5 }, (_, star) => (
                <Star key={star} className="h-5 w-5 fill-gold-400 text-gold-400" aria-hidden />
              ))}
            </span>
            <button type="button" aria-label="Close" onClick={() => dialog.current?.close()}
              className="grid h-10 w-10 shrink-0 cursor-pointer place-items-center rounded-full bg-sand-200 transition hover:bg-sand-300">
              <X className="h-4 w-4" aria-hidden />
            </button>
          </div>
          {/* Only the words and photos scroll: the reviewer stays in view. */}
          <div className="relative min-h-0 overflow-y-auto overscroll-contain px-6 py-5 lg:px-8">
            <div className="text-[19px] leading-[1.6] tracking-[-0.01em]">{quote}</div>
            <ReviewMedia review={review} />
          </div>
          <div className="mx-6 flex items-center gap-3 border-t border-sand-200 py-5 lg:mx-8">
            <span className="rounded-full p-[3px] ring-2 ring-gold-400">
              <ReviewAvatar review={review} colour={colour} />
            </span>
            <span>
              <span className="block text-[15px] font-semibold">{review.name}</span>
              <span className="block text-sm font-medium text-stone-500">{commaJoin([review.tour, review.city])}</span>
            </span>
          </div>
        </dialog>
      ) : null}
    </blockquote>
  );
}
