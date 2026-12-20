/** "Section title\nbody…" blocks separated by blank lines. */
export function termsSections(text: string) {
  return text.split(/\n\s*\n/).map((block) => block.trim()).filter(Boolean).map((block) => {
    const [title, ...rest] = block.split("\n");
    return rest.length ? { title: title.trim(), body: rest.join("\n").trim() } : { title: "", body: title.trim() };
  });
}

export function phoneHref(phone: string) {
  return `tel:${phone.replace(/[^\d+]/g, "")}`;
}

export function whatsappLink(number: string, message: string) {
  return `https://wa.me/${number.replace(/\D/g, "")}?text=${encodeURIComponent(message)}`;
}
