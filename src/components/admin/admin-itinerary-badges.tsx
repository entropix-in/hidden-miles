"use client";

import { createElement, useId, useRef, useState } from "react";
import { Popover } from "@base-ui/react/popover";
import { Ban, Pencil, Plus, Wand2 } from "lucide-react";
import { badgeIcons, iconForBadge, NO_BADGE_ICON } from "@/lib/badge-icons";
import type { ItineraryBadge, ItineraryBadgeKind } from "@/data/tours";

const quickBadges: ItineraryBadge[] = [
  { label: "Breakfast", kind: "meal" },
  { label: "Lunch", kind: "meal" },
  { label: "Dinner", kind: "meal" },
  { label: "Transfer", kind: "travel" },
  { label: "Overnight stay", kind: "stay" },
  { label: "Free time", kind: "leisure" },
];

function kindForLabel(label: string): ItineraryBadgeKind {
  return (
    quickBadges.find(
      (badge) => badge.label.toLowerCase() === label.toLowerCase(),
    )?.kind ?? "experience"
  );
}

function glyph(badge: ItineraryBadge) {
  const icon = iconForBadge(badge);
  return icon && createElement(icon, { size: 15, "aria-hidden": true });
}

function BadgeEditor({ badge, badges, onSave, onRemove }: {
  badge?: ItineraryBadge;
  badges: ItineraryBadge[];
  onSave: (badge: ItineraryBadge) => void;
  onRemove?: () => void;
}) {
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const [label, setLabel] = useState("");
  const [icon, setIcon] = useState<string | undefined>();
  const draft = (): ItineraryBadge => {
    const trimmed = label.trim();
    return icon ? { label: trimmed, kind: kindForLabel(trimmed), icon } : { label: trimmed, kind: kindForLabel(trimmed) };
  };
  const duplicate = (candidate: string) => badges.some((item) =>
    item !== badge && item.label.toLowerCase() === candidate.toLowerCase());

  function save(candidate: ItineraryBadge) {
    if (!candidate.label || duplicate(candidate.label)) return;
    onSave(candidate);
    setOpen(false);
  }

  return (
    <Popover.Root open={open} onOpenChange={(next) => {
      if (next) {
        setLabel(badge?.label ?? "");
        setIcon(badge?.icon);
      }
      setOpen(next);
    }}>
      <Popover.Trigger type="button" className={badge ? "admin-day-badge" : "btn-outline"}
        aria-label={badge ? `Edit ${badge.label} badge` : undefined} disabled={!badge && badges.length >= 8}>
        {badge ? <>{glyph(badge)}{badge.label}<Pencil size={13} aria-hidden /></> : <><Plus size={15} aria-hidden /> Add badge</>}
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Positioner sideOffset={6} className="admin-editor-positioner">
          <Popover.Popup className="admin-studio admin-editor-popover" initialFocus={input}>
            {!badge && (
              <div className="mb-3">
                <p className="field-label">Quick add</p>
                <div className="flex flex-wrap gap-2">
                  {quickBadges.map((preset) => (
                    <button type="button" key={preset.label} className="admin-day-badge"
                      disabled={duplicate(preset.label)} onClick={() => save(preset)}>
                      {glyph(preset)}
                      {preset.label}
                    </button>
                  ))}
                </div>
              </div>
            )}
            <label className="field-label" htmlFor={id}>{badge ? "Badge label" : "Custom badge"}</label>
            <input ref={input} id={id} className="field" value={label} maxLength={40}
              onChange={(event) => setLabel(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter" && !event.nativeEvent.isComposing) {
                  event.preventDefault();
                  save(draft());
                }
              }} />
            <fieldset className="mt-3">
              <legend className="field-label">Icon</legend>
              <div className="admin-badge-icons">
                <button type="button" aria-pressed={!icon} title="Automatic" aria-label="Automatic icon"
                  onClick={() => setIcon(undefined)}><Wand2 size={16} aria-hidden /></button>
                <button type="button" aria-pressed={icon === NO_BADGE_ICON} title="No icon" aria-label="No icon"
                  onClick={() => setIcon(NO_BADGE_ICON)}><Ban size={16} aria-hidden /></button>
                {Object.entries(badgeIcons).map(([key, { icon: Icon, label: name }]) => (
                  <button type="button" key={key} aria-pressed={icon === key} title={name} aria-label={name}
                    onClick={() => setIcon(key)}><Icon size={16} aria-hidden /></button>
                ))}
              </div>
            </fieldset>
            <div className="admin-popover-actions">
              {onRemove && <button type="button" className="btn-outline admin-button-danger"
                onClick={() => { onRemove(); setOpen(false); }}>Remove</button>}
              <button type="button" className="btn-primary" disabled={!label.trim() || duplicate(label.trim())}
                onClick={() => save(draft())}>{badge ? "Save badge" : "Add custom badge"}</button>
            </div>
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
}

export function AdminItineraryBadges({ badges, automatic, onChange }: {
  badges: ItineraryBadge[];
  automatic: boolean;
  onChange: (badges: ItineraryBadge[] | undefined) => void;
}) {
  return (
    <div>
      <div className="mb-1 flex flex-wrap items-center gap-2">
        <span className="field-label m-0!">Badges</span>
        {automatic && badges.length > 0 && <span className="admin-editor-help">Suggested</span>}
        {!automatic && <button type="button" className="admin-text-action"
          onClick={() => onChange(undefined)}>Use suggestions</button>}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {badges.map((badge, index) => (
          <BadgeEditor key={index} badge={badge} badges={badges}
            onSave={(next) => onChange(badges.map((item, position) => position === index ? next : item))}
            onRemove={() => onChange(badges.filter((_, position) => position !== index))} />
        ))}
        <BadgeEditor badges={badges} onSave={(next) => onChange([...badges, next])} />
      </div>
    </div>
  );
}
