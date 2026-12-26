import { expect, it, vi } from "vitest";
import {
  AUTO_JOIN_KEY,
  watchAutoJoinPreference,
} from "../src/shared/auto-join-preference";
import type { PreferenceStorage } from "../src/shared/alert-preference";
import { bindAutoJoinSetting } from "../src/popup/popup";
import { ElementFake } from "./dom-fake";

function fixture() {
  const storage = {
    local: {
      get: vi.fn<PreferenceStorage["local"]["get"]>().mockResolvedValue({}),
      set: vi.fn<PreferenceStorage["local"]["set"]>().mockResolvedValue(),
    },
    onChanged: { addListener: vi.fn(), removeListener: vi.fn() },
  };
  const changed = vi.fn();
  const emit = (value: unknown, area = "local") => {
    storage.onChanged.addListener.mock.calls[0]![0](
      { [AUTO_JOIN_KEY]: { newValue: value } },
      area,
    );
  };
  return { storage, changed, emit };
}

it.each([undefined, false, true, "true"])(
  "loads auto join %s as off unless it is a stored boolean",
  async (value) => {
    const f = fixture();
    f.storage.local.get.mockResolvedValue({ [AUTO_JOIN_KEY]: value });
    const stop = watchAutoJoinPreference(f.changed, f.storage);
    await vi.waitFor(() =>
      expect(f.changed).toHaveBeenCalledWith(value === true),
    );
    stop();
  },
);

it("keeps live auto-join changes ahead of stale reads and ignores other areas", async () => {
  const f = fixture();
  let resolve!: (value: Record<string, unknown>) => void;
  f.storage.local.get.mockReturnValue(
    new Promise((done) => {
      resolve = done;
    }),
  );
  const stop = watchAutoJoinPreference(f.changed, f.storage);
  f.emit(true, "sync");
  expect(f.changed).not.toHaveBeenCalled();
  f.emit(true);
  resolve({ [AUTO_JOIN_KEY]: false });
  await Promise.resolve();
  expect(f.changed).toHaveBeenCalledExactlyOnceWith(true);
  f.emit(undefined);
  expect(f.changed).toHaveBeenLastCalledWith(false);
  stop();
  f.emit(true);
  expect(f.changed).toHaveBeenCalledTimes(2);
});

it("stays safely off when storage is unavailable or unreadable", async () => {
  const changed = vi.fn();
  watchAutoJoinPreference(changed, undefined);
  expect(changed).toHaveBeenCalledExactlyOnceWith(false);
  const f = fixture();
  f.storage.local.get.mockRejectedValue(new Error("private"));
  watchAutoJoinPreference(f.changed, f.storage);
  await vi.waitFor(() => expect(f.changed).toHaveBeenCalledWith(false));
});

it("saves the popup auto-join toggle and restores it on write failure", async () => {
  const f = fixture();
  const input = Object.assign(new ElementFake(), { checked: false });
  const status = new ElementFake();
  await bindAutoJoinSetting(
    input as unknown as HTMLInputElement,
    status as unknown as HTMLElement,
    f.storage,
  );
  expect(input.checked).toBe(false);
  input.checked = true;
  input.dispatchEvent(new Event("change"));
  expect(input.disabled).toBe(true);
  await vi.waitFor(() => expect(input.disabled).toBe(false));
  expect(f.storage.local.set).toHaveBeenCalledWith({ [AUTO_JOIN_KEY]: true });
  f.storage.local.set.mockRejectedValue(new Error("private"));
  input.checked = false;
  input.dispatchEvent(new Event("change"));
  await vi.waitFor(() => expect(input.disabled).toBe(false));
  expect(input.checked).toBe(true);
  expect(status.textContent).toContain("Could not save");
  expect(status.textContent).not.toContain("private");
});
