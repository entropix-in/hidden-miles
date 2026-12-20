"use client";

import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { useFormStatus } from "react-dom";
import { ArrowLeft, ArrowRight, Check, ChevronDown, ExternalLink, GripVertical, Plus, RotateCcw, Trash2 } from "lucide-react";
import { Popover } from "@base-ui/react/popover";
import { DndContext, KeyboardSensor, PointerSensor, closestCenter, useSensor, useSensors } from "@dnd-kit/core";
import { SortableContext, arrayMove, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { cn } from "@/lib/utils";
import { NavIconView } from "@/components/site/nav-icon";
import {
  NAV_LIMITS, isSafeHref, navIconLabels, newNavId,
  type NavIcon, type NavMenu, type NavMenuColumn, type NavMenuItem,
} from "@/lib/nav-menu";
import { saveNavMenuAction, resetNavMenuAction } from "@/app/admin/navigation-actions";
import { AdminCheckbox } from "./admin-checkbox";
import { AdminConfirmDialog } from "./admin-confirm-dialog";
import { AdminSelect } from "./admin-select";

type SectionKey = keyof NavMenu;
const sectionKeys: SectionKey[] = ["tours", "destinations", "business", "more"];
const iconOptions = Object.entries(navIconLabels) as [NavIcon, string][];
const blankItem = (): NavMenuItem => ({ id: newNavId(), label: "", href: "", description: "", icon: "mapPinned" });

/* ---------- Small building blocks ---------- */

function IconPicker({ value, onChange, label }: { value: NavIcon; onChange: (icon: NavIcon) => void; label: string }) {
  const [open, setOpen] = useState(false);
  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Trigger type="button" aria-label={`${label}: ${navIconLabels[value]}. Change icon`} title="Change icon"
        className="field grid h-10 w-10 shrink-0 cursor-pointer place-items-center p-0 text-gold-600">
        <NavIconView icon={value} className="h-4 w-4" />
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Positioner sideOffset={6} align="start" className="admin-editor-positioner">
          <Popover.Popup className="admin-studio admin-editor-popover">
            <div role="radiogroup" aria-label="Icon" className="grid grid-cols-6 gap-1.5">
              {iconOptions.map(([icon, name]) => {
                const selected = icon === value;
                return (
                  <button key={icon} type="button" role="radio" aria-checked={selected} aria-label={name} title={name}
                    onClick={() => { onChange(icon); setOpen(false); }}
                    className="admin-experience-icon relative aspect-square min-h-0! p-0!" data-checked={selected || undefined}>
                    <NavIconView icon={icon} className="h-5 w-5" />
                    {selected && <span className="admin-experience-icon-check" aria-hidden><Check size={10} strokeWidth={3} /></span>}
                  </button>
                );
              })}
            </div>
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
}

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

/** A reorderable list of dropdown links. */
function LinkList({ items, onChange, emptyText }: { items: NavMenuItem[]; onChange: (items: NavMenuItem[]) => void; emptyText: string }) {
  const dndId = useId();
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );
  const full = items.length >= NAV_LIMITS.items;
  const update = (id: string, patch: Partial<NavMenuItem>) =>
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
                    <div className="pt-[1.625rem]">
                      <IconPicker value={item.icon} label={item.label || `Link ${index + 1}`} onChange={(icon) => update(item.id, { icon })} />
                    </div>
                    <div className="grid min-w-0 flex-1 gap-2 sm:grid-cols-2">
                      <TextField label="Label" required value={item.label} max={NAV_LIMITS.label} placeholder="Family Holidays"
                        onChange={(label) => update(item.id, { label })} />
                      <TextField label="Link" required href value={item.href} max={NAV_LIMITS.href} placeholder="/speciality-tours/family"
                        onChange={(href) => update(item.id, { href })} />
                      <div className="sm:col-span-2">
                        <TextField label="Short description (optional)" value={item.description} max={NAV_LIMITS.description}
                          placeholder="Easy pacing for every generation" onChange={(description) => update(item.id, { description })} />
                      </div>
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
        <span className="text-xs text-(--studio-muted)">{items.length} of {NAV_LIMITS.items} links</span>
        <button type="button" className="btn-outline" disabled={full} onClick={() => onChange([...items, blankItem()])}>
          <Plus size={15} aria-hidden /> Add link
        </button>
      </div>
    </div>
  );
}

function TopFields({ label, href, onChange, name }: { label: string; href: string; name: string; onChange: (patch: { label?: string; href?: string }) => void }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <TextField label="Menu label" required value={label} max={NAV_LIMITS.label} placeholder={name}
        hint="The word shown in the top bar." onChange={(value) => onChange({ label: value })} />
      <TextField label="Opens when clicked" required href value={href} max={NAV_LIMITS.href}
        hint="Hovering shows the dropdown; clicking goes here." onChange={(value) => onChange({ href: value })} />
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
      {pending ? "Saving…" : "Save navigation"}
    </button>
  );
}

/* ---------- Validation ---------- */

type Issue = { section: SectionKey; message: string };

function problems(menu: NavMenu): Issue[] {
  const found: Issue[] = [];
  const checkTop = (section: SectionKey) => {
    const top = menu[section];
    const name = top.label.trim() || section;
    if (!top.label.trim()) found.push({ section, message: `${name}: the menu label is empty.` });
    if (!top.href.trim() || !isSafeHref(top.href.trim())) found.push({ section, message: `${name}: the main link is missing or not valid.` });
  };
  const checkItems = (section: SectionKey, where: string, items: NavMenuItem[]) =>
    items.forEach((item, index) => {
      if (!item.label.trim()) found.push({ section, message: `${where}: link ${index + 1} needs a label.` });
      if (!item.href.trim() || !isSafeHref(item.href.trim()))
        found.push({ section, message: `${where}: “${item.label.trim() || `link ${index + 1}`}” needs a valid link.` });
    });
  const tours = menu.tours.label.trim() || "Tours";
  checkTop("tours");
  menu.tours.columns.forEach((column, index) => {
    const where = `${tours} → ${column.title.trim() || `column ${index + 1}`}`;
    if (!column.title.trim()) found.push({ section: "tours", message: `${where}: needs a heading.` });
    if (column.href.trim() && !isSafeHref(column.href.trim())) found.push({ section: "tours", message: `${where}: the “View all” link is not valid.` });
    checkItems("tours", where, column.items);
  });
  if (menu.tours.cta.show && (!menu.tours.cta.label.trim() || !isSafeHref(menu.tours.cta.href.trim())))
    found.push({ section: "tours", message: `${tours}: the call to action needs button text and a valid link.` });
  checkTop("destinations");
  checkTop("business");
  checkItems("business", menu.business.label.trim() || "Business", menu.business.items);
  checkTop("more");
  checkItems("more", menu.more.label.trim() || "More", menu.more.items);
  return found;
}

/* ---------- Editor ---------- */

export function AdminNavEditor({ initial, destinations, siteUrl }: {
  initial: NavMenu;
  destinations: Array<{ slug: string; name: string; region: string }>;
  siteUrl: string;
}) {
  const [menu, setMenu] = useState<NavMenu>(initial);
  const [tab, setTab] = useState<SectionKey>("tours");
  const [showErrors, setShowErrors] = useState(false);
  const [resetOpen, setResetOpen] = useState(false);
  const [removeColumn, setRemoveColumn] = useState<NavMenuColumn | null>(null);
  const resetForm = useRef<HTMLFormElement>(null);
  const [saved, setSaved] = useState(() => JSON.stringify(initial));
  const dirty = useMemo(() => JSON.stringify(menu) !== saved, [menu, saved]);
  const issues = useMemo(() => problems(menu), [menu]);
  const issueCount = (key: SectionKey) => issues.filter((issue) => issue.section === key).length;

  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const set = <K extends SectionKey>(key: K, patch: Partial<NavMenu[K]>) =>
    setMenu((current) => ({ ...current, [key]: { ...current[key], ...patch } }));
  const setColumns = (columns: NavMenuColumn[]) => set("tours", { columns });
  const updateColumn = (id: string, patch: Partial<NavMenuColumn>) =>
    setColumns(menu.tours.columns.map((column) => (column.id === id ? { ...column, ...patch } : column)));
  const moveColumn = (index: number, by: number) => setColumns(arrayMove(menu.tours.columns, index, index + by));

  const featured = destinations.find((item) => item.slug === menu.destinations.featuredSlug);

  return (
    <>
      <form action={saveNavMenuAction} noValidate className="space-y-4 pb-20"
        onSubmit={(event) => {
          if (issues.length) {
            event.preventDefault();
            setShowErrors(true);
            setTab(issues[0].section);
            return;
          }
          setSaved(JSON.stringify(menu));
        }}>
        <input type="hidden" name="menu" value={JSON.stringify(menu)} />

        {/* Section switcher doubles as a preview of the top bar. */}
        <div className="admin-form-panel flex flex-wrap items-center gap-3">
          <span className="text-sm font-semibold text-(--studio-text)">Top bar</span>
          <div role="tablist" aria-label="Menu" className="flex flex-wrap gap-0.5 rounded-full border border-stone-200 bg-white p-1 shadow-[0_4px_16px_rgb(18_35_27/0.08)]">
            {sectionKeys.map((key) => {
              const selected = tab === key;
              const count = showErrors ? issueCount(key) : 0;
              return (
                <button key={key} type="button" role="tab" aria-selected={selected} id={`nav-tab-${key}`}
                  aria-controls={`nav-panel-${key}`} onClick={() => setTab(key)}
                  className={cn("inline-flex h-9 items-center gap-1.5 rounded-full px-4 text-sm font-medium transition-colors",
                    selected ? "bg-(--studio-pine) text-white" : "text-(--studio-text) hover:bg-sand-50")}>
                  {menu[key].label || <span className="italic opacity-70">Untitled</span>}
                  <ChevronDown size={13} aria-hidden className="opacity-60" />
                  {count ? <span className="grid h-4 min-w-4 place-items-center rounded-full bg-red-600 px-1 text-[10px] font-semibold text-white">{count}<span className="sr-only"> problems</span></span> : null}
                </button>
              );
            })}
          </div>
          <a href={siteUrl} target="_blank" rel="noreferrer" className="btn-outline ml-auto">
            <ExternalLink size={15} aria-hidden /> View site
          </a>
        </div>

        {showErrors && issues.length ? (
          <div role="alert" className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
            <p className="font-medium">Fix {issues.length === 1 ? "this" : `these ${issues.length}`} before saving:</p>
            <ul className="mt-1 list-disc pl-5">
              {issues.slice(0, 6).map((issue) => (
                <li key={issue.message}><button type="button" className="text-left underline-offset-2 hover:underline" onClick={() => setTab(issue.section)}>{issue.message}</button></li>
              ))}
              {issues.length > 6 ? <li>…and {issues.length - 6} more.</li> : null}
            </ul>
          </div>
        ) : null}

        {/* Tours */}
        <div role="tabpanel" id="nav-panel-tours" aria-labelledby="nav-tab-tours" hidden={tab !== "tours"} className="space-y-4">
          <Panel title="Tours menu" description="A wide dropdown with up to four columns of links side by side.">
            <TopFields name="Tours" label={menu.tours.label} href={menu.tours.href} onChange={(patch) => set("tours", patch)} />
          </Panel>

          {menu.tours.columns.map((column, index) => (
            <Panel key={column.id} title={column.title || `Column ${index + 1}`} description={`Column ${index + 1} of ${menu.tours.columns.length}`}
              action={
                <div className="flex items-center gap-1">
                  <button type="button" className="admin-icon-button" title="Move left" aria-label={`Move ${column.title || "column"} left`}
                    disabled={index === 0} onClick={() => moveColumn(index, -1)}><ArrowLeft size={15} aria-hidden /></button>
                  <button type="button" className="admin-icon-button" title="Move right" aria-label={`Move ${column.title || "column"} right`}
                    disabled={index === menu.tours.columns.length - 1} onClick={() => moveColumn(index, 1)}><ArrowRight size={15} aria-hidden /></button>
                  <button type="button" className="admin-icon-button admin-button-danger" title="Remove column" aria-label={`Remove ${column.title || "column"}`}
                    onClick={() => (column.items.length ? setRemoveColumn(column) : setColumns(menu.tours.columns.filter((entry) => entry.id !== column.id)))}>
                    <Trash2 size={15} aria-hidden />
                  </button>
                </div>
              }>
              <div className="grid gap-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <TextField label="Column heading" required value={column.title} max={NAV_LIMITS.label} placeholder="Group Tours"
                    onChange={(title) => updateColumn(column.id, { title })} />
                  <TextField label="“View all” link (optional)" href value={column.href} max={NAV_LIMITS.href} placeholder="/tours?type=group"
                    hint="Makes the heading clickable." onChange={(href) => updateColumn(column.id, { href })} />
                </div>
                <LinkList items={column.items} emptyText="No links in this column yet." onChange={(items) => updateColumn(column.id, { items })} />
              </div>
            </Panel>
          ))}

          <div className="flex justify-center">
            <button type="button" className="btn-outline" disabled={menu.tours.columns.length >= NAV_LIMITS.columns}
              onClick={() => setColumns([...menu.tours.columns, { id: newNavId(), title: "", href: "", items: [] }])}>
              <Plus size={15} aria-hidden /> Add column
              <span className="text-(--studio-muted)">({menu.tours.columns.length}/{NAV_LIMITS.columns})</span>
            </button>
          </div>

          <Panel title="Call to action" description="A highlighted button at the bottom of the last column, and in the mobile menu.">
            <AdminCheckbox label="Show the call to action" checked={menu.tours.cta.show}
              onCheckedChange={(show) => set("tours", { cta: { ...menu.tours.cta, show } })} />
            {menu.tours.cta.show ? (
              <div className="mt-4 grid gap-4 sm:grid-cols-3">
                <TextField label="Button text" required value={menu.tours.cta.label} max={NAV_LIMITS.label}
                  onChange={(label) => set("tours", { cta: { ...menu.tours.cta, label } })} />
                <TextField label="Subtext" value={menu.tours.cta.description} max={NAV_LIMITS.description}
                  onChange={(description) => set("tours", { cta: { ...menu.tours.cta, description } })} />
                <TextField label="Link" required href value={menu.tours.cta.href} max={NAV_LIMITS.href}
                  onChange={(href) => set("tours", { cta: { ...menu.tours.cta, href } })} />
              </div>
            ) : null}
          </Panel>
        </div>

        {/* Destinations */}
        <div role="tabpanel" id="nav-panel-destinations" aria-labelledby="nav-tab-destinations" hidden={tab !== "destinations"} className="space-y-4">
          <Panel title="Destinations menu" description="Lists your destinations automatically, split into India and International.">
            <TopFields name="Destinations" label={menu.destinations.label} href={menu.destinations.href} onChange={(patch) => set("destinations", patch)} />
          </Panel>
          <Panel title="Dropdown contents">
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="min-w-0">
                <span className="field-label">Photo shown first</span>
                <AdminSelect value={featured ? featured.slug : ""} onValueChange={(featuredSlug) => set("destinations", { featuredSlug })}>
                  <option value="">Automatic</option>
                  {destinations.map((destination) => (
                    <option key={destination.slug} value={destination.slug}>{`${destination.name} · ${destination.region}`}</option>
                  ))}
                </AdminSelect>
                <p className="admin-field-hint">The large photo before a visitor hovers a destination.</p>
              </label>
              <div>
                <label htmlFor="nav-per-region" className="field-label">Destinations per region</label>
                <input id="nav-per-region" type="number" min={3} max={12} className="field h-10" value={menu.destinations.perRegion}
                  onChange={(event) => set("destinations", { perRegion: Math.min(12, Math.max(3, Number(event.target.value) || 3)) })} />
                <p className="admin-field-hint">Between 3 and 12. “View all” links cover the rest.</p>
              </div>
            </div>
            <p className="admin-editor-help mt-4">
              To add, rename or reorder destinations, go to <Link href="/admin/destinations" className="font-medium text-(--studio-pine) underline-offset-2 hover:underline">Catalog → Destinations</Link>.
            </p>
          </Panel>
        </div>

        {(["business", "more"] as const).map((key) => (
          <div key={key} role="tabpanel" id={`nav-panel-${key}`} aria-labelledby={`nav-tab-${key}`} hidden={tab !== key} className="space-y-4">
            <Panel title={`${menu[key].label || (key === "business" ? "Business" : "More")} menu`} description="A compact dropdown list. Drag links to change their order.">
              <TopFields name={key === "business" ? "Business" : "More"} label={menu[key].label} href={menu[key].href} onChange={(patch) => set(key, patch)} />
            </Panel>
            <Panel title="Dropdown links">
              <LinkList items={menu[key].items} emptyText="No links yet. The menu shows as a plain link until you add one."
                onChange={(items) => set(key, { items })} />
            </Panel>
          </div>
        ))}

        <div className="admin-form-footer sticky bottom-3 z-20 flex items-center justify-between gap-3 shadow-[0_4px_16px_rgb(18_35_27/0.08)]">
          <button type="button" className="btn-outline" onClick={() => setResetOpen(true)}>
            <RotateCcw size={15} aria-hidden /> Restore defaults
          </button>
          <div className="flex items-center gap-3">
            <span className="text-sm text-(--studio-muted)" aria-live="polite">{dirty ? "Unsaved changes" : "All changes saved"}</span>
            {dirty ? (
              <button type="button" className="btn-outline" onClick={() => { setMenu(JSON.parse(saved)); setShowErrors(false); }}>Discard</button>
            ) : null}
            <SaveButton dirty={dirty} />
          </div>
        </div>
      </form>

      <form ref={resetForm} action={resetNavMenuAction} hidden />
      <AdminConfirmDialog open={resetOpen} onOpenChange={setResetOpen} destructive
        title="Restore the default navigation?"
        description="Every menu goes back to how it shipped. Your current links and columns will be removed."
        confirmLabel="Restore defaults"
        onConfirm={() => { setSaved(JSON.stringify(menu)); resetForm.current?.requestSubmit(); }} />
      <AdminConfirmDialog open={Boolean(removeColumn)} onOpenChange={(open) => { if (!open) setRemoveColumn(null); }} destructive
        title={`Remove “${removeColumn?.title || "this column"}”?`}
        description={`Its ${removeColumn?.items.length ?? 0} links will be removed too. Nothing changes on the site until you save.`}
        confirmLabel="Remove column"
        onConfirm={() => { if (removeColumn) setColumns(menu.tours.columns.filter((entry) => entry.id !== removeColumn.id)); setRemoveColumn(null); }} />
    </>
  );
}
