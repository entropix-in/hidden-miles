/**
 * Starting text for the legal pages. It is generic template wording: the
 * business should have it reviewed, then edit it under Pages in the admin.
 */
import type { SerializedEditorState } from "lexical";
import { site } from "@/data/site";
import { createBlock, headingState, type PageBlock } from "./page-blocks";
import { plainTextEditorState } from "./rich-fields";

/** A section is a heading, then paragraphs (strings) and bullet lists (arrays). */
type Section = [string, ...Array<string | string[]>];

const base = { version: 1, direction: null, format: "", indent: 0 };
const text = (value: string) => ({ type: "text", version: 1, detail: 0, format: 0, mode: "normal", style: "", text: value });
const paragraph = (value: string) => ({ ...base, type: "paragraph", textFormat: 0, textStyle: "", children: [text(value)] });
const list = (items: string[]) => ({
  ...base, type: "list", listType: "bullet", tag: "ul", start: 1,
  children: items.map((item, index) => ({ ...base, type: "listitem", value: index + 1, children: [text(item)] })),
});

function document(sections: Section[]) {
  const children = sections.flatMap(([title, ...body]) => [
    { ...base, type: "heading", tag: "h2", children: [text(title)] },
    ...body.map((part) => (typeof part === "string" ? paragraph(part) : list(part))),
  ]);
  return { root: { ...base, type: "root", children } } as unknown as SerializedEditorState;
}

function policyPage(slug: string, title: string, heading: string, description: string, sections: Section[]) {
  const block = (type: string, data: Record<string, unknown>): PageBlock => {
    const created = createBlock(type);
    return { ...created, data: { ...created.data, ...data } };
  };
  return {
    slug,
    title,
    description,
    blocks: [
      block("hero", { layout: "text", heading: headingState(heading), description: plainTextEditorState(description), buttons: [] }),
      block("richText", { content: [{ type: "text", editor: document(sections) }] }),
    ],
  };
}

const contact = `Write to ${site.email} or call ${site.phone}.`;

export function policyPageTemplates() {
  return [
    policyPage("terms", "Terms and Conditions", "Terms and\n*conditions.*", `The terms that apply when you book with ${site.name}.`, [
      ["About these terms", `These terms apply to every tour, holiday and service booked with ${site.legalName}, through this website, by phone or in person. By making a booking you accept them on behalf of everyone travelling with you.`],
      ["Booking and payment", "A booking is held once the selected deposit (25%, 50% or full payment) is received. The balance must be paid 30 days before the travel date, failing which the booking may be cancelled under our cancellation policy."],
      ["Prices", "Prices are per person in Indian Rupees and include GST unless stated otherwise. Hotel, transport and fuel costs can change. Any increase before final payment will be passed on."],
      ["Itinerary changes", "The itinerary is a guide. Weather, road conditions, local restrictions or events beyond our control may change the order of sightseeing or the hotels used. Where a listed hotel is unavailable, we provide one of a similar standard."],
      ["Travel documents", "Every traveller must carry valid government photo ID, and a passport and visa where required. We are not responsible for travel denied because of missing documents."],
      ["Your responsibilities", "Please give accurate details when booking, tell us about any medical condition that could affect your trip, and follow local laws and the tour leader's safety instructions."],
      ["Liability", `${site.name} acts as an agent for hotels, transport companies and other suppliers and is not liable for injury, loss, damage or delay caused by them. Travel insurance is strongly recommended.`],
      ["Law and disputes", "These terms are governed by the laws of India. Disputes are subject to the jurisdiction of the courts where our registered office is located."],
      ["Questions", contact],
    ]),
    policyPage("privacy-policy", "Privacy Policy", "Privacy\n*policy.*", "What we collect, why we collect it and the choices you have.", [
      ["Information we collect", "We collect what you give us and what is needed to run your trip:", [
        "Name, email address, phone and WhatsApp number",
        "Traveller details and travel documents needed for a booking",
        "Booking history, enquiries and messages",
        "Payment status and references. Card and bank details are handled by our payment provider, not stored by us",
      ]],
      ["How we use it", "We use your information to:", [
        "Answer enquiries and manage your bookings",
        "Send confirmations, payment reminders and trip updates",
        "Meet legal, tax and accounting requirements",
        "Send offers or a newsletter, only if you ask for them",
      ]],
      ["Who we share it with", "We share only what is needed with hotels, airlines, transport operators, guides, visa services and payment providers, and with authorities where the law requires it. We do not sell your information."],
      ["Cookies", "We use cookies that are needed to keep you signed in and to make the website work. You can block them in your browser, but parts of the site may then stop working."],
      ["How long we keep it", "We keep booking records for as long as the law requires, and other information only while we need it for the purpose it was collected."],
      ["Your rights", "You can ask to see, correct or delete your information, or withdraw your consent to marketing messages at any time."],
      ["Contact us", contact],
    ]),
    policyPage("cancellation-policy", "Cancellation Policy", "Cancellation\n*policy.*", "What happens if you, or we, need to cancel or change a trip.", [
      ["How to cancel", `Cancellations must be sent in writing to ${site.email}. The date we receive your request is the date of cancellation.`],
      ["Cancellation charges", "The amount we keep depends on how long before travel you cancel:", [
        "45 days or more before travel: 10% of the tour cost",
        "30 to 44 days: 25% of the tour cost",
        "15 to 29 days: 50% of the tour cost",
        "14 days or less, or no-show: no refund",
      ]],
      ["Refunds", "Any refund due is sent to your original payment method."],
      ["Changing your date", "You can change your departure date free of charge up to 30 days before travel, subject to availability and any difference in price. Inside 30 days, we will try to find a solution."],
      ["If we cancel", "If we cancel a departure, you can choose another date or tour, or receive a full refund of the money paid to us."],
      ["Third party charges", "Flights, visas and some special bookings follow the supplier's own rules and may not be refundable."],
      ["Questions", contact],
    ]),
  ];
}
