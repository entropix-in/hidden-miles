"use client";

import { useEffect, useState } from "react";
import type { PageBlock } from "@/lib/page-blocks";
import { PageBlocks, type BlockCatalog } from "./page-block-view";

type Message =
  | { type: "pb:blocks"; blocks: PageBlock[]; title: string }
  | { type: "pb:focus"; id: string | null }
  | { type: "pb:device"; device: "desktop" | "mobile" };

/** Phone-style scrollbar: a thin thumb floating over the content that fades when idle. */
function FloatingScrollbar() {
  const [thumb, setThumb] = useState({ top: 0, height: 0 });
  const [active, setActive] = useState(false);
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const update = () => {
      const { scrollHeight, clientHeight } = document.documentElement;
      const height = Math.max(32, (clientHeight / scrollHeight) * clientHeight);
      const top = (scrollY / Math.max(1, scrollHeight - clientHeight)) * (clientHeight - height);
      setThumb({ top, height: scrollHeight > clientHeight ? height : 0 });
    };
    const onScroll = () => {
      update();
      setActive(true);
      clearTimeout(timer);
      timer = setTimeout(() => setActive(false), 900);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", update);
    const observer = new ResizeObserver(update);
    observer.observe(document.body);
    return () => {
      clearTimeout(timer);
      observer.disconnect();
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", update);
    };
  }, []);
  if (!thumb.height) return null;
  return (
    <div aria-hidden style={{
      position: "fixed", right: 3, top: thumb.top + 2, width: 4, height: thumb.height - 4, zIndex: 9999,
      borderRadius: 4, background: "rgba(11,39,53,0.45)", pointerEvents: "none",
      opacity: active ? 1 : 0, transition: active ? "opacity 80ms" : "opacity 500ms",
    }} />
  );
}

export function PreviewReceiver({ catalog }: { catalog: BlockCatalog }) {
  const [page, setPage] = useState<{ blocks: PageBlock[]; title: string } | null>(null);
  const [focus, setFocus] = useState<string | null>(null);
  const [device, setDevice] = useState<"desktop" | "mobile">("desktop");

  useEffect(() => {
    const onMessage = (event: MessageEvent<Message>) => {
      if (event.origin !== location.origin) return;
      if (event.data?.type === "pb:blocks") setPage({ blocks: event.data.blocks, title: event.data.title });
      if (event.data?.type === "pb:device") setDevice(event.data.device);
      if (event.data?.type === "pb:focus") {
        setFocus(event.data.id);
        document.querySelector(`[data-block-id="${event.data.id}"]`)?.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    };
    window.addEventListener("message", onMessage);
    window.parent.postMessage({ type: "pb:ready" }, location.origin);

    // Clicking a section selects it in the editor instead of following links.
    const onClick = (event: MouseEvent) => {
      const target = (event.target as HTMLElement).closest<HTMLElement>("[data-block-id]");
      if (!target) return;
      if ((event.target as HTMLElement).closest("a, button[type=submit]")) event.preventDefault();
      window.parent.postMessage({ type: "pb:select", id: target.dataset.blockId }, location.origin);
    };
    document.addEventListener("click", onClick, true);
    return () => {
      window.removeEventListener("message", onMessage);
      document.removeEventListener("click", onClick, true);
    };
  }, []);

  return (
    <div className="pb-preview" data-focus={focus ?? undefined}>
      <style>{`
        .pb-preview [data-block-id] { position: relative; cursor: pointer; scroll-margin-top: 96px; }
        .pb-preview [data-block-id]:hover::after, .pb-preview [data-block-id].pb-focus::after {
          content: ""; position: absolute; inset: 0; pointer-events: none; z-index: 5;
          box-shadow: inset 0 0 0 2px rgb(37 89 67 / 0.55);
        }
        .pb-preview [data-block-id].pb-focus::after { box-shadow: inset 0 0 0 3px #255943; }
        ${focus ? `.pb-preview [data-block-id="${focus.replace(/[^a-z0-9]/g, "")}"]::after { content: ""; position: absolute; inset: 0; pointer-events: none; z-index: 5; box-shadow: inset 0 0 0 3px #255943; }` : ""}
        ${device === "mobile" ? "html { scrollbar-width: none; } html::-webkit-scrollbar { display: none; }" : ""}
        main section, main section > .container-page > *, main section.container-page > *, main section .grid > * { animation: none !important; }
      `}</style>
      {device === "mobile" ? <FloatingScrollbar /> : null}
      {page ? (
        page.blocks.length ? <PageBlocks blocks={page.blocks} catalog={catalog} title={page.title} />
          : <div className="container-page py-24 text-center text-stone-500">Add a block on the left to start building this page.</div>
      ) : <div className="container-page py-24 text-center text-stone-500">Loading preview…</div>}
    </div>
  );
}
