import { logger } from "./logging";

export interface SessionStartTargets {
  // Ask the worker for the configured sound alert.
  requestSound(): void;
  // Update the optional notification window; a no-op when it is closed.
  showSession(detectedAt: number): void;
}

// The single point where a hidden-to-visible class-start prompt is confirmed.
// Sound and the optional PiP window both run after this decision, so they
// cannot disagree about what counts as a class start or replay it twice.
export function createSessionStartAlerts(
  targets: SessionStartTargets,
  log: (event: string) => void = logger("content"),
) {
  return {
    accepted(detectedAt: number) {
      log("session start accepted");
      targets.requestSound();
      targets.showSession(detectedAt);
    },
  };
}
