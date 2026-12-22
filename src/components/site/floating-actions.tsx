import { WhatsAppIcon } from "@/components/site/whatsapp-icon";
import { whatsappLink } from "@/lib/site-text";

/** Chat button pinned to the bottom right of every public page. */
export function FloatingActions({ whatsappNumber }: { whatsappNumber: string }) {
  return (
    <a
      href={whatsappLink(whatsappNumber, "Hi Hidden Miles! I'd like to know more about your tours.")}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Chat with us on WhatsApp"
      className="fixed bottom-[calc(1rem+env(safe-area-inset-bottom))] right-4 z-40 grid h-13 w-13 place-items-center rounded-full bg-[#1faa59] text-white shadow-xl shadow-emerald-950/25 transition hover:-translate-y-0.5 hover:bg-[#188f4a] print:hidden"
    >
      <WhatsAppIcon className="h-6 w-6" />
    </a>
  );
}
