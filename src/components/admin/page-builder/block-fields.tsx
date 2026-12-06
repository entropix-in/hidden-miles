"use client";

import { useId, useState } from "react";
import Image from "next/image";
import { ArrowDown, ArrowUp, ChevronDown, Plus, Trash2, X } from "lucide-react";
import type { SerializedEditorState } from "lexical";
import { AdminSelect } from "@/components/admin/admin-select";
import { AdminCheckbox } from "@/components/admin/admin-checkbox";
import { AdminPhotoUpload } from "@/components/admin/admin-photo-upload";
import { RichTextBlock, blocksToState, stateToBlocks } from "@/components/admin/admin-content-editor";
import { HeadingField } from "./heading-field";
import { blockIcons } from "@/components/site/block-icon";
import type { ContentBlock } from "@/lib/content-blocks";
import { blockIconNames, isBlockLink, type BlockField, type LinkValue } from "@/lib/page-blocks";

export type CatalogOption = { slug: string; label: string; image?: string };
export type BuilderCatalog = Record<"destinations" | "tours" | "experiences", CatalogOption[]>;

type Data = Record<string, unknown>;

export function FieldsEditor({ fields, value, onChange, catalog, idPrefix }: {
  fields: BlockField[];
  value: Data;
  onChange: (next: Data) => void;
  catalog: BuilderCatalog;
  idPrefix: string;
}) {
  return (
    <div className="admin-block-fields">
      {fields.filter((field) => {
        if (!field.showIf) return true;
        const other = String(value[field.showIf.key] ?? "");
        return field.showIf.is !== undefined ? other === field.showIf.is : other !== field.showIf.not;
      }).map((field) => (
        <div key={field.key} className="admin-block-field" data-half={field.half || undefined}>
          <FieldInput field={field} value={value[field.key]} catalog={catalog} id={`${idPrefix}-${field.key}`}
            onChange={(next) => onChange({ ...value, [field.key]: next })} />
          {field.help && field.kind !== "toggle" ? <p className="admin-field-hint">{field.help}</p> : null}
        </div>
      ))}
    </div>
  );
}

function FieldInput({ field, value, onChange, catalog, id }: {
  field: BlockField;
  value: unknown;
  onChange: (next: unknown) => void;
  catalog: BuilderCatalog;
  id: string;
}) {
  const text = typeof value === "string" ? value : "";
  switch (field.kind) {
    case "text":
      return (
        <>
          <label className="field-label" htmlFor={id}>{field.label}</label>
          <input id={id} className="field" value={text} maxLength={field.max} placeholder={field.placeholder}
            onChange={(event) => onChange(event.target.value)} />
        </>
      );
    case "textarea":
      return (
        <>
          <label className="field-label" htmlFor={id}>{field.label}</label>
          <textarea id={id} className="field admin-block-textarea" rows={3} value={text} maxLength={field.max}
            placeholder={field.placeholder} onChange={(event) => onChange(event.target.value)} />
        </>
      );
    case "rich":
      return (
        <div className="admin-rich-field">
          <span className="field-label">{field.label}</span>
          <div className="admin-day-editor">
            <RichTextBlock compact label={field.label} value={(value as SerializedEditorState | null) ?? null}
              onChange={(editor, plain) => onChange(plain.trim() ? editor : null)} />
          </div>
        </div>
      );
    case "heading":
      return <HeadingField label={field.label} placeholder={field.placeholder} value={value as SerializedEditorState | null} onChange={onChange} />;
    case "choice":
      return (
        <>
          <span className="field-label" id={`${id}-label`}>{field.label}</span>
          <div className="admin-choice" role="radiogroup" aria-labelledby={`${id}-label`}>
            {field.options.map((option) => (
              <button key={option.value} type="button" role="radio" aria-checked={(text || field.options[0].value) === option.value}
                onClick={() => onChange(option.value)}>{option.label}</button>
            ))}
          </div>
        </>
      );
    case "document":
      return <DocumentField label={field.label} value={value} onChange={onChange} />;
    case "image":
      return <ImageField label={field.label} value={text} onChange={onChange} />;
    case "select":
      return (
        <>
          <span className="field-label" id={`${id}-label`}>{field.label}</span>
          <AdminSelect aria-label={field.label} value={text || field.options[0].value} onValueChange={onChange}>
            {field.options.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
          </AdminSelect>
        </>
      );
    case "toggle":
      return (
        <div className="admin-block-toggle">
          <AdminCheckbox label={field.label} checked={value === true} onCheckedChange={onChange} />
          {field.help ? <p className="admin-field-hint">{field.help}</p> : null}
        </div>
      );
    case "link":
      return <LinkField label={field.label} placeholder={field.placeholder} id={id} value={value as LinkValue | undefined} onChange={onChange} />;
    case "icon":
      return <IconField label={field.label} value={text} onChange={onChange} />;
    case "refs":
      return <RefsField label={field.label} options={catalog[field.source]} max={field.max}
        value={Array.isArray(value) ? (value as string[]) : []} onChange={onChange} />;
    case "list":
      return <ListField field={field} value={Array.isArray(value) ? (value as Data[]) : []} onChange={onChange} catalog={catalog} id={id} />;
  }
}

function DocumentField({ label, value, onChange }: { label: string; value: unknown; onChange: (next: unknown) => void }) {
  const [initial] = useState(() => blocksToState(Array.isArray(value) ? (value as ContentBlock[]) : []));
  return (
    <div>
      <span className="field-label">{label}</span>
      <div className="admin-block">
        <RichTextBlock value={initial} label={label} gallery onChange={(next) => onChange(stateToBlocks(next))} />
      </div>
    </div>
  );
}

function ImageField({ label, value, onChange }: { label: string; value: string; onChange: (next: unknown) => void }) {
  return (
    <div className="admin-block-image">
      <AdminPhotoUpload label={label} value={value || undefined} onUpload={([url]) => onChange(url)} />
      {value ? (
        <button type="button" className="admin-text-action" onClick={() => onChange("")}>Remove photo</button>
      ) : (
        <p className="admin-field-hint">No photo yet — a destination photo is shown until you add one.</p>
      )}
    </div>
  );
}

function LinkField({ label, placeholder, value, onChange, id }: {
  label: string; placeholder?: string; value?: LinkValue; onChange: (next: unknown) => void; id: string;
}) {
  const link = { label: value?.label ?? "", href: value?.href ?? "" };
  const invalid = Boolean(link.href) && !isBlockLink(link.href);
  return (
    <fieldset className="admin-block-link">
      <legend className="field-label">{label}</legend>
      <div className="admin-block-link-row">
        <label className="sr-only" htmlFor={`${id}-label`}>{label} text</label>
        <input id={`${id}-label`} className="field" placeholder="Button text" maxLength={60} value={link.label}
          onChange={(event) => onChange({ ...link, label: event.target.value })} />
        <label className="sr-only" htmlFor={`${id}-href`}>{label} link</label>
        <input id={`${id}-href`} className="field" placeholder={placeholder ?? "/page or https://…"} value={link.href}
          aria-invalid={invalid || undefined} onChange={(event) => onChange({ ...link, href: event.target.value })} />
      </div>
      {invalid ? <p className="field-error">Use a site path like /tours, a full https:// link, mailto: or tel:.</p> : null}
    </fieldset>
  );
}

function IconField({ label, value, onChange }: { label: string; value: string; onChange: (next: unknown) => void }) {
  const [open, setOpen] = useState(false);
  const Current = blockIcons[value as keyof typeof blockIcons] ?? blockIcons.sparkles;
  return (
    <div>
      <span className="field-label">{label}</span>
      <button type="button" className="btn-outline admin-icon-trigger" aria-expanded={open} onClick={() => setOpen(!open)}>
        <Current size={16} aria-hidden /> {value || "sparkles"} <ChevronDown size={14} aria-hidden />
      </button>
      {open ? (
        <div className="admin-icon-grid" role="radiogroup" aria-label={label}>
          {blockIconNames.map((name) => {
            const Icon = blockIcons[name];
            return (
              <button key={name} type="button" role="radio" aria-checked={name === value} title={name} aria-label={name}
                onClick={() => { onChange(name); setOpen(false); }}>
                <Icon size={17} aria-hidden />
              </button>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}

function RefsField({ label, options, value, max, onChange }: {
  label: string; options: CatalogOption[]; value: string[]; max: number; onChange: (next: unknown) => void;
}) {
  const chosen = value.flatMap((slug) => options.filter((option) => option.slug === slug));
  const remaining = options.filter((option) => !value.includes(option.slug));
  const move = (from: number, to: number) => {
    const next = [...value];
    [next[from], next[to]] = [next[to], next[from]];
    onChange(next);
  };
  return (
    <div>
      <span className="field-label">{label}</span>
      {chosen.length ? (
        <ol className="admin-refs">
          {chosen.map((option, index) => (
            <li key={option.slug}>
              {option.image ? <Image src={option.image} alt="" width={40} height={30} unoptimized /> : null}
              <span>{option.label}</span>
              {max > 1 ? <>
                <button type="button" className="admin-icon-button" disabled={!index} aria-label={`Move ${option.label} up`} onClick={() => move(index, index - 1)}><ArrowUp size={14} /></button>
                <button type="button" className="admin-icon-button" disabled={index === chosen.length - 1} aria-label={`Move ${option.label} down`} onClick={() => move(index, index + 1)}><ArrowDown size={14} /></button>
              </> : null}
              <button type="button" className="admin-icon-button" aria-label={`Remove ${option.label}`}
                onClick={() => onChange(value.filter((slug) => slug !== option.slug))}><X size={14} /></button>
            </li>
          ))}
        </ol>
      ) : null}
      {value.length < max && remaining.length ? (
        <AdminSelect aria-label={`Add to ${label}`} value="" onValueChange={(slug) => slug && onChange(max === 1 ? [slug] : [...value, slug])}>
          <option value="">{max === 1 ? "Choose…" : "Add…"}</option>
          {remaining.map((option) => <option key={option.slug} value={option.slug}>{option.label}</option>)}
        </AdminSelect>
      ) : null}
    </div>
  );
}

function blankItem(fields: BlockField[]): Data {
  return Object.fromEntries(fields.map((field) => [field.key,
    field.kind === "list" || field.kind === "refs" ? []
      : field.kind === "link" ? { label: "", href: "" }
      : field.kind === "toggle" ? false
      : field.kind === "rich" ? null
      : field.kind === "select" ? field.options[0].value
      : field.kind === "icon" ? "sparkles" : ""]));
}

function ListField({ field, value, onChange, catalog, id }: {
  field: Extract<BlockField, { kind: "list" }>; value: Data[]; onChange: (next: unknown) => void; catalog: BuilderCatalog; id: string;
}) {
  const listId = useId();
  // Stable keys so rich editors keep their state while items move.
  const [keys, setKeys] = useState(() => value.map((_, index) => `${listId}-${index}`));
  const [open, setOpen] = useState<string | null>(null);
  const itemKeys = keys.length === value.length ? keys : value.map((_, index) => keys[index] ?? `${listId}-x${index}`);

  const update = (items: Data[], nextKeys: string[]) => { setKeys(nextKeys); onChange(items); };
  const move = (from: number, to: number) => {
    const items = [...value]; const nextKeys = [...itemKeys];
    [items[from], items[to]] = [items[to], items[from]];
    [nextKeys[from], nextKeys[to]] = [nextKeys[to], nextKeys[from]];
    update(items, nextKeys);
  };
  const title = (item: Data, index: number) => {
    const raw = item[field.titleKey];
    const label = typeof raw === "string" ? raw : (raw as LinkValue | undefined)?.label;
    const linkLabel = (item.link as LinkValue | undefined)?.label;
    return label || linkLabel || `${field.itemLabel[0].toUpperCase()}${field.itemLabel.slice(1)} ${index + 1}`;
  };

  return (
    <div className="admin-block-list">
      <span className="field-label">{field.label} <span className="admin-count">{value.length}/{field.max}</span></span>
      <ul>
        {value.map((item, index) => {
          const key = itemKeys[index];
          const expanded = open === key;
          return (
            <li key={key} data-open={expanded || undefined}>
              <div className="admin-block-list-head">
                <button type="button" className="admin-block-list-toggle" aria-expanded={expanded} onClick={() => setOpen(expanded ? null : key)}>
                  <ChevronDown size={15} aria-hidden />
                  <span>{title(item, index)}</span>
                </button>
                <button type="button" className="admin-icon-button" disabled={!index} aria-label={`Move ${field.itemLabel} ${index + 1} up`} onClick={() => move(index, index - 1)}><ArrowUp size={14} /></button>
                <button type="button" className="admin-icon-button" disabled={index === value.length - 1} aria-label={`Move ${field.itemLabel} ${index + 1} down`} onClick={() => move(index, index + 1)}><ArrowDown size={14} /></button>
                <button type="button" className="admin-icon-button admin-button-danger" aria-label={`Remove ${field.itemLabel} ${index + 1}`}
                  onClick={() => update(value.filter((_, at) => at !== index), itemKeys.filter((_, at) => at !== index))}><Trash2 size={14} /></button>
              </div>
              {expanded ? (
                <FieldsEditor fields={field.fields} value={item} catalog={catalog} idPrefix={`${id}-${index}`}
                  onChange={(next) => onChange(value.map((current, at) => (at === index ? next : current)))} />
              ) : null}
            </li>
          );
        })}
      </ul>
      {value.length < field.max ? (
        <button type="button" className="btn-outline admin-block-list-add" onClick={() => {
          const key = `${listId}-n${Date.now()}`;
          update([...value, blankItem(field.fields)], [...itemKeys, key]);
          setOpen(key);
        }}>
          <Plus size={15} aria-hidden /> Add {field.itemLabel}
        </button>
      ) : null}
    </div>
  );
}
