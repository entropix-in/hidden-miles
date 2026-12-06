/** Shared by the public form, the API route and the admin inbox. */
export const agencyTypes = [
  "Travel agency", "Tour operator", "Online travel company", "Corporate travel desk", "Freelance travel agent",
] as const;

export type AgentStatus = "new" | "approved" | "rejected";
export const agentStatuses: AgentStatus[] = ["new", "approved", "rejected"];
export const agentStatusLabels: Record<AgentStatus, string> = { new: "New", approved: "Approved", rejected: "Declined" };

export type AgentRegistrationInput = {
  agency: string; contactName: string; email: string; phone: string; city: string; state: string;
  agencyType: string; yearsInBusiness: string; gstin: string; licence: string; website: string; message: string;
};

const limits: Record<keyof AgentRegistrationInput, number> = {
  agency: 160, contactName: 120, email: 190, phone: 40, city: 80, state: 80, agencyType: 40,
  yearsInBusiness: 20, gstin: 20, licence: 80, website: 190, message: 2000,
};

/** Trims and validates a registration. Returns the clean record or a readable error. */
export function cleanAgentRegistration(raw: Record<string, unknown>):
  { ok: true; value: AgentRegistrationInput } | { ok: false; error: string; field: keyof AgentRegistrationInput } {
  const value = Object.fromEntries(Object.entries(limits).map(([key, max]) => {
    const item = raw[key];
    return [key, typeof item === "string" ? item.trim().slice(0, max) : ""];
  })) as AgentRegistrationInput;
  value.email = value.email.toLowerCase();
  value.gstin = value.gstin.toUpperCase();

  if (!value.agency) return { ok: false, field: "agency", error: "Enter your agency or company name." };
  if (!value.contactName) return { ok: false, field: "contactName", error: "Enter the name of the main contact." };
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.email)) return { ok: false, field: "email", error: "Enter a valid email address." };
  if (value.phone.replace(/\D/g, "").length < 8) return { ok: false, field: "phone", error: "Enter a valid phone number." };
  if (!value.city) return { ok: false, field: "city", error: "Enter the city you operate from." };
  if (value.agencyType && !(agencyTypes as readonly string[]).includes(value.agencyType)) value.agencyType = "";
  if (value.gstin && !/^[0-9]{2}[A-Z0-9]{13}$/.test(value.gstin)) {
    return { ok: false, field: "gstin", error: "A GSTIN has 15 characters, like 27ABCDE1234F1Z5." };
  }
  if (value.website && !/^(https?:\/\/)?[\w-]+(\.[\w-]+)+\S*$/i.test(value.website)) {
    return { ok: false, field: "website", error: "Enter a website like www.youragency.com." };
  }
  return { ok: true, value };
}
