/**
 * Question packs: the ones that come with the game, and the ones a host makes
 * and keeps on their own device. Nothing here touches the screen.
 */

import { BUILT_IN_TEXT } from "./builtin.ts";

export interface Answer {
  readonly text: string;
  readonly points: number;
}

export interface Question {
  /** "holiday-3" for ours; anything else is a host's own. */
  readonly id: string;
  readonly text: string;
  /** Most points first. */
  readonly answers: readonly Answer[];
}

export interface Pack {
  readonly id: string;
  readonly name: string;
  readonly emoji: string;
  readonly questions: readonly Question[];
  readonly mine: boolean;
}

export const MIN_ANSWERS = 2;
export const MAX_ANSWERS = 8;
export const MAX_QUESTION = 110;
export const MAX_ANSWER = 32;
export const MAX_PACK_NAME = 28;
export const MAX_QUESTIONS = 100;
const MAX_POINTS = 100;

const tidy = (value: unknown, max: number): string =>
  typeof value === "string" ? value.replace(/\s+/g, " ").trim().slice(0, max).trim() : "";

export const newId = (): string => `my-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;

function parseLine(line: string, id: string): Question {
  const [text, ...answers] = line.split("|").map((part) => part.trim());
  return {
    id,
    text: text!,
    answers: answers.map((answer) => {
      const cut = answer.lastIndexOf(" ");
      return { text: answer.slice(0, cut), points: Number(answer.slice(cut + 1)) };
    }),
  };
}

export const BUILT_IN: readonly Pack[] = BUILT_IN_TEXT.map((pack) => ({
  id: pack.id,
  name: pack.name,
  emoji: pack.emoji,
  mine: false,
  questions: pack.lines.trim().split("\n").map((line, i) => parseLine(line, `${pack.id}-${i + 1}`)),
}));

const byId = new Map(BUILT_IN.flatMap((pack) => pack.questions).map((question) => [question.id, question]));
export const findBuiltIn = (id: string): Question | null => byId.get(id) ?? null;

/** Points for answers typed without any: a plausible spread that adds up to about 100. */
export function spreadPoints(count: number): number[] {
  const weights = Array.from({ length: count }, (_, i) => (count - i) ** 1.4);
  const total = weights.reduce((sum, weight) => sum + weight, 0);
  return weights.map((weight) => Math.max(1, Math.round((weight * 100) / total)));
}

/**
 * A question as typed, or as it came out of a link or storage, made safe to
 * play. Null if there isn't a question there. With no points at all they're
 * filled in from the order the answers were written in; if only some are
 * missing, those are worth 1.
 */
export function cleanQuestion(value: unknown): Question | null {
  const raw = value as { id?: unknown; text?: unknown; answers?: unknown } | null;
  const text = tidy(raw?.text, MAX_QUESTION);
  if (!text || !Array.isArray(raw?.answers)) return null;
  const answers = raw.answers
    .map((answer: { text?: unknown; points?: unknown } | null) => {
      const points = Math.round(Number(answer?.points));
      return { text: tidy(answer?.text, MAX_ANSWER), points: points > 0 ? Math.min(MAX_POINTS, points) : 0 };
    })
    .filter((answer) => answer.text !== "")
    .slice(0, MAX_ANSWERS);
  if (answers.length < MIN_ANSWERS) return null;
  const spread = answers.every((answer) => answer.points === 0) ? spreadPoints(answers.length) : null;
  return {
    id: typeof raw.id === "string" && /^my-[a-z0-9]{1,40}$/.test(raw.id) ? raw.id : newId(),
    text,
    answers: answers
      .map((answer, i) => ({ text: answer.text, points: spread ? spread[i]! : Math.max(1, answer.points) }))
      .sort((a, b) => b.points - a.points),
  };
}

export function cleanPack(value: unknown): Pack | null {
  const raw = value as { id?: unknown; name?: unknown; questions?: unknown } | null;
  if (!raw || !Array.isArray(raw.questions)) return null;
  return {
    id: typeof raw.id === "string" && /^my-[a-z0-9]{1,40}$/.test(raw.id) ? raw.id : newId(),
    name: tidy(raw.name, MAX_PACK_NAME) || "My questions",
    emoji: "✏️",
    mine: true,
    questions: raw.questions.slice(0, MAX_QUESTIONS).map(cleanQuestion).filter((q): q is Question => q !== null),
  };
}

/** A pack of the host's own, holding the same questions, theirs to change. */
export function copyOf(pack: Pack): Pack {
  return {
    id: newId(),
    name: tidy(`My ${pack.name}`, MAX_PACK_NAME),
    emoji: "✏️",
    mine: true,
    questions: pack.questions.map((question) => ({ ...question, id: newId() })),
  };
}

function shuffled<T>(items: readonly T[], random: () => number): T[] {
  const out = items.slice();
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j]!, out[i]!];
  }
  return out;
}

/** What hasn't been played lately comes first, in a random order; then the rest, longest ago first. */
export function dealOrder(pool: readonly Question[], seen: readonly string[], random: () => number): Question[] {
  const fresh = pool.filter((question) => !seen.includes(question.id));
  const old = pool
    .filter((question) => seen.includes(question.id))
    .sort((a, b) => seen.indexOf(a.id) - seen.indexOf(b.id));
  return [...shuffled(fresh, random), ...old];
}

/**
 * Questions for a night: the rounds first, then the lightning round, topped up
 * from our own packs when the picked ones run dry.
 */
export function deal(
  packs: readonly Pack[],
  rounds: number,
  lightning: number,
  seen: readonly string[],
  random: () => number,
): { rounds: Question[]; lightning: Question[] } {
  const order = dealOrder(packs.flatMap((pack) => pack.questions), seen, random);
  const picked = order.slice(0, rounds);
  const rest = order.slice(rounds);
  const used = new Set(order.map((question) => question.id));
  const spare = dealOrder(BUILT_IN.flatMap((pack) => pack.questions).filter((q) => !used.has(q.id)), seen, random);
  return { rounds: picked, lightning: [...rest, ...spare].slice(0, lightning) };
}
