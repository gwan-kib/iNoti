// Owner-supplied iClicker answer markup (D022):
// <div class="question-answer-container">
//   <div class="answer-controls-container multiple-choice-buttons">
//     <button id="multiple-choice-a" class="btn" aria-pressed="false" aria-disabled="false"> A </button>
//     ... through id="multiple-choice-e"
//   </div>
// </div>
// After an answer, one button also has class "btn-selected" and
// aria-pressed="true". Only these known choice buttons are checked; no
// question or choice text is read.
const CHOICE_IDS = [
  "multiple-choice-a",
  "multiple-choice-b",
  "multiple-choice-c",
  "multiple-choice-d",
  "multiple-choice-e",
];

function isVisible(button: HTMLElement): boolean {
  if (typeof getComputedStyle !== "function") return true;
  const style = getComputedStyle(button);
  return (
    style.display !== "none" &&
    style.visibility !== "hidden" &&
    style.visibility !== "collapse" &&
    style.opacity !== "0"
  );
}

function isAnswered(button: HTMLElement): boolean {
  return (
    button.getAttribute("aria-pressed") === "true" ||
    button.className.split(/\s+/).includes("btn-selected")
  );
}

// Returns the enabled, visible choice buttons for an unanswered question.
// Fails closed when the markup is absent or any choice is already selected, so
// an already-answered question is never clicked again.
export function availableAnswerButtons(root: Document): HTMLButtonElement[] {
  const question = root.querySelector(".question-answer-container");
  if (!question) return [];
  const controls = question.querySelector(
    ".answer-controls-container.multiple-choice-buttons",
  );
  if (!controls) return [];
  const buttons: HTMLButtonElement[] = [];
  for (const id of CHOICE_IDS) {
    const button = controls.querySelector<HTMLButtonElement>(`#${id}`);
    if (!button) continue;
    if (isAnswered(button)) return [];
    if (button.hidden || button.disabled) continue;
    if (button.getAttribute("aria-disabled") === "true") continue;
    if (!isVisible(button)) continue;
    buttons.push(button);
  }
  return buttons;
}

// Clicks one available choice chosen by `random`. Returns false without
// clicking when the question is absent, already answered, or has no usable
// choices. The chosen option is returned only to the caller for the click.
export function clickRandomAnswer(
  root: Document,
  random: () => number = Math.random,
): boolean {
  const buttons = availableAnswerButtons(root);
  if (buttons.length === 0) return false;
  const draw = random();
  const index = Number.isFinite(draw)
    ? Math.min(
        buttons.length - 1,
        Math.max(0, Math.floor(draw * buttons.length)),
      )
    : 0;
  buttons[index]!.click();
  return true;
}
