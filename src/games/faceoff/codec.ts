/**
 * Questions that travel in a link: the host's answer sheet, opened on their
 * phone, and a pack sent from one device to another.
 *
 * They ride in the part of the address after the #, which browsers never send
 * to a server, so a family's own questions stay with the family. Whatever
 * comes back out was typed by someone else, so it's checked like any stranger.
 */

import { cleanPack, cleanQuestion, findBuiltIn, type Pack, type Question } from "./packs.ts";

function toBase64Url(text: string): string {
  let binary = "";
  for (const byte of new TextEncoder().encode(text)) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromBase64Url(text: string): string {
  const binary = atob(text.replace(/-/g, "+").replace(/_/g, "/"));
  return new TextDecoder().decode(Uint8Array.from(binary, (char) => char.charCodeAt(0)));
}

/** A question as [question, answer, points, answer, points...]. */
const flatten = (q: Question): unknown[] => [q.text, ...q.answers.flatMap((a) => [a.text, a.points])];

function unflatten(value: unknown): Question | null {
  if (!Array.isArray(value)) return null;
  const answers: { text: unknown; points: unknown }[] = [];
  for (let i = 1; i < value.length; i += 2) answers.push({ text: value[i], points: value[i + 1] });
  return cleanQuestion({ text: value[0], answers });
}

export interface Sheet {
  readonly rounds: readonly Question[];
  readonly lightning: readonly Question[];
}

/** Our own questions go by their id, which keeps the QR code small. */
const pack1 = (q: Question): unknown => (findBuiltIn(q.id) ? q.id : flatten(q));

function unpack1(value: unknown): Question | null {
  return typeof value === "string" ? findBuiltIn(value) : unflatten(value);
}

export function sheetHash(sheet: Sheet): string {
  return `#sheet=${toBase64Url(JSON.stringify([sheet.rounds.map(pack1), sheet.lightning.map(pack1)]))}`;
}

export function packHash(pack: Pack): string {
  return `#pack=${toBase64Url(JSON.stringify([pack.name, ...pack.questions.map(flatten)]))}`;
}

export type Opened = { kind: "sheet"; sheet: Sheet } | { kind: "pack"; pack: Pack };

/** Reads a whole link, or just the end of one. Null for anything that isn't ours. */
export function readHash(text: string): Opened | null {
  const match = /#(sheet|pack)=([\w-]+)/.exec(text);
  if (!match || match[2]!.length > 200_000) return null;
  try {
    const data: unknown = JSON.parse(fromBase64Url(match[2]!));
    if (!Array.isArray(data)) return null;
    if (match[1] === "pack") {
      const pack = cleanPack({ name: data[0], questions: data.slice(1).map(unflatten) });
      return pack && pack.questions.length > 0 ? { kind: "pack", pack } : null;
    }
    const list = (value: unknown): (Question | null)[] => (Array.isArray(value) ? value.slice(0, 20).map(unpack1) : []);
    const rounds = list(data[0]);
    const lightning = list(data[1]);
    // One missing question would put every round after it out of step.
    if (rounds.length === 0 || [...rounds, ...lightning].includes(null)) return null;
    return { kind: "sheet", sheet: { rounds: rounds as Question[], lightning: lightning as Question[] } };
  } catch {
    return null;
  }
}
