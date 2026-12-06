"use client";

import { useEffect, useState } from "react";
import { Highlighter } from "lucide-react";
import { $getRoot, $getSelection, $isRangeSelection, FORMAT_TEXT_COMMAND, type SerializedEditorState } from "lexical";
import { LexicalComposer } from "@lexical/react/LexicalComposer";
import { useLexicalComposerContext } from "@lexical/react/LexicalComposerContext";
import { ContentEditable } from "@lexical/react/LexicalContentEditable";
import { RichTextPlugin } from "@lexical/react/LexicalRichTextPlugin";
import { LexicalErrorBoundary } from "@lexical/react/LexicalErrorBoundary";
import { HistoryPlugin } from "@lexical/react/LexicalHistoryPlugin";
import { OnChangePlugin } from "@lexical/react/LexicalOnChangePlugin";

function AccentButton() {
  const [editor] = useLexicalComposerContext();
  const [active, setActive] = useState(false);
  useEffect(() => editor.registerUpdateListener(({ editorState }) => editorState.read(() => {
    const selection = $getSelection();
    setActive($isRangeSelection(selection) && selection.hasFormat("highlight"));
  })), [editor]);
  return (
    <button type="button" className="admin-heading-accent" aria-pressed={active}
      title="Accent: the highlighted script style" onMouseDown={(event) => event.preventDefault()}
      onClick={() => editor.dispatchCommand(FORMAT_TEXT_COMMAND, "highlight")}>
      <Highlighter size={14} aria-hidden /> Accent
    </button>
  );
}

/** A one-or-two line heading where selected words can be marked as the accent. */
export function HeadingField({ label, value, placeholder, onChange }: {
  label: string;
  value: SerializedEditorState | null;
  placeholder?: string;
  onChange: (value: SerializedEditorState | null) => void;
}) {
  const [empty, setEmpty] = useState(!value);
  return (
    <div className="admin-heading-field">
      <LexicalComposer initialConfig={{
        namespace: "BlockHeading",
        theme: { text: { highlight: "admin-heading-accent-text" }, paragraph: "admin-heading-line" },
        onError: (error) => { throw error; },
        editorState: value ? JSON.stringify(value) : undefined,
      }}>
        <div className="admin-heading-top">
          <span className="field-label">{label}</span>
          <AccentButton />
        </div>
        <div className="admin-heading-area">
          <RichTextPlugin ErrorBoundary={LexicalErrorBoundary}
            contentEditable={<ContentEditable aria-label={label} className="admin-heading-input" />} />
          {empty ? <span className="admin-heading-placeholder" aria-hidden>{placeholder ?? "Write a heading"}</span> : null}
        </div>
        <HistoryPlugin />
        <OnChangePlugin ignoreSelectionChange onChange={(state) => {
          const text = state.read(() => $getRoot().getTextContent().trim());
          setEmpty(!text);
          onChange(text ? state.toJSON() : null);
        }} />
      </LexicalComposer>
      <p className="admin-field-hint">Enter starts a new line. Select words, then Accent to highlight.</p>
    </div>
  );
}
