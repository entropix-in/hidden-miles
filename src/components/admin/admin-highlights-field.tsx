"use client";

import { useId, useRef, useState, type RefObject } from "react";
import { GripVertical, Plus, Trash2 } from "lucide-react";
import { DndContext, KeyboardSensor, PointerSensor, closestCenter, useSensor, useSensors } from "@dnd-kit/core";
import { SortableContext, arrayMove, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";

type Draft = { id: number; text: string };

function SortableItem({ item, index, name, itemLabel, placeholder, focusIdRef, onChange, onRemove, onEnter }: {
  item: Draft;
  index: number;
  name?: string;
  placeholder?: string;
  onEnter: () => void;
  itemLabel: string;
  focusIdRef: RefObject<number | null>;
  onChange: (text: string) => void;
  onRemove: () => void;
}) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } =
    useSortable({ id: item.id });

  return (
    <li ref={setNodeRef} className="admin-highlight-row" data-dragging={isDragging || undefined}
      style={{ transform: CSS.Translate.toString(transform), transition }}>
      <button type="button" ref={setActivatorNodeRef} className="admin-icon-button admin-drag-handle"
        {...attributes} {...listeners} title="Drag to reorder"
        aria-label={`Drag ${itemLabel} ${index + 1} to reorder`}><GripVertical size={15} aria-hidden /></button>
      <label className="admin-highlight-input">
        <span className="sr-only">{itemLabel} {index + 1}</span>
        <input name={name} className="field" value={item.text} placeholder={placeholder}
          onKeyDown={(event) => {
            if (event.key !== "Enter" || event.nativeEvent.isComposing) return;
            event.preventDefault();
            onEnter();
          }}
          ref={(input) => {
            if (input && focusIdRef.current === item.id) {
              focusIdRef.current = null;
              input.focus();
            }
          }}
          onChange={(event) => onChange(event.target.value)} />
      </label>
      <div className="admin-highlight-actions">
        <button type="button" className="admin-icon-button admin-button-danger" title={`Remove ${itemLabel}`}
          aria-label={`Remove ${itemLabel} ${index + 1}`} onClick={onRemove}><Trash2 size={15} aria-hidden /></button>
      </div>
    </li>
  );
}

export function AdminHighlightsField({
  initial = [],
  name = "highlights",
  label = "Highlights",
  itemLabel = "highlight",
  emptyText,
  placeholder,
  limit,
  onItemsChange,
}: {
  emptyText?: string;
  placeholder?: string;
  limit?: number;
  /** Controlled use: receives the list on every change, and no form fields are posted. */
  onItemsChange?: (items: string[]) => void;
  initial?: string[];
  name?: string;
  label?: string;
  itemLabel?: string;
}) {
  const dndId = useId();
  const [items, setDrafts] = useState<Draft[]>(() => initial.map((text, id) => ({
    id, text: text.replace(/\r?\n/g, " "),
  })));
  const nextId = useRef(initial.length);
  const focusIdRef = useRef<number | null>(null);
  const add = useRef<HTMLButtonElement>(null);
  const full = limit !== undefined && items.length >= limit;
  const setItems = (update: (current: Draft[]) => Draft[]) => {
    const next = update(items);
    setDrafts(next);
    onItemsChange?.(next.map((entry) => entry.text));
  };
  const insertAfter = (index: number) => {
    if (full) return;
    const id = nextId.current++;
    focusIdRef.current = id;
    setItems((current) => [...current.slice(0, index + 1), { id, text: "" }, ...current.slice(index + 1)]);
  };
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  return (
    <div className="admin-rich-list admin-highlights-field">
      <div className="admin-rich-list-heading">
        <span className="field-label">{label}</span>
        <button ref={add} type="button" className="btn-outline" disabled={full} onClick={() => insertAfter(items.length - 1)}><Plus size={15} aria-hidden /> Add {itemLabel}</button>
      </div>
      {items.length ? (
        <DndContext id={dndId} sensors={sensors} collisionDetection={closestCenter}
          onDragEnd={({ active, over }) => {
            if (!over || active.id === over.id) return;
            setItems((current) => arrayMove(
              current,
              current.findIndex((item) => item.id === active.id),
              current.findIndex((item) => item.id === over.id),
            ));
          }}>
          <SortableContext items={items.map((item) => item.id)} strategy={verticalListSortingStrategy}>
            <ol className="admin-highlight-list">
              {items.map((item, index) => (
                <SortableItem key={item.id} item={item} index={index} name={onItemsChange ? undefined : name} itemLabel={itemLabel}
                  placeholder={placeholder} onEnter={() => insertAfter(index)}
                  focusIdRef={focusIdRef}
                  onChange={(text) => setItems((current) => current.map((entry) =>
                    entry.id === item.id ? { ...entry, text } : entry))}
                  onRemove={() => {
                    setItems((current) => current.filter((entry) => entry.id !== item.id));
                    add.current?.focus();
                  }} />
              ))}
            </ol>
          </SortableContext>
        </DndContext>
      ) : <p className="admin-editor-help">{emptyText ?? `No ${label.toLowerCase()} yet.`}</p>}
    </div>
  );
}
