"use client";

import { useCallback, useEffect, useMemo, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { ArrowLeft, ExternalLink, LoaderCircle, Monitor, Plus, Save, Settings2, Smartphone, Layers } from "lucide-react";
import { savePageAction } from "@/app/admin/page-actions";
import { AdminCheckbox } from "@/components/admin/admin-checkbox";
import { AdminPageUrl } from "@/components/admin/admin-page-url";
import { UploadActivity } from "@/components/admin/admin-authoring-form";
import type { PageBlock } from "@/lib/page-blocks";
import type { BuilderCatalog } from "./block-fields";
import { PageBuilder, type LibraryBlock, type PageBuilderHandle } from "./page-builder";

type EditablePage = { id: number; title: string; slug: string; description: string; published: number; isLanding: number; blocks: PageBlock[] };

const DESKTOP_WIDTH = 1440;

/** Swaps synced library references for their content so the preview can render them. */
function resolveForPreview(blocks: PageBlock[], library: LibraryBlock[]) {
  return blocks.flatMap((block): PageBlock[] => {
    if (block.hidden) return [];
    if (!block.ref) return [block];
    const source = library.find((item) => item.id === block.ref);
    return source ? [{ id: block.id, type: source.type, data: source.data }] : [];
  });
}

function Preview({ blocks, title, device, focus, onSelect }: {
  blocks: PageBlock[];
  title: string;
  device: "desktop" | "mobile";
  focus: string | null;
  onSelect: (id: string) => void;
}) {
  const frame = useRef<HTMLIFrameElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);
  const [scale, setScale] = useState(1);
  const [height, setHeight] = useState(800);

  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (event.origin !== location.origin || event.source !== frame.current?.contentWindow) return;
      if (event.data?.type === "pb:ready") setReady(true);
      if (event.data?.type === "pb:select") onSelect(event.data.id);
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [onSelect]);

  // Debounced so typing stays smooth on long pages.
  useEffect(() => {
    if (!ready) return;
    const timer = setTimeout(() => frame.current?.contentWindow?.postMessage({ type: "pb:blocks", blocks, title }, location.origin), 120);
    return () => clearTimeout(timer);
  }, [blocks, title, ready]);

  useEffect(() => {
    if (ready) frame.current?.contentWindow?.postMessage({ type: "pb:device", device }, location.origin);
  }, [device, ready]);

  useEffect(() => {
    if (ready && focus) frame.current?.contentWindow?.postMessage({ type: "pb:focus", id: focus }, location.origin);
  }, [focus, ready]);

  // Desktop preview renders at full width and is scaled down to fit the pane.
  useEffect(() => {
    const element = stage.current;
    if (!element) return;
    const observer = new ResizeObserver(([entry]) => {
      const width = entry.contentRect.width;
      setScale(device === "desktop" ? Math.min(1, width / DESKTOP_WIDTH) : 1);
      setHeight(entry.contentRect.height);
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, [device]);

  const width = device === "desktop" ? DESKTOP_WIDTH : 390;
  return (
    <div ref={stage} className="admin-pe-stage" data-device={device}>
      <div className="admin-pe-frame" style={{ width: width * scale, height: device === "desktop" ? height : Math.min(height - 32, 844) }}>
        <iframe ref={frame} src="/page-preview" title="Live page preview"
          style={{ width, height: (device === "desktop" ? height : Math.min(height - 32, 844)) / scale, transform: `scale(${scale})` }} />
        {!ready ? <div className="admin-pe-loading"><LoaderCircle size={20} className="animate-spin" aria-hidden /> Loading preview…</div> : null}
      </div>
    </div>
  );
}

export function PageEditor({ page, catalog, library: initialLibrary }: {
  page?: EditablePage;
  catalog: BuilderCatalog;
  library: LibraryBlock[];
}) {
  const form = useRef<HTMLFormElement>(null);
  const builder = useRef<PageBuilderHandle>(null);
  const [title, setTitle] = useState(page?.title ?? "");
  const [blocks, setBlocks] = useState<PageBlock[]>(page?.blocks ?? []);
  const [library, setLibrary] = useState(initialLibrary);
  const [expanded, setExpandedState] = useState<string | null>(null);
  const [focus, setFocus] = useState<string | null>(null);
  const [tab, setTab] = useState<"blocks" | "settings">("blocks");
  const [device, setDevice] = useState<"desktop" | "mobile">("desktop");
  const [error, setError] = useState("");
  const [uploads, setUploads] = useState(0);
  const [pending, startTransition] = useTransition();
  const [savedBlocks] = useState(() => JSON.stringify(page?.blocks ?? []));
  const dirty = JSON.stringify(blocks) !== savedBlocks || title !== (page?.title ?? "");

  const previewBlocks = useMemo(() => resolveForPreview(blocks, library), [blocks, library]);

  const setExpanded = useCallback((id: string | null) => {
    setExpandedState(id);
    if (id) setFocus(id);
  }, []);

  const selectFromPreview = useCallback((id: string) => {
    setTab("blocks");
    setExpandedState(id);
    requestAnimationFrame(() => document.querySelector(`.admin-pe-panel [data-block-id="${id}"]`)?.scrollIntoView({ behavior: "smooth", block: "start" }));
  }, []);

  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  function save() {
    const element = form.current;
    if (!element || pending || uploads) return;
    if (!title.trim()) {
      setTab("settings");
      setError("Give the page a title before saving.");
      return;
    }
    const data = new FormData(element);
    data.set("blocks", JSON.stringify(blocks));
    setError("");
    startTransition(async () => {
      try {
        const result = await savePageAction(data);
        if (result?.error) {
          setError(result.error);
          if (result.field === "slug" || result.field === "title") setTab("settings");
        }
      } catch {
        setError("Saving failed. Try again.");
      }
    });
  }

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key === "s") { event.preventDefault(); save(); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const liveHref = page?.isLanding ? "/" : page ? `/${page.slug}${page.published ? "" : `?preview=${page.id}`}` : null;

  return (
    <UploadActivity.Provider value={(change) => setUploads((count) => count + change)}>
      <form ref={form} className="admin-pe" noValidate onSubmit={(event) => { event.preventDefault(); save(); }}>
        <input type="hidden" name="id" value={page?.id ?? ""} />

        <header className="admin-pe-bar">
          <Link href="/admin/pages" className="admin-icon-button" aria-label="Back to pages" title="Back to pages"><ArrowLeft size={18} /></Link>
          <label className="admin-pe-title">
            <span className="sr-only">Page title</span>
            <input name="title" value={title} maxLength={190} placeholder="Untitled page" onChange={(event) => setTitle(event.target.value)} />
          </label>
          <span className="admin-pe-status" data-dirty={dirty || undefined}>{pending ? "Saving…" : dirty ? "Unsaved changes" : page ? "All changes saved" : "New page"}</span>

          <div className="admin-pe-devices" role="radiogroup" aria-label="Preview size">
            <button type="button" role="radio" aria-checked={device === "desktop"} aria-label="Desktop preview" title="Desktop" onClick={() => setDevice("desktop")}><Monitor size={16} /></button>
            <button type="button" role="radio" aria-checked={device === "mobile"} aria-label="Mobile preview" title="Mobile" onClick={() => setDevice("mobile")}><Smartphone size={16} /></button>
          </div>
          {liveHref ? <Link href={liveHref} target="_blank" className="btn-outline"><ExternalLink size={15} aria-hidden /> {page?.published ? "View" : "Preview"}</Link> : null}
          <button type="submit" className="btn-primary" disabled={pending || uploads > 0}>
            {pending ? <LoaderCircle size={16} className="animate-spin" aria-hidden /> : <Save size={16} aria-hidden />}
            {uploads ? "Uploading…" : page ? "Save" : "Create page"}
          </button>
        </header>

        <div className="admin-pe-body">
          <aside className="admin-pe-panel">
            <div className="admin-pe-tabs" role="tablist">
              <button type="button" role="tab" aria-selected={tab === "blocks"} onClick={() => setTab("blocks")}><Layers size={15} aria-hidden /> Blocks</button>
              <button type="button" role="tab" aria-selected={tab === "settings"} onClick={() => setTab("settings")}><Settings2 size={15} aria-hidden /> Page settings</button>
              <button type="button" className="btn-primary admin-pe-add" onClick={() => { setTab("blocks"); builder.current?.addBlock(); }}>
                <Plus size={15} aria-hidden /> Add block
              </button>
            </div>
            {error ? <p role="alert" className="admin-pe-error">{error}</p> : null}

            <div className="admin-pe-scroll" hidden={tab !== "blocks"}>
              <PageBuilder ref={builder} blocks={blocks} setBlocks={setBlocks} library={library} setLibrary={setLibrary}
                expanded={expanded} setExpanded={setExpanded} catalog={catalog} />
            </div>

            <div className="admin-pe-scroll admin-pe-settings" hidden={tab !== "settings"}>
              <AdminPageUrl prefix="/" title={title} savedSlug={page?.slug} />
              <div>
                <label htmlFor="description" className="field-label">Search description</label>
                <textarea id="description" name="description" maxLength={320} rows={3} className="field admin-block-textarea"
                  defaultValue={page?.description ?? ""} placeholder="One or two sentences shown on Google and when the link is shared." />
              </div>
              <div className="admin-pe-publish">
                <AdminCheckbox name="published" label="Published" defaultChecked={Boolean(page?.published)} />
                <p className="admin-field-hint">Drafts are only visible to admins through Preview.</p>
              </div>
            </div>
          </aside>

          <section className="admin-pe-preview" aria-label="Preview">
            <Preview blocks={previewBlocks} title={title} device={device} focus={focus} onSelect={selectFromPreview} />
          </section>
        </div>
      </form>
    </UploadActivity.Provider>
  );
}
