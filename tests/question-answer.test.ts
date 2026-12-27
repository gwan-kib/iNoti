import { afterEach, expect, it, vi } from "vitest";
import {
  availableAnswerButtons,
  clickRandomAnswer,
} from "../src/content/question-answer";
import { DocumentFake, ElementFake } from "./dom-fake";

afterEach(() => vi.unstubAllGlobals());

// Owner-supplied iClicker answer markup with A-E choice buttons.
function addQuestion(
  document: DocumentFake,
  options: {
    selected?: string;
    selectedClassOnly?: string;
    disabled?: string;
    ariaDisabled?: string;
    hidden?: string;
    missing?: string;
  } = {},
) {
  const question = new ElementFake();
  question.tagName = "DIV";
  question.className = "question-answer-container";
  const controls = new ElementFake();
  controls.tagName = "DIV";
  controls.className = "answer-controls-container multiple-choice-buttons";
  const buttons = new Map<string, ElementFake>();
  for (const letter of ["a", "b", "c", "d", "e"]) {
    if (letter === options.missing) continue;
    const button = new ElementFake();
    button.tagName = "BUTTON";
    button.id = `multiple-choice-${letter}`;
    button.textContent = ` ${letter.toUpperCase()} `;
    button.className =
      options.selectedClassOnly === letter ? "btn btn-selected" : "btn";
    button.setAttribute(
      "aria-pressed",
      options.selected === letter ? "true" : "false",
    );
    button.setAttribute(
      "aria-disabled",
      options.ariaDisabled === letter ? "true" : "false",
    );
    if (options.disabled === letter) button.disabled = true;
    if (options.hidden === letter) button.hidden = true;
    controls.append(button);
    buttons.set(letter, button);
  }
  question.append(controls);
  document.body.append(question);
  return buttons;
}

function clicks(buttons: Map<string, ElementFake>) {
  const spies = new Map<string, ReturnType<typeof vi.spyOn>>();
  for (const [letter, button] of buttons)
    spies.set(letter, vi.spyOn(button, "click"));
  return spies;
}

it("clicks each available choice according to the random draw", () => {
  const letters = ["a", "b", "c", "d", "e"];
  for (const [index, letter] of letters.entries()) {
    const document = new DocumentFake();
    const buttons = addQuestion(document);
    const spies = clicks(buttons);
    expect(
      clickRandomAnswer(
        document as unknown as Document,
        () => (index + 0.5) / letters.length,
      ),
    ).toBe(true);
    expect(spies.get(letter)).toHaveBeenCalledOnce();
    for (const [other, spy] of spies)
      if (other !== letter) expect(spy).not.toHaveBeenCalled();
  }
});

it.each([
  [0, "a"],
  [1, "e"],
  [-1, "a"],
  [Number.NaN, "a"],
])("clamps or falls back safely for random draw %s", (draw, expected) => {
  const document = new DocumentFake();
  const buttons = addQuestion(document);
  const spies = clicks(buttons);
  expect(clickRandomAnswer(document as unknown as Document, () => draw)).toBe(
    true,
  );
  expect(spies.get(expected)).toHaveBeenCalledOnce();
});

it("fails closed when the owner-supplied markup is absent", () => {
  const empty = new DocumentFake();
  expect(availableAnswerButtons(empty as unknown as Document)).toEqual([]);
  expect(clickRandomAnswer(empty as unknown as Document, () => 0.5)).toBe(false);

  const noControls = new DocumentFake();
  const question = new ElementFake();
  question.className = "question-answer-container";
  noControls.body.append(question);
  expect(clickRandomAnswer(noControls as unknown as Document, () => 0)).toBe(
    false,
  );
});

it.each(["a", "c", "e"])(
  "does not click again when choice %s is already selected",
  (letter) => {
    const document = new DocumentFake();
    const buttons = addQuestion(document, { selected: letter });
    const spies = clicks(buttons);
    expect(clickRandomAnswer(document as unknown as Document, () => 0.5)).toBe(
      false,
    );
    for (const spy of spies.values()) expect(spy).not.toHaveBeenCalled();
  },
);

it("detects the selected class marker as an answered question", () => {
  const document = new DocumentFake();
  const buttons = addQuestion(document, { selectedClassOnly: "d" });
  const spies = clicks(buttons);
  expect(clickRandomAnswer(document as unknown as Document, () => 0.5)).toBe(
    false,
  );
  for (const spy of spies.values()) expect(spy).not.toHaveBeenCalled();
});

it("skips disabled, aria-disabled, hidden, and non-visible choices", () => {
  const document = new DocumentFake();
  const buttons = addQuestion(document, {
    disabled: "a",
    ariaDisabled: "b",
    hidden: "c",
  });
  vi.stubGlobal("getComputedStyle", (element: ElementFake) => ({
    display: element.id === "multiple-choice-d" ? "none" : "block",
    visibility: "visible",
    opacity: "1",
  }));
  expect(availableAnswerButtons(document as unknown as Document).map((b) => b.id)).toEqual([
    "multiple-choice-e",
  ]);
  const spies = clicks(buttons);
  expect(clickRandomAnswer(document as unknown as Document, () => 0)).toBe(true);
  expect(spies.get("e")).toHaveBeenCalledOnce();
  for (const [letter, spy] of spies)
    if (letter !== "e") expect(spy).not.toHaveBeenCalled();
});
