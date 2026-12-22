import { Play } from "lucide-react";
import type { Testimonial } from "@/data/site";
import { cn } from "@/lib/utils";

function initials(name: string) {
  return name.split(" ").filter((word) => /[A-Za-z]/.test(word[0] ?? "")).map((word) => word[0]).join("").slice(0, 2);
}

/** The reviewer's photo, or their initials when there is none. */
export function ReviewAvatar({ review, colour }: { review: Testimonial; colour: string }) {
  if (review.authorPhoto) {
    // Google's photo hosts refuse requests that send a referrer.
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={review.authorPhoto} alt="" referrerPolicy="no-referrer" loading="lazy" className="h-11 w-11 shrink-0 rounded-full object-cover" />;
  }
  return <span aria-hidden="true" className={cn("grid h-11 w-11 shrink-0 place-items-center rounded-full text-sm font-semibold text-white", colour)}>{initials(review.name)}</span>;
}

/** Photos and videos the guest attached to their review. */
export function ReviewMedia({ review }: { review: Testimonial }) {
  if (!review.media?.length) return null;
  return (
    <div className="mt-4 flex gap-2 overflow-x-auto">
      {review.media.map((item, index) => (
        <a key={item.url} href={item.video ?? item.url} target="_blank" rel="noopener noreferrer"
          aria-label={`${item.video ? "Video" : "Photo"} ${index + 1} from ${review.name}`} className="relative shrink-0">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={item.url} alt="" referrerPolicy="no-referrer" loading="lazy" className="h-16 w-16 rounded-[10px] object-cover" />
          {item.video ? <Play className="absolute inset-0 m-auto h-5 w-5 fill-white text-white drop-shadow" aria-hidden /> : null}
        </a>
      ))}
    </div>
  );
}
