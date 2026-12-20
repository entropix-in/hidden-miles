"use client";

import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";

/**
 * Mobile-only floating CTA that jumps to the booking card. Hides while the
 * booking card is already on screen so it never covers the form.
 */
export function ReserveNowButton({
  targetId = "book",
  contentId = "tour-content",
}: {
  targetId?: string;
  contentId?: string;
}) {
  const [bookingInView, setBookingInView] = useState(false);
  const [pastContent, setPastContent] = useState(false);

  useEffect(() => {
    if (typeof IntersectionObserver === "undefined") return;
    const observers: IntersectionObserver[] = [];

    const target = document.getElementById(targetId);
    if (target) {
      const observer = new IntersectionObserver(
        ([entry]) => setBookingInView(entry.isIntersecting),
        { threshold: 0.05 },
      );
      observer.observe(target);
      observers.push(observer);
    }

    const content = document.getElementById(contentId);
    if (content) {
      const observer = new IntersectionObserver(
        ([entry]) => {
          // Only hide once the tour content has left above the viewport.
          setPastContent(!entry.isIntersecting && entry.boundingClientRect.bottom <= 0);
        },
        { threshold: 0 },
      );
      observer.observe(content);
      observers.push(observer);
    }

    return () => observers.forEach((observer) => observer.disconnect());
  }, [targetId, contentId]);

  const visible = !bookingInView && !pastContent;

  function scrollToBooking() {
    document
      .getElementById(targetId)
      ?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  return (
    <div
      className={cn(
        "pointer-events-none fixed inset-x-0 bottom-[calc(1rem+env(safe-area-inset-bottom))] z-40 flex justify-center px-4 transition-all duration-300 ease-out motion-reduce:transition-none lg:hidden",
        visible ? "translate-y-0 opacity-100" : "translate-y-4 opacity-0",
      )}
      aria-hidden={!visible}
    >
      <button
        type="button"
        onClick={scrollToBooking}
        tabIndex={visible ? undefined : -1}
        className="btn btn-primary btn-lg pointer-events-auto shadow-[0_14px_34px_-10px_rgba(11,39,53,0.55)]"
      >
        Reserve now
      </button>
    </div>
  );
}
