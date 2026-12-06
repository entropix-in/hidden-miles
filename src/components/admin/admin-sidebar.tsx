"use client";

import { useId, useState, type ReactNode } from "react";
import { Menu, PanelLeftClose, PanelLeftOpen, X } from "lucide-react";
import { AdminNav } from "./admin-nav";
import { ScrollArea } from "./scroll-area";
import { cn } from "@/lib/utils";
import { useLocalSetting } from "./use-local-setting";

const STORAGE_KEY = "admin-sidebar-collapsed";

export function AdminSidebar({ brand, actions }: { brand: ReactNode; actions: ReactNode }) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [stored, setStored] = useLocalSetting(STORAGE_KEY);
  const collapsed = stored === "1";
  const toggleLabel = collapsed ? "Expand sidebar" : "Collapse sidebar";

  return (
    <aside
      data-collapsed={collapsed || undefined}
      className="admin-sidebar px-4 py-3 lg:sticky lg:top-0 lg:flex lg:h-dvh lg:flex-col lg:px-3 lg:py-4"
    >
      <div className="admin-sidebar-top flex items-center justify-between gap-2">
        {brand}
        <button
          type="button"
          aria-expanded={open}
          aria-controls={id}
          className="btn-outline lg:hidden!"
          onClick={() => setOpen(!open)}
        >
          {open ? <X size={16} aria-hidden /> : <Menu size={16} aria-hidden />}
          Menu
        </button>
        <button
          type="button"
          className="admin-sidebar-toggle hidden lg:grid"
          aria-label={toggleLabel}
          aria-pressed={collapsed}
          title={toggleLabel}
          onClick={() => setStored(collapsed ? "0" : "1")}
        >
          {collapsed ? <PanelLeftOpen size={16} aria-hidden /> : <PanelLeftClose size={16} aria-hidden />}
        </button>
      </div>

      <div id={id} className={cn(
        "mt-3 flex-col lg:mt-5 lg:flex lg:min-h-0 lg:flex-1",
        open ? "flex" : "hidden",
      )}>
        <ScrollArea className="lg:-mx-3 lg:min-h-0 lg:flex-1" viewportClassName="lg:px-3 lg:pb-2">
          <AdminNav collapsed={collapsed} onNavigate={() => setOpen(false)} />
        </ScrollArea>
        <div className="admin-sidebar-footer mt-3 flex flex-wrap gap-2 border-t pt-3 lg:grid lg:gap-0.5">
          {actions}
        </div>
      </div>
    </aside>
  );
}
