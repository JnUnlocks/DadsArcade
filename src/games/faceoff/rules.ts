/**
 * FAMILY FACE-OFF's rules, with no screen attached, so the tests can play a
 * whole game under plain Node.
 *
 * Every move takes a state and gives back a new one. That is what makes UNDO
 * one line: a host in a loud room will tap the wrong thing.
 */

import type { Question } from "./packs.ts";

export type Team = 0 | 1;
export const other = (team: Team): Team => (team === 0 ? 1 : 0);

export const MAX_STRIKES = 3;

/**
 * faceoff: a player from each team, first to answer. The host picks who plays.
 * play:    one team guesses until the board is clear or they have 3 strikes.
 * steal:   the other team gets one guess for everything in the bank.
 * done:    the bank has been won; anything left can be turned over for fun.
 */
export type RoundPhase = "faceoff" | "play" | "steal" | "done";

export interface GameState {
  readonly questions: readonly Question[];
  readonly round: number;
  readonly phase: RoundPhase;
  readonly shown: readonly boolean[];
  readonly strikes: number;
  /** Whose board it is. Null until the face-off is settled. */
  readonly control: Team | null;
  /** Points on the board, before the round's multiplier. */
  readonly bank: number;
  readonly scores: readonly [number, number];
  /** Who took this round, once it's done. */
  readonly wonBy: Team | null;
}

export function newGame(questions: readonly Question[]): GameState {
  return { ...freshRound(questions, 0), questions, scores: [0, 0] };
}

function freshRound(questions: readonly Question[], round: number) {
  return {
    round,
    phase: "faceoff" as const,
    shown: questions[round]!.answers.map(() => false),
    strikes: 0,
    control: null,
    bank: 0,
    wonBy: null,
  };
}

/** Later rounds are worth more, so nobody is out of it early: 1 1 2, or 1 1 1 2 3. */
export function multiplier(round: number, rounds: number): number {
  if (rounds < 3) return 1;
  if (round === rounds - 1) return rounds >= 5 ? 3 : 2;
  return rounds >= 5 && round === rounds - 2 ? 2 : 1;
}

export const worth = (state: GameState): number => state.bank * multiplier(state.round, state.questions.length);

function award(state: GameState, team: Team): GameState {
  const scores: [number, number] = [state.scores[0], state.scores[1]];
  scores[team] += worth(state);
  return { ...state, phase: "done", scores, wonBy: team };
}

/** Turn over an answer. Once the round is won it's only for show. */
export function reveal(state: GameState, index: number): GameState {
  const answer = state.questions[state.round]!.answers[index];
  if (!answer || state.shown[index]) return state;
  const shown = state.shown.map((was, i) => was || i === index);
  if (state.phase === "done") return { ...state, shown };
  const next = { ...state, shown, bank: state.bank + answer.points };
  if (state.phase === "steal") return award(next, other(state.control!));
  if (state.phase === "play" && shown.every(Boolean)) return award(next, state.control!);
  return next;
}

/** The host says which team plays the board. */
export function takeControl(state: GameState, team: Team): GameState {
  if (state.phase !== "faceoff") return state;
  const next: GameState = { ...state, control: team, phase: "play" };
  return next.shown.every(Boolean) ? award(next, team) : next;
}

/** A wrong answer. In the face-off it costs nothing. */
export function strike(state: GameState): GameState {
  if (state.phase === "steal") return award(state, state.control!);
  if (state.phase !== "play") return state;
  const strikes = state.strikes + 1;
  return { ...state, strikes, phase: strikes >= MAX_STRIKES ? "steal" : "play" };
}

export const isLastRound = (state: GameState): boolean => state.round >= state.questions.length - 1;

export function nextRound(state: GameState): GameState {
  if (state.phase !== "done" || isLastRound(state)) return state;
  return { ...state, ...freshRound(state.questions, state.round + 1) };
}

/** Null for a tie. */
export function leader(state: GameState): Team | null {
  const [a, b] = state.scores;
  return a === b ? null : a > b ? 0 : 1;
}

// ----- The lightning round: two players, five questions each, against the clock -----

export const LIGHTNING_QUESTIONS = 5;
export const LIGHTNING_GOAL = 200;
/** The second player gets longer, because the first one's answers are taken. */
export const LIGHTNING_SECONDS: readonly [number, number] = [25, 30];

export interface Lightning {
  readonly questions: readonly Question[];
  readonly player: 0 | 1;
  /** Per player, which answer they gave to each question. Null is a miss. */
  readonly picks: readonly [readonly (number | null)[], readonly (number | null)[]];
}

export const newLightning = (questions: readonly Question[]): Lightning => ({ questions, player: 0, picks: [[], []] });

export const lightningDone = (run: Lightning): boolean => run.picks[run.player].length >= run.questions.length;

/** The first player's answer can't be used again. */
export const isTaken = (run: Lightning, question: number, answer: number): boolean =>
  run.player === 1 && run.picks[0][question] === answer;

export function lightningPick(run: Lightning, answer: number | null): Lightning {
  if (lightningDone(run)) return run;
  const at = run.picks[run.player].length;
  if (answer !== null && (!run.questions[at]!.answers[answer] || isTaken(run, at, answer))) return run;
  const mine = [...run.picks[run.player], answer];
  return { ...run, picks: run.player === 0 ? [mine, run.picks[1]] : [run.picks[0], mine] };
}

/** Out of time: everything unanswered is a miss. */
export function lightningTimeUp(run: Lightning): Lightning {
  let next = run;
  while (!lightningDone(next)) next = lightningPick(next, null);
  return next;
}

export function lightningPoints(run: Lightning, player: 0 | 1): number {
  return run.picks[player].reduce<number>(
    (sum, pick, i) => sum + (pick === null ? 0 : run.questions[i]!.answers[pick]!.points),
    0,
  );
}

export const lightningTotal = (run: Lightning): number => lightningPoints(run, 0) + lightningPoints(run, 1);
