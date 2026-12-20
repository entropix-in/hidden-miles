"use client";

import { useState } from "react";
import type { SerializedEditorState } from "lexical";
import { RichTextBlock } from "./admin-content-editor";

/** Rich editor for the itinerary terms; the document is posted as JSON in `name`. */
export function AdminTermsEditor({ name, initial }: { name: string; initial: SerializedEditorState }) {
  const [value, setValue] = useState(initial);
  return (
    <div className="admin-day-editor mt-4">
      <input type="hidden" name={name} value={JSON.stringify(value)} />
      <RichTextBlock plain value={initial} label="Terms and conditions" onChange={(editor) => setValue(editor)} />
    </div>
  );
}
