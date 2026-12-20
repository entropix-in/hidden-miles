"use client";

import { useEffect, useSyncExternalStore } from "react";
import { Heart } from "lucide-react";
import { authClient } from "@/lib/auth-client";
import { cn } from "@/lib/utils";

const STORAGE_KEY = "hm:saved-tours";

type State = { slugs: ReadonlySet<string>; signedIn: boolean; ready: boolean };

let state: State = { slugs: new Set(), signedIn: false, ready: false };
const listeners = new Set<() => void>();
let syncedFor: string | null | undefined;

function setState(next: Partial<State>) {
  state = { ...state, ...next };
  listeners.forEach((listener) => listener());
}

function readLocal(): string[] {
  try {
    const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "[]");
    return Array.isArray(parsed) ? parsed.filter((slug) => typeof slug === "string") : [];
  } catch {
    return [];
  }
}

function writeLocal(slugs: Iterable<string>) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify([...slugs]));
  } catch {
    // Storage full or blocked: the in-memory list still works for this visit.
  }
}

async function post(body: { add?: string[]; remove?: string[] }) {
  const response = await fetch("/api/saved-tours", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!response.ok) throw new Error(`saved-tours ${response.status}`);
  return (await response.json()) as { slugs: string[] };
}

/** Load the list for the current session; on sign-in, add the guest's local saves to the profile. */
async function sync(userId: string | null) {
  if (syncedFor === userId) return;
  syncedFor = userId;

  if (!userId) {
    setState({ slugs: new Set(readLocal()), signedIn: false, ready: true });
    return;
  }

  try {
    const local = readLocal();
    const result = local.length
      ? await post({ add: local })
      : ((await (await fetch("/api/saved-tours", { cache: "no-store" })).json()) as { slugs: string[] });
    if (local.length) localStorage.removeItem(STORAGE_KEY);
    setState({ slugs: new Set(result.slugs), signedIn: true, ready: true });
  } catch {
    syncedFor = undefined;
    setState({ slugs: new Set(readLocal()), signedIn: true, ready: true });
  }
}

async function toggle(slug: string) {
  const wasSaved = state.slugs.has(slug);
  const next = new Set(state.slugs);
  if (wasSaved) next.delete(slug);
  else next.add(slug);
  setState({ slugs: next });

  if (!state.signedIn) {
    writeLocal(next);
    return;
  }
  try {
    await post(wasSaved ? { remove: [slug] } : { add: [slug] });
  } catch {
    // Roll back so the heart reflects what is actually stored.
    const rollback = new Set(state.slugs);
    if (wasSaved) rollback.add(slug);
    else rollback.delete(slug);
    setState({ slugs: rollback });
  }
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

const serverState: State = { slugs: new Set(), signedIn: false, ready: false };

export function useSavedTours() {
  const session = authClient.useSession();
  const userId = session.isPending ? undefined : (session.data?.user.id ?? null);

  useEffect(() => {
    if (userId !== undefined) void sync(userId);
  }, [userId]);

  const current = useSyncExternalStore(subscribe, () => state, () => serverState);
  return { ...current, toggle };
}

export function SaveTourButton({
  slug,
  title,
  variant = "icon",
  className,
}: {
  slug: string;
  title: string;
  variant?: "icon" | "button";
  className?: string;
}) {
  const { slugs, toggle: toggleSaved } = useSavedTours();
  const saved = slugs.has(slug);
  const label = saved ? `Remove ${title} from saved tours` : `Save ${title}`;

  if (variant === "button") {
    return (
      <button
        type="button"
        aria-pressed={saved}
        aria-label={label}
        onClick={() => void toggleSaved(slug)}
        className={cn("btn btn-light btn-sm", className)}
      >
        <Heart className={cn("h-4 w-4", saved && "fill-current text-danger")} />
        {saved ? "Saved" : "Save"}
      </button>
    );
  }

  return (
    <button
      type="button"
      aria-pressed={saved}
      aria-label={label}
      title={saved ? "Saved" : "Save tour"}
      onClick={(event) => {
        event.preventDefault();
        event.stopPropagation();
        void toggleSaved(slug);
      }}
      className={cn(
        "grid h-10 w-10 place-items-center rounded-full bg-white/90 text-ink backdrop-blur transition hover:bg-white active:scale-95",
        className,
      )}
    >
      <Heart className={cn("h-4 w-4 transition", saved && "fill-current text-danger")} />
    </button>
  );
}
