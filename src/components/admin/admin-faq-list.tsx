"use client";

import { useId, useRef, useState } from "react";
import { ArrowUp, Plus, Trash2 } from "lucide-react";
import { AdminSelect } from "./admin-select";
import { MAX_FAQS, type Faq } from "@/lib/faqs";

/** Editable question list, submitted as JSON under `name`. */
export function AdminFaqList({ name, initial, byType = false }: {
  name: string;
  initial: Faq[];
  /** The standard list serves both package types, so each question can be limited to one. */
  byType?: boolean;
}) {
  const [rows, setRows] = useState(() => initial.map((faq, id) => ({ ...faq, id })));
  const nextId = useRef(initial.length);
  const baseId = useId();
  const update = (id: number, patch: Partial<Faq>) =>
    setRows((current) => current.map((row) => (row.id === id ? { ...row, ...patch } : row)));

  return (
    <div className="mt-4 grid gap-3">
      <input type="hidden" name={name} value={JSON.stringify(rows.map(({ question, answer, audience }) => ({ question, answer, audience })))} />
      {rows.map((row, index) => (
        <div key={row.id} className="grid gap-3 rounded-2xl border border-stone-200 bg-sand-50 p-4">
          <div className={`grid gap-3 sm:items-end ${byType ? "sm:grid-cols-[minmax(0,1fr)_12rem_auto]" : "sm:grid-cols-[minmax(0,1fr)_auto]"}`}>
            <label className="block">
              <span className="field-label">Question {index + 1}</span>
              <input value={row.question} required maxLength={200} className="field"
                onChange={(event) => update(row.id, { question: event.target.value })} />
            </label>
            {byType ? (
              <label className="block">
                <span className="field-label">Show on</span>
                <AdminSelect value={row.audience ?? ""}
                  onValueChange={(value) => update(row.id, { audience: (value || undefined) as Faq["audience"] })}>
                  <option value="">All packages</option>
                  <option value="group">Group tours</option>
                  <option value="private">Private tours</option>
                </AdminSelect>
              </label>
            ) : null}
            <div className="flex gap-2">
              <button type="button" className="admin-icon-button" disabled={!index} title="Move up"
                aria-label={`Move question ${index + 1} up`}
                onClick={() => setRows((current) => {
                  const next = [...current];
                  [next[index - 1], next[index]] = [next[index], next[index - 1]];
                  return next;
                })}><ArrowUp size={15} aria-hidden /></button>
              <button type="button" className="admin-icon-button admin-button-danger" title="Remove question"
                aria-label={`Remove question ${index + 1}`}
                onClick={() => setRows((current) => current.filter((entry) => entry.id !== row.id))}><Trash2 size={15} aria-hidden /></button>
            </div>
          </div>
          <label className="block" htmlFor={`${baseId}-${row.id}`}>
            <span className="field-label">Answer</span>
            <textarea id={`${baseId}-${row.id}`} value={row.answer} required maxLength={1000} rows={3} className="field"
              onChange={(event) => update(row.id, { answer: event.target.value })} />
          </label>
        </div>
      ))}
      <div>
        <button type="button" className="btn-outline" disabled={rows.length >= MAX_FAQS}
          onClick={() => setRows((current) => [...current, { id: nextId.current++, question: "", answer: "" }])}>
          <Plus size={15} aria-hidden /> Add question
        </button>
      </div>
      <p className="admin-editor-help">Type {"{payments}"} in an answer to insert the package&apos;s payment options.</p>
    </div>
  );
}
