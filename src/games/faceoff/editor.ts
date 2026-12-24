/**
 * MY QUESTIONS: where a host writes packs of their own, changes a copy of one
 * of ours, and sends a pack to another device. Every change is saved as it's
 * made, so a closed lid never costs anyone their work.
 */

import type { GameHost } from "../../core/game";
import { playLink, shareText } from "../../core/share";
import { bigButton, node, showScene } from "../../ui/party";
import { packHash, readHash } from "./codec";
import {
  BUILT_IN, cleanPack, cleanQuestion, copyOf, MAX_ANSWER, MAX_ANSWERS, MAX_PACK_NAME, MAX_QUESTION, MAX_QUESTIONS,
  MIN_ANSWERS, newId, type Pack, type Question,
} from "./packs";
import { dropPack, keepPack, loadPacks } from "./store";

export const GAME_ID = "family-face-off";
const NOT_SAVED = "This device wouldn't save that. It may be out of space, or in a private window.";

export function field(label: string, value: string, max: number, placeholder = ""): { box: HTMLElement; input: HTMLInputElement } {
  const box = node("label", "fo-field");
  const input = node("input", "fo-input");
  input.type = "text";
  input.value = value;
  input.maxLength = max;
  input.placeholder = placeholder;
  input.autocomplete = "off";
  box.append(node("span", "", label), input);
  return { box, input };
}

/** Asks once more before it does anything, on the button itself. */
function sureButton(text: string, sure: string, onSure: () => void): HTMLButtonElement {
  let asked = false;
  const button = node("button", "pt-btn fo-small pt-btn--quiet", text);
  button.type = "button";
  button.addEventListener("click", () => {
    if (asked) return onSure();
    asked = true;
    button.textContent = sure;
    button.classList.add("fo-danger");
    setTimeout(() => {
      asked = false;
      button.textContent = text;
      button.classList.remove("fo-danger");
    }, 4000);
  });
  return button;
}

const FAMILY_PACK = "Our family";
/** Starters for a host's own questions. A tap types one in, to finish or change. */
const IDEAS = [
  "Name something Dad always says.", "Name something Mom always says.", "Name something we do every holiday.",
  "Name something you'd find in Grandma's kitchen.", "Name a reason our family is late.",
  "Name something we always argue about.", "Name a dish that has to be on our holiday table.",
];

export class Editor {
  constructor(
    private readonly stage: HTMLElement,
    private readonly host: GameHost,
    private readonly onDone: (picked?: Pack) => void,
  ) {}

  private scene(look: string, ...parts: (HTMLElement | null)[]): void {
    showScene(this.stage, look, ...parts);
    this.stage.prepend(node("div", "fo-lights"));
  }

  private tap(): void {
    this.host.sfx("uiSelect");
  }

  list(notice = ""): void {
    const mine = loadPacks();
    const row = (pack: Pack) => {
      const button = node("button", "fo-row");
      button.type = "button";
      button.append(node("b", "", `${pack.emoji} ${pack.name}`), node("span", "", `${pack.questions.length} questions`));
      button.addEventListener("click", () => {
        this.tap();
        this.pack(pack);
      });
      return button;
    };
    const lists = (packs: readonly Pack[]) => {
      const list = node("div", "fo-list");
      list.append(...packs.map(row));
      return list;
    };
    this.scene(
      "fo-edit",
      node("h1", "", "QUESTIONS"),
      this.notice(notice),
      node("h2", "", "Yours"),
      mine.length > 0 ? lists(mine) : node("p", "pt-dim", "Nothing yet. Start a new pack, or open one of ours below and make it your own."),
      bigButton("+ NEW PACK", () => {
        this.tap();
        const pack = cleanPack({ name: "My questions", questions: [] })!;
        this.pack(pack, keepPack(pack) ? "" : NOT_SAVED);
      }, "pt-btn--go"),
      this.addFromLink(),
      node("h2", "", "Ours"),
      lists(BUILT_IN),
      bigButton("Done", () => {
        this.tap();
        this.onDone();
      }),
    );
  }

  /** Straight to a new question in the family's own pack, started if there isn't one. */
  family(): void {
    const pack = loadPacks().find((mine) => mine.name === FAMILY_PACK) ?? cleanPack({ name: FAMILY_PACK, questions: [] })!;
    if (pack.questions.length > 0) this.pack(pack);
    else if (keepPack(pack)) this.question(pack, null);
    else this.pack(pack, NOT_SAVED);
  }

  private notice(text: string): HTMLElement | null {
    if (!text) return null;
    const line = node("p", "fo-notice", text);
    line.setAttribute("role", "status");
    return line;
  }

  /** The home-screen app and the browser keep separate packs, so a link that opened in one can be pasted into the other. */
  private addFromLink(): HTMLElement {
    const box = node("details", "pt-tv");
    const { box: label, input } = field("Paste the pack's link here", "", 200_000);
    const wrong = node("p", "fo-notice");
    box.append(
      node("summary", "", "📥 Add a pack somebody sent you"),
      label,
      bigButton("ADD IT", () => {
        const opened = readHash(input.value);
        if (opened?.kind !== "pack") {
          wrong.textContent = "That doesn't look like a pack link. Copy the whole thing and try again.";
          return;
        }
        this.receive(opened.pack);
      }, "fo-small"),
      wrong,
    );
    return box;
  }

  /** A pack from a link. Shown before it's kept: someone else wrote it. */
  receive(sent: Pack): void {
    const list = node("ol", "fo-preview");
    list.append(...sent.questions.map((question) => node("li", "", question.text)));
    this.scene(
      "fo-edit",
      node("h1", "", "SOMEBODY SENT YOU A PACK"),
      node("h2", "", `${sent.name}, ${sent.questions.length} question${sent.questions.length === 1 ? "" : "s"}`),
      bigButton("KEEP IT", () => {
        this.tap();
        this.pack(sent, keepPack(sent) ? "Saved on this device." : NOT_SAVED);
      }, "pt-btn--go"),
      bigButton("No thanks", () => {
        this.tap();
        this.list();
      }, "pt-btn--quiet"),
      list,
    );
  }

  private pack(pack: Pack, notice = ""): void {
    // The name can change under the rows, so they ask for the pack as it is now.
    let current = pack;
    const list = node("div", "fo-list");
    list.append(...pack.questions.map((question) => {
      const row = node(pack.mine ? "button" : "div", "fo-row fo-row--question");
      const answers = question.answers.map((answer) => `${answer.text} ${answer.points}`).join(", ");
      row.append(node("b", "", question.text), node("span", "", answers));
      if (pack.mine) {
        (row as HTMLButtonElement).type = "button";
        row.addEventListener("click", () => {
          this.tap();
          this.question(current, question);
        });
      }
      return row;
    }));

    if (!pack.mine) {
      this.scene(
        "fo-edit",
        node("h1", "", `${pack.emoji} ${pack.name}`),
        node("p", "", "This one is ours. Make your own copy and you can change anything in it."),
        bigButton("✏️ EDIT A COPY", () => {
          this.tap();
          const copy = copyOf(pack);
          this.pack(copy, keepPack(copy) ? "Here's your copy. Tap a question to change it." : NOT_SAVED);
        }, "pt-btn--go"),
        bigButton("Back", () => {
          this.tap();
          this.list();
        }),
        list,
      );
      return;
    }

    const { box, input } = field("Pack name", pack.name, MAX_PACK_NAME);
    const status = node("p", "fo-notice", notice);
    status.setAttribute("role", "status");
    input.addEventListener("input", () => {
      current = cleanPack({ ...current, name: input.value })!;
      status.textContent = keepPack(current) ? "" : NOT_SAVED;
    });
    const actions = node("div", "pt-choices");
    const send = bigButton("📤 Send this pack", () => {
      void shareText(`${current.name}, questions for FAMILY FACE-OFF: ${playLink(GAME_ID)}${packHash(current)}`).then((outcome) => {
        status.textContent =
          outcome === "copied" ? "Link copied. Paste it in a message, and open it on the other device."
          : outcome === "failed" ? "Couldn't send it from here."
          : "";
      });
    }, "fo-small");
    send.disabled = pack.questions.length === 0;
    actions.append(send, sureButton("🗑 Delete pack", "Tap again to delete it all", () => {
      this.host.sfx("uiMove");
      this.list(dropPack(current.id) ? "Pack deleted." : NOT_SAVED);
    }));
    const add = bigButton("+ ADD A QUESTION", () => {
      this.tap();
      this.question(current, null);
    }, "pt-btn--go");
    add.disabled = pack.questions.length >= MAX_QUESTIONS;
    const play = bigButton("Play with this pack", () => {
      this.tap();
      this.onDone(current);
    });
    play.disabled = pack.questions.length === 0;
    this.scene(
      "fo-edit",
      box,
      status,
      add,
      pack.questions.length > 0 ? list : node("p", "pt-dim", "No questions yet. You'll want at least three, one for each round."),
      actions,
      play,
      bigButton("Back", () => {
        this.tap();
        this.list();
      }),
    );
  }

  private question(pack: Pack, was: Question | null): void {
    const asked = node("textarea", "fo-input");
    asked.rows = 2;
    asked.maxLength = MAX_QUESTION;
    asked.value = was?.text ?? "";
    asked.placeholder = "Name something Grandpa always says.";
    const label = node("label", "fo-field");
    label.append(node("span", "", "The question"), asked);

    const ideas = node("div", "pt-choices fo-ideas");
    if (!was) {
      const asking = new Set(pack.questions.map((question) => question.text));
      ideas.append(...IDEAS.filter((idea) => !asking.has(idea)).slice(0, 4).map((idea) => bigButton(`💡 ${idea}`, () => {
        this.host.sfx("uiMove");
        asked.value = idea;
        inputs[0]!.text.focus();
      }, "fo-small")));
    }

    const rows = node("div", "fo-answers");
    const inputs = Array.from({ length: MAX_ANSWERS }, (_, i) => {
      const row = node("div", "fo-answer-row");
      const text = node("input", "fo-input");
      text.maxLength = MAX_ANSWER;
      text.value = was?.answers[i]?.text ?? "";
      text.autocomplete = "off";
      text.setAttribute("aria-label", `Answer ${i + 1}`);
      const points = node("input", "fo-input fo-input--points");
      points.inputMode = "numeric";
      points.maxLength = 3;
      points.value = was?.answers[i] ? String(was.answers[i]!.points) : "";
      points.setAttribute("aria-label", `Points for answer ${i + 1}`);
      points.addEventListener("input", () => (points.value = points.value.replace(/\D/g, "")));
      row.append(node("span", "", String(i + 1)), text, points);
      rows.append(row);
      return { text, points };
    });
    // Return moves down the form, the way it's typed on a laptop.
    const order = [asked, ...inputs.map((input) => input.text)];
    order.forEach((input, i) => input.addEventListener("keydown", (event) => {
      if ((event as KeyboardEvent).key !== "Enter" || (event as KeyboardEvent).isComposing) return;
      event.preventDefault();
      order[i + 1]?.focus();
    }));

    const wrong = node("p", "fo-notice");
    wrong.setAttribute("role", "alert");
    const keep = (): Pack | null => {
      const made = cleanQuestion({
        id: was?.id ?? newId(),
        text: asked.value,
        answers: inputs.map(({ text, points }) => ({ text: text.value, points: points.value })),
      });
      if (!made) {
        wrong.textContent = asked.value.trim() ? `It needs at least ${MIN_ANSWERS} answers.` : "Type the question first.";
        this.host.sfx("cardDeny");
        return null;
      }
      const questions = was ? pack.questions.map((other) => (other.id === was.id ? made : other)) : [...pack.questions, made];
      const next = { ...pack, questions };
      if (keepPack(next)) return next;
      wrong.textContent = NOT_SAVED;
      return null;
    };
    const buttons = node("div", "pt-choices");
    buttons.append(bigButton("SAVE", () => {
      const next = keep();
      if (!next) return;
      this.tap();
      this.pack(next, "Saved.");
    }, "pt-btn--go"));
    if (!was && pack.questions.length + 1 < MAX_QUESTIONS) {
      buttons.append(bigButton("Save and add another", () => {
        const next = keep();
        if (!next) return;
        this.tap();
        this.question(next, null);
      }));
    }
    this.scene(
      "fo-edit",
      node("h1", "", was ? "CHANGE A QUESTION" : "NEW QUESTION"),
      label,
      ideas.childElementCount > 0 ? ideas : null,
      node("p", "pt-dim", "Answers, most popular first. Leave every points box empty and we'll fill them in."),
      rows,
      wrong,
      buttons,
      was
        ? sureButton("🗑 Delete question", "Tap again to delete it", () => {
            this.host.sfx("uiMove");
            const next = { ...pack, questions: pack.questions.filter((other) => other.id !== was.id) };
            this.pack(next, keepPack(next) ? "Question deleted." : NOT_SAVED);
          })
        : null,
      bigButton("Cancel", () => {
        this.tap();
        this.pack(pack);
      }, "pt-btn--quiet"),
    );
    if (!was && window.matchMedia("(pointer: fine)").matches) asked.focus();
  }
}
