"use client";

import { useState } from "react";
import { AdminCheckbox } from "./admin-checkbox";
import { AdminFaqList } from "./admin-faq-list";
import type { Faq } from "@/lib/faqs";

/** A package follows the standard questions until it is given its own. */
export function AdminTourFaqs({ initial, standard, type, hidden: initialHidden = false }: { initial?: Faq[]; standard: Faq[]; type: NonNullable<Faq["audience"]>; hidden?: boolean }) {
  const [own, setOwn] = useState(Boolean(initial));
  const [hidden, setHidden] = useState(initialHidden);
  return (
    <section className="admin-form-panel">
      <h2 className="text-base font-medium text-(--studio-text)">Good to know</h2>
      <p className="admin-editor-help mt-1">
        {hidden ? "Hidden on this package page."
          : own ? "These questions show on this package only. With none, the section is hidden."
          : "Using the standard questions from Settings."}
      </p>
      <div className="mt-3 flex flex-wrap items-center gap-x-8 gap-y-2">
        <AdminCheckbox name="hideFaqs" checked={hidden} onCheckedChange={setHidden}
          label="Hide this section on the package page" />
        <AdminCheckbox name="ownFaqs" checked={own} onCheckedChange={setOwn}
          label="Use different questions for this package" />
      </div>
      {/* Stays in the form while hidden, so saving keeps the package's questions. */}
      {own ? <div hidden={hidden}><AdminFaqList name="faqs" initial={(initial ?? standard.filter((faq) => !faq.audience || faq.audience === type))
        .map(({ question, answer }) => ({ question, answer }))} /></div> : null}
    </section>
  );
}
