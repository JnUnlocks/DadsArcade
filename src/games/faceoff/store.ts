/** What FAMILY FACE-OFF keeps on this device: the host's packs, their setup, and a game in progress. */

import { cleanPack, type Pack } from "./packs.ts";

const PREFIX = "hyperdrive.faceoff.";

export function load(key: string): unknown {
  try {
    return JSON.parse(localStorage.getItem(PREFIX + key) ?? "null");
  } catch {
    return null;
  }
}

/** False when the device wouldn't keep it, which matters for questions somebody typed. */
export function save(key: string, value: unknown): boolean {
  try {
    if (value === null) localStorage.removeItem(PREFIX + key);
    else localStorage.setItem(PREFIX + key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

export function loadPacks(): Pack[] {
  const value = load("packs");
  return Array.isArray(value) ? value.map(cleanPack).filter((pack): pack is Pack => pack !== null) : [];
}

/** Adds a pack, or replaces the one with its id. */
export function keepPack(pack: Pack): boolean {
  const packs = loadPacks();
  const at = packs.findIndex((other) => other.id === pack.id);
  if (at < 0) packs.push(pack);
  else packs[at] = pack;
  return save("packs", packs);
}

export const dropPack = (id: string): boolean => save("packs", loadPacks().filter((pack) => pack.id !== id));
