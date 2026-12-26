import { preferenceStorage } from "./alert-preference";

// Local-only auto-join setting. It defaults to off so iNoti never clicks the
// iClicker Join button until the user turns it on in the popup.
export const AUTO_JOIN_KEY = "autoJoinClass";

export function autoJoinEnabled(value: unknown): boolean {
  return typeof value === "boolean" ? value : false;
}

// Same live-wins-over-stale-read policy as the pulse preference. Missing or
// unreadable storage keeps the safe off default.
export function watchAutoJoinPreference(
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
    if (!active || area !== "local" || !(AUTO_JOIN_KEY in changes)) return;
    revision++;
    changed(autoJoinEnabled(changes[AUTO_JOIN_KEY]?.newValue));
  };
  storage.onChanged.addListener(listener);
  // A live change must win over an older, still-pending initial read.
  void storage.local
    .get(AUTO_JOIN_KEY)
    .then((values) => {
      if (active && revision === 0)
        changed(autoJoinEnabled(values[AUTO_JOIN_KEY]));
    })
    .catch(() => {
      if (active && revision === 0) changed(false);
    });
  return () => {
    active = false;
    storage.onChanged.removeListener(listener);
  };
}
