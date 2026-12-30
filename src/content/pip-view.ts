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
    "https://fonts.googleapis.com/css2?family=Material+Symbols+Rounded:opsz,wght,FILL,GRAD@24,400,0,0&icon_names=circle_circle&display=block",
  );
  symbols.setAttribute("referrerpolicy", "no-referrer");
  const style = document.createElement("style");
  // PiP owns a dynamic document; bundle the separate stylesheet for local injection.
  style.textContent = currentStyles;
  const main = document.createElement("main");
  main.setAttribute("role", "status");
  main.setAttribute("aria-live", "polite");
  const corners = document.createElement("div");
  corners.className = "pip-corners";
  const logo = createBrandLogo(document);
  logo.alt = "iNoti";
  const pulse = document.createElement("button");
  pulse.className = "pulse-toggle";
  pulse.type = "button";
  pulse.disabled = true;
  pulse.setAttribute("aria-label", "Pulse background");
  const pulseIcon = document.createElement("span");
  pulseIcon.className = "material-symbols-rounded pulse-icon";
  pulseIcon.setAttribute("aria-hidden", "true");
  pulseIcon.textContent = "circle_circle";
  pulse.append(pulseIcon);
  corners.append(logo, pulse);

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

  const center = document.createElement("div");
  center.className = "pip-center";
  const title = document.createElement("h1");
  title.className = "question-title";
  const titleText = document.createElement("span");
  titleText.className = "question-title-text";
  title.append(titleText);
  const time = document.createElement("p");
  time.className = "detection-time";
  const timeText = document.createElement("span");
  timeText.className = "detection-time-text";
  time.append(timeText);
  const elapsed = document.createElement("p");
  elapsed.className = "elapsed-time";
  // Announce the question once, not every second as the timer changes.
  elapsed.setAttribute("role", "timer");
  elapsed.setAttribute("aria-live", "off");
  const elapsedText = document.createElement("span");
  elapsedText.className = "elapsed-time-text";
  elapsed.append(elapsedText);
  const detail = document.createElement("p");
  detail.className = "status-detail";
  const detailText = document.createElement("span");
  detailText.className = "status-detail-text";
  detail.append(detailText);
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
  center.append(title, elapsed, time, detail, resultPanel);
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
  main.append(corners, center);
  document.head.append(symbols, style);
  if (import.meta.hot) liveStyles.add(style);
  document.body.replaceChildren(main);
  const page = document.defaultView;
  let interval: number | undefined;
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
    detail.hidden = true;
    detailText.textContent = "";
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
  // Keep the corners and pulse preference in place across transitions. Only
  // acknowledging a live question retains its original timestamp and timer.
  function showState(
    state: "idle" | "session" | "question" | "answered" | "ended",
    heading: string,
    description = "",
  ) {
    main.setAttribute("data-view", state);
    document.body.setAttribute(
      "data-question-active",
      String(state === "question" || state === "session"),
    );
    titleText.textContent = heading;
    detailText.textContent = description;
    detail.hidden = !description;
    actions.hidden = goToQuestion.hidden = answered.hidden = state !== "question";
    hideResult();
    if (state !== "answered") {
      stopTimer();
      elapsed.hidden = state !== "question";
      elapsedText.textContent = "";
      elapsed.removeAttribute("aria-label");
      time.hidden = state === "idle";
      timeText.textContent = "";
    }
  }

  const startTime = new Intl.DateTimeFormat(undefined, {
    hour: "numeric",
    minute: "2-digit",
  });
  page?.addEventListener("pagehide", stopTimer, { once: true });
  return {
    setPulseEnabled,
    idle() {
      showState("idle", "Waiting for a question", "Keep iClicker open.");
    },
    session(detectedAt) {
      showState("session", "Class started!", "Join the class in iClicker.");
      timeText.textContent = `Started at ${startTime.format(detectedAt)}`;
    },
    question(detectedAt) {
      showState("question", "New question");
      timeText.textContent = `Started at ${startTime.format(detectedAt)}`;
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
      showState(
        "answered",
        "Question still ongoing",
        "Results appear when the question ends.",
      );
    },
    ended(endedAt, result) {
      showState("ended", "Question ended", "Waiting for the next question.");
      timeText.textContent = `Ended at ${new Date(endedAt).toLocaleTimeString()}`;
      if (result) showResult(result);
    },
    result(result) {
      // iClicker may render results after the route changes.
      if (main.getAttribute("data-view") === "ended") showResult(result);
    },
  };
}
