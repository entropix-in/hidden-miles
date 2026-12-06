"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { cn } from "@/lib/utils";

/** Scroll container with a floating overlay thumb instead of the native scrollbar. */
export function ScrollArea({ children, className, viewportClassName }: {
  children: ReactNode;
  className?: string;
  viewportClassName?: string;
}) {
  const viewport = useRef<HTMLDivElement>(null);
  const [thumb, setThumb] = useState({ top: 0, height: 0 });
  const [scrolling, setScrolling] = useState(false);
  const [dragging, setDragging] = useState(false);
  const idle = useRef<ReturnType<typeof setTimeout>>(undefined);

  const measure = useCallback(() => {
    const el = viewport.current;
    if (!el) return;
    const { scrollTop, scrollHeight, clientHeight } = el;
    if (scrollHeight <= clientHeight + 1) return setThumb({ top: 0, height: 0 });
    const height = Math.max(24, (clientHeight / scrollHeight) * clientHeight);
    const top = (scrollTop / (scrollHeight - clientHeight)) * (clientHeight - height);
    setThumb({ top, height });
  }, []);

  useEffect(() => {
    const el = viewport.current;
    if (!el) return;
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    if (el.firstElementChild) observer.observe(el.firstElementChild);
    return () => observer.disconnect();
  }, [measure]);

  function onScroll() {
    measure();
    setScrolling(true);
    clearTimeout(idle.current);
    idle.current = setTimeout(() => setScrolling(false), 900);
  }

  function onThumbPointerDown(event: React.PointerEvent<HTMLDivElement>) {
    const el = viewport.current;
    if (!el) return;
    event.preventDefault();
    const startY = event.clientY;
    const startScroll = el.scrollTop;
    const ratio = (el.scrollHeight - el.clientHeight) / (el.clientHeight - thumb.height);
    setDragging(true);
    const move = (e: PointerEvent) => { el.scrollTop = startScroll + (e.clientY - startY) * ratio; };
    const up = () => {
      setDragging(false);
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
  }

  return (
    <div className={cn("scroll-area group/scroll relative", className)}>
      <div ref={viewport} onScroll={onScroll} className={cn("scroll-area-viewport h-full overflow-y-auto", viewportClassName)}>
        <div>{children}</div>
      </div>
      {thumb.height > 0 && (
        <div
          aria-hidden
          onPointerDown={onThumbPointerDown}
          data-visible={scrolling || dragging || undefined}
          className="scroll-area-thumb"
          style={{ height: thumb.height, transform: `translateY(${thumb.top}px)` }}
        />
      )}
    </div>
  );
}
