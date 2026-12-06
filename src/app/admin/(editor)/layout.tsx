import { Suspense } from "react";
import { AdminSnackbar } from "@/components/admin/admin-snackbar";
import { requireAdmin } from "@/lib/admin-auth";

export const dynamic = "force-dynamic";
export const metadata = { robots: { index: false, follow: false } };

/** Full-screen workspace for the page editor: no sidebar. */
export default async function AdminEditorLayout({ children }: { children: React.ReactNode }) {
  await requireAdmin();
  return (
    <div className="admin-studio">
      {children}
      <Suspense fallback={null}><AdminSnackbar /></Suspense>
    </div>
  );
}
