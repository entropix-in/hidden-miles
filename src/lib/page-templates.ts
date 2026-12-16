/**
 * Starting content for the site's built-in pages. They are ordinary page-builder
 * pages: the admin can add them to the Pages list and edit every block. Until a
 * page with the same URL exists in the database, the site renders this template.
 */
import { site } from "@/data/site";
import { createBlock, headingState, type PageBlock } from "./page-blocks";
import { plainTextEditorState } from "./rich-fields";

type Photos = {
  destinations: Array<{ slug: string; image: string }>;
  experiences: Array<{ slug: string; image: string }>;
};

export type PageTemplate = { slug: string; title: string; description: string; blocks: PageBlock[] };

const doc = (text: string) => plainTextEditorState(text);
const block = (type: string, data: Record<string, unknown>): PageBlock => {
  const base = createBlock(type);
  return { ...base, data: { ...base.data, ...data } };
};
const item = (icon: string, title: string, description: string) => ({ icon, title, description });
const step = (title: string, description: string) => ({ title, description });
const faq = (question: string, answer: string) => ({ question, answer: doc(answer) });

const callCta = (heading: string, description: string, image = "") => block("cta", {
  heading: headingState(heading), description, image,
  primary: { label: "Plan my trip", href: "/personalised" },
  secondary: { label: "Chat on WhatsApp", href: `https://wa.me/${site.whatsappNumber}` },
});

const proposalPoints = [
  item("concierge", "One team, end to end", "A dedicated account manager from brief to wrap-up."),
  item("check", "Risk handled quietly", "Insurance, medical cover and contingency plans built in."),
  item("calendar", "Clean, compliant billing", "GST invoices, cost centres and one consolidated bill."),
];

export const sitePageSlugs = [
  "personalised", "experiences", "corporate", "mice", "b2b-partnerships", "travel-agent-registration",
  "collaborate", "about", "testimonials", "contact",
] as const;

export function sitePageTemplates({ destinations, experiences }: Photos): PageTemplate[] {
  const photo = (slug: string, fallback = 0) =>
    destinations.find((item) => item.slug === slug)?.image ?? destinations[fallback]?.image ?? "";
  const experiencePhoto = (slug: string) => experiences.find((item) => item.slug === slug)?.image ?? photo("goa", 1);
  // The experiences header uses a destination photo so it doesn't repeat a card below.
  const unused = destinations.find((item) => !experiences.some((experience) => experience.image === item.image))?.image ?? photo("ladakh");

  return [
    {
      slug: "personalised",
      title: "Personalised Holidays",
      description: "A holiday built around you, not a brochure. Tell us who's travelling and what you love — a Hidden Miles specialist designs the rest.",
      blocks: [
        block("hero", {
          layout: "form", form: "planner", buttons: [],
          heading: headingState("A holiday built\n*around you.*"),
          description: doc("Tell us who's travelling and what you love. A specialist designs the rest."),
          stats: [{ value: "24 hrs", label: "first itinerary" }, { value: "₹0", label: "planning fee" }, { value: "4.9", label: "rating" }],
          steps: [
            step("Tell us your dream", "A ten-minute call or a two-minute form."),
            step("We design it around you", "A tailored itinerary within 24 hours."),
            step("We fine-tune together", "Unlimited changes, never a fee."),
            step("You travel, we handle the rest", "24×7 support throughout."),
          ],
        }),
        block("features", {
          heading: headingState("What we *tailor.*"), description: "",
          items: [
            item("heart", "Honeymoons & celebrations", "Private villas and intimate dinners."),
            item("users", "Family & multi-generation", "Easy pacing and something for every age."),
            item("sparkles", "Milestone occasions", "Birthdays, anniversaries and reunions."),
            item("flag", "Private group journeys", "Friends, clubs and communities, end to end."),
            item("camera", "Special-interest travel", "Photography, food, wildlife, temples or trekking."),
            item("clock", "Flexible dates & pacing", "Travel when you want, for as long as you want."),
          ],
        }),
        block("cta", {
          heading: headingState("Rather talk it through?\n*Call a specialist.*"),
          description: "Mon–Sat, 9:30 am – 7:00 pm.", image: "/images/personalised-cta.jpg",
          primary: { label: "Call a specialist", href: site.phoneHref },
          secondary: { label: "Chat on WhatsApp", href: `https://wa.me/${site.whatsappNumber}` },
        }),
      ],
    },
    {
      slug: "experiences",
      title: "Experiences",
      description: "The moments worth the whole journey — food, culture, nature and adventure experiences across India and the world.",
      blocks: [
        block("hero", {
          layout: "split", heading: headingState("Moments worth\n*the whole journey.*"), image: unused,
          description: doc("Food, culture, wildlife and adventure — pick the kind of trip you love and we'll show you every departure built around it."),
          buttons: [],
        }),
        block("experiences", { layout: "grid", heading: null, description: "", link: { label: "", href: "" }, items: [] }),
        callCta("Build a trip around\n*the moments you love.*", "Tell us what you love. We'll shape the itinerary around it."),
      ],
    },
    {
      slug: "corporate",
      title: "Corporate Travel",
      description: "Offsites, incentives and events people actually remember — planned by one team, end to end.",
      blocks: [
        block("hero", {
          layout: "split", heading: headingState("Corporate travel,\n*minus the headache.*"),
          description: doc("Offsites, incentives and events people actually remember — planned by one team, end to end."),
          image: experiencePhoto("family"),
          buttons: [{ link: { label: "Request a proposal", href: "#form" } }, { link: { label: "Talk to our team", href: "/contact" } }],
        }),
        block("features", {
          heading: headingState("Built for groups\n*of 20 to 2,000.*"), description: "",
          items: [
            item("flag", "Corporate offsites", "Strategy days in the hills or by the sea."),
            item("sparkles", "Incentive travel", "Trips that reward and motivate your best people."),
            item("building", "MICE & conferences", "Venues, AV, delegates and stays — handled."),
            item("crown", "Leadership retreats", "Quiet, beautiful places to think big."),
            item("users", "Team-building journeys", "Treks, regattas and cook-offs that bond teams."),
            item("layers", "Multi-city programmes", "Several cities, one itinerary, one team."),
          ],
        }),
        block("stats", {
          items: [
            { value: "650+", label: "Companies served" }, { value: "1,800+", label: "Events delivered" },
            { value: "20–2,000", label: "Group sizes" }, { value: "24×7", label: "On-trip support" },
          ],
        }),
        block("form", {
          form: "corporate", heading: headingState("The details are\n*the difference.*"), description: "",
          points: proposalPoints,
        }),
      ],
    },
    {
      slug: "mice",
      title: "MICE",
      description: "Meetings, incentives, conferences and exhibitions across India and abroad — venues, delegates, AV and travel handled by one team.",
      blocks: [
        block("hero", {
          layout: "split", heading: headingState("Meetings, incentives,\n*conferences & events.*"),
          description: doc("From a 40-person sales kick-off in Goa to a 1,500-delegate conference in Dubai — venues, flights, stays, AV and delegate care, under one roof."),
          image: photo("dubai", 2),
          buttons: [{ link: { label: "Plan an event", href: "#form" } }, { link: { label: "Corporate travel", href: "/corporate" } }],
        }),
        block("stats", {
          items: [
            { value: "1,800+", label: "Events delivered" }, { value: "120+", label: "Partner venues" },
            { value: "40k+", label: "Delegates a year" }, { value: "18", label: "Countries" },
          ],
        }),
        block("features", {
          heading: headingState("Everything MICE,\n*under one roof.*"), description: "",
          items: [
            item("users", "Meetings & offsites", "Boardrooms, breakout spaces and quiet resorts for focused days."),
            item("trophy", "Incentive trips", "Reward programmes your top performers will talk about for years."),
            item("presentation", "Conferences", "Venue sourcing, stage, AV, speakers and live streaming."),
            item("building", "Exhibitions & launches", "Stall design, logistics and on-ground teams in any city."),
            item("plane", "Delegate travel", "Group flights, visas, transfers and rooming lists — reconciled daily."),
            item("headset", "On-site command desk", "A Hidden Miles crew at the venue from first arrival to last departure."),
          ],
        }),
        block("steps", {
          heading: headingState("From brief to *wrap-up.*"), description: "",
          items: [
            step("Share the brief", "Dates, headcount, budget and the outcome you want."),
            step("Get a costed proposal", "Two or three venue options with a line-by-line budget in 72 hours."),
            step("We run the logistics", "Contracts, travel, rooming, AV, F&B and delegate comms."),
            step("Measure the event", "A post-event report with feedback, spends and GST invoices."),
          ],
        }),
        block("testimonials", { heading: headingState("Delegates who've\n*been there.*"), description: "" }),
        block("form", {
          form: "corporate", heading: headingState("Plan your next\n*event with us.*"),
          description: "Tell us the basics — we reply within one working day.", points: proposalPoints,
        }),
        block("faq", {
          heading: headingState("MICE questions, *answered.*"), description: "", image: photo("goa", 2),
          items: [
            faq("What group sizes do you handle?", "Anything from a 20-person leadership retreat to conferences with 2,000+ delegates."),
            faq("Can you work with our chosen venue?", "Yes. We can manage logistics at a venue you've already booked, or source and negotiate one for you."),
            faq("Do you handle international events?", "We run events across 18 countries, including group visas, forex and travel insurance for delegates."),
            faq("How is billing handled?", "One consolidated GST invoice, with cost-centre splits if you need them."),
          ],
        }),
      ],
    },
    {
      slug: "b2b-partnerships",
      title: "B2B Travel Partnerships",
      description: "Partner with Hidden Miles — sell our group departures, white-label holidays or use our ground services across India and abroad.",
      blocks: [
        block("hero", {
          layout: "split", heading: headingState("Grow your travel business\n*with Hidden Miles.*"),
          description: doc("Forty years of group departures, ground operations and supplier contracts — available to travel agents, tour operators, online travel companies and corporate travel desks."),
          image: photo("kerala", 1),
          buttons: [{ link: { label: "Register as an agent", href: "/travel-agent-registration" } }, { link: { label: "Talk to partnerships", href: "/contact" } }],
        }),
        block("features", {
          heading: headingState("Ways to *partner.*"), description: "Pick one model or combine them — every partner gets a dedicated account manager.",
          items: [
            item("briefcase", "Sell our departures", "Book fixed group tours for your clients at agent rates, with commission on every seat."),
            item("layers", "White-label holidays", "Our itineraries and operations under your brand — your clients never see ours."),
            item("compass", "Ground handling (DMC)", "Hotels, transport, guides and permits in 60+ destinations for your own groups."),
            item("building", "Corporate tie-ups", "Preferred rates and a single desk for your company's leisure and business travel."),
            item("globe", "Online & OTA integration", "Rate sheets and departure inventory for online travel platforms."),
            item("handshake", "Referral partners", "Send us leads and earn a fee on every confirmed booking."),
          ],
        }),
        block("stats", {
          items: [
            { value: "2,400+", label: "Active agent partners" }, { value: "60+", label: "Destinations" },
            { value: "48 hrs", label: "Partner approval" }, { value: "7 days", label: "Commission payout" },
          ],
        }),
        block("steps", {
          heading: headingState("How partnering *works.*"), description: "",
          items: [
            step("Register your business", "A two-minute form with your agency details."),
            step("Get verified", "We check your details and set up your account within two working days."),
            step("Receive your toolkit", "Rate sheets, brochures and co-branded marketing material."),
            step("Start selling", "Book online or through your account manager — we handle the trip."),
          ],
        }),
        block("testimonials", { heading: headingState("Travellers our partners\n*sent our way.*"), description: "" }),
        block("cta", {
          heading: headingState("Ready to partner?\n*Register in two minutes.*"),
          description: "Approval within two working days. No joining fee.", image: photo("rajasthan", 3),
          primary: { label: "Register as an agent", href: "/travel-agent-registration" },
          secondary: { label: "Email partnerships", href: `mailto:${site.email}?subject=B2B%20partnership` },
        }),
      ],
    },
    {
      slug: "travel-agent-registration",
      title: "Travel Agent Registration",
      description: "Register your travel agency with Hidden Miles to sell group tours and holidays at agent rates with fast commission payouts.",
      blocks: [
        block("hero", {
          layout: "form", form: "agent", buttons: [],
          heading: headingState("Sell Hidden Miles\n*holidays as an agent.*"),
          description: doc("Register your agency to book our group departures and tailor-made holidays at partner rates."),
          stats: [{ value: "Up to 10%", label: "commission" }, { value: "48 hrs", label: "approval" }, { value: "₹0", label: "joining fee" }],
          steps: [
            step("Submit your details", "Agency name, contact and GSTIN if you have one."),
            step("We verify your agency", "A partnerships manager calls you within two working days."),
            step("Get your agent login", "Rate sheets, live availability and marketing kits."),
          ],
        }),
        block("features", {
          heading: headingState("Why agents\n*work with us.*"), description: "",
          items: [
            item("percent", "Competitive commissions", "Clear slab-based commission on every confirmed seat."),
            item("calendar", "Ready-to-sell departures", "Hundreds of fixed departures across India and abroad."),
            item("gift", "Marketing support", "Co-branded brochures, social posts and itinerary PDFs."),
            item("headset", "Dedicated agent desk", "One account manager for quotes, bookings and changes."),
            item("shield", "Your client stays yours", "We never contact your travellers for direct sales."),
            item("wallet", "Fast payouts", "Commission settled within 7 days of departure."),
          ],
        }),
        block("faq", {
          heading: headingState("Agent questions, *answered.*"), description: "", image: photo("kerala", 1),
          items: [
            faq("Who can register?", "Travel agencies, tour operators, online travel companies, corporate travel desks and freelance agents operating in India."),
            faq("Do I need a GSTIN or IATA accreditation?", "No. A GSTIN helps us invoice you correctly, but freelance agents without one can register too."),
            faq("How is commission paid?", "By bank transfer within 7 days of your client's departure, with a GST-compliant statement."),
            faq("Can I sell under my own brand?", "Yes — ask about white-label holidays on our B2B partnerships page."),
          ],
        }),
      ],
    },
    {
      slug: "collaborate",
      title: "Collaborate With Us",
      description: "Partner with Hidden Miles on brand collaborations, creator campaigns, events and travel partnerships.",
      blocks: [
        block("hero", {
          layout: "form", form: "collaboration", buttons: [],
          heading: headingState("Let's create something\n*worth sharing.*"),
          description: doc("Brand collaborations, creator partnerships, events and travel tie-ups — tell us what you have in mind and our partnerships team will reach out."),
          stats: [{ value: "48 hrs", label: "response time" }, { value: "60+", label: "destinations" }, { value: "1.2M+", label: "travellers hosted" }],
          steps: [
            step("Share your idea", "Tell us about your brand, audience or event."),
            step("We'll reach out", "Our partnerships team responds within two working days."),
            step("Build it together", "Campaigns, co-branded trips, events or content collaborations."),
          ],
        }),
        block("features", {
          heading: headingState("Ways we can\n*collaborate.*"), description: "",
          items: [
            item("camera", "Brand campaigns", "Co-created content and campaigns that showcase real journeys."),
            item("users", "Creator partnerships", "Hosted trips and storytelling collaborations with trusted creators."),
            item("handshake", "Travel partnerships", "Agency, corporate and community collaborations across our network."),
            item("calendar", "Events & activations", "Meetups, travel talks and on-ground experiences with our community."),
            item("gift", "Co-branded experiences", "Custom itineraries and offers built with your brand in mind."),
            item("globe", "Reach & distribution", "Access to our audience, destinations and on-trip production expertise."),
          ],
        }),
        block("cta", {
          heading: headingState("Have something else\n*in mind?*"),
          description: "Tell us about your idea and we'll find the right way to work together.",
          image: photo("kerala", 1),
          primary: { label: "Get in touch", href: "/contact" },
          secondary: { label: "Email our team", href: site.emailHref },
        }),
      ],
    },
    {
      slug: "about",
      title: "About Us",
      description: "Since 1984, Hidden Miles has been in the business of memories — one family, one idea: travel should feel effortless, honest and personal.",
      blocks: [
        block("hero", {
          layout: "text", heading: headingState("Since 1984, in the\n*business of memories.*"),
          description: doc("One family, one idea: travel should feel effortless, honest and personal."), buttons: [],
        }),
        block("photos", {
          stamp: true,
          items: [
            { image: photo("ladakh", 3), alt: "Ladakh" }, { image: photo("kashmir"), alt: "Kashmir" }, { image: photo("kerala", 1), alt: "Kerala" },
          ],
        }),
        block("story", {}),
        block("timeline", {
          items: [
            { year: "1984", text: "First group tour to Kashmir — one bus, 32 travellers" },
            { year: "1996", text: "Our first international departure, to Europe" },
            { year: "2008", text: "Launched Women's Special departures" },
            { year: "2018", text: "Welcomed our millionth traveller" },
            { year: "2026", text: "Opened the Personalised Holidays studio" },
          ],
        }),
        block("features", {}),
        block("cta", {
          heading: headingState("Come travel\n*with us.*"),
          description: "Join 1.2 million travellers who've trusted Hidden Miles with their holidays.", image: photo("kashmir"),
          primary: { label: "Explore tours", href: "/tours" }, secondary: { label: "Come say hello", href: "/contact" },
        }),
      ],
    },
    {
      slug: "testimonials",
      title: "Guest Stories",
      description: "12,400 travellers in their own words — real Hidden Miles guest stories from Kashmir, Kerala, Europe and beyond.",
      blocks: [
        block("reviews", {}),
        callCta("Ready to write\n*your own story?*", "Join the travellers who let us plan their holidays — and then came back for the next one."),
      ],
    },
    {
      slug: "contact",
      title: "Contact",
      description: "Talk to the Hidden Miles team — real people, Monday to Saturday, 9:30 am to 7:00 pm. We usually reply within the hour.",
      blocks: [
        block("hero", {
          layout: "text", heading: headingState("Let's plan something\n*wonderful.*"),
          description: doc("Mon–Sat, 9:30 am – 7:00 pm. We usually reply within the hour."), buttons: [],
        }),
        block("contactCards", {
          items: [
            { kind: "phone", icon: "phone", label: "Call us", value: site.phone, link: { label: "Call now", href: site.phoneHref } },
            { kind: "whatsapp", icon: "message", label: "WhatsApp", value: site.phone, link: { label: "Start a chat", href: `https://wa.me/${site.whatsappNumber}` } },
            { kind: "email", icon: "mail", label: "Email", value: site.email, link: { label: "Write to us", href: site.emailHref } },
          ],
        }),
        block("office", {}),
        block("form", {
          form: "contact", heading: headingState("Or send us\n*a message.*"),
          description: "Tell us a little about your trip and we'll call you back.",
          points: [
            item("clock", "Replies within the hour", "During office hours, Monday to Saturday."),
            item("users", "A real specialist", "Not a call centre — someone who has done the trip."),
            item("wallet", "No obligation", "Ideas and quotes are always free."),
          ],
        }),
        block("faq", {
          heading: headingState("Questions, *answered.*"), image: photo("ladakh", 3),
          items: [
            faq("How do I book a Hidden Miles holiday?", "Pick a departure online and pay 25% to reserve, or call us and we'll book it for you. The balance is due 30 days before travel."),
            faq("Can you customise an existing tour?", "Yes. Every itinerary can be made private, extended or slowed down. Tell us what you'd change and we'll rework it within 24 hours."),
            faq("Do you handle visas and travel insurance?", "We guide visa documentation for every international destination and can arrange travel insurance as part of your booking."),
            faq("What if my plans change after booking?", "You can change your departure date free up to 30 days before travel. Inside 30 days, we'll always try to find a solution."),
            faq("Is there an EMI option?", "Yes — no-cost EMI for 3 to 6 months is available on major credit cards, and longer tenures on request."),
          ],
        }),
      ],
    },
  ];
}
