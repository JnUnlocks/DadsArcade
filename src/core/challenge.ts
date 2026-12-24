/**
 * BEAT MY SCORE: a score sent to someone as a dare.
 *
 * The link opens the game with the score to beat already up:
 *
 *   https://.../?play=brickfall&beat=4200&by=JGB
 *
 * Everything travels in the link, so there is nothing to store on a server
 * and it works for someone who has never opened the arcade. It is a dare
 * between people who know each other, not a record: the scoreboard is still
 * the record. Pure, so the tests run it under plain Node.
 */

export interface Challenge {
  readonly gameId: string;
  readonly score: number;
  /** Who sent it: up to three letters or numbers, or "" if they gave none. */
  readonly by: string;
  /** The board the score was set on, when it isn't the game's main one. */
  readonly boardId?: string;
}

const MAX_SCORE = 999_999_999;
const DAILY = /^daily-(\d{4}-\d{2}-\d{2})$/;

export function challengeLink(challenge: Challenge, origin: string): string {
  const query = new URLSearchParams({ play: challenge.gameId, beat: String(challenge.score) });
  if (challenge.by) query.set("by", challenge.by);
  if (challenge.boardId) query.set("on", challenge.boardId);
  return `${origin}/?${query.toString()}`;
}

/** Null for a link with no challenge, or one that makes no sense. */
export function readChallenge(query: URLSearchParams): Challenge | null {
  const gameId = query.get("play") ?? "";
  const beat = query.get("beat") ?? "";
  if (!/^[a-z0-9-]{1,40}$/.test(gameId) || !/^\d{1,9}$/.test(beat)) return null;
  const score = Number(beat);
  if (score < 1 || score > MAX_SCORE) return null;
  const by = (query.get("by") ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 3);
  const on = query.get("on") ?? "";
  return { gameId, score, by, ...(/^[a-z0-9-]{1,40}$/.test(on) ? { boardId: on } : {}) };
}

/** A daily's score can only be beaten on its own day. */
export function isExpired(challenge: Challenge, today: string): boolean {
  const day = DAILY.exec(challenge.boardId ?? "")?.[1];
  return day !== undefined && day !== today;
}

export function isDaily(challenge: Pick<Challenge, "boardId">): boolean {
  return DAILY.test(challenge.boardId ?? "");
}

export type Verdict = "beat" | "tied" | "short" | "other-board";

/** How a finished run did against it. Runs of another mode don't count. */
export function judge(challenge: Challenge, score: number, boardId?: string): Verdict {
  if ((challenge.boardId ?? "") !== (boardId ?? "")) return "other-board";
  return score > challenge.score ? "beat" : score === challenge.score ? "tied" : "short";
}

export function senderName(challenge: Pick<Challenge, "by">): string {
  return challenge.by || "A friend";
}

export function challengeText(
  challenge: Challenge,
  title: string,
  origin: string,
  beaten: Challenge | null = null,
): string {
  const points = challenge.score.toLocaleString("en-US");
  const first = beaten
    ? `🏆 I beat ${beaten.by || "you"}! ${points} in ${title}. Your turn!`
    : `🕹️ I got ${points} in ${title}. Beat my score!`;
  return `${first}\n${challengeLink(challenge, origin)}`;
}
