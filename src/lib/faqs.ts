/** "Good to know" questions on package pages: standard ones from Settings, or a package's own. */
export type Faq = {
  question: string;
  /** May contain {payments}, replaced with the package's payment options. */
  answer: string;
  /** Unset shows on both group and private packages. */
  audience?: "group" | "private";
};

export const MAX_FAQS = 12;

/** Starting standard questions until an admin edits them in Settings. */
export const DEFAULT_FAQS: Faq[] = [
  {
    question: "What is the pace of this journey?",
    answer: "Moderately paced with a few early starts. Free time is built into every itinerary, and your leader will always share the plan the night before.",
  },
  {
    question: "Who is this tour best for?",
    answer: "Families, couples, solo travellers and friend groups. If you can walk comfortably for an hour, you will love it.",
  },
  {
    question: "Can you customise this itinerary?",
    answer: "Yes. This is a private tour, so we can add or remove days, change hotels within your category or adjust the pace. Ask us on WhatsApp.",
    audience: "private",
  },
  {
    question: "Can you customise this itinerary?",
    answer: "Yes. We run private departures for groups of six or more — any date, any route, and we can add or remove days.",
    audience: "group",
  },
  { question: "How do payments work?", answer: "{payments} UPI, cards and net banking are accepted." },
];

/** Accepts anything (stored JSON, form input) and returns only complete questions. */
export function normalizeFaqs(raw: unknown): Faq[] {
  if (!Array.isArray(raw)) return [];
  return raw.flatMap((item): Faq[] => {
    const question = String(item?.question ?? "").trim().slice(0, 200);
    const answer = String(item?.answer ?? "").trim().slice(0, 1000);
    const audience = item?.audience === "group" || item?.audience === "private" ? item.audience : undefined;
    return question && answer ? [{ question, answer, ...(audience ? { audience } : {}) }] : [];
  }).slice(0, MAX_FAQS);
}

export function parseFaqs(raw: string): Faq[] {
  try {
    return normalizeFaqs(JSON.parse(raw));
  } catch {
    return [];
  }
}
