import { expect, it, vi } from "vitest";
import {
  REPEAT_ALERT_KEY,
  SELECTED_SOUND_KEY,
  SOUND_ENABLED_KEY,
  SOUND_VOLUME_KEY,
  repeatAlert,
  soundEnabled,
  soundPreferences,
  soundVolume,
} from "../src/shared/sound-preference";
import {
  bindRepeatAlertSetting,
  bindSoundChoice,
  bindSoundSetting,
  bindSoundVolume,
} from "../src/popup/popup";
import type { PreferenceStorage } from "../src/shared/alert-preference";
import { ElementFake } from "./dom-fake";

it.each([undefined, true, false, "false", 1])(
  "defaults sound to enabled for %s",
  (value) => {
    expect(soundEnabled(value)).toBe(value === false ? false : true);
  },
);

it("resolves the selected sound and falls back for unknown ids", () => {
  expect(soundPreferences({})).toEqual({
    enabled: true,
    soundId: "default",
    volume: 100,
    repeat: false,
  });
  expect(
    soundPreferences({
      [SOUND_ENABLED_KEY]: false,
      [SELECTED_SOUND_KEY]: "default",
    }),
  ).toEqual({ enabled: false, soundId: "default", volume: 100, repeat: false });
  expect(soundPreferences({ [SELECTED_SOUND_KEY]: "bubble" })).toEqual({
    enabled: true,
    soundId: "bubble",
    volume: 100,
    repeat: false,
  });
  expect(
    soundPreferences({ [SELECTED_SOUND_KEY]: "../../etc/passwd" }),
  ).toEqual({ enabled: true, soundId: "default", volume: 100, repeat: false });
  expect(
    soundPreferences({
      [SOUND_VOLUME_KEY]: 40,
      [REPEAT_ALERT_KEY]: true,
    }),
  ).toEqual({ enabled: true, soundId: "default", volume: 40, repeat: true });
});

it.each([
  [undefined, 100],
  ["50", 100],
  [NaN, 100],
  [-10, 0],
  [250, 100],
  [37.6, 38],
  [55, 55],
])("clamps stored volume %s to %s", (value, expected) => {
  expect(soundVolume(value)).toBe(expected);
});

it.each([
  [undefined, false],
  [true, true],
  [false, false],
  ["true", false],
  [1, false],
])("defaults repeat alert to off for %s", (value, expected) => {
  expect(repeatAlert(value)).toBe(expected);
});

function fixture() {
  return {
    local: {
      get: vi.fn<PreferenceStorage["local"]["get"]>().mockResolvedValue({}),
      set: vi.fn<PreferenceStorage["local"]["set"]>().mockResolvedValue(),
    },
    onChanged: { addListener: vi.fn(), removeListener: vi.fn() },
  } satisfies PreferenceStorage;
}

it("loads and saves the popup sound toggle through the shared storage key", async () => {
  const storage = fixture();
  const input = Object.assign(new ElementFake(), { checked: false });
  const status = new ElementFake();
  await bindSoundSetting(
    input as unknown as HTMLInputElement,
    status as unknown as HTMLElement,
    storage,
  );
  expect(input.checked).toBe(true);
  input.checked = false;
  input.dispatchEvent(new Event("change"));
  await vi.waitFor(() => expect(input.disabled).toBe(false));
  expect(storage.local.set).toHaveBeenCalledWith({ soundEnabled: false });
});

it("rolls the sound toggle back when the write fails", async () => {
  const storage = fixture();
  const input = Object.assign(new ElementFake(), { checked: false });
  const status = new ElementFake();
  await bindSoundSetting(
    input as unknown as HTMLInputElement,
    status as unknown as HTMLElement,
    storage,
  );
  storage.local.set.mockRejectedValue(new Error("private"));
  input.checked = false;
  input.dispatchEvent(new Event("change"));
  await vi.waitFor(() => expect(input.disabled).toBe(false));
  expect(input.checked).toBe(true);
  expect(status.textContent).toContain("Could not save");
  expect(status.textContent).not.toContain("private");
});

it("keeps the sound toggle disabled if loading fails", async () => {
  const storage = fixture();
  storage.local.get.mockRejectedValue(new Error("private"));
  const input = new ElementFake();
  const status = new ElementFake();
  await bindSoundSetting(
    input as unknown as HTMLInputElement,
    status as unknown as HTMLElement,
    storage,
  );
  expect(input.disabled).toBe(true);
  expect(status.textContent).toContain("Could not load");
});

it.each(["tone", "prism", "dewdrop", "halo", "silver", "skip"])("saves %s through the popup sound selector", async (id) => {
  const storage = fixture();
  storage.local.get.mockResolvedValue({ [SELECTED_SOUND_KEY]: "bubble" });
  const select = new ElementFake();
  const status = new ElementFake();
  await bindSoundChoice(
    select as unknown as HTMLSelectElement,
    status as unknown as HTMLElement,
    storage,
  );
  expect(select.value).toBe("bubble");
  select.value = id;
  select.dispatchEvent(new Event("change"));
  await vi.waitFor(() => expect(select.disabled).toBe(false));
  expect(storage.local.set).toHaveBeenCalledWith({
    selectedSoundId: id,
  });
});

it("loads and saves the repeat-alert toggle", async () => {
  const storage = fixture();
  storage.local.get.mockResolvedValue({ [REPEAT_ALERT_KEY]: true });
  const input = Object.assign(new ElementFake(), { checked: false });
  const status = new ElementFake();
  await bindRepeatAlertSetting(
    input as unknown as HTMLInputElement,
    status as unknown as HTMLElement,
    storage,
  );
  expect(input.checked).toBe(true);
  input.checked = false;
  input.dispatchEvent(new Event("change"));
  await vi.waitFor(() => expect(input.disabled).toBe(false));
  expect(storage.local.set).toHaveBeenCalledWith({ repeatAlert: false });
});

it("loads, clamps, and saves the volume slider with its value label", async () => {
  const storage = fixture();
  storage.local.get.mockResolvedValue({ [SOUND_VOLUME_KEY]: 35 });
  const input = new ElementFake();
  const status = new ElementFake();
  const label = new ElementFake();
  await bindSoundVolume(
    input as unknown as HTMLInputElement,
    status as unknown as HTMLElement,
    storage,
    label as unknown as HTMLElement,
  );
  expect(input.value).toBe("35");
  expect(label.textContent).toBe("35%");
  input.value = "150";
  input.dispatchEvent(new Event("input"));
  expect(label.textContent).toBe("100%");
  input.dispatchEvent(new Event("change"));
  await vi.waitFor(() => expect(input.disabled).toBe(false));
  expect(storage.local.set).toHaveBeenCalledWith({ soundVolume: 100 });
  expect(input.value).toBe("100");
  // A failed write restores the saved value and its label.
  storage.local.set.mockRejectedValue(new Error("private"));
  input.value = "25";
  input.dispatchEvent(new Event("change"));
  await vi.waitFor(() => expect(input.disabled).toBe(false));
  expect(input.value).toBe("100");
  expect(label.textContent).toBe("100%");
  expect(status.textContent).toContain("Could not save");
  expect(status.textContent).not.toContain("private");
});

it("falls back to the default sound and rolls back a failed selection write", async () => {
  const storage = fixture();
  storage.local.get.mockResolvedValue({
    [SELECTED_SOUND_KEY]: "../../etc/passwd",
  });
  const select = new ElementFake();
  const status = new ElementFake();
  await bindSoundChoice(
    select as unknown as HTMLSelectElement,
    status as unknown as HTMLElement,
    storage,
  );
  expect(select.value).toBe("default");
  storage.local.set.mockRejectedValue(new Error("private"));
  select.value = "pop";
  select.dispatchEvent(new Event("change"));
  await vi.waitFor(() => expect(select.disabled).toBe(false));
  expect(select.value).toBe("default");
  expect(status.textContent).toContain("Could not save");
  expect(status.textContent).not.toContain("private");
});
