import { preferenceStorage } from "./alert-preference";

// Local-only random-answer setting. It defaults to off so iNoti never clicks
// an iClicker answer choice until the user turns it on in the popup.
export const RANDOM_ANSWER_KEY = "randomAnswer";

export function randomAnswerEnabled(value: unknown): boolean {
  return typeof value === "boolean" ? value : false;
}

export async function saveRandomAnswer(
  enabled: boolean,
  storage = preferenceStorage(),
): Promise<void> {
  await storage?.local.set({ [RANDOM_ANSWER_KEY]: enabled });
}

// Same live-wins-over-stale-read policy as the pulse preference. Missing or
// unreadable storage keeps the safe off default.
export function watchRandomAnswerPreference(
  changed: (enabled: boolean) => void,
  storage = preferenceStorage(),
): () => void {
  if (!storage) {
    changed(false);
    return () => {};
  }
  let active = true;
  let revision = 0;
  const listener = (
    changes: Record<string, chrome.storage.StorageChange>,
    area: string,
  ) => {
    if (!active || area !== "local" || !(RANDOM_ANSWER_KEY in changes))
      return;
    revision++;
    changed(randomAnswerEnabled(changes[RANDOM_ANSWER_KEY]?.newValue));
  };
  storage.onChanged.addListener(listener);
  // A live change must win over an older, still-pending initial read.
  void storage.local
    .get(RANDOM_ANSWER_KEY)
    .then((values) => {
      if (active && revision === 0)
        changed(randomAnswerEnabled(values[RANDOM_ANSWER_KEY]));
    })
    .catch(() => {
      if (active && revision === 0) changed(false);
    });
  return () => {
    active = false;
    storage.onChanged.removeListener(listener);
  };
}
