"use client";

import { useState } from "react";
import { saveAgentAction } from "@/app/admin/agent-actions";
import { agencyTypes } from "@/lib/agent-registration";
import { AdminRecordEditor } from "./admin-record-editor";
import { AdminSelect } from "./admin-select";
import { PhoneInput } from "@/components/ui/phone-input";

type Agent = {
  id: number; agency: string; contactName: string; email: string; phone: string; city: string; state: string;
  agencyType: string; yearsInBusiness: string; gstin: string; licence: string; website: string; message: string | null;
};

function Text({ name, label, value, max, required, type = "text", className }: {
  name: string; label: string; value: string; max: number; required?: boolean; type?: string; className?: string;
}) {
  return (
    <label data-field={name} data-required={required || undefined} className={className}><span className="field-label">{label}</span>
      <input className="field" name={name} type={type} maxLength={max} required={required} defaultValue={value} />
    </label>
  );
}

export function AdminAgentEditor({ agent, returnTo }: { agent: Agent; returnTo: string }) {
  const [agencyType, setAgencyType] = useState(agent.agencyType);
  const [phone, setPhone] = useState(agent.phone);
  return (
    <AdminRecordEditor title="Edit registration" id={String(agent.id)} action={saveAgentAction}
      returnTo={returnTo} notice="Registration updated.">
      <Text name="agency" label="Agency" value={agent.agency} max={160} required />
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Text name="contactName" label="Contact name" value={agent.contactName} max={120} required />
        <Text name="email" label="Email" type="email" value={agent.email} max={190} required />
        <div className="sm:col-span-2">
          <span className="field-label">Phone</span>
          <PhoneInput name="phone" value={phone} onChange={setPhone} required aria-label="Phone" />
        </div>
        <Text name="website" label="Website" value={agent.website} max={190} className="sm:col-span-2" />
        <Text name="city" label="City" value={agent.city} max={80} required />
        <Text name="state" label="State" value={agent.state} max={80} />
      </div>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <label data-field="agencyType">
          <span className="field-label">Business type</span>
          <input type="hidden" name="agencyType" value={agencyType} />
          <AdminSelect value={agencyType} onValueChange={setAgencyType}>
            <option value="">Not specified</option>
            {agencyTypes.map((type) => <option key={type} value={type}>{type}</option>)}
          </AdminSelect>
        </label>
        <Text name="yearsInBusiness" label="Years in business" value={agent.yearsInBusiness} max={20} />
        <Text name="gstin" label="GSTIN" value={agent.gstin} max={20} />
        <Text name="licence" label="IATA / TAAI / licence" value={agent.licence} max={80} />
      </div>
      <label><span className="field-label">What they sell</span>
        <textarea className="field" name="message" rows={4} maxLength={2000} defaultValue={agent.message ?? ""} />
      </label>
    </AdminRecordEditor>
  );
}
