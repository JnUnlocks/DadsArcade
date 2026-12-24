/** FAMILY CREW: the strip on the home screen, and the screen behind it. */

import {
  crewLink,
  fetchCrew,
  forgetCrew,
  joinCrew,
  leaveCrew,
  loadCrewCard,
  myInitials,
  startCrew,
  type Crew,
  type CrewAnswer,
} from "../core/crew";
import { dailyKey, previousDailyKey } from "../core/rng";
import { shareButton } from "./shareButton";

function el<K extends keyof HTMLElementTagNameMap>(tag: K, className = "", text = ""): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text) node.textContent = text;
  return node;
}

function button(text: string, look: string, onTap: () => void): HTMLButtonElement {
  const made = el("button", `btn ${look}`, text);
  made.type = "button";
  made.addEventListener("click", onTap);
  return made;
}

const PROBLEMS: Record<string, string> = {
  offline: "Can't reach the arcade. Check your signal and try again.",
  invalid_code: "That code doesn't look right. It's 8 letters and numbers.",
  no_such_crew: "There's no crew with that code.",
  crew_full: "That crew is full. Twelve is the most.",
};
const problem = (code: string) => PROBLEMS[code] ?? "Something went wrong. Try again in a minute.";

const playedOn = (crew: Crew, day: string) => crew.members.filter((member) => member.days.includes(day)).length;

export function crewStripText(crew: Crew, today: string): string {
  const played = playedOn(crew, today);
  const flame = crew.streak > 0 ? `${crew.streak} DAY${crew.streak === 1 ? "" : "S"}` : "CREW";
  return `👨‍👩‍👧‍👦 ${flame} · ${crew.safe ? "TODAY ✓" : `${played} OF 2 TODAY`}`;
}

/** The home screen's one line. Fills in once the crew's news arrives. */
export function buildCrewStrip(onOpen: () => void): HTMLElement {
  const card = loadCrewCard();
  const strip = el("button", "streak-strip crew-strip");
  strip.type = "button";
  const text = el("span", "streak-strip-text", card ? "👨‍👩‍👧‍👦 FAMILY CREW" : "👨‍👩‍👧‍👦 START A FAMILY CREW");
  strip.append(text);
  strip.addEventListener("click", onOpen);
  if (card) {
    void fetchCrew(card.code).then((answer) => {
      if (!("crew" in answer)) return;
      text.textContent = crewStripText(answer.crew, dailyKey());
      strip.classList.toggle("streak-strip--lit", answer.crew.safe);
    });
  }
  return strip;
}

export interface CrewScreenOptions {
  /** The code from an invite link, if that's how they got here. */
  invite: string | null;
  onBack(): void;
  onTap(): void;
  /** Their initials, the first time the arcade hears them. */
  onInitials(initials: string): void;
}

export function buildCrewScreen(options: CrewScreenOptions): HTMLElement {
  const screen = el("div", "screen screen--crew");
  const status = el("p", "crew-status");
  status.setAttribute("role", "status");
  const back = () => button("BACK TO ARCADE", "btn--ghost", options.onBack);
  const show = (...parts: HTMLElement[]) => {
    status.textContent = "";
    screen.replaceChildren(el("h2", "", "👨‍👩‍👧‍👦 FAMILY CREW"), ...parts, status, back());
  };

  const initialsBox = () => {
    const input = el("input", "initials-input");
    input.maxLength = 3;
    input.placeholder = "AAA";
    input.autocomplete = "off";
    input.autocapitalize = "characters";
    input.value = myInitials();
    input.setAttribute("aria-label", "Your initials");
    return input;
  };
  const clean = (input: HTMLInputElement) => input.value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 3);

  /** Send it, and show the crew or say what went wrong. */
  const send = async (go: HTMLButtonElement, input: HTMLInputElement, act: (initials: string) => Promise<CrewAnswer>, code = "") => {
    options.onTap();
    const initials = clean(input);
    if (!initials) {
      status.textContent = "Put your initials in first.";
      input.focus();
      return;
    }
    go.disabled = true;
    status.textContent = "One second…";
    const answer = await act(initials);
    go.disabled = false;
    if ("crew" in answer) {
      options.onInitials(initials);
      showCrew(answer.crew);
    } else if (answer.error === "initials_taken") {
      show(
        el("p", "crew-lead", `${initials} is already in this crew. Is that you on another device?`),
        button("YES, THAT'S ME", "btn--primary", () => void send(go, input, (mine) => joinCrew(code, mine, true), code)),
        button("NO, USE OTHER INITIALS", "", () => {
          showJoin(code);
          screen.querySelector("input")!.value = "";
        }),
      );
    } else status.textContent = problem(answer.error);
  };

  const showStart = () => {
    const input = initialsBox();
    const go = button("START OUR CREW", "btn--primary", () => void send(go, input, startCrew));
    show(
      el("p", "crew-lead", "Keep a streak going together. Any day two of you play, it grows."),
      el("p", "", "Your initials:"),
      input,
      go,
      button("I HAVE A CODE", "btn--quiet", () => showJoin("")),
    );
  };

  const showJoin = (code: string) => {
    const input = initialsBox();
    const typed = el("input", "initials-input crew-code-input");
    typed.maxLength = 9;
    typed.placeholder = "ABCD-EFGH";
    typed.autocomplete = "off";
    typed.autocapitalize = "characters";
    typed.setAttribute("aria-label", "Crew code");
    const which = () => code || typed.value;
    const go = button("JOIN THE CREW", "btn--primary", () => void send(go, input, (mine) => joinCrew(which(), mine), which()));
    const lead = el("p", "crew-lead", code ? "You're invited!" : "Type the code from someone's crew screen.");
    const parts: HTMLElement[] = [lead];
    if (!code) parts.push(typed);
    const leaving = loadCrewCard();
    if (leaving) parts.push(el("p", "", "You're in a crew already. Joining this one switches you over."));
    parts.push(el("p", "", "Your initials:"), input, go);
    show(...parts);
    if (code) {
      void fetchCrew(code).then((answer) => {
        if ("crew" in answer) lead.textContent = `${listNames(answer.crew.members.map((m) => m.initials))} invited you to play together!`;
        else status.textContent = problem(answer.error);
      });
    }
  };

  const showCrew = (crew: Crew) => {
    const today = dailyKey();
    const week = [today];
    while (week.length < 7) week.unshift(previousDailyKey(week[0]!));
    const names = ["S", "M", "T", "W", "T", "F", "S"];
    const table = el("table", "crew-week");
    const head = el("tr");
    head.append(el("td"), ...week.map((day) => el("th", day === today ? "crew-today" : "", names[new Date(`${day}T12:00:00`).getDay()])));
    table.append(head);
    for (const member of crew.members) {
      const row = el("tr");
      row.append(el("th", "crew-name", member.initials));
      for (const day of week) {
        const played = member.days.includes(day);
        const cell = el("td", played ? "crew-dot crew-dot--on" : "crew-dot", played ? "★" : "·");
        cell.setAttribute("aria-label", played ? "played" : "didn't play");
        row.append(cell);
      }
      table.append(row);
    }
    const left = 2 - playedOn(crew, today);
    const today_ = crew.safe
      ? "Today counts! 🎉"
      : crew.members.length < 2
        ? "Invite someone to get your streak going."
        : `${left === 1 ? "One more of you" : "Two of you"} playing makes today count.`;
    const invite = shareButton(
      "btn btn--dare",
      () => `Join our Family Crew at Dad's Arcade! Any day two of us play, our streak grows.\n${crewLink(crew.code)}`,
      "INVITE SOMEONE",
      "Invite someone to the crew",
    );
    let sure = false;
    const leave = button("LEAVE THIS CREW", "btn--quiet", () => {
      options.onTap();
      if (!sure) {
        sure = true;
        leave.textContent = "TAP AGAIN TO LEAVE";
        return;
      }
      void leaveCrew().then((left_) => (left_ ? showStart() : (status.textContent = problem("offline"))));
    });
    show(
      el("p", "crew-streak", `🔥 ${crew.streak}`),
      el("p", "crew-lead", `day${crew.streak === 1 ? "" : "s"} in a row${crew.best > crew.streak ? ` · best ${crew.best}` : ""}`),
      el("p", "", today_),
      table,
      invite,
      el("p", "crew-code", `Code: ${crew.code.slice(0, 4)}-${crew.code.slice(4)}`),
      leave,
    );
  };

  const card = loadCrewCard();
  if (options.invite && options.invite !== card?.code) showJoin(options.invite);
  else if (card) {
    show(el("p", "", "Finding your crew…"));
    void fetchCrew(card.code).then((answer) => {
      if ("crew" in answer) {
        // Left on their other device: this one's plays no longer count, so say so by asking again.
        if (answer.crew.members.some((member) => member.initials === card.initials)) showCrew(answer.crew);
        else {
          forgetCrew();
          showJoin(card.code);
        }
      } else if (answer.error === "no_such_crew") {
        forgetCrew();
        showStart();
      } else {
        show();
        status.textContent = problem(answer.error);
      }
    });
  } else showStart();
  return screen;
}

function listNames(names: string[]): string {
  if (names.length < 2) return names[0] ?? "Someone";
  if (names.length > 3) return `${names.slice(0, 2).join(", ")} and ${names.length - 2} more`;
  return `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`;
}
