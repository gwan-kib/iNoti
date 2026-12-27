export interface NavigationChangedMessage {
  type: "NAVIGATION_CHANGED";
  // Empty hash represents an unsupported route, without forwarding unrelated route data.
  hash: string;
}

export interface OpenSettingsMessage {
  type: "OPEN_SETTINGS";
}

export function isOpenSettingsMessage(
  value: unknown,
): value is OpenSettingsMessage {
  if (typeof value !== "object" || value === null) return false;
  const message = value as Record<string, unknown>;
  return (
    Object.keys(message).length === 1 && message["type"] === "OPEN_SETTINGS"
  );
}

export function isNavigationChangedMessage(
  value: unknown,
): value is NavigationChangedMessage {
  if (typeof value !== "object" || value === null) return false;
  const message = value as Record<string, unknown>;
  return (
    Object.keys(message).length === 2 &&
    message["type"] === "NAVIGATION_CHANGED" &&
    typeof message["hash"] === "string" &&
    message["hash"].length <= 256 &&
    (message["hash"] === "" || /^#\/[^\s?#]*$/.test(message["hash"]))
  );
}

// Content script or dev tester -> service worker. Carries only the fact that a
// question was accepted; the worker decides whether and which sound to play.
export interface NewQuestionDetectedMessage {
  type: "NEW_QUESTION_DETECTED";
}

export function isNewQuestionDetectedMessage(
  value: unknown,
): value is NewQuestionDetectedMessage {
  if (typeof value !== "object" || value === null) return false;
  const message = value as Record<string, unknown>;
  return (
    Object.keys(message).length === 1 &&
    message["type"] === "NEW_QUESTION_DETECTED"
  );
}

// Content script -> service worker. Carries only the fact that the class-start
// join prompt became visible; the worker decides whether and which sound plays.
export interface SessionStartedDetectedMessage {
  type: "SESSION_STARTED_DETECTED";
}

export function isSessionStartedDetectedMessage(
  value: unknown,
): value is SessionStartedDetectedMessage {
  if (typeof value !== "object" || value === null) return false;
  const message = value as Record<string, unknown>;
  return (
    Object.keys(message).length === 1 &&
    message["type"] === "SESSION_STARTED_DETECTED"
  );
}

// Popup -> service worker. An explicit user preview of the selected sound; it
// bypasses the enabled preference but still goes through the same offscreen path.
export interface PreviewSoundMessage {
  type: "PREVIEW_SOUND";
}

export function isPreviewSoundMessage(
  value: unknown,
): value is PreviewSoundMessage {
  if (typeof value !== "object" || value === null) return false;
  const message = value as Record<string, unknown>;
  return (
    Object.keys(message).length === 1 && message["type"] === "PREVIEW_SOUND"
  );
}

// Service worker -> offscreen document. Only a registered sound id is sent; the
// offscreen player resolves the file through the shared sound registry. Volume
// is a normalized 0..1 value, and repeat keeps playing until STOP_SOUND.
export interface PlaySoundMessage {
  type: "PLAY_SOUND";
  target: "offscreen";
  soundId: string;
  volume: number;
  repeat: boolean;
}

export function isPlaySoundMessage(value: unknown): value is PlaySoundMessage {
  if (typeof value !== "object" || value === null) return false;
  const message = value as Record<string, unknown>;
  return (
    Object.keys(message).length === 5 &&
    message["type"] === "PLAY_SOUND" &&
    message["target"] === "offscreen" &&
    typeof message["soundId"] === "string" &&
    typeof message["volume"] === "number" &&
    Number.isFinite(message["volume"]) &&
    message["volume"] >= 0 &&
    message["volume"] <= 1 &&
    typeof message["repeat"] === "boolean"
  );
}

// Service worker -> offscreen document. Ends any repeated alert sound and
// pauses the current chime. Carries no identifiers or page data.
export interface StopSoundMessage {
  type: "STOP_SOUND";
  target: "offscreen";
}

export function isStopSoundMessage(value: unknown): value is StopSoundMessage {
  if (typeof value !== "object" || value === null) return false;
  const message = value as Record<string, unknown>;
  return (
    Object.keys(message).length === 2 &&
    message["type"] === "STOP_SOUND" &&
    message["target"] === "offscreen"
  );
}

// Content script or dev tester -> service worker. The user answered the active
// question, the question ended, or the class page was left, so any repeated
// alert sound must stop. Carries only the event type.
export interface StopAlertSoundMessage {
  type: "STOP_ALERT_SOUND";
}

export function isStopAlertSoundMessage(
  value: unknown,
): value is StopAlertSoundMessage {
  if (typeof value !== "object" || value === null) return false;
  const message = value as Record<string, unknown>;
  return (
    Object.keys(message).length === 1 &&
    message["type"] === "STOP_ALERT_SOUND"
  );
}
