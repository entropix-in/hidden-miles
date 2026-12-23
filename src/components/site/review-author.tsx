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
