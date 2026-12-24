/**
 * Holiday looks the arcade puts on for a while each year, and when.
 *
 * One place to switch them: a game with a Christmas look asks
 * `inSeason(CHRISTMAS)` and dresses up only while it says yes. To end the
 * season early, move `to` back; to stop it altogether, set `enabled` false.
 * The dates come round again by themselves next year, with no release.
 *
 * (Word Voltage's THEMES shelf has seasons of its own for the order it shows
 * its themes in; see `season` in src/games/wordvoltage/rewards.ts.)
 */

export interface Season {
  readonly name: string;
  /** "MM-DD", both ends included. A season may run over New Year. */
  readonly from: string;
  readonly to: string;
  readonly enabled: boolean;
}

/** Prize Drop's Christmas look, from v0.54.0. */
export const CHRISTMAS: Season = { name: "Christmas", from: "11-15", to: "01-31", enabled: true };

/**
 * Forest Dash's snowy daily course, from v0.57.0: the course of the day is
 * dressed in snow and gets the ice and icicle pieces. The look only changes
 * from one day's course to the next, never halfway through a day.
 */
export const WINTER: Season = { name: "Winter", from: "12-01", to: "02-28", enabled: true };

/**
 * The home screen's HOLIDAY PARTY card, from v0.65.0: the Multiplayer shelf
 * moved to the top and dressed up, while families are in one room together.
 */
export const PARTY: Season = { name: "Holiday party", from: "12-20", to: "01-03", enabled: true };

/** Whether a season is on, on a date (the device's own calendar). */
export function inSeason(season: Season, date: Date = new Date()): boolean {
  if (!season.enabled) return false;
  const day = `${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
  return season.from <= season.to
    ? day >= season.from && day <= season.to
    : day >= season.from || day <= season.to;
}
