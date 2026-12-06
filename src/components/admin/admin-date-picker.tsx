"use client";

import { useId, useRef, useState } from "react";
import { Popover } from "@base-ui/react/popover";
import { CalendarDays, ChevronDown, X } from "lucide-react";
import { dateLabel } from "@/lib/departure-dates";
import { AdminMonthGrid } from "./admin-month-grid";

/** Single optional date in the admin calendar popover, submitted as a hidden YYYY-MM-DD field. */
export function AdminDatePicker({ name, label, optional, today, defaultValue, placeholder = "Choose a date", minDate, describedBy }: {
  name: string;
  label: string;
  optional?: boolean;
  today: string;
  defaultValue?: string;
  placeholder?: string;
  minDate?: string;
  describedBy?: string;
}) {
  const id = useId();
  const popup = useRef<HTMLDivElement>(null);
  const [value, setValue] = useState(defaultValue ?? "");
  const [open, setOpen] = useState(false);
  const [month, setMonth] = useState((value || today).slice(0, 7));

  return (
    <div>
      <span id={id} className="field-label">{label}{optional && <> <span className="font-normal">(optional)</span></>}</span>
      <div className="relative">
        <Popover.Root open={open} onOpenChange={(next) => {
          if (next) setMonth((value || today).slice(0, 7));
          setOpen(next);
        }}>
          <Popover.Trigger type="button" className="field admin-date-trigger" aria-labelledby={`${id} ${id}-value`}
            aria-describedby={describedBy}>
            <CalendarDays size={17} aria-hidden />
            <span id={`${id}-value`}>{value ? dateLabel(value) : placeholder}</span>
            {!value && <ChevronDown size={16} aria-hidden />}
          </Popover.Trigger>
          <Popover.Portal>
            <Popover.Positioner sideOffset={5} className="admin-date-positioner">
              <Popover.Popup ref={popup} className="admin-studio admin-date-popup" aria-label={label}
                initialFocus={() => popup.current?.querySelector<HTMLButtonElement>("[data-date][tabindex='0']") ?? true}>
                <AdminMonthGrid month={month} today={today} minDate={minDate} selected={value ? [value] : []}
                  onMonthChange={setMonth} onSelect={(date) => { setValue(date); setOpen(false); }} />
              </Popover.Popup>
            </Popover.Positioner>
          </Popover.Portal>
        </Popover.Root>
        {value && (
          <button type="button" className="admin-date-clear" aria-label={`Clear ${label.toLowerCase()}`}
            onClick={() => setValue("")}><X size={15} aria-hidden /></button>
        )}
      </div>
      <input type="hidden" name={name} value={value} />
    </div>
  );
}
