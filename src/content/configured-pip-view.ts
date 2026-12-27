import { watchPulsePreference } from "../shared/alert-preference";
import {
  saveRandomAnswer,
  watchRandomAnswerPreference,
} from "../shared/random-answer-preference";
import { createPipView } from "./pip-view";

export function createConfiguredPipView(
  document: Document,
  answerQuestion: () => void = () => {},
  stopRandomAnswer: () => void = () => {
    // The saved setting is the source of truth; the storage watcher hides the
    // control. A failed write leaves it visible so the user can try again.
    void saveRandomAnswer(false).catch(() => {});
  },
) {
  // This module runs in the opener. Keep focus synchronous with the PiP click's
  // user activation; focusing alone preserves PiP and its monitoring state.
  const view = createPipView(
    document,
    () => window.focus(),
    answerQuestion,
    stopRandomAnswer,
  );
  const unsubscribePulse = watchPulsePreference((enabled) =>
    view.setPulseEnabled(enabled),
  );
  const unsubscribeRandom = watchRandomAnswerPreference((enabled) =>
    view.setRandomAnswer(enabled),
  );
  document.defaultView?.addEventListener(
    "pagehide",
    () => {
      unsubscribePulse();
      unsubscribeRandom();
    },
    { once: true },
  );
  return view;
}
