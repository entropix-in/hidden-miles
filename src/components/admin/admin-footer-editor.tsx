"use client";

import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from "react";
import { useFormStatus } from "react-dom";
import { ArrowLeft, ArrowRight, ChevronDown, ExternalLink, GripVertical, Plus, RotateCcw, Trash2 } from "lucide-react";
import { DndContext, KeyboardSensor, PointerSensor, closestCenter, useSensor, useSensors } from "@dnd-kit/core";
import { SortableContext, arrayMove, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { cn } from "@/lib/utils";
import {
  FOOTER_LIMITS, SOCIAL_PLATFORMS, defaultFooterMenu, newFooterId,
  type FooterColumn, type FooterMenu, type FooterMenuItem, type FooterSocial, type FooterText, type SocialPlatform,
} from "@/lib/footer-menu";
import { isSafeHref } from "@/lib/nav-menu";
import { saveFooterMenuAction, resetFooterMenuAction } from "@/app/admin/footer-actions";
import { AdminConfirmDialog } from "./admin-confirm-dialog";
import { HeadingField } from "./page-builder/heading-field";

const blankItem = (): FooterMenuItem => ({ id: newFooterId(), label: "", href: "" });
const blankColumn = (): FooterColumn => ({ id: newFooterId(), title: "", items: [] });

function TextField({ label, value, onChange, placeholder, max, required, hint, href }: {
  label: string; value: string; onChange: (value: string) => void; placeholder?: string;
  max: number; required?: boolean; hint?: string; href?: boolean;
}) {
  const id = useId();
  const invalid = href && value.trim() !== "" && !isSafeHref(value.trim());
  const missing = required && !value.trim();
  return (
    <div className="min-w-0">
      <label htmlFor={id} className="field-label">{label}</label>
      <input id={id} value={value} maxLength={max} placeholder={placeholder} spellCheck={href ? false : undefined}
        aria-invalid={invalid || undefined} aria-describedby={invalid || hint ? `${id}-hint` : undefined}
        className={cn("field h-10", href && "font-mono text-[13px]")} onChange={(event) => onChange(event.target.value)}
        data-missing={missing || undefined} />
      {invalid ? <p id={`${id}-hint`} className="admin-field-hint text-red-700!">Start with “/”, “https://”, “tel:” or “mailto:”.</p>
        : hint ? <p id={`${id}-hint`} className="admin-field-hint">{hint}</p> : null}
    </div>
  );
}

function TextArea({ label, value, onChange, hint }: { label: string; value: string; onChange: (value: string) => void; hint: string }) {
  const id = useId();
  return (
    <div className="min-w-0">
      <label htmlFor={id} className="field-label">{label}</label>
      <textarea id={id} value={value} rows={4} maxLength={FOOTER_LIMITS.block} aria-describedby={`${id}-hint`}
        className="field h-auto py-2" onChange={(event) => onChange(event.target.value)} />
      <p id={`${id}-hint`} className="admin-field-hint">{hint}</p>
    </div>
  );
}

function SocialList({ socials, onChange }: { socials: FooterSocial[]; onChange: (socials: FooterSocial[]) => void }) {
  const update = (id: string, patch: Partial<FooterSocial>) =>
    onChange(socials.map((social) => (social.id === id ? { ...social, ...patch } : social)));
  return (
    <div className="grid gap-2">
      {socials.map((social) => (
        <div key={social.id} className="flex items-start gap-2">
          <div className="grid min-w-0 flex-1 gap-2 sm:grid-cols-[12rem_1fr]">
            <label className="min-w-0">
              <span className="field-label">Network</span>
              <select className="field h-10" value={social.platform}
                onChange={(event) => update(social.id, { platform: event.target.value as SocialPlatform })}>
                {SOCIAL_PLATFORMS.map((platform) => <option key={platform}>{platform}</option>)}
              </select>
            </label>
            <TextField label="Link" required href value={social.href} max={FOOTER_LIMITS.href} placeholder="https://instagram.com/yourpage"
              onChange={(href) => update(social.id, { href })} />
          </div>
          <div className="pt-[1.625rem]">
            <button type="button" className="admin-icon-button admin-button-danger" title="Remove social link"
              aria-label={`Remove ${social.platform}`} onClick={() => onChange(socials.filter((entry) => entry.id !== social.id))}>
              <Trash2 size={15} aria-hidden />
            </button>
          </div>
        </div>
      ))}
      <div className="flex justify-end">
        <button type="button" className="btn-outline" disabled={socials.length >= FOOTER_LIMITS.socials}
          onClick={() => onChange([...socials, { id: newFooterId(), platform: "Instagram", href: "" }])}>
          <Plus size={15} aria-hidden /> Add social link
        </button>
      </div>
    </div>
  );
}

function SortableRow({ id, index, label, children }: { id: string; index: number; label: string; children: ReactNode }) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({ id });
  return (
    <li ref={setNodeRef} style={{ transform: CSS.Translate.toString(transform), transition }}
      className={cn("relative flex gap-2 rounded-2xl border border-stone-200 bg-white p-3 pl-1.5", isDragging && "z-10 shadow-lg")}>
      <button type="button" ref={setActivatorNodeRef} {...attributes} {...listeners}
        className="admin-icon-button admin-drag-handle self-start" title="Drag to reorder"
        aria-label={`Drag ${label || `link ${index + 1}`} to reorder`}>
        <GripVertical size={15} aria-hidden />
      </button>
      <div className="min-w-0 flex-1">{children}</div>
    </li>
  );
}

function LinkList({ items, onChange, emptyText }: { items: FooterMenuItem[]; onChange: (items: FooterMenuItem[]) => void; emptyText: string }) {
  const dndId = useId();
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );
  const full = items.length >= FOOTER_LIMITS.items;
  const update = (id: string, patch: Partial<FooterMenuItem>) =>
    onChange(items.map((item) => (item.id === id ? { ...item, ...patch } : item)));

  return (
    <div className="grid gap-2">
      {items.length ? (
        <DndContext id={dndId} sensors={sensors} collisionDetection={closestCenter}
          onDragEnd={({ active, over }) => {
            if (!over || active.id === over.id) return;
            onChange(arrayMove(items, items.findIndex((item) => item.id === active.id), items.findIndex((item) => item.id === over.id)));
          }}>
          <SortableContext items={items.map((item) => item.id)} strategy={verticalListSortingStrategy}>
            <ol className="grid gap-2">
              {items.map((item, index) => (
                <SortableRow key={item.id} id={item.id} index={index} label={item.label}>
                  <div className="flex items-start gap-2">
                    <div className="grid min-w-0 flex-1 gap-2 sm:grid-cols-2">
                      <TextField label="Label" required value={item.label} max={FOOTER_LIMITS.label} placeholder="Group tours"
                        onChange={(label) => update(item.id, { label })} />
                      <TextField label="Link" required href value={item.href} max={FOOTER_LIMITS.href} placeholder="/tours"
                        onChange={(href) => update(item.id, { href })} />
                    </div>
                    <div className="pt-[1.625rem]">
                      <button type="button" className="admin-icon-button admin-button-danger" title="Remove link"
                        aria-label={`Remove ${item.label || `link ${index + 1}`}`}
                        onClick={() => onChange(items.filter((entry) => entry.id !== item.id))}>
                        <Trash2 size={15} aria-hidden />
                      </button>
                    </div>
                  </div>
                </SortableRow>
              ))}
            </ol>
          </SortableContext>
        </DndContext>
      ) : <p className="admin-editor-help rounded-2xl border border-dashed border-stone-300 p-4 text-center">{emptyText}</p>}
      <div className="flex items-center justify-between gap-3">
        <span className="text-xs text-(--studio-muted)">{items.length} of {FOOTER_LIMITS.items} links</span>
        <button type="button" className="btn-outline" disabled={full} onClick={() => onChange([...items, blankItem()])}>
          <Plus size={15} aria-hidden /> Add link
        </button>
      </div>
    </div>
  );
}

function Panel({ title, description, children, action }: { title: string; description?: string; children: ReactNode; action?: ReactNode }) {
  return (
    <section className="admin-form-panel">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-base font-medium text-(--studio-text)">{title}</h2>
          {description ? <p className="mt-1 text-sm text-stone-600">{description}</p> : null}
        </div>
        {action}
      </div>
      <div className="mt-4">{children}</div>
    </section>
  );
}

function SaveButton({ dirty }: { dirty: boolean }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className="btn-primary" disabled={pending || !dirty}>
      {pending ? "Saving…" : "Save footer"}
    </button>
  );
}

type Issue = { columnId: string; message: string };

function problems(menu: FooterMenu): Issue[] {
  const found: Issue[] = [];
  menu.columns.forEach((column, columnIndex) => {
    const where = column.title.trim() || `Column ${columnIndex + 1}`;
    if (!column.title.trim()) found.push({ columnId: column.id, message: `${where}: add a column heading.` });
    column.items.forEach((item, itemIndex) => {
      if (!item.label.trim()) found.push({ columnId: column.id, message: `${where}: link ${itemIndex + 1} needs a label.` });
      if (!item.href.trim() || !isSafeHref(item.href.trim())) {
        found.push({ columnId: column.id, message: `${where}: “${item.label.trim() || `link ${itemIndex + 1}`}” needs a valid link.` });
      }
    });
  });
  if (menu.socials.some((social) => !isSafeHref(social.href.trim()))) {
    found.push({ columnId: "", message: "Social links: each one needs a valid link." });
  }
  if (menu.bottomLinks.some((item) => !item.label.trim() || !isSafeHref(item.href.trim()))) {
    found.push({ columnId: "", message: "Bottom row: each link needs a label and a valid link." });
  }
  return found;
}

export function AdminFooterEditor({ initial }: { initial: FooterMenu }) {
  const [menu, setMenu] = useState<FooterMenu>(initial);
  const [tab, setTab] = useState(() => initial.columns[0]?.id ?? "");
  const [showErrors, setShowErrors] = useState(false);
  const [resetOpen, setResetOpen] = useState(false);
  // The rich editor keeps its own state, so discarding has to remount it.
  const [revision, setRevision] = useState(0);
  const [removeColumn, setRemoveColumn] = useState<FooterColumn | null>(null);
  const resetForm = useRef<HTMLFormElement>(null);
  const [saved, setSaved] = useState(() => JSON.stringify(initial));
  const dirty = useMemo(() => JSON.stringify(menu) !== saved, [menu, saved]);
  const issues = useMemo(() => problems(menu), [menu]);

  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const setColumns = (columns: FooterColumn[]) => setMenu({ ...menu, columns });
  const field = (label: string, key: keyof FooterText, hint?: string) => (
    <TextField label={label} hint={hint} value={menu.text[key]} max={FOOTER_LIMITS.line}
      onChange={(value) => setMenu({ ...menu, text: { ...menu.text, [key]: value } })} />
  );
  const updateColumn = (id: string, patch: Partial<FooterColumn>) =>
    setColumns(menu.columns.map((column) => (column.id === id ? { ...column, ...patch } : column)));
  const moveColumn = (index: number, by: number) => setColumns(arrayMove(menu.columns, index, index + by));
  const removeColumnById = (id: string) => {
    const index = menu.columns.findIndex((column) => column.id === id);
    const next = menu.columns.filter((column) => column.id !== id);
    setColumns(next);
    if (tab === id) setTab(next[Math.min(index, next.length - 1)]?.id ?? "");
  };
  const issueCount = (columnId: string) => issues.filter((issue) => issue.columnId === columnId).length;

  return (
    <>
      <form action={saveFooterMenuAction} noValidate className="space-y-4 pb-20"
        onSubmit={(event) => {
          if (issues.length) {
            event.preventDefault();
            setShowErrors(true);
            if (issues[0].columnId) setTab(issues[0].columnId);
            return;
          }
          setSaved(JSON.stringify(menu));
        }}>
        <input type="hidden" name="footer" value={JSON.stringify(menu)} />

        <Panel title="Headline and newsletter" description="The top of the footer. Leave a box empty to hide that line.">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <HeadingField key={revision} label="Headline" value={menu.heading}
                onChange={(heading) => setMenu((current) => ({ ...current, heading }))} />
            </div>
            {field("Newsletter title", "newsletterTitle")}
            {field("Email box placeholder", "newsletterPlaceholder")}
            {field("Button label", "newsletterButton")}
            {field("Message after subscribing", "newsletterThanks")}
          </div>
        </Panel>

        <Panel title="Logo area and social links" description="Shown beside the link columns.">
          <div className="grid gap-4">
            <div className="grid gap-4 sm:grid-cols-2">
              {field("Name beside the logo", "brandName")}
              {field("Text below the logo", "tagline")}
            </div>
            <SocialList socials={menu.socials} onChange={(socials) => setMenu({ ...menu, socials })} />
          </div>
        </Panel>

        {/* Column switcher doubles as a preview of the footer columns. */}
        <div className="admin-form-panel flex flex-wrap items-center gap-3">
          <span className="text-sm font-semibold text-(--studio-text)">Footer columns</span>
          <div role="tablist" aria-label="Footer columns" className="flex flex-wrap gap-0.5 rounded-full border border-stone-200 bg-white p-1 shadow-[0_4px_16px_rgb(18_35_27/0.08)]">
            {menu.columns.map((column, index) => {
              const selected = tab === column.id;
              const count = showErrors ? issueCount(column.id) : 0;
              return (
                <button key={column.id} type="button" role="tab" aria-selected={selected} id={`footer-tab-${column.id}`}
                  aria-controls={`footer-panel-${column.id}`} onClick={() => setTab(column.id)}
                  className={cn("inline-flex h-9 items-center gap-1.5 rounded-full px-4 text-sm font-medium transition-colors",
                    selected ? "bg-(--studio-pine) text-white" : "text-(--studio-text) hover:bg-sand-50")}>
                  {column.title || <span className="italic opacity-70">Column {index + 1}</span>}
                  <ChevronDown size={13} aria-hidden className="opacity-60" />
                  {count ? <span className="grid h-4 min-w-4 place-items-center rounded-full bg-red-600 px-1 text-[10px] font-semibold text-white">{count}<span className="sr-only"> problems</span></span> : null}
                </button>
              );
            })}
          </div>
          <a href="/" target="_blank" rel="noreferrer" className="btn-outline ml-auto">
            <ExternalLink size={15} aria-hidden /> View site
          </a>
        </div>

        {showErrors && issues.length ? (
          <div role="alert" className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
            <p className="font-medium">Fix {issues.length === 1 ? "this" : `these ${issues.length}`} before saving:</p>
            <ul className="mt-1 list-disc pl-5">
              {issues.slice(0, 6).map((issue) => (
                <li key={issue.message}><button type="button" className="text-left underline-offset-2 hover:underline" onClick={() => { if (issue.columnId) setTab(issue.columnId); }}>{issue.message}</button></li>
              ))}
              {issues.length > 6 ? <li>…and {issues.length - 6} more.</li> : null}
            </ul>
          </div>
        ) : null}

        {menu.columns.map((column, index) => (
          <div key={column.id} role="tabpanel" id={`footer-panel-${column.id}`} aria-labelledby={`footer-tab-${column.id}`} hidden={tab !== column.id}>
            <Panel title={column.title || `Column ${index + 1}`} description={`Column ${index + 1} of ${menu.columns.length}`}
              action={
                <div className="flex items-center gap-1">
                  <button type="button" className="admin-icon-button" title="Move left" aria-label={`Move ${column.title || "column"} left`}
                    disabled={index === 0} onClick={() => moveColumn(index, -1)}><ArrowLeft size={15} aria-hidden /></button>
                  <button type="button" className="admin-icon-button" title="Move right" aria-label={`Move ${column.title || "column"} right`}
                    disabled={index === menu.columns.length - 1} onClick={() => moveColumn(index, 1)}><ArrowRight size={15} aria-hidden /></button>
                  <button type="button" className="admin-icon-button admin-button-danger" title="Remove column" aria-label={`Remove ${column.title || "column"}`}
                    onClick={() => (column.items.length ? setRemoveColumn(column) : removeColumnById(column.id))}>
                    <Trash2 size={15} aria-hidden />
                  </button>
                </div>
              }>
              <div className="grid gap-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <TextField label="Column heading" required value={column.title} max={FOOTER_LIMITS.title} placeholder="Travel"
                    hint="The gold heading above this column of footer links."
                    onChange={(title) => updateColumn(column.id, { title })} />
                </div>
                <LinkList items={column.items} emptyText="No links in this column yet." onChange={(items) => updateColumn(column.id, { items })} />
              </div>
            </Panel>
          </div>
        ))}

        <div className="flex justify-center">
          <button type="button" className="btn-outline" disabled={menu.columns.length >= FOOTER_LIMITS.columns}
            onClick={() => { const column = blankColumn(); setColumns([...menu.columns, column]); setTab(column.id); }}>
            <Plus size={15} aria-hidden /> Add column
            <span className="text-(--studio-muted)">({menu.columns.length}/{FOOTER_LIMITS.columns})</span>
          </button>
        </div>

        <Panel title="Contact column" description="The last column, with your address, hours, phone and email.">
          <div className="grid gap-4 sm:grid-cols-2">
            {field("Heading", "contactTitle")}
            <TextArea label="Address and hours" value={menu.text.contactLines} hint="One line each."
              onChange={(contactLines) => setMenu({ ...menu, text: { ...menu.text, contactLines } })} />
            {field("Phone", "phone")}
            {field("Email", "email")}
          </div>
        </Panel>

        <Panel title="Bottom row" description="Copyright, registrations and legal links.">
          <div className="grid gap-4">
            <TextArea label="Notes" value={menu.text.notes} hint="One item per line. {year} shows the current year."
              onChange={(notes) => setMenu({ ...menu, text: { ...menu.text, notes } })} />
            <LinkList items={menu.bottomLinks} emptyText="No links in the bottom row."
              onChange={(bottomLinks) => setMenu({ ...menu, bottomLinks })} />
          </div>
        </Panel>

        <div className="admin-form-footer sticky bottom-3 z-20 flex items-center justify-between gap-3 shadow-[0_4px_16px_rgb(18_35_27/0.08)]">
          <button type="button" className="btn-outline" onClick={() => setResetOpen(true)}>
            <RotateCcw size={15} aria-hidden /> Restore defaults
          </button>
          <div className="flex items-center gap-3">
            <span className="text-sm text-(--studio-muted)" aria-live="polite">{dirty ? "Unsaved changes" : "All changes saved"}</span>
            {dirty ? (
              <button type="button" className="btn-outline" onClick={() => {
                const restored = JSON.parse(saved) as FooterMenu;
                setMenu(restored);
                setRevision((value) => value + 1);
                setShowErrors(false);
                if (!restored.columns.some((column) => column.id === tab)) setTab(restored.columns[0]?.id ?? "");
              }}>Discard</button>
            ) : null}
            <SaveButton dirty={dirty} />
          </div>
        </div>
      </form>

      <form ref={resetForm} action={resetFooterMenuAction} hidden />
      <AdminConfirmDialog open={resetOpen} onOpenChange={setResetOpen} destructive
        title="Restore the default footer?"
        description="All footer text and links go back to how they shipped. Your changes will be removed."
        confirmLabel="Restore defaults"
        onConfirm={() => { setSaved(JSON.stringify(defaultFooterMenu)); resetForm.current?.requestSubmit(); }} />
      <AdminConfirmDialog open={Boolean(removeColumn)} onOpenChange={(open) => { if (!open) setRemoveColumn(null); }} destructive
        title={`Remove “${removeColumn?.title || "this column"}”?`}
        description={`Its ${removeColumn?.items.length ?? 0} links will be removed too. Nothing changes on the site until you save.`}
        confirmLabel="Remove column"
        onConfirm={() => { if (removeColumn) removeColumnById(removeColumn.id); setRemoveColumn(null); }} />
    </>
  );
}
