"use client";

import { useState, useTransition, type ReactNode } from "react";
import Link from "next/link";
import { Menu } from "@base-ui/react/menu";
import { Ellipsis } from "lucide-react";
import { AdminConfirmDialog } from "@/components/admin/admin-confirm-dialog";

export type AdminRowMenuItem = {
  label: string;
  icon: ReactNode;
  /** A link to follow. */
  href?: string;
  external?: boolean;
  /** Or a server action to run with these fields. */
  action?: (formData: FormData) => Promise<void>;
  fields?: Record<string, string>;
  /** Or, from another client component, something to do on screen. */
  onSelect?: () => void;
  /** Asks first; the item is styled as destructive. */
  confirm?: { title: string; description: string };
};

/** The three-dot actions menu of a listing row. */
export function AdminRowMenu({ label, items }: { label: string; items: (AdminRowMenuItem | false | null | undefined)[] }) {
  const [confirming, setConfirming] = useState<AdminRowMenuItem | null>(null);
  const [pending, startTransition] = useTransition();

  function run(item: AdminRowMenuItem) {
    const { action } = item;
    if (!action) return item.onSelect?.();
    const data = new FormData();
    for (const [name, value] of Object.entries(item.fields ?? {})) data.set(name, value);
    startTransition(() => action(data));
  }

  return (
    <>
      <Menu.Root>
        <Menu.Trigger className="btn-outline admin-icon-button" aria-label={label} title="Actions" disabled={pending}>
          <Ellipsis size={16} aria-hidden />
        </Menu.Trigger>
        <Menu.Portal>
          <Menu.Positioner className="admin-pb-menu-positioner" align="end" sideOffset={4}>
            <Menu.Popup className="admin-studio admin-pb-menu">
              {items.map((item) => {
                if (!item) return null;
                const content = <>{item.icon}{item.label}</>;
                return item.href ? (
                  <Menu.LinkItem key={item.label} className="admin-pb-menu-item" closeOnClick
                    render={<Link href={item.href} target={item.external ? "_blank" : undefined} />}>{content}</Menu.LinkItem>
                ) : (
                  <Menu.Item key={item.label} className="admin-pb-menu-item" data-danger={item.confirm ? true : undefined}
                    onClick={() => item.confirm ? setConfirming(item) : run(item)}>{content}</Menu.Item>
                );
              })}
            </Menu.Popup>
          </Menu.Positioner>
        </Menu.Portal>
      </Menu.Root>
      <AdminConfirmDialog
        open={Boolean(confirming)}
        onOpenChange={(open) => { if (!open) setConfirming(null); }}
        title={confirming?.confirm?.title ?? ""}
        description={confirming?.confirm?.description}
        confirmLabel={confirming?.label}
        destructive
        onConfirm={() => { if (confirming) run(confirming); }}
      />
    </>
  );
}
