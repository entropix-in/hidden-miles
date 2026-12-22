"use client";

import { useState } from "react";
import { saveEnquiryAction } from "@/app/admin/actions";
import { PhoneInput } from "@/components/ui/phone-input";
import { splitEnquiryMessage } from "@/lib/enquiry-message";
import type { AdminEnquiry } from "@/lib/types";
import { AdminRecordEditor } from "./admin-record-editor";

export function AdminEnquiryEditor({ enquiry, returnTo }: { enquiry: AdminEnquiry; returnTo: string }) {
  const { interest, message } = splitEnquiryMessage(enquiry.message);
  const newsletter = enquiry.type === "newsletter";
  const [phone, setPhone] = useState(enquiry.phone);
  return (
    <AdminRecordEditor title={newsletter ? "Edit signup" : "Edit enquiry"} id={enquiry._id} action={saveEnquiryAction}
      returnTo={returnTo} notice="Enquiry updated.">
      <label><span className="field-label">Name</span>
        <input className="field" name="name" maxLength={120} defaultValue={enquiry.name} />
      </label>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <label data-field="email" data-required><span className="field-label">Email</span>
          <input className="field" name="email" type="email" required maxLength={190} defaultValue={enquiry.email} />
        </label>
        <div>
          <span className="field-label">Phone</span>
          <PhoneInput name="phone" value={phone} onChange={setPhone} aria-label="Phone" />
        </div>
      </div>
      {!newsletter && (
        <>
          <label><span className="field-label">Interested in</span>
            <input className="field" name="interest" maxLength={80} defaultValue={interest ?? ""} />
          </label>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label><span className="field-label">Package</span>
              <input className="field" name="tour" maxLength={190} defaultValue={enquiry.tour ?? ""} />
            </label>
            <label><span className="field-label">Destination</span>
              <input className="field" name="destination" maxLength={80} defaultValue={enquiry.destination ?? ""} />
            </label>
            <label><span className="field-label">Travellers</span>
              <input className="field" name="travellers" maxLength={20} defaultValue={enquiry.travellers ?? ""} />
            </label>
            <label><span className="field-label">Travel month</span>
              <input className="field" name="travelMonth" maxLength={40} defaultValue={enquiry.travelMonth ?? ""} />
            </label>
          </div>
          <label><span className="field-label">Message</span>
            <textarea className="field" name="message" rows={5} defaultValue={message} />
          </label>
        </>
      )}
    </AdminRecordEditor>
  );
}
