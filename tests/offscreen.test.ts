import { expect, it, vi } from "vitest";
import { createOffscreenPlayer } from "../src/offscreen/offscreen";
import { SOUND_REPEAT_INTERVAL_MS } from "../src/shared/sounds";

function audioFixture(play: () => Promise<void> = () => Promise.resolve()) {
  return { pause: vi.fn(), play: vi.fn(play), volume: 1 };
}

const playOnce = (soundId = "default") => ({
  type: "PLAY_SOUND",
  target: "offscreen",
  soundId,
  volume: 1,
  repeat: false,
});

function player(audio = audioFixture()) {
  const getUrl = vi.fn(
    (path: string) => `chrome-extension://test-extension/${path}`,
  );
  const createAudio = vi.fn(() => audio as unknown as HTMLAudioElement);
  return {
    player: createOffscreenPlayer(getUrl, createAudio),
    getUrl,
    createAudio,
    audio,
  };
}

it.each([
  ["default", "assets/sounds/default.wav"],
  ["bubble", "assets/sounds/bubble.wav"],
  ["pop", "assets/sounds/pop.wav"],
  ["bell", "assets/sounds/bell.wav"],
  ["tone", "assets/sounds/tone.wav"],
  ["ring", "assets/sounds/ring.wav"],
])("plays registered sound %s through its extension URL", (soundId, path) => {
  const { player: subject, getUrl, createAudio } = player();
  subject.handleMessage(playOnce(soundId));
  expect(getUrl).toHaveBeenCalledExactlyOnceWith(path);
  expect(createAudio).toHaveBeenCalledExactlyOnceWith(
    `chrome-extension://test-extension/${path}`,
  );
});

it.each([
  { type: "NEW_QUESTION_DETECTED" },
  { type: "PLAY_SOUND", target: "offscreen", soundId: "../../etc/passwd", volume: 1, repeat: false },
  { type: "PLAY_SOUND", target: "page", soundId: "default", volume: 1, repeat: false },
  { type: "PLAY_SOUND", target: "offscreen", soundId: "default", repeat: false },
  { type: "PLAY_SOUND", target: "offscreen", soundId: "default", volume: 1.5, repeat: false },
  { type: "PLAY_SOUND", target: "offscreen", soundId: "default", volume: -1, repeat: false },
  { type: "PLAY_SOUND", target: "offscreen", soundId: "default", volume: 1, repeat: "yes" },
  { type: "STOP_SOUND", target: "page" },
  null,
])("ignores an invalid or unregistered message %j", (message) => {
  const { player: subject, getUrl, createAudio } = player();
  subject.handleMessage(message);
  expect(getUrl).not.toHaveBeenCalled();
  expect(createAudio).not.toHaveBeenCalled();
});

it("stops the previous chime so a rapid next question restarts cleanly", () => {
  const first = audioFixture();
  const second = audioFixture();
  const getUrl = vi.fn((path: string) => path);
  const createAudio = vi
    .fn()
    .mockReturnValueOnce(first as unknown as HTMLAudioElement)
    .mockReturnValueOnce(second as unknown as HTMLAudioElement);
  const subject = createOffscreenPlayer(getUrl, createAudio);
  subject.handleMessage(playOnce());
  subject.handleMessage(playOnce());
  expect(first.pause).toHaveBeenCalledOnce();
  expect(second.play).toHaveBeenCalledOnce();
});

it("applies the normalized volume to the audio element", () => {
  const { player: subject, audio } = player();
  subject.handleMessage({
    type: "PLAY_SOUND",
    target: "offscreen",
    soundId: "default",
    volume: 0.4,
    repeat: false,
  });
  expect(audio.volume).toBe(0.4);
});

it("repeats the alert until STOP_SOUND and does not stack timers", () => {
  vi.useFakeTimers();
  const first = audioFixture();
  const second = audioFixture();
  const third = audioFixture();
  const fourth = audioFixture();
  const createAudio = vi
    .fn()
    .mockReturnValueOnce(first as unknown as HTMLAudioElement)
    .mockReturnValueOnce(second as unknown as HTMLAudioElement)
    .mockReturnValueOnce(third as unknown as HTMLAudioElement)
    .mockReturnValueOnce(fourth as unknown as HTMLAudioElement);
  const subject = createOffscreenPlayer((path) => path, createAudio);
  subject.handleMessage({
    type: "PLAY_SOUND",
    target: "offscreen",
    soundId: "default",
    volume: 1,
    repeat: true,
  });
  expect(createAudio).toHaveBeenCalledTimes(1);
  vi.advanceTimersByTime(SOUND_REPEAT_INTERVAL_MS);
  expect(createAudio).toHaveBeenCalledTimes(2);
  expect(first.pause).toHaveBeenCalled();
  // A new alert replaces the old loop instead of adding a second timer.
  subject.handleMessage({
    type: "PLAY_SOUND",
    target: "offscreen",
    soundId: "default",
    volume: 1,
    repeat: true,
  });
  vi.advanceTimersByTime(SOUND_REPEAT_INTERVAL_MS);
  expect(createAudio).toHaveBeenCalledTimes(4);
  subject.handleMessage({ type: "STOP_SOUND", target: "offscreen" });
  vi.advanceTimersByTime(SOUND_REPEAT_INTERVAL_MS * 3);
  expect(createAudio).toHaveBeenCalledTimes(4);
  vi.useRealTimers();
});

it("handles a rejected play promise without throwing", async () => {
  const log = vi.spyOn(console, "info").mockImplementation(() => {});
  const { player: subject } = player(
    audioFixture(() => Promise.reject(new Error("private"))),
  );
  subject.handleMessage(playOnce());
  await Promise.resolve();
  expect(JSON.stringify(log.mock.calls)).not.toContain("private");
  log.mockRestore();
});
