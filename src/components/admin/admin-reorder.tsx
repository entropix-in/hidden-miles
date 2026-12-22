"use client";

import { useId, useState, useTransition } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { Dialog } from "@base-ui/react/dialog";
import { ArrowUpDown, GripVertical, ImageIcon, Search, X } from "lucide-react";
import { DndContext, KeyboardSensor, PointerSensor, closestCenter, useSensor, useSensors } from "@dnd-kit/core";
import { SortableContext, arrayMove, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { saveOrderAction, type OrderedKind } from "@/app/admin/order-actions";
import { cn, imageUrl } from "@/lib/utils";
import { AdminSelect } from "./admin-select";
import { AdminTourStatusBadge } from "./admin-tour-status";
import type { TourStatus } from "@/data/tours";

type Item = { id: string; label: string; image?: string; detail?: string; status?: TourStatus; facets?: Record<string, string> };
type Filter = { key: string; label: string; all: string; options: Array<[value: string, label: string]> };

function Row({ item, position }: { item: Item; position: number }) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({ id: item.id });
  return (
    <li ref={setNodeRef} style={{ transform: CSS.Translate.toString(transform && { ...transform, x: 0 }), transition }}
      className={cn("relative flex items-center gap-2 rounded-[0.75rem] border border-stone-200 bg-white p-2", isDragging && "z-10 shadow-lg")}>
      <button type="button" ref={setActivatorNodeRef} {...attributes} {...listeners}
        className="admin-icon-button admin-drag-handle" title="Drag to reorder" aria-label={`Drag ${item.label} to reorder`}>
        <GripVertical size={15} aria-hidden />
      </button>
      <span className="w-5 shrink-0 text-right text-sm tabular-nums text-stone-500">{position}</span>
      <span className="relative grid h-12 w-16 shrink-0 place-items-center overflow-hidden rounded-[0.5rem] bg-sand-200 text-stone-500">
        {item.image ? <Image src={imageUrl(item.image, 160)} alt="" fill sizes="64px" className="object-cover" draggable={false} />
          : <ImageIcon size={16} aria-hidden />}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-medium">{item.label}</span>
        {item.detail ? <span className="block truncate text-xs text-stone-500">{item.detail}</span> : null}
      </span>
      {item.status && item.status !== "published" ? <AdminTourStatusBadge status={item.status} /> : null}
    </li>
  );
}

export function AdminReorder({ kind, items, noun, filters = [], initial = {} }: {
  kind: OrderedKind; items: Item[]; noun: string; filters?: Filter[];
  /** The list page's current filters, keyed like `filters`, plus `q` for the search. */
  initial?: Record<string, string>;
}) {
  const [isOpen, setOpen] = useState(false);
  const dndId = useId();
  const router = useRouter();
  const [order, setOrder] = useState(items);
  const [error, setError] = useState("");
  const [picked, setPicked] = useState(initial);
  const [pending, startTransition] = useTransition();
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );
  if (items.length < 2) return null;

  const search = (picked.q ?? "").trim().toLowerCase();
  const matches = (item: Item) =>
    (!search || `${item.label} ${item.detail ?? ""}`.toLowerCase().includes(search)) &&
    filters.every(({ key }) => !picked[key] || item.facets?.[key] === picked[key]);
  const visible = order.filter(matches);

  /** Rearranges the rows on screen among their own places; hidden ones stay put. */
  function move(from: string, to: string) {
    setOrder((current) => {
      const shown = current.filter(matches);
      const moved = arrayMove(shown, shown.findIndex((i) => i.id === from), shown.findIndex((i) => i.id === to));
      let next = 0;
      return current.map((item) => (matches(item) ? moved[next++] : item));
    });
  }

  function onOpenChange(next: boolean) {
    if (next) {
      setOrder(items);
      setError("");
      setPicked(initial);
    }
    setOpen(next);
  }

  function save() {
    startTransition(async () => {
      const result = await saveOrderAction(kind, order.map((item) => item.id));
      if (result.error) return setError(result.error);
      setOpen(false);
      router.refresh();
    });
  }

  return (
    <Dialog.Root open={isOpen} onOpenChange={onOpenChange} disablePointerDismissal>
      <Dialog.Trigger className="btn-outline">
        <ArrowUpDown className="h-4 w-4" aria-hidden /> Reorder
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Backdrop className="admin-drawer-backdrop" />
        {/* The drawer would otherwise swallow the arrow keys that move a picked-up row. */}
        <Dialog.Popup className="admin-studio admin-drawer admin-reorder-drawer"
          onKeyDown={(event) => event.preventBaseUIHandler()}>
          <header className="admin-drawer-header">
            <Dialog.Title>Reorder {noun}</Dialog.Title>
            <Dialog.Close className="admin-icon-button" aria-label="Close"><X size={18} /></Dialog.Close>
          </header>
          <div className="mb-3 grid grid-cols-2 gap-2">
            <span className="admin-search-field col-span-2"><Search size={16} aria-hidden />
              <input className="field" type="search" aria-label={`Search ${noun}`} placeholder={`Search ${noun}`}
                value={picked.q ?? ""} onChange={(event) => setPicked({ ...picked, q: event.target.value })} />
            </span>
            {filters.map((filter) => (
              <AdminSelect key={filter.key} aria-label={filter.label} value={picked[filter.key] ?? ""}
                onValueChange={(value) => setPicked({ ...picked, [filter.key]: value })}>
                <option value="">{filter.all}</option>
                {filter.options.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
              </AdminSelect>
            ))}
          </div>
          <div className="min-h-0 flex-1 overflow-x-hidden overflow-y-auto overscroll-contain">
            <DndContext id={dndId} sensors={sensors} collisionDetection={closestCenter}
              onDragEnd={({ active, over }) => {
                if (over && active.id !== over.id) move(String(active.id), String(over.id));
              }}>
              <SortableContext items={visible.map((item) => item.id)} strategy={verticalListSortingStrategy}>
                <ol className="space-y-2">
                  {visible.map((item) => <Row key={item.id} item={item} position={order.indexOf(item) + 1} />)}
                </ol>
              </SortableContext>
            </DndContext>
            {!visible.length ? <p className="admin-editor-help py-6 text-center">No {noun} match.</p> : null}
          </div>
          {error ? <p role="alert" className="mt-3 text-sm text-red-700">{error}</p> : null}
          <div className="admin-form-footer mt-3 flex justify-end gap-2">
            <Dialog.Close className="btn-outline">Cancel</Dialog.Close>
            <button type="button" className="btn-primary" disabled={pending} onClick={save}>{pending ? "Saving…" : "Save order"}</button>
          </div>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
