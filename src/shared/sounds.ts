// Central registry for selectable notification sounds. The worker and the
// offscreen player resolve file paths only through this module, so an arbitrary
// stored string can never become an audio URL.
//
// To add another sound later: drop the file under assets/sounds/ (the build
// copies the whole directory) and add one entry below with a stable id. No
// message, worker, or playback code needs to change.
export const SOUND_OPTIONS = [
  { id: "default", label: "Default", path: "assets/sounds/default.wav" },
  { id: "bubble", label: "Bubble", path: "assets/sounds/bubble.wav" },
  { id: "pop", label: "Locked", path: "assets/sounds/pop.wav" },
  { id: "bell", label: "Motion detected", path: "assets/sounds/bell.wav" },
  { id: "ring", label: "Chime", path: "assets/sounds/ring.wav" },
  { id: "tone", label: "Aura", path: "assets/sounds/tone.wav" },
  { id: "prism", label: "Prism", path: "assets/sounds/prism.wav" },
  { id: "dewdrop", label: "Dewdrop", path: "assets/sounds/dewdrop.wav" },
  { id: "halo", label: "Halo", path: "assets/sounds/halo.wav" },
  { id: "silver", label: "Silver", path: "assets/sounds/silver.wav" },
  { id: "skip", label: "Skip", path: "assets/sounds/skip.wav" },
] as const;

export type SoundOption = (typeof SOUND_OPTIONS)[number];
export type SoundId = SoundOption["id"];

export const DEFAULT_SOUND_ID: SoundId = SOUND_OPTIONS[0]!.id;

// Delay between repeated alert sounds while a question is still unanswered.
export const SOUND_REPEAT_INTERVAL_MS = 5000;

export function isSoundId(value: unknown): value is SoundId {
  return (
    typeof value === "string" &&
    SOUND_OPTIONS.some((option) => option.id === value)
  );
}

// Stored preferences use this lenient resolver: unknown or malformed values fall
// back to the default sound instead of surfacing an error.
export function resolveSoundId(value: unknown): SoundId {
  // Keep existing local selections working after the sound names change.
  if (value === "start") return "default";
  if (value === "success") return "tone";
  if (value === "timer") return "ring";
  return isSoundId(value) ? value : DEFAULT_SOUND_ID;
}

// Strict lookup used before playback; an unregistered id returns undefined.
export function soundPathFor(id: SoundId): string | undefined {
  return SOUND_OPTIONS.find((option) => option.id === id)?.path;
}
