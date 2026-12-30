import { expect, it, vi } from "vitest";
import {
  PULSE_KEY,
  watchPulsePreference,
  type PreferenceStorage,
} from "../src/shared/alert-preference";
import { createConfiguredPipView } from "../src/content/configured-pip-view";
import { createPipView } from "../src/content/pip-view";
import { DocumentFake } from "./dom-fake";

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
      { [PULSE_KEY]: { newValue: value } },
      area,
    );
  };
  return { storage, changed, emit };
}

it.each([undefined, true, false, "false"])(
  "loads preference %s with boolean-only defaults",
  async (value) => {
    const f = fixture();
    f.storage.local.get.mockResolvedValue({ [PULSE_KEY]: value });
    const stop = watchPulsePreference(f.changed, f.storage);
    await vi.waitFor(() =>
      expect(f.changed).toHaveBeenCalledWith(value === false ? false : true),
    );
    stop();
    expect(f.storage.onChanged.removeListener).toHaveBeenCalledWith(
      f.storage.onChanged.addListener.mock.calls[0]![0],
    );
  },
);

it("keeps live local changes ahead of stale reads and ignores updates after cleanup", async () => {
  const f = fixture();
  let resolve!: (value: Record<string, unknown>) => void;
  f.storage.local.get.mockReturnValue(
    new Promise((done) => {
      resolve = done;
    }),
  );
  const stop = watchPulsePreference(f.changed, f.storage);
  f.emit(false, "sync");
  expect(f.changed).not.toHaveBeenCalled();
  f.emit(false);
  resolve({ [PULSE_KEY]: true });
  await Promise.resolve();
  expect(f.changed).toHaveBeenCalledExactlyOnceWith(false);
  f.emit(undefined);
  expect(f.changed).toHaveBeenLastCalledWith(true);
  stop();
  f.emit(false);
  expect(f.changed).toHaveBeenCalledTimes(2);
});

it("uses a solid background after read failure and ignores a read after disposal", async () => {
  const f = fixture();
  f.storage.local.get.mockRejectedValue(new Error("private"));
  const stop = watchPulsePreference(f.changed, f.storage);
  await vi.waitFor(() => expect(f.changed).toHaveBeenCalledWith(false));
  stop();
  f.changed.mockClear();
  f.storage.local.get.mockResolvedValue({ [PULSE_KEY]: true });
  watchPulsePreference(f.changed, f.storage)();
  await Promise.resolve();
  expect(f.changed).not.toHaveBeenCalled();
});

it("saves from PiP, follows live updates and restores the icon on write failure", async () => {
  const f = fixture();
  vi.stubGlobal("chrome", { storage: f.storage });
  const page = new EventTarget();
  const doc = Object.assign(new DocumentFake(), { defaultView: page });
  try {
    const view = createConfiguredPipView(doc as unknown as Document);
    view.idle();
    const pulse = doc.querySelector(".pulse-toggle")!;
    expect(pulse.disabled).toBe(true);
    await vi.waitFor(() => expect(pulse.disabled).toBe(false));
    expect(pulse.getAttribute("aria-pressed")).toBe("true");
    pulse.dispatchEvent(new Event("click"));
    pulse.dispatchEvent(new Event("click"));
    expect(f.storage.local.set).toHaveBeenCalledExactlyOnceWith({ pulseAlerts: false });
    expect(pulse.getAttribute("aria-pressed")).toBe("false");
    expect(doc.body.getAttribute("data-pulse")).toBe("false");
    await Promise.resolve();
    f.storage.local.set.mockRejectedValue(new Error("private"));
    pulse.dispatchEvent(new Event("click"));
    await vi.waitFor(() => expect(pulse.title).toContain("Could not save"));
    expect(pulse.title).not.toContain("private");
    expect(doc.body.getAttribute("data-pulse")).toBe("false");
    expect(pulse.getAttribute("aria-pressed")).toBe("false");
    f.emit(true);
    expect(pulse.getAttribute("aria-pressed")).toBe("true");
    page.dispatchEvent(new Event("pagehide"));
    expect(f.storage.onChanged.removeListener).toHaveBeenCalledOnce();
  } finally {
    vi.unstubAllGlobals();
  }
});

it("toggles the pulse mid-question without restarting the timer", () => {
  const page = Object.assign(new EventTarget(), {
    setInterval: vi.fn(() => 1),
    clearInterval: vi.fn(),
  });
  const doc = Object.assign(new DocumentFake(), { defaultView: page });
  const view = createPipView(doc as unknown as Document);
  view.setPulseEnabled(false);
  view.question(Date.now());
  doc.querySelector(".pulse-toggle")!.dispatchEvent(new Event("click"));
  expect(doc.body.getAttribute("data-pulse")).toBe("true");
  expect(doc.body.getAttribute("data-question-active")).toBe("true");
  expect(page.setInterval).toHaveBeenCalledOnce();
  expect(page.clearInterval).not.toHaveBeenCalled();
  view.idle();
});

it("changes motion during an active question without changing content or alert state", () => {
  const document = new DocumentFake();
  const view = createPipView(document as unknown as Document);
  view.setPulseEnabled(true);
  view.idle();
  expect(document.body.attributes.get("data-question-active")).toBe("false");
  view.question(123);
  const text = document.body.textContent;
  view.setPulseEnabled(false);
  expect(document.body.attributes.get("data-pulse")).toBe("false");
  expect(document.body.attributes.get("data-question-active")).toBe("true");
  expect(document.body.textContent).toBe(text);
  view.idle();
  expect(document.body.attributes.get("data-question-active")).toBe("false");
  view.question(456);
  expect(document.body.attributes.get("data-pulse")).toBe("false");
});
