import { createBrandLogo } from "../shared/brand-logo";
import { type QuestionResult } from "./answer-results";
import pipStyles from "./pip-view.css?inline";

// Inline styles need explicit HMR because they live in preview/PiP documents.
const liveStyles = new Set<HTMLStyleElement>();
let currentStyles = pipStyles;
if (import.meta.hot) {
  import.meta.hot.accept("./pip-view.css?inline", (updated) => {
    if (!updated) return;
    currentStyles = updated.default;
    for (const style of liveStyles) {
      if (style.isConnected) style.textContent = updated.default;
      else liveStyles.delete(style);
    }
  });
  import.meta.hot.dispose(() => liveStyles.clear());
}

export interface PipView {
  idle(): void;
  session(detectedAt: number): void;
  question(detectedAt: number): void;
  answered(): void;
  ended(endedAt: number, result?: QuestionResult): void;
  result(result: QuestionResult): void;
}

export function createPipView(
  document: Document,
  focusQuestion: () => void = () => {},
  answerQuestion: () => void = () => {},
  savePulse: (enabled: boolean) => Promise<void> | void = () => {},
): PipView & { setPulseEnabled(enabled: boolean): void } {
  document.title = "iNoti";
  document.documentElement.lang = "en";
  // PiP and the iframe preview have separate HTML documents, so each needs
  // its own Google Fonts stylesheet link rather than the opener's styles.
  const symbols = document.createElement("link");
  symbols.setAttribute("rel", "stylesheet");
  symbols.setAttribute(
    "href",
    "https://fonts.googleapis.com/css2?family=Material+Symbols+Rounded:opsz,wght,FILL,GRAD@24,400,0,0&icon_names=blur_circular,hourglass_empty,schedule&display=block",
  );
  symbols.setAttribute("referrerpolicy", "no-referrer");
  const style = document.createElement("style");
  // PiP owns a dynamic document; bundle the separate stylesheet for local injection.
  style.textContent = currentStyles;
  const main = document.createElement("main");
  main.setAttribute("role", "status");
  main.setAttribute("aria-live", "polite");
  const brand = document.createElement("div");
  brand.className = "brand";
  const brandText = document.createElement("span");
  brandText.className = "brand-text";
  brandText.textContent = "iNoti";
  const identity = document.createElement("div");
  identity.className = "brand-identity";
  identity.append(createBrandLogo(document), brandText);
  const badge = document.createElement("span");
  badge.className = "status-badge";
  const pulse = document.createElement("button");
  pulse.className = "pulse-toggle";
  pulse.type = "button";
  pulse.disabled = true;
  pulse.setAttribute("aria-label", "Pulse background");
  const pulseIcon = document.createElement("span");
  pulseIcon.className = "material-symbols-rounded pulse-icon";
  pulseIcon.setAttribute("aria-hidden", "true");
  pulse.append(pulseIcon);
  brand.append(identity, badge, pulse);

  let enabled = false;
  let saving = false;
  function setPulseEnabled(value: boolean) {
    enabled = value;
    document.body.setAttribute("data-pulse", String(value));
    pulse.setAttribute("aria-pressed", String(value));
    pulse.title = value ? "Turn off background pulse" : "Turn on background pulse";
    pulse.disabled = false;
  }
  pulse.addEventListener("click", async () => {
    if (pulse.disabled || saving) return;
    saving = true;
    const previous = enabled;
    setPulseEnabled(!previous);
    try {
      await savePulse(!previous);
    } catch {
      setPulseEnabled(previous);
      pulse.title = "Could not save pulse setting. Click to retry.";
    } finally {
      saving = false;
    }
  });
  // Brand stays pinned at the top; this group centers below it.
  const center = document.createElement("div");
  center.className = "pip-center";
  const title = document.createElement("h1");
  title.className = "question-title";
  const titleText = document.createElement("span");
  titleText.className = "question-title-text";
  titleText.textContent = "New iClicker question!";
  title.append(titleText);
  const time = document.createElement("p");
  time.className = "detection-time";
  const timeText = document.createElement("span");
  timeText.className = "detection-time-text";
  const clockIcon = document.createElement("span");
  clockIcon.className = "material-symbols-rounded clock-icon";
  clockIcon.setAttribute("aria-hidden", "true");
  time.append(timeText, clockIcon);
  const elapsed = document.createElement("p");
  elapsed.className = "elapsed-time";
  // Announce the question once, not every second as the timer changes.
  elapsed.setAttribute("role", "timer");
  elapsed.setAttribute("aria-live", "off");
  const elapsedText = document.createElement("span");
  elapsedText.className = "elapsed-time-text";
  const timerIcon = document.createElement("span");
  timerIcon.className = "material-symbols-rounded timer-icon";
  timerIcon.setAttribute("aria-hidden", "true");
  elapsed.append(elapsedText, timerIcon);
  const detail = document.createElement("p");
  detail.className = "status-detail";
  detail.textContent = "Monitoring stays on for the next question.";
  // Answer results from the owner-supplied iClicker element: outcome label,
  // your answer, the correct answer when shown, and a note when it is absent.
  const resultPanel = document.createElement("div");
  resultPanel.className = "result-panel";
  resultPanel.hidden = true;
  const outcome = document.createElement("div");
  outcome.className = "result-outcome";
  const outcomeText = document.createElement("span");
  outcomeText.className = "result-outcome-text";
  outcome.append(outcomeText);
  const resultAnswers = document.createElement("div");
  resultAnswers.className = "result-answers";
  const yourAnswerRow = document.createElement("div");
  yourAnswerRow.className = "result-answer";
  const yourAnswerLabel = document.createElement("span");
  yourAnswerLabel.className = "result-answer-label";
  yourAnswerLabel.textContent = "Your Answer";
  const yourAnswerValue = document.createElement("span");
  yourAnswerValue.className = "result-answer-value";
  yourAnswerRow.append(yourAnswerLabel, yourAnswerValue);
  const correctAnswerRow = document.createElement("div");
  correctAnswerRow.className = "result-answer result-answer-correct";
  const correctAnswerLabel = document.createElement("span");
  correctAnswerLabel.className = "result-answer-label";
  correctAnswerLabel.textContent = "Correct Answer";
  const correctAnswerValue = document.createElement("span");
  correctAnswerValue.className = "result-answer-value";
  correctAnswerRow.append(correctAnswerLabel, correctAnswerValue);
  resultAnswers.append(yourAnswerRow, correctAnswerRow);
  const resultNote = document.createElement("div");
  resultNote.className = "result-note";
  const resultNoteText = document.createElement("span");
  resultNoteText.className = "result-note-text";
  resultNote.append(resultNoteText);
  resultPanel.append(outcome, resultAnswers, resultNote);
  center.append(title, time, elapsed, detail, resultPanel);
  const goToQuestion = document.createElement("button");
  goToQuestion.type = "button";
  goToQuestion.className = "go-to-question";
  goToQuestion.hidden = true;
  const buttonText = document.createElement("span");
  buttonText.className = "go-to-question-text";
  buttonText.textContent = "Go to Question";
  goToQuestion.append(buttonText);
  goToQuestion.addEventListener("click", () => {
    if (!goToQuestion.hidden) focusQuestion();
  });
  const answered = document.createElement("button");
  answered.type = "button";
  answered.className = "question-answered";
  answered.hidden = true;
  const answeredText = document.createElement("span");
  answeredText.className = "question-answered-text";
  answeredText.textContent = "Answered";
  answered.setAttribute("aria-label", "Question answered");
  answered.append(answeredText);
  answered.addEventListener("click", () => {
    if (!answered.hidden) answerQuestion();
  });
  const actions = document.createElement("div");
  actions.className = "pip-actions";
  actions.append(goToQuestion, answered);
  center.append(actions);
  main.append(brand, center);
  document.head.append(symbols, style);
  if (import.meta.hot) liveStyles.add(style);
  document.body.replaceChildren(main);
  const page = document.defaultView;
  let interval: number | undefined;
  let endedScreen = false;
  const stopTimer = () => {
    if (interval !== undefined) page?.clearInterval(interval);
    interval = undefined;
  };
  const hideResult = () => {
    resultPanel.hidden = true;
    outcome.hidden = true;
    outcomeText.textContent = "";
    outcome.removeAttribute("data-outcome");
    yourAnswerValue.textContent = "";
    correctAnswerRow.hidden = true;
    correctAnswerValue.textContent = "";
    resultNote.hidden = true;
    resultNoteText.textContent = "";
  };
  const showResult = (result: QuestionResult) => {
    resultPanel.hidden = false;
    yourAnswerValue.textContent = result.yourAnswer;
    if (result.outcome === "unknown") {
      outcome.hidden = true;
      outcomeText.textContent = "";
      outcome.removeAttribute("data-outcome");
    } else {
      outcome.hidden = false;
      outcomeText.textContent =
        result.outcome === "correct" ? "Correct" : "Incorrect";
      outcome.setAttribute("data-outcome", result.outcome);
    }
    if (result.correctAnswer) {
      correctAnswerRow.hidden = false;
      correctAnswerValue.textContent = result.correctAnswer;
    } else {
      correctAnswerRow.hidden = true;
      correctAnswerValue.textContent = "";
    }
    // Only the no-answer-key variant has neither an outcome label nor a
    // correct answer; say so instead of leaving the result looking incomplete.
    const noCorrectShown =
      !result.correctAnswer && result.outcome === "unknown";
    resultNote.hidden = !noCorrectShown;
    resultNoteText.textContent = noCorrectShown
      ? "No correct answer shown."
      : "";
  };
  page?.addEventListener("pagehide", stopTimer, { once: true });
  return {
    setPulseEnabled,
    idle() {
      goToQuestion.hidden = true;
      answered.hidden = true;
      stopTimer();
      endedScreen = false;
      hideResult();
      document.body.setAttribute("data-question-active", "false");
      title.hidden = false;
      titleText.textContent = "Waiting for a question";
      badge.textContent = "Monitoring";
      detail.hidden = false;
      detail.textContent = "Monitoring is on. Do not close the iClicker tab.";
      time.hidden = elapsed.hidden = true;
      timeText.textContent = "";
      elapsedText.textContent = "";
      main.setAttribute("aria-label", "iNoti monitoring: waiting for a new question");
    },
    session(detectedAt) {
      // Class-start prompt: no question actions, and no elapsed timer because
      // the actionable step is joining in iClicker itself.
      goToQuestion.hidden = true;
      answered.hidden = true;
      stopTimer();
      endedScreen = false;
      hideResult();
      titleText.textContent = "Class started!";
      document.body.setAttribute("data-question-active", "true");
      title.hidden = time.hidden = false;
      elapsed.hidden = true;
      elapsedText.textContent = "";
      badge.textContent = "Class Started";
      detail.hidden = false;
      detail.textContent = "Your instructor started class. Join in iClicker.";
      main.removeAttribute("aria-label");
      timeText.textContent = new Date(detectedAt).toLocaleTimeString();
      time.setAttribute("aria-label", `Detected at ${timeText.textContent}`);
    },
    question(detectedAt) {
      goToQuestion.hidden = false;
      answered.hidden = false;
      stopTimer();
      endedScreen = false;
      hideResult();
      titleText.textContent = "New iClicker question!";
      document.body.setAttribute("data-question-active", "true");
      title.hidden = time.hidden = elapsed.hidden = false;
      badge.textContent = "New Question";
      detail.hidden = true;
      main.removeAttribute("aria-label");
      timeText.textContent = new Date(detectedAt).toLocaleTimeString();
      time.setAttribute("aria-label", `Detected at ${timeText.textContent}`);
      const updateElapsed = () => {
        // Recompute from the detection timestamp so delayed background ticks catch up.
        const seconds = Math.max(0, Math.floor((Date.now() - detectedAt) / 1000));
        const minutes = Math.floor(seconds / 60);
        const clock =
          minutes < 60
            ? `${minutes}:${String(seconds % 60).padStart(2, "0")}`
            : `${Math.floor(minutes / 60)}:${String(minutes % 60).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`;
        elapsedText.textContent = clock;
        elapsed.setAttribute("aria-label", `Elapsed: ${clock}`);
      };
      updateElapsed();
      interval = page?.setInterval(updateElapsed, 1000);
    },
    answered() {
      // The alert is acknowledged, so the pulse stops, but the question is
      // still live: keep counting and say what happens next.
      goToQuestion.hidden = true;
      answered.hidden = true;
      endedScreen = false;
      hideResult();
      document.body.setAttribute("data-question-active", "false");
      titleText.textContent = "Question still ongoing";
      badge.textContent = "Answered";
      detail.hidden = false;
      detail.textContent = "Results will show when the question ends.";
      main.removeAttribute("aria-label");
    },
    ended(endedAt, result) {
      goToQuestion.hidden = true;
      answered.hidden = true;
      stopTimer();
      endedScreen = true;
      document.body.setAttribute("data-question-active", "false");
      main.removeAttribute("aria-label");
      titleText.textContent = "Question ended";
      badge.textContent = "Monitoring";
      title.hidden = time.hidden = false;
      timeText.textContent = `Ended at ${new Date(endedAt).toLocaleTimeString()}`;
      time.setAttribute("aria-label", timeText.textContent);
      elapsed.hidden = true;
      elapsedText.textContent = "";
      if (result) {
        detail.hidden = true;
        detail.textContent = "";
        showResult(result);
      } else {
        hideResult();
        detail.hidden = false;
        detail.textContent = "Monitoring is on. Do not close the iClicker tab.";
      }
    },
    result(result) {
      // iClicker can render results after the end route change; only the ended
      // screen shows them, so ignore a late read on any other screen.
      if (!endedScreen) return;
      detail.hidden = true;
      detail.textContent = "";
      showResult(result);
    },
  };
}
