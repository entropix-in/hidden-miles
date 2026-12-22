"use client";

import { useId, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ArrowUpDown, GripVertical } from "lucide-react";
import { DndContext, KeyboardSensor, PointerSensor, closestCenter, useSensor, useSensors } from "@dnd-kit/core";
import { SortableContext, arrayMove, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { saveOrderAction, type OrderedKind } from "@/app/admin/order-actions";
import { cn } from "@/lib/utils";

type Item = { id: string; label: string };

function Row({ item, position }: { item: Item; position: number }) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({ id: item.id });
  return (
    <li ref={setNodeRef} style={{ transform: CSS.Translate.toString(transform), transition }}
      className={cn("relative flex items-center gap-2 rounded-lg border border-stone-200 bg-white p-1.5", isDragging && "z-10 shadow-lg")}>
      <button type="button" ref={setActivatorNodeRef} {...attributes} {...listeners}
        className="admin-icon-button admin-drag-handle" title="Drag to reorder" aria-label={`Drag ${item.label} to reorder`}>
        <GripVertical size={15} aria-hidden />
      </button>
      <span className="w-6 shrink-0 text-right text-sm tabular-nums text-stone-500">{position}</span>
      <span className="min-w-0 flex-1 truncate text-sm font-medium">{item.label}</span>
    </li>
  );
}

export function AdminReorder({ kind, items, noun }: { kind: OrderedKind; items: Item[]; noun: string }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const dndId = useId();
  const router = useRouter();
  const [order, setOrder] = useState(items);
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );
  if (items.length < 2) return null;

  function open() {
    setOrder(items);
    setError("");
    dialog.current?.showModal();
  }

  function save() {
    startTransition(async () => {
      const result = await saveOrderAction(kind, order.map((item) => item.id));
      if (result.error) return setError(result.error);
      dialog.current?.close();
      router.refresh();
    });
  }

  return (
    <>
      <button type="button" className="btn-outline" onClick={open}>
        <ArrowUpDown className="h-4 w-4" aria-hidden /> Reorder
      </button>
      <dialog ref={dialog} aria-label={`Reorder ${noun}`}
        className="admin-studio admin-confirm-popup m-0 flex-col gap-3 open:flex backdrop:bg-black/40">
        <h2 className="admin-confirm-title">Reorder {noun}</h2>
        <p className="admin-confirm-description">Drag into the order the website should list them.</p>
        <div className="max-h-[55vh] overflow-y-auto">
          <DndContext id={dndId} sensors={sensors} collisionDetection={closestCenter}
            onDragEnd={({ active, over }) => {
              if (!over || active.id === over.id) return;
              setOrder((current) => arrayMove(current, current.findIndex((i) => i.id === active.id), current.findIndex((i) => i.id === over.id)));
            }}>
            <SortableContext items={order.map((item) => item.id)} strategy={verticalListSortingStrategy}>
              <ol className="space-y-1.5">
                {order.map((item, index) => <Row key={item.id} item={item} position={index + 1} />)}
              </ol>
            </SortableContext>
          </DndContext>
        </div>
        {error ? <p role="alert" className="text-sm text-red-700">{error}</p> : null}
        <div className="admin-confirm-actions">
          <button type="button" className="btn-outline" onClick={() => dialog.current?.close()}>Cancel</button>
          <button type="button" className="btn-primary" disabled={pending} onClick={save}>{pending ? "Saving…" : "Save order"}</button>
        </div>
      </dialog>
    </>
  );
}
