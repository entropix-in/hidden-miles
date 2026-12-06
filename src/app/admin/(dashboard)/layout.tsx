import { Suspense } from "react";
import Link from "next/link";
import Image from "next/image";
import { ExternalLink, LogOut } from "lucide-react";
import { AdminSidebar } from "@/components/admin/admin-sidebar";
import { AdminSnackbar } from "@/components/admin/admin-snackbar";
import { logoutAction } from "@/app/admin/actions";
import { requireAdmin } from "@/lib/admin-auth";

export const dynamic = "force-dynamic";

export const metadata = {
  robots: { index: false, follow: false },
};

export default async function AdminDashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  await requireAdmin();

  return (
    <div className="admin-studio admin-dashboard min-h-screen lg:grid lg:grid-cols-[auto_minmax(0,1fr)]">
      <a href="#admin-main" className="sr-only focus:not-sr-only focus:absolute focus:z-50 focus:bg-white focus:p-3">Skip to content</a>
      <AdminSidebar brand={<Link className="admin-brand" href="/admin"><Image src="/logo.png" alt="" width={40} height={40} className="h-10 w-10 shrink-0" /> <span className="admin-nav-label admin-brand-name">Hidden Miles</span></Link>} actions={
        <>
          <Link
            href="/"
            className="admin-nav-link"
            title="View website"
          >
            <ExternalLink className="h-4 w-4 shrink-0" aria-hidden />
            <span className="admin-nav-label">View website</span>
          </Link>
          <form action={logoutAction}>
            <button
              type="submit"
              className="admin-nav-link w-full"
              title="Sign out"
            >
              <LogOut className="h-4 w-4 shrink-0" aria-hidden />
              <span className="admin-nav-label">Sign out</span>
            </button>
          </form>
        </>
      } />

      <div className="min-w-0">
        <main id="admin-main" tabIndex={-1} className="mx-auto max-w-[100rem] px-4 py-5 sm:px-5 lg:px-8 lg:py-6">{children}</main>
      </div>

      <Suspense fallback={null}>
        <AdminSnackbar />
      </Suspense>
    </div>
  );
}
