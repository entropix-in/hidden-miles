"use client";

import { useId, useState, type ReactNode } from "react";
import { Menu, PanelLeftClose, PanelLeftOpen, X } from "lucide-react";
import { AdminNav } from "./admin-nav";
import { cn } from "@/lib/utils";
import { useLocalSetting } from "./use-local-setting";

const STORAGE_KEY = "admin-sidebar-collapsed";

export function AdminSidebar({ brand, actions }: { brand: ReactNode; actions: ReactNode }) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [stored, setStored] = useLocalSetting(STORAGE_KEY);
  const collapsed = stored === "1";

  function toggleCollapsed() {
    setStored(collapsed ? "0" : "1");
  }

  return (
    <aside
      data-collapsed={collapsed || undefined}
      className="admin-sidebar px-4 py-3 lg:sticky lg:top-0 lg:flex lg:h-dvh lg:flex-col lg:p-4"
    >
      <div className="admin-sidebar-top flex items-center justify-between gap-3">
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
      </div>

      <div id={id} className={cn(
        "mt-3 flex-col lg:mt-6 lg:flex lg:min-h-0 lg:flex-1",
        open ? "flex" : "hidden",
      )}>
        <div className="lg:-mx-2 lg:min-h-0 lg:flex-1 lg:overflow-y-auto lg:px-2">
          <AdminNav collapsed={collapsed} onNavigate={() => setOpen(false)} />
        </div>
        <div className="mt-3 flex flex-wrap gap-2 border-t border-stone-200 pt-3 lg:mt-3 lg:grid lg:gap-0.5 lg:pt-3">
          {actions}
          <button
            type="button"
            className="admin-nav-link hidden w-full lg:flex"
            aria-pressed={collapsed}
            title={collapsed ? "Expand sidebar" : undefined}
            onClick={toggleCollapsed}
          >
            {collapsed
              ? <PanelLeftOpen className="h-4 w-4 shrink-0" aria-hidden />
              : <PanelLeftClose className="h-4 w-4 shrink-0" aria-hidden />}
            <span className="admin-nav-label">{collapsed ? "Expand sidebar" : "Collapse sidebar"}</span>
          </button>
        </div>
      </div>
    </aside>
  );
}
