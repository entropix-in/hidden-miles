"use client";

import { useId, useImperativeHandle, useState, useTransition, type Ref } from "react";
import Link from "next/link";
import { Dialog } from "@base-ui/react/dialog";
import { Menu } from "@base-ui/react/menu";
import {
  BookOpen, Building2, ChartNoAxesColumn, ChevronDown, CircleHelp, ClipboardList, Copy, Eye, EyeOff, GripVertical,
  Ellipsis, Images, LayoutGrid, Library, ListOrdered, MapPin, Megaphone, MessageSquareQuote, Milestone, Package, PanelTop, GalleryHorizontal,
  Pencil, Phone, Plus, Search, Sparkles, Star, Trash2, Type, Unlink, X, type LucideIcon,
} from "lucide-react";
import { DndContext, type Modifier, KeyboardSensor, PointerSensor, closestCenter, useSensor, useSensors } from "@dnd-kit/core";
import { SortableContext, arrayMove, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { createSavedBlockAction } from "@/app/admin/page-actions";
import {
  blockCategories, blockDefinitionMap, blockDefinitions, blockSummary, createBlock, newBlockId, type PageBlock,
} from "@/lib/page-blocks";
import { FieldsEditor, type BuilderCatalog } from "./block-fields";
import { AdminConfirmDialog } from "../admin-confirm-dialog";

export const builderIcons: Record<string, LucideIcon> = {
  GalleryHorizontal, PanelTop, Search, ChartNoAxesColumn, MapPin, Package, Sparkles, LayoutGrid, ListOrdered, BookOpen, Milestone,
  Images, Type, MessageSquareQuote, CircleHelp, Phone, ClipboardList, Building2, Megaphone, Star,
};

export type LibraryBlock = { id: number; name: string; type: string; data: Record<string, unknown> };

function BlockCard({ block, index, expanded, library, catalog, onToggle, onChange, onRemove, onDuplicate, onSaveToLibrary, onDetach, onInsert }: {
  block: PageBlock;
  index: number;
  expanded: boolean;
  library: LibraryBlock[];
  catalog: BuilderCatalog;
  onToggle: () => void;
  onChange: (block: PageBlock) => void;
  onRemove: () => void;
  onDuplicate: () => void;
  onSaveToLibrary: () => void;
  onDetach: (source: LibraryBlock) => void;
  onInsert: () => void;
}) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({ id: block.id });
  const synced = block.ref ? library.find((item) => item.id === block.ref) : undefined;
  const definition = blockDefinitionMap.get(synced?.type ?? block.type);
  const Icon = builderIcons[definition?.icon ?? ""] ?? LayoutGrid;
  const summary = synced ? synced.name : blockSummary(block);

  return (
    <li ref={setNodeRef} className="admin-pb-card" data-block-id={block.id} data-dragging={isDragging || undefined} data-hidden={block.hidden || undefined}
      data-open={expanded || undefined} style={{ transform: CSS.Translate.toString(transform), transition }}>
      <div className="admin-pb-head">
        <button type="button" ref={setActivatorNodeRef} className="admin-icon-button admin-drag-handle" {...attributes} {...listeners}
          aria-label={`Drag block ${index + 1} to reorder`} title="Drag to reorder"><GripVertical size={16} aria-hidden /></button>
        <button type="button" className="admin-pb-title" aria-expanded={expanded} onClick={onToggle}>
          <span className="admin-pb-icon" aria-hidden><Icon size={17} /></span>
          <span className="admin-pb-name">
            <strong>{definition?.label ?? "Missing block"}
              {synced ? <span className="admin-pb-badge"><Library size={11} aria-hidden /> Reusable</span> : null}
              {block.hidden ? <span className="admin-pb-badge" data-muted>Hidden</span> : null}
            </strong>
            {summary ? <span>{summary}</span> : null}
          </span>
          <ChevronDown size={16} className="admin-pb-chevron" aria-hidden />
        </button>
        <Menu.Root>
          <Menu.Trigger className="admin-icon-button" aria-label={`Block ${index + 1} actions`} title="More actions">
            <Ellipsis size={16} aria-hidden />
          </Menu.Trigger>
          <Menu.Portal>
            <Menu.Positioner className="admin-pb-menu-positioner" align="end" sideOffset={4}>
              <Menu.Popup className="admin-studio admin-pb-menu">
                <Menu.Item className="admin-pb-menu-item" onClick={() => onChange({ ...block, hidden: !block.hidden || undefined })}>
                  {block.hidden ? <Eye size={15} aria-hidden /> : <EyeOff size={15} aria-hidden />}
                  {block.hidden ? "Show on page" : "Hide from page"}
                </Menu.Item>
                <Menu.Item className="admin-pb-menu-item" onClick={onDuplicate}><Copy size={15} aria-hidden /> Duplicate</Menu.Item>
                <Menu.Separator className="admin-pb-menu-rule" />
                <Menu.Item className="admin-pb-menu-item" data-danger onClick={onRemove}><Trash2 size={15} aria-hidden /> Remove</Menu.Item>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      </div>

      {expanded ? (
        <div className="admin-pb-body">
          {block.ref ? (
            synced ? (
              <div className="admin-pb-synced">
                <p><strong>{synced.name}</strong> is a reusable block. Edit it once and every page that uses it updates.</p>
                <div className="flex flex-wrap gap-2">
                  <Link href={`/admin/blocks/${synced.id}`} className="btn-outline" target="_blank"><Pencil size={15} aria-hidden /> Edit reusable block</Link>
                  <button type="button" className="btn-outline" onClick={() => onDetach(synced)}><Unlink size={15} aria-hidden /> Detach &amp; edit here</button>
                </div>
              </div>
            ) : <p className="admin-pb-synced">This reusable block was deleted from the library. Remove it from the page.</p>
          ) : definition ? (
            <>
              <FieldsEditor fields={definition.fields} value={block.data} catalog={catalog} idPrefix={block.id}
                onChange={(data) => onChange({ ...block, data })} />
              <div className="admin-pb-footer">
                <button type="button" className="admin-text-action" onClick={onSaveToLibrary}><Library size={14} aria-hidden /> Save as reusable block</button>
              </div>
            </>
          ) : null}
        </div>
      ) : null}
      <button type="button" className="admin-pb-insert" onClick={onInsert} aria-label={`Add a block after block ${index + 1}`}>
        <Plus size={14} aria-hidden />
      </button>
    </li>
  );
}

function BlockPicker({ open, onOpenChange, library, onPick }: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  library: LibraryBlock[];
  onPick: (choice: { type: string } | { saved: LibraryBlock; synced: boolean }) => void;
}) {
  const [query, setQuery] = useState("");
  const [tab, setTab] = useState<"blocks" | "library">("blocks");
  const q = query.trim().toLowerCase();
  const matches = blockDefinitions.filter((definition) =>
    !q || `${definition.label} ${definition.description} ${definition.category}`.toLowerCase().includes(q));
  const savedMatches = library.filter((item) => !q || item.name.toLowerCase().includes(q));

  return (
    <Dialog.Root open={open} onOpenChange={(next) => { onOpenChange(next); if (!next) setQuery(""); }}>
      <Dialog.Portal>
        <Dialog.Backdrop className="admin-drawer-backdrop" />
        <Dialog.Popup className="admin-studio admin-pb-picker">
          <header className="admin-drawer-header">
            <Dialog.Title>Add a block</Dialog.Title>
            <Dialog.Close className="admin-icon-button" aria-label="Close"><X size={18} /></Dialog.Close>
          </header>
          <div className="admin-pb-picker-tools">
            <div className="admin-view-switch" role="tablist">
              <button type="button" role="tab" aria-selected={tab === "blocks"} onClick={() => setTab("blocks")}>All blocks</button>
              <button type="button" role="tab" aria-selected={tab === "library"} onClick={() => setTab("library")}>Reusable ({library.length})</button>
            </div>
            <label className="admin-search-field">
              <Search size={15} aria-hidden />
              <span className="sr-only">Search blocks</span>
              <input autoFocus className="field" placeholder="Search blocks…" value={query} onChange={(event) => setQuery(event.target.value)} />
            </label>
          </div>
          {tab === "blocks" ? (
            <div className="admin-pb-picker-body">
              {blockCategories.map((category) => {
                const items = matches.filter((definition) => definition.category === category);
                if (!items.length) return null;
                return (
                  <section key={category}>
                    <h3>{category}</h3>
                    <div className="admin-pb-options">
                      {items.map((definition) => {
                        const Icon = builderIcons[definition.icon] ?? LayoutGrid;
                        return (
                          <button key={definition.type} type="button" className="admin-pb-option" onClick={() => onPick({ type: definition.type })}>
                            <span className="admin-pb-icon" aria-hidden><Icon size={18} /></span>
                            <span><strong>{definition.label}</strong><span>{definition.description}</span></span>
                          </button>
                        );
                      })}
                    </div>
                  </section>
                );
              })}
              {!matches.length ? <p className="admin-list-empty">No blocks match “{query}”.</p> : null}
            </div>
          ) : (
            <div className="admin-pb-picker-body">
              {savedMatches.length ? (
                <div className="admin-pb-options">
                  {savedMatches.map((item) => {
                    const definition = blockDefinitionMap.get(item.type);
                    const Icon = builderIcons[definition?.icon ?? ""] ?? LayoutGrid;
                    return (
                      <div key={item.id} className="admin-pb-option" data-static>
                        <span className="admin-pb-icon" aria-hidden><Icon size={18} /></span>
                        <span>
                          <strong>{item.name}</strong>
                          <span>{definition?.label}</span>
                          <span className="admin-pb-option-actions">
                            <button type="button" className="btn-primary" onClick={() => onPick({ saved: item, synced: true })}>Insert synced</button>
                            <button type="button" className="btn-outline" onClick={() => onPick({ saved: item, synced: false })}>Insert a copy</button>
                          </span>
                        </span>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <p className="admin-list-empty">
                  {library.length ? `Nothing matches “${query}”.` : "No reusable blocks yet. Open any block and choose “Save as reusable block”."}
                </p>
              )}
            </div>
          )}
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

/** Blocks only move up and down. */
const verticalOnly: Modifier = ({ transform }) => ({ ...transform, x: 0 });

export type PageBuilderHandle = { addBlock: () => void };

export function PageBuilder({ blocks, setBlocks, library, setLibrary, expanded, setExpanded, catalog, ref }: {
  ref?: Ref<PageBuilderHandle>;
  blocks: PageBlock[];
  setBlocks: React.Dispatch<React.SetStateAction<PageBlock[]>>;
  library: LibraryBlock[];
  setLibrary: React.Dispatch<React.SetStateAction<LibraryBlock[]>>;
  expanded: string | null;
  setExpanded: (id: string | null) => void;
  catalog: BuilderCatalog;
}) {
  const dndId = useId();
  const [picker, setPicker] = useState<{ at: number } | null>(null);
  useImperativeHandle(ref, () => ({ addBlock: () => setPicker({ at: blocks.length }) }), [blocks.length]);
  const [message, setMessage] = useState("");
  const [naming, setNaming] = useState<{ block: PageBlock; name: string } | null>(null);
  const [removing, setRemoving] = useState<PageBlock | null>(null);
  const [, startTransition] = useTransition();
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }));

  const replace = (id: string, next: PageBlock) => setBlocks((current) => current.map((block) => (block.id === id ? next : block)));
  const insert = (at: number, block: PageBlock) => {
    setBlocks((current) => [...current.slice(0, at), block, ...current.slice(at)]);
    setExpanded(block.id);
    setPicker(null);
    requestAnimationFrame(() => document.querySelector(`[data-block-id="${block.id}"]`)?.scrollIntoView({ behavior: "smooth", block: "start" }));
  };

  function saveToLibrary(block: PageBlock, name: string) {
    startTransition(async () => {
      const result = await createSavedBlockAction({ name, block });
      if ("error" in result) { setMessage(result.error ?? "Could not save the block."); return; }
      setLibrary((current) => [{ id: result.id, name: result.name, type: result.type, data: result.data }, ...current]);
      replace(block.id, { id: block.id, type: block.type, ref: result.id, hidden: block.hidden, data: {} });
      setMessage(`Saved “${result.name}”. This block is now synced with the library.`);
    });
  }

  return (
    <section className="admin-pb" aria-label="Page blocks">
      {message ? <p role="status" className="admin-pb-message">{message}</p> : null}

      {blocks.length ? (
        <DndContext id={dndId} sensors={sensors} modifiers={[verticalOnly]} collisionDetection={closestCenter} onDragEnd={({ active, over }) => {
          if (!over || active.id === over.id) return;
          setBlocks((current) => arrayMove(current,
            current.findIndex((block) => block.id === active.id), current.findIndex((block) => block.id === over.id)));
        }}>
          <SortableContext items={blocks.map((block) => block.id)} strategy={verticalListSortingStrategy}>
            <ol className="admin-pb-list">
              {blocks.map((block, index) => (
                  <BlockCard key={block.id} block={block} index={index} expanded={expanded === block.id}
                    library={library} catalog={catalog}
                    onToggle={() => setExpanded(expanded === block.id ? null : block.id)}
                    onChange={(next) => replace(block.id, next)}
                    onRemove={() => setRemoving(block)}
                    onDuplicate={() => insert(index + 1, { ...structuredClone(block), id: newBlockId() })}
                    onSaveToLibrary={() => setNaming({ block, name: blockSummary(block) || blockDefinitionMap.get(block.type)?.label || "" })}
                    onDetach={(source) => replace(block.id, { id: block.id, type: source.type, hidden: block.hidden, data: structuredClone(source.data) })}
                    onInsert={() => setPicker({ at: index + 1 })} />
              ))}
            </ol>
          </SortableContext>
        </DndContext>
      ) : (
        <div className="admin-pb-empty">
          <LayoutGrid size={22} aria-hidden />
          <p><strong>This page is empty.</strong> Start with a page header, then add sections below it.</p>
          <div className="flex flex-wrap justify-center gap-2">
            <button type="button" className="btn-primary" onClick={() => insert(0, createBlock("hero"))}><PanelTop size={16} aria-hidden /> Add a page header</button>
            <button type="button" className="btn-outline" onClick={() => setPicker({ at: 0 })}>Browse all blocks</button>
          </div>
        </div>
      )}

      <AdminConfirmDialog open={removing !== null} onOpenChange={(open) => { if (!open) setRemoving(null); }}
        title="Remove block?" confirmLabel="Remove" destructive
        description={`This removes the ${(blockDefinitionMap.get(removing?.type ?? "")?.label ?? "").toLowerCase() || "selected"} block from the page.`}
        onConfirm={() => setBlocks((current) => current.filter((item) => item.id !== removing?.id))} />

      <AdminConfirmDialog open={naming !== null} onOpenChange={(open) => { if (!open) setNaming(null); }}
        title="Save as reusable block" confirmLabel="Save" confirmDisabled={!naming?.name.trim()}
        onConfirm={() => { if (naming) saveToLibrary(naming.block, naming.name.trim()); }}>
        <label className="mt-4 block">
          <span className="field-label">Block name</span>
          <input autoFocus className="field" value={naming?.name ?? ""}
            onChange={(event) => setNaming((current) => current && { ...current, name: event.target.value })}
            onKeyDown={(event) => {
              if (event.key !== "Enter" || !naming?.name.trim()) return;
              event.preventDefault();
              saveToLibrary(naming.block, naming.name.trim());
              setNaming(null);
            }} />
        </label>
      </AdminConfirmDialog>

      <BlockPicker open={Boolean(picker)} onOpenChange={(open) => !open && setPicker(null)} library={library}
        onPick={(choice) => {
          const at = picker?.at ?? blocks.length;
          if ("type" in choice) insert(at, createBlock(choice.type));
          else insert(at, choice.synced
            ? { id: newBlockId(), type: choice.saved.type, ref: choice.saved.id, data: {} }
            : { id: newBlockId(), type: choice.saved.type, data: structuredClone(choice.saved.data) });
        }} />
    </section>
  );
}
