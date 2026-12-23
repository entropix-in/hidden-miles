"use client";

import { Copy } from "lucide-react";
import { showAdminToast } from "./admin-snackbar";

export function AdminCopyButton({ value, label }: { value: string; label: string }) {
  return (
    <button type="button" className="admin-copy-button" aria-label={label} title="Copy"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(value);
          showAdminToast(`Copied ${value}`);
        } catch {
          showAdminToast("Could not copy. Select the text and copy it yourself.", "error");
        }
      }}>
      <Copy size={12} aria-hidden />
    </button>
  );
}
