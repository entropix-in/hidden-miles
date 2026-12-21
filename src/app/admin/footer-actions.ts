"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/admin-auth";
import { parseFooterMenu } from "@/lib/footer-menu";
import { saveFooterMenu } from "@/lib/footer-menu-store";

const flash = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
const back = "/admin/footer";

export async function saveFooterMenuAction(formData: FormData) {
  await requireAdmin();
  let error = "";
  try {
    const raw = JSON.parse(String(formData.get("footer") ?? "{}"));
    await saveFooterMenu(parseFooterMenu(raw));
  } catch (cause) {
    error = cause instanceof SyntaxError
      ? "The footer links could not be read. Reload and try again."
      : cause instanceof Error ? cause.message : "Could not save the footer links.";
  }
  if (error) redirect(`${back}?error=${encodeURIComponent(error)}&flash=${flash()}`);
  revalidatePath("/", "layout");
  redirect(`${back}?notice=${encodeURIComponent("Footer saved.")}&flash=${flash()}`);
}

export async function resetFooterMenuAction() {
  await requireAdmin();
  await saveFooterMenu(null);
  revalidatePath("/", "layout");
  redirect(`${back}?notice=${encodeURIComponent("Footer restored to defaults.")}&flash=${flash()}`);
}
