import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import {
  DEFAULT_SOUND_ID,
  SOUND_OPTIONS,
  isSoundId,
  resolveSoundId,
  soundPathFor,
} from "../src/shared/sounds";

it("registers the bundled selectable sounds with unique ids and paths", () => {
  expect(SOUND_OPTIONS).toEqual([
    {
      id: "default",
      label: "Default",
      path: "assets/sounds/default.wav",
    },
    {
      id: "bubble",
      label: "Bubble",
      path: "assets/sounds/bubble.wav",
    },
    {
      id: "pop",
      label: "Locked",
      path: "assets/sounds/pop.wav",
    },
    {
      id: "bell",
      label: "Motion detected",
      path: "assets/sounds/bell.wav",
    },
    { id: "ring", label: "Chime", path: "assets/sounds/ring.wav" },
    { id: "tone", label: "Aura", path: "assets/sounds/tone.wav" },
    { id: "prism", label: "Prism", path: "assets/sounds/prism.wav" },
    { id: "dewdrop", label: "Dewdrop", path: "assets/sounds/dewdrop.wav" },
    { id: "halo", label: "Halo", path: "assets/sounds/halo.wav" },
    { id: "silver", label: "Silver", path: "assets/sounds/silver.wav" },
    { id: "skip", label: "Skip", path: "assets/sounds/skip.wav" },
  ]);
  expect(new Set(SOUND_OPTIONS.map((option) => option.id)).size).toBe(
    SOUND_OPTIONS.length,
  );
  expect(new Set(SOUND_OPTIONS.map((option) => option.path)).size).toBe(
    SOUND_OPTIONS.length,
  );
  expect(DEFAULT_SOUND_ID).toBe("default");
});

it.each(SOUND_OPTIONS)("bundles a local WAV for $label", ({ id, path }) => {
  expect(resolveSoundId(id)).toBe(id);
  expect(soundPathFor(id)).toBe(path);
  const wav = readFileSync(path);
  expect(wav.toString("ascii", 0, 4)).toBe("RIFF");
  expect(wav.toString("ascii", 8, 12)).toBe("WAVE");
  expect(wav.length).toBeGreaterThan(44);
});

it("resolves registered ids and rejects arbitrary strings", () => {
  expect(isSoundId("default")).toBe(true);
  expect(isSoundId("bubble")).toBe(true);
  expect(isSoundId("../../etc/passwd")).toBe(false);
  expect(isSoundId(7)).toBe(false);
  expect(resolveSoundId("pop")).toBe("pop");
  expect(resolveSoundId("unknown-tone")).toBe("default");
  expect(resolveSoundId(undefined)).toBe("default");
  expect(soundPathFor("tone")).toBe("assets/sounds/tone.wav");
  expect(resolveSoundId("start")).toBe("default");
  expect(resolveSoundId("success")).toBe("tone");
  expect(resolveSoundId("timer")).toBe("ring");
});
