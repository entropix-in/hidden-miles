import Link from "next/link";
import { MessageSquareQuote, Pencil, RefreshCw, Star, Eye, EyeOff, Trash2 } from "lucide-react";
import Image from "next/image";
import { AdminListPagination, adminPageNumber } from "@/components/admin/admin-list-pagination";
import { AdminReorder } from "@/components/admin/admin-reorder";
import { AdminMobileSort, AdminSortHeader } from "@/components/admin/admin-table-sort";
import { tableSort } from "@/lib/table-sort";
import type { AdminTestimonial } from "@/lib/types";
import { imageUrl } from "@/lib/utils";
import {
  AdminEmptyState,
  AdminNotice,
  AdminPageHeader,
  DatabaseSetupNotice,
} from "@/components/admin/admin-ui";
import { AdminRowMenu } from "@/components/admin/admin-row-menu";
import { deleteTestimonialAction } from "@/app/admin/actions";
import { setTestimonialHiddenAction, syncGoogleReviewsAction } from "@/app/admin/review-actions";
import { commaJoin } from "@/lib/text";
import { loadAdminTestimonials } from "@/lib/content";
import { googleReviewsConfigured } from "@/lib/google-reviews";

const pageSize = 15;

export default async function AdminTestimonialsPage({ searchParams }: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [result, params] = await Promise.all([loadAdminTestimonials(), searchParams]);

  if (!result.status.configured) {
    return (
      <div>
        <AdminPageHeader
          title="Testimonials"
        />
        <DatabaseSetupNotice
          configured={result.status.configured}
          error={result.status.error}
        />
      </div>
    );
  }

  const sorting = tableSort({ path: "/admin/testimonials", params, columns: {
    guest: { label: "Guest", value: (item: AdminTestimonial) => item.name },
    tour: { label: "Tour", value: (item) => item.tour },
    rating: { label: "Rating", value: (item) => item.rating },
    source: { label: "Source", value: (item) => item.fromGoogle ? "Google" : "Added by you" },
    website: { label: "On website", value: (item) => item.hidden ? "Hidden" : "Shown" },
  } });
  const sorted = sorting.sort(result.data);
  const page = adminPageNumber(params.page, Math.max(1, Math.ceil(sorted.length / pageSize)));

  return (
    <div className="admin-departure-workspace">
      <AdminPageHeader
        title="Testimonials"
        actionHref="/admin/testimonials/new"
        actionLabel="New testimonial"
        actions={<AdminReorder kind="testimonials" noun="testimonials"
          items={result.data.map((item) => ({ id: item._id, label: item.name, image: item.authorPhoto,
            detail: commaJoin([item.hidden && "Hidden", item.quote]) }))} />}
      />

      <div className="mb-4 flex flex-wrap items-center gap-3">
        <form action={syncGoogleReviewsAction}>
          <button type="submit" className="btn-outline" disabled={!googleReviewsConfigured()}>
            <RefreshCw className="h-3.5 w-3.5" aria-hidden /> Sync Google reviews
          </button>
        </form>
        <p className="admin-editor-help">
          {googleReviewsConfigured() ? "Also runs once a day." : "Not connected: add the Google Business Profile keys to the server settings."}
        </p>
      </div>

      {result.status.error ? (
        <AdminNotice error={result.status.error} />
      ) : null}

      {result.data.length ? (
        <section className="admin-data-panel" aria-labelledby="testimonial-list-title">
          <header className="admin-data-header">
            <h2 id="testimonial-list-title">Testimonials <span className="admin-count">{sorted.length}</span></h2>
          </header>
          <AdminMobileSort sorting={sorting} />
          <div className="admin-table-scroll" tabIndex={0} role="region" aria-label="Testimonials table">
            <table role="table" className="admin-data-table admin-catalog-table">
              <thead role="rowgroup"><tr role="row">
                {sorting.options.map(({ name }) => <AdminSortHeader key={name} sorting={sorting} column={name} />)}
                <th role="columnheader" scope="col" className="admin-table-actions">Actions</th>
              </tr></thead>
              <tbody role="rowgroup">
                {sorted.slice((page - 1) * pageSize, page * pageSize).map((item) => (
                  <tr role="row" key={item._id} className="admin-clickable-row">
                    <td role="cell" className="admin-tour-cell">
                      <div className="flex items-center gap-3">
                        <span className="admin-departure-thumbnail h-10! w-10! rounded-full!">
                          {item.authorPhoto ? <Image src={imageUrl(item.authorPhoto, 160)} alt="" fill sizes="40px" className="object-cover" />
                            : <MessageSquareQuote size={16} aria-hidden />}
                        </span>
                        <div className="min-w-0">
                          <Link href={`/admin/testimonials/${item._id}`} className="admin-departure-package-title admin-row-link hover:underline">{item.name}</Link>
                          <span className="admin-departure-meta max-w-sm truncate">{item.quote}</span>
                        </div>
                      </div>
                    </td>
                    <td role="cell" data-mobile-label="Tour">
                      {item.tour || <span className="text-(--studio-muted)">Not set</span>}
                      {item.city && <p>{item.city}</p>}
                    </td>
                    <td role="cell" data-mobile-label="Rating" className="whitespace-nowrap">
                      <span className="inline-flex items-center gap-1"><Star size={14} className="fill-current text-gold-500" aria-hidden />{item.rating}</span>
                    </td>
                    <td role="cell" data-mobile-label="Source" className="whitespace-nowrap">{item.fromGoogle ? "Google" : "Added by you"}</td>
                    <td role="cell" data-mobile-label="On website">
                      <form action={setTestimonialHiddenAction}>
                        <input type="hidden" name="id" value={item._id} />
                        <input type="hidden" name="hidden" value={item.hidden ? "0" : "1"} />
                        <button type="submit" role="switch" aria-checked={!item.hidden} className="admin-switch"
                          aria-label={`Show ${item.name} on the website`}>
                          <span className="admin-switch-track" aria-hidden />{item.hidden ? "Hidden" : "Shown"}
                        </button>
                      </form>
                    </td>
                    <td role="cell" className="admin-tour-actions">
                      <div className="admin-table-actions">
                        <AdminRowMenu label={`Actions for ${item.name}`} items={[
                          { label: "Edit", icon: <Pencil size={15} aria-hidden />, href: `/admin/testimonials/${item._id}` },
                          { label: item.hidden ? "Show" : "Hide", icon: item.hidden ? <Eye size={15} aria-hidden /> : <EyeOff size={15} aria-hidden />,
                            action: setTestimonialHiddenAction, fields: { id: item._id, hidden: item.hidden ? "0" : "1" } },
                          { label: "Delete", icon: <Trash2 size={15} aria-hidden />, action: deleteTestimonialAction, fields: { id: item._id },
                            confirm: { title: "Delete testimonial?", description: `Delete testimonial from "${item.name}"?` } },
                        ]} />
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <AdminListPagination path="/admin/testimonials" filters={new URLSearchParams(sorting.current ? { sort: sorting.current } : {})}
            page={page} pageSize={pageSize} total={sorted.length} />
        </section>
      ) : (
        <AdminEmptyState
          title="No testimonials yet"
          description="Add guest stories, or import the starter content from the dashboard."
          actionHref="/admin/testimonials/new"
          actionLabel="Add testimonial"
        />
      )}
    </div>
  );
}
