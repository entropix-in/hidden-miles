import type { ReactNode } from "react";
import Image from "next/image";
import { type SerializedEditorState, IS_BOLD, IS_CODE, IS_HIGHLIGHT, IS_ITALIC, IS_STRIKETHROUGH, IS_SUBSCRIPT, IS_SUPERSCRIPT, IS_UNDERLINE } from "lexical";
import { isContentLink, type ContentBlock, type GalleryBlock } from "@/lib/content-blocks";
import { GalleryCarousel } from "./gallery-carousel";
import { LightboxGroup } from "./lightbox";
import { mediaPathPattern } from "@/lib/media-path";

type RichNode = {
  type?: string;
  children?: RichNode[];
  text?: string;
  format?: number;
  tag?: string;
  listType?: string;
  start?: number;
  checked?: boolean;
  url?: string;
};

function richNode(node: RichNode, key: number, depth: number, inline = false): ReactNode {
  if (!node || depth > 20) return null;
  const children = Array.isArray(node.children)
    ? node.children.map((child, index) => richNode(child, index, depth + 1, inline))
    : null;

  if (inline && ["paragraph", "heading", "quote", "list", "listitem"].includes(node.type ?? "")) {
    return <span key={key}>{children}</span>;
  }

  switch (node.type) {
    case "paragraph": return <p key={key}>{children}</p>;
    case "heading": {
      const Tag = node.tag === "h4" ? "h4" : "h3";
      return <Tag key={key}>{children}</Tag>;
    }
    case "quote": return <blockquote key={key}>{children}</blockquote>;
    case "list":
      return node.listType === "number"
        ? <ol key={key} start={Number.isInteger(node.start) ? node.start : 1}>{children}</ol>
        : <ul key={key} className={node.listType === "check" ? "content-checklist" : undefined}>{children}</ul>;
    case "listitem":
      return <li key={key}>
        {typeof node.checked === "boolean" && <>
          <span className="content-check" data-checked={node.checked || undefined} aria-hidden="true">✓</span>
          <span className="sr-only">{node.checked ? "Checked: " : "Unchecked: "}</span>
        </>}
        {children}
      </li>;
    case "autolink":
    case "link":
      return typeof node.url === "string" && isContentLink(node.url)
        ? <a key={key} href={node.url}>{children}</a> : <span key={key}>{children}</span>;
    case "linebreak": return <br key={key} />;
    case "tab":
    case "text": {
      if (typeof node.text !== "string") return null;
      const format = typeof node.format === "number" ? node.format : 0;
      let text: ReactNode = node.text;
      if (format & IS_BOLD) text = <strong>{text}</strong>;
      if (format & IS_ITALIC) text = <em>{text}</em>;
      if (format & IS_STRIKETHROUGH) text = <s>{text}</s>;
      if (format & IS_UNDERLINE) text = <u>{text}</u>;
      if (format & IS_CODE) text = <code>{text}</code>;
      if (format & IS_SUBSCRIPT) text = <sub>{text}</sub>;
      if (format & IS_SUPERSCRIPT) text = <sup>{text}</sup>;
      if (format & IS_HIGHLIGHT) text = <mark>{text}</mark>;
      return <span key={key}>{text}</span>;
    }
    default: return null;
  }
}

function GalleryBlockView({ block }: { block: GalleryBlock }) {
  const photos = block.photos.filter((photo) => mediaPathPattern.test(photo.url));
  if (!photos.length) return null;
  const columns = block.columns;
  if (block.display === "carousel") return <GalleryCarousel photos={photos} columns={columns ?? 1} />;
  const full = columns === 1;
  return (
    <LightboxGroup className="page-content-gallery" data-columns={columns} photos={photos.map((photo) => ({ src: photo.url, alt: photo.alt }))}>
      {photos.map((photo, position) => (
        <button type="button" key={position} data-lightbox={position} className="block"
          aria-label={`View ${photo.alt || `photo ${position + 1}`} full screen`}>
        <Image src={photo.url} alt={photo.alt} width={full ? 1280 : 640} height={full ? 720 : 480}
          sizes={full ? "(min-width: 1024px) 720px, 90vw"
            : columns ? `(min-width: 640px) ${Math.round(70 / columns)}vw, 45vw` : "(min-width: 640px) 40vw, 90vw"} />
        </button>
      ))}
    </LightboxGroup>
  );
}

export function PageContentBlocks({ blocks }: { blocks?: ContentBlock[] }) {
  if (!blocks?.length) return null;

  return (
    <div className="page-content-blocks">
      {blocks.map((block, index) => block.type === "text"
        ? <div className="page-rich-text" key={index}>
            {block.editor.root.children.map((node, position) => richNode(node, position, 0))}
          </div>
        : <GalleryBlockView key={index} block={block} />)}
    </div>
  );
}


export function RichFieldText({ editor, fallback }: { editor?: SerializedEditorState; fallback: string }) {
  if (!editor) return fallback;
  return editor.root.children.map((node, index) => (
    <span key={index}>
      {index > 0 && <br />}
      {richNode(node, index, 0, true)}
    </span>
  ));
}
