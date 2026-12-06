"use client";

import { useCallback, useSyncExternalStore } from "react";

const EVENT = "admin-local-setting";

function subscribe(callback: () => void) {
  window.addEventListener(EVENT, callback);
  window.addEventListener("storage", callback);
  return () => {
    window.removeEventListener(EVENT, callback);
    window.removeEventListener("storage", callback);
  };
}

function read(key: string) {
  try { return localStorage.getItem(key); } catch { return null; }
}

/** A string setting kept in localStorage; null on the server and when unset. */
export function useLocalSetting(key: string) {
  const value = useSyncExternalStore(subscribe, () => read(key), () => null);
  const set = useCallback((next: string) => {
    try { localStorage.setItem(key, next); } catch {}
    window.dispatchEvent(new Event(EVENT));
  }, [key]);
  return [value, set] as const;
}
