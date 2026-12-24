/**
 * Saving the whole arcade for offline play.
 *
 * The service worker (public/sw.js) keeps whatever passes through it, which on
 * a first visit is hardly anything: the page had loaded before it was
 * listening, and a game nobody has opened was never asked for. So once it is
 * listening, this asks for every file in the build, and says how it's going
 * the first time. After an update it does the same without a word.
 *
 * The list is /offline-<version>.json, written by the build (vite.config.ts).
 */

import { loadOfflineReady, saveOfflineReady } from "./storage.ts";

export interface OfflineFile {
  readonly url: string;
  readonly size: number;
}

/** How much of it is here, 0 to 100, and 100 only when all of it is. */
export function percentSaved(files: readonly OfflineFile[], saved: ReadonlySet<string>): number {
  const total = files.reduce((sum, file) => sum + file.size, 0);
  const have = files.reduce((sum, file) => sum + (saved.has(file.url) ? file.size : 0), 0);
  if (files.every((file) => saved.has(file.url))) return 100;
  return Math.min(99, Math.floor((have / Math.max(1, total)) * 100));
}

/** Files at once. Few, so a game being played keeps most of a slow connection. */
const AT_ONCE = 2;
const DONE_MS = 5000;

const badge = document.createElement("div");
badge.className = "offline-badge";
badge.hidden = true;
const words = document.createElement("span");
const bar = document.createElement("div");
bar.className = "offline-bar";
bar.setAttribute("role", "progressbar");
bar.setAttribute("aria-label", "Saving the arcade for offline play");
const fill = document.createElement("i");
bar.append(fill);
badge.append(words, bar);

/** The home screen puts this up each time it's drawn. It's hidden unless there's news. */
export const offlineBadge = (): HTMLElement => badge;

function show(percent: number): void {
  badge.hidden = false;
  words.textContent = percent < 100 ? `Saving games so you can play offline: ${percent}%` : "✓ All set! You can play offline now.";
  bar.hidden = percent >= 100;
  bar.setAttribute("aria-valuenow", String(percent));
  fill.style.transform = `scaleX(${percent / 100})`;
}

/** Resolves once this release's service worker is the one answering. */
async function listening(registration: ServiceWorkerRegistration): Promise<void> {
  await registration.update().catch(() => {});
  const coming = registration.installing ?? registration.waiting;
  if (coming) {
    await new Promise<void>((resolve) => {
      const check = () => {
        if (coming.state === "activated" || coming.state === "redundant") resolve();
      };
      coming.addEventListener("statechange", check);
      check();
    });
  }
  await navigator.serviceWorker.ready;
  if (navigator.serviceWorker.controller) return;
  await new Promise<void>((resolve) => {
    navigator.serviceWorker.addEventListener("controllerchange", () => resolve(), { once: true });
    if (navigator.serviceWorker.controller) resolve();
  });
}

async function alreadySaved(files: readonly OfflineFile[]): Promise<Set<string>> {
  const hits = await Promise.all(files.map(async ({ url }) => ((await caches.match(url)) ? url : "")));
  return new Set(hits.filter(Boolean));
}

let busy = false;

export async function saveForOffline(registration: ServiceWorkerRegistration): Promise<void> {
  const { connection } = navigator as Navigator & { connection?: { saveData?: boolean } };
  if (busy || !("caches" in window) || connection?.saveData) return;
  busy = true;
  const first = !loadOfflineReady();
  try {
    await listening(registration);
    const files = (await (await fetch(`/offline-${__APP_VERSION__}.json`)).json()) as OfflineFile[];
    const saved = await alreadySaved(files);
    const waiting = files.filter((file) => !saved.has(file.url));
    if (first && waiting.length > 0) show(percentSaved(files, saved));
    const work = async () => {
      for (let file = waiting.shift(); file; file = waiting.shift()) {
        const response = await fetch(file.url, { priority: "low" } as RequestInit);
        // A page where a file should be: the release is still going out (public/sw.js).
        if ((response.headers.get("content-type") ?? "").includes("text/html")) throw new Error(`${file.url}: not there yet`);
        if (!response.ok) throw new Error(`${file.url}: ${response.status}`);
        // All of it has to arrive before the service worker can have kept it.
        await response.arrayBuffer();
        saved.add(file.url);
        if (first) show(Math.min(99, percentSaved(files, saved)));
      }
    };
    await Promise.all(Array.from({ length: AT_ONCE }, work));
    // Don't promise it until it's really there: a full phone can refuse to keep a file.
    let kept = await alreadySaved(files);
    for (let tries = 0; kept.size < files.length && tries < 5; tries += 1) {
      await new Promise((resolve) => setTimeout(resolve, 300));
      kept = await alreadySaved(files);
    }
    if (kept.size < files.length) throw new Error("not everything was kept");
    if (first) {
      saveOfflineReady();
      show(100);
      setTimeout(() => (badge.hidden = true), DONE_MS);
    }
  } catch {
    // Offline play is a bonus. It picks up where it stopped on the next visit, or when the signal is back.
    badge.hidden = true;
  } finally {
    busy = false;
  }
}
