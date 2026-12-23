import { AdminFaqList } from "@/components/admin/admin-faq-list";
import { AdminPageHeader } from "@/components/admin/admin-ui";
import { AdminValidatedForm } from "@/components/admin/admin-validated-form";
import { saveSettingsAction } from "@/app/admin/settings-actions";
import { loadSiteOptions } from "@/lib/site-options";
import { AdminTermsEditor } from "@/components/admin/admin-terms-editor";
import { termsEditorState } from "@/lib/itinerary-terms-editor";

export const metadata = { title: "Settings" };

export default async function AdminSettingsPage() {
  const options = await loadSiteOptions();
  return (
    <div>
      <AdminPageHeader title="Settings" />
      <AdminValidatedForm action={saveSettingsAction} className="space-y-4">
        <section className="admin-form-panel">
          <h2 className="text-base font-medium text-(--studio-text)">Talk to our expert</h2>
          <p className="mt-1 text-sm text-stone-600">Shown on every package page next to the Call and WhatsApp buttons, and used for “Ask a question”.</p>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="expertPhone" className="field-label">Phone number</label>
              <input id="expertPhone" name="expertPhone" defaultValue={options.expertPhone} required maxLength={40} className="field" placeholder="+91 98204 12345" />
            </div>
            <div>
              <label htmlFor="whatsappNumber" className="field-label">WhatsApp number</label>
              <input id="whatsappNumber" name="whatsappNumber" defaultValue={options.whatsappNumber} required inputMode="numeric" maxLength={20} className="field" placeholder="919820412345" />
            </div>
          </div>
        </section>

        <section className="admin-form-panel">
          <h2 className="text-base font-medium text-(--studio-text)">Booking notifications</h2>
          <p className="mt-1 text-sm text-stone-600">Travellers get an email when they book, when the booking is confirmed or cancelled, and a reminder before they travel.</p>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="adminEmail" className="field-label">Send new-booking alerts to</label>
              <input id="adminEmail" name="adminEmail" type="email" defaultValue={options.adminEmail} required maxLength={190} className="field" />
            </div>
            <div>
              <label htmlFor="reminderDays" className="field-label">Pre-trip reminder (days before travel)</label>
              <input id="reminderDays" name="reminderDays" type="number" min={1} max={14} defaultValue={options.reminderDays} required className="field" />
            </div>
          </div>
        </section>

        <section className="admin-form-panel">
          <h2 className="text-base font-medium text-(--studio-text)">Taxes</h2>
          <p className="mt-1 text-sm text-stone-600">GST is added to every booking subtotal at checkout and on the booking total.</p>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="gstPercent" className="field-label">GST percentage</label>
              <input id="gstPercent" name="gstPercent" type="number" min={0} max={100} step="0.01" defaultValue={options.gstPercent} required className="field" />
            </div>
          </div>
        </section>

        <section className="admin-form-panel">
          <h2 className="text-base font-medium text-(--studio-text)">Good to know</h2>
          <p className="mt-1 text-sm text-stone-600">Standard questions shown on every package page, unless the package has its own.</p>
          <AdminFaqList name="defaultFaqs" initial={options.defaultFaqs} byType />
        </section>

        <section className="admin-form-panel">
          <h2 className="text-base font-medium text-(--studio-text)">Itinerary terms & conditions</h2>
          <p className="mt-1 text-sm text-stone-600">Printed on the last pages of every itinerary PDF. Use headings for each section, with paragraphs and bullet or numbered lists under them.</p>
          <AdminTermsEditor name="itineraryTerms" initial={termsEditorState(options.itineraryTerms)} />
        </section>

        <div className="flex justify-end">
          <button type="submit" className="btn-primary">Save settings</button>
        </div>
      </AdminValidatedForm>
    </div>
  );
}
