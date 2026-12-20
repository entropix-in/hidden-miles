import { $createParagraphNode, $createTextNode, $getRoot, createEditor, type SerializedEditorState } from "lexical";
import { $createHeadingNode } from "@lexical/rich-text";
import { contentNodes } from "@/lib/lexical-content";
import { parseTermsState } from "@/lib/itinerary-terms";
import { termsSections } from "@/lib/site-text";

/** Editor document for the admin form; legacy plain text becomes headings and paragraphs. */
export function termsEditorState(value: string): SerializedEditorState {
  const stored = parseTermsState(value);
  if (stored) return stored;
  const editor = createEditor({ nodes: contentNodes, onError: (error) => { throw error; } });
  editor.update(() => {
    const root = $getRoot();
    for (const section of termsSections(value)) {
      if (section.title) root.append($createHeadingNode("h3").append($createTextNode(section.title)));
      for (const line of section.body.split("\n").filter((item) => item.trim())) {
        root.append($createParagraphNode().append($createTextNode(line.trim())));
      }
    }
  }, { discrete: true });
  return editor.getEditorState().toJSON();
}

