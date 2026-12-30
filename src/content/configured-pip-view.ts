import { PULSE_KEY, preferenceStorage, watchPulsePreference } from "../shared/alert-preference";
import { createPipView } from "./pip-view";

export function createConfiguredPipView(
  document: Document,
  answerQuestion: () => void = () => {},
) {
  // This module runs in the opener. Keep focus synchronous with the PiP click's
  // user activation; focusing alone preserves PiP and its monitoring state.
  const storage = preferenceStorage();
  const view = createPipView(
    document,
    () => window.focus(),
    answerQuestion,
    (enabled) => storage?.local.set({ [PULSE_KEY]: enabled }),
  );
  const unsubscribe = watchPulsePreference(view.setPulseEnabled, storage);
  document.defaultView?.addEventListener("pagehide", unsubscribe, {
    once: true,
  });
  return view;
}
