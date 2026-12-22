"use client";

import { useEffect, useState } from "react";

/*
 * App-wide loading state. Any request started by a click, submit or change
 * (server action, navigation or fetch) locks the button that started it until
 * the response has arrived, and shows a spinner and a top bar once it has taken
 * longer than SPINNER_DELAY. Buttons that make no request are never touched.
 */

const SPINNER_DELAY = 200;
/** A request starting this soon after an interaction belongs to it. */
const TRIGGER_WINDOW = 500;
/** Lets a follow-up request (e.g. save, then navigate) keep the same lock. */
const CHAIN_GRACE = 100;
const MAX_BUSY = 60_000;

type Job = { button: HTMLElement | null; pending: number; started: number; timers: number[]; done: boolean };

let trigger: { button: HTMLElement | null; at: number; job?: Job } | null = null;
const jobs = new Set<Job>();
let slowJobs = 0;
let onSlowChange: (slow: boolean) => void = () => {};

function finish(job: Job) {
  if (job.done) return;
  job.done = true;
  job.timers.forEach(window.clearTimeout);
  jobs.delete(job);
  const { button } = job;
  if (button) {
    for (const name of ["data-busy", "data-loading", "data-busy-static", "aria-busy", "aria-disabled"]) button.removeAttribute(name);
    button.style.removeProperty("--busy-ink");
  }
  if (job.started < 0) onSlowChange(--slowJobs > 0);
}

function start(button: HTMLElement | null): Job {
  const job: Job = { button, pending: 0, started: Date.now(), timers: [], done: false };
  jobs.add(job);
  if (button) {
    button.setAttribute("data-busy", "");
    button.setAttribute("aria-busy", "true");
    button.setAttribute("aria-disabled", "true");
  }
  job.timers.push(
    window.setTimeout(() => {
      job.started = -1;
      onSlowChange(++slowJobs > 0);
      if (!button) return;
      const style = getComputedStyle(button);
      button.style.setProperty("--busy-ink", style.color);
      if (style.position === "static") button.setAttribute("data-busy-static", "");
      button.setAttribute("data-loading", "");
    }, SPINNER_DELAY),
    window.setTimeout(() => finish(job), MAX_BUSY),
  );
  return job;
}

function claim(): Job | null {
  if (trigger && Date.now() - trigger.at < TRIGGER_WINDOW) {
    if (!trigger.job || trigger.job.done) trigger.job = start(trigger.button);
    return trigger.job;
  }
  return [...jobs].at(-1) ?? null;
}

function settle(job: Job) {
  job.pending -= 1;
  window.setTimeout(() => {
    if (job.pending === 0) finish(job);
  }, CHAIN_GRACE);
}

function isPrefetch(input: RequestInfo | URL, init?: RequestInit) {
  const headers = new Headers(init?.headers ?? (input instanceof Request ? input.headers : undefined));
  return headers.has("next-router-prefetch") || headers.has("next-router-segment-prefetch");
}

function patchFetch() {
  const marked = window as Window & { __busyFetch?: boolean };
  if (marked.__busyFetch) return;
  marked.__busyFetch = true;
  const original = window.fetch;
  window.fetch = async function busyFetch(input, init) {
    const job = isPrefetch(input, init) ? null : claim();
    if (!job) return original.call(window, input, init);
    job.pending += 1;
    try {
      const response = await original.call(window, input, init);
      // Wait for the whole body: server actions and page data stream in.
      response.clone().arrayBuffer().catch(() => {}).finally(() => settle(job));
      return response;
    } catch (error) {
      settle(job);
      throw error;
    }
  };
}

const controlOf = (target: EventTarget | null) =>
  target instanceof Element ? target.closest<HTMLElement>('button, input[type="submit"], [role="button"]') : null;

export function BusyIndicator() {
  const [slow, setSlow] = useState(false);

  useEffect(() => {
    patchFetch();
    onSlowChange = setSlow;

    const click = (event: MouseEvent) => {
      const target = event.target instanceof Element ? event.target : null;
      if (target?.closest("[data-busy]")) {
        event.preventDefault();
        event.stopImmediatePropagation();
        return;
      }
      trigger = { button: controlOf(target), at: Date.now() };
    };
    const change = (event: Event) => {
      if (event.target instanceof HTMLSelectElement || (event.target instanceof HTMLInputElement && ["checkbox", "radio"].includes(event.target.type)))
        trigger = { button: null, at: Date.now() };
    };
    const submit = (event: SubmitEvent) => {
      const button = event.submitter;
      if (button?.hasAttribute("data-busy")) {
        event.preventDefault();
        return;
      }
      // Forms React or a handler takes over are tracked through their request.
      if (event.defaultPrevented) return;
      const form = event.target as HTMLFormElement;
      if (form.method === "dialog" || (form.target && form.target !== "_self")) return;
      start(button);
    };
    // A page restored from the back/forward cache must not stay locked.
    const restore = () => [...jobs].forEach(finish);

    window.addEventListener("click", click, true);
    window.addEventListener("change", change, true);
    window.addEventListener("submit", submit);
    window.addEventListener("pageshow", restore);
    return () => {
      window.removeEventListener("click", click, true);
      window.removeEventListener("change", change, true);
      window.removeEventListener("submit", submit);
      window.removeEventListener("pageshow", restore);
      onSlowChange = () => {};
    };
  }, []);

  if (!slow) return null;
  return <div role="progressbar" aria-label="Loading" className="busy-bar" />;
}
