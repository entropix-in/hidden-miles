"use client";

import { useState, type ComponentProps } from "react";
import { Pencil, Trash2 } from "lucide-react";
import { deleteDepartureAction } from "@/app/admin/actions";
import { AdminDepartureEditor } from "./admin-departure-editor";
import { AdminRowMenu } from "./admin-row-menu";

type EditorProps = ComponentProps<typeof AdminDepartureEditor>;

export function AdminDepartureRowActions({ label, defaultOpen, ...editor }: Omit<EditorProps, "open" | "onOpenChange"> & {
  departure: NonNullable<EditorProps["departure"]>; label: string;
}) {
  const [editing, setEditing] = useState(Boolean(defaultOpen));
  const { departure, returnTo } = editor;
  return (
    <>
      <AdminRowMenu label={`Actions for ${label}`} items={[
        { label: "Edit", icon: <Pencil size={15} aria-hidden />, onSelect: () => setEditing(true) },
        { label: "Delete", icon: <Trash2 size={15} aria-hidden />, action: deleteDepartureAction,
          fields: { id: departure._id, tourSlug: departure.tourSlug, returnTo },
          confirm: { title: "Delete departure?", description: `Delete the departure on ${label}?` } },
      ]} />
      <AdminDepartureEditor {...editor} open={editing} onOpenChange={setEditing} />
    </>
  );
}
