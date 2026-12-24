/** Team names for people who can't think of one. All 14 letters or fewer. */
export const SILLY_NAMES = [
  "GRAVY TRAIN", "SNACK ATTACK", "COUCH POTATOES", "PAJAMA SQUAD", "COOKIE THIEVES", "DISCO TURKEYS", "LOUD COUSINS",
  "NAP CHAMPIONS", "DAD JOKERS", "PIZZA ROLLERS", "SOCK MONSTERS", "MASHED TATERS", "THE CRUMBS", "WAFFLE GANG",
  "HOT MESSES", "PICKLE POWER", "TACO TORNADO", "GRANDMA'S CREW", "BEDTIME REBELS", "REMOTE HOGS", "NOISY NACHOS",
  "BURNT TOAST", "SPICY MEATBALL", "CHAOS CREW",
] as const;

export function sillyName(not: readonly string[]): string {
  const left = SILLY_NAMES.filter((name) => !not.includes(name));
  return left[Math.floor(Math.random() * left.length)]!;
}
