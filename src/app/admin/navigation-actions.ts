"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/admin-auth";
import { parseNavMenu } from "@/lib/nav-menu";
import { saveNavMenu } from "@/lib/nav-menu-store";

const flash = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
const back = "/admin/navigation";

export async function saveNavMenuAction(formData: FormData) {
  await requireAdmin();
  let error = "";
  try {
    const raw = JSON.parse(String(formData.get("menu") ?? "{}"));
    await saveNavMenu(parseNavMenu(raw));
  } catch (cause) {
    error = cause instanceof SyntaxError ? "The menu could not be read. Reload and try again." : cause instanceof Error ? cause.message : "Could not save the menu.";
  }
  if (error) redirect(`${back}?error=${encodeURIComponent(error)}&flash=${flash()}`);
  revalidatePath("/", "layout");
  redirect(`${back}?notice=${encodeURIComponent("Navigation saved.")}&flash=${flash()}`);
}

export async function resetNavMenuAction() {
  await requireAdmin();
  await saveNavMenu(null);
  revalidatePath("/", "layout");
  redirect(`${back}?notice=${encodeURIComponent("Navigation restored to defaults.")}&flash=${flash()}`);
}
