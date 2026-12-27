import { afterEach, beforeEach, expect, it, vi } from "vitest";

const addListener = vi.fn();
const historyListener = vi.fn();
const fragmentListener = vi.fn();
const tabsSendMessage = vi.fn();
const runtimeSendMessage = vi.fn();
const getContexts = vi.fn();
const createDocument = vi.fn();
const storageGet = vi.fn();
const storageOnChanged = vi.fn();
const openPopup = vi.fn();
const getURL = vi.fn(
  (path: string) => `chrome-extension://test-extension/${path}`,
);

const contentSender = { id: "test-extension", tab: { id: 7 } };
const testerSender = {
  id: "test-extension",
  url: "chrome-extension://test-extension/dev-testing/index.html",
};

function messageListener() {
  return addListener.mock.calls[0]?.[0] as (
    message: unknown,
    sender: unknown,
    respond?: unknown,
  ) => boolean;
}

beforeEach(async () => {
  vi.resetModules();
  addListener.mockClear();
  historyListener.mockClear();
  fragmentListener.mockClear();
  tabsSendMessage.mockReset().mockResolvedValue({ ok: true });
  runtimeSendMessage.mockReset().mockResolvedValue(undefined);
  getContexts.mockReset().mockResolvedValue([]);
  createDocument.mockReset().mockResolvedValue(undefined);
  storageGet.mockReset().mockResolvedValue({});
  storageOnChanged.mockClear();
  getURL.mockClear();
  openPopup.mockReset().mockResolvedValue(undefined);
  vi.stubGlobal("chrome", {
    action: { openPopup },
    runtime: {
      id: "test-extension",
      onMessage: { addListener },
      getURL,
      getContexts,
      sendMessage: runtimeSendMessage,
    },
    tabs: { sendMessage: tabsSendMessage },
    offscreen: { createDocument },
    storage: {
      local: { get: storageGet },
      onChanged: { addListener: storageOnChanged },
    },
    webNavigation: {
      onHistoryStateUpdated: { addListener: historyListener },
      onReferenceFragmentUpdated: { addListener: fragmentListener },
    },
  });
  await import("../src/background/service-worker");
});

const hash = "#/class/11111111-1111-4111-8111-111111111111/poll";
const navigation = {
  frameId: 0,
  tabId: 7,
  documentId: "synthetic-document",
  url: `https://student.iclicker.com/${hash}`,
};

it.each(["history", "fragment"])(
  "forwards filtered %s updates to the originating top-frame document",
  async (source) => {
    const register = source === "history" ? historyListener : fragmentListener;
    expect(register).toHaveBeenCalledTimes(1);
    expect(register.mock.calls[0]?.[1]).toEqual({
      url: [{ hostEquals: "student.iclicker.com" }],
    });
    register.mock.calls[0]?.[0](navigation);
    await Promise.resolve();
    expect(tabsSendMessage).toHaveBeenCalledExactlyOnceWith(
      7,
      { type: "NAVIGATION_CHANGED", hash },
      { frameId: 0, documentId: "synthetic-document" },
    );
  },
);

it.each([
  { ...navigation, frameId: 1 },
  { ...navigation, tabId: -1 },
  { ...navigation, url: "https://example.com/" },
  { ...navigation, url: "https://student.iclicker.com.example.com/" },
  { ...navigation, url: "http://student.iclicker.com/" },
  { ...navigation, url: "https://student.iclicker.com:444/" },
  { ...navigation, url: "invalid" },
])("ignores unrelated origins, subframes, and invalid targets %j", (event) => {
  historyListener.mock.calls[0]?.[0](event);
  fragmentListener.mock.calls[0]?.[0](event);
  expect(tabsSendMessage).not.toHaveBeenCalled();
});

it("forwards an empty unsupported marker instead of unknown route content", () => {
  historyListener.mock.calls[0]?.[0]({
    ...navigation,
    url: "https://student.iclicker.com/#/quiz/private-data",
  });
  expect(tabsSendMessage.mock.calls[0]?.[1]).toEqual({
    type: "NAVIGATION_CHANGED",
    hash: "",
  });
});

it("logs forwarding errors without leaking URLs or retrying", async () => {
  const log = vi.spyOn(console, "info").mockImplementation(() => {});
  tabsSendMessage.mockRejectedValue(
    new Error(`Receiving end does not exist: ${navigation.url}`),
  );
  historyListener.mock.calls[0]?.[0](navigation);
  await Promise.resolve();
  expect(tabsSendMessage).toHaveBeenCalledTimes(1);
  expect(JSON.stringify(log.mock.calls)).toContain(
    "failed to forward navigation update",
  );
  expect(JSON.stringify(log.mock.calls)).not.toContain("11111111");
  log.mockRestore();
});

it("ignores malformed sound/new-question requests and untrusted senders", () => {
  const log = vi.spyOn(console, "info").mockImplementation(() => {});
  for (const message of [
    null,
    { type: "PLAY_SOUND", target: "offscreen", soundId: "default" },
    { type: "NEW_QUESTION_DETECTED", extra: "private" },
    { type: "SESSION_STARTED_DETECTED", extra: "private" },
    { type: "STOP_ALERT_SOUND", extra: "private" },
  ]) {
    expect(messageListener()(message, contentSender)).toBe(false);
  }
  expect(
    messageListener()(
      { type: "STOP_ALERT_SOUND" },
      { id: "other-extension" },
    ),
  ).toBe(false);
  expect(
    messageListener()(
      { type: "NEW_QUESTION_DETECTED" },
      { id: "other-extension" },
    ),
  ).toBe(false);
  expect(
    messageListener()(
      { type: "SESSION_STARTED_DETECTED" },
      { id: "other-extension" },
    ),
  ).toBe(false);
  expect(storageGet).not.toHaveBeenCalled();
  expect(createDocument).not.toHaveBeenCalled();
  expect(runtimeSendMessage).not.toHaveBeenCalled();
  log.mockRestore();
});

it("plays the registered default sound for an accepted new question", async () => {
  expect(
    messageListener()({ type: "NEW_QUESTION_DETECTED" }, contentSender),
  ).toBe(false);
  await vi.waitFor(() =>
    expect(runtimeSendMessage).toHaveBeenCalledWith({
      type: "PLAY_SOUND",
      target: "offscreen",
      soundId: "default",
      volume: 1,
      repeat: false,
    }),
  );
  expect(storageGet).toHaveBeenCalledWith([
    "soundEnabled",
    "selectedSoundId",
    "soundVolume",
    "repeatAlert",
  ]);
  expect(createDocument).toHaveBeenCalledWith({
    url: "offscreen/offscreen.html",
    reasons: ["AUDIO_PLAYBACK"],
    justification: expect.stringContaining("new iClicker question"),
  });
});

it("plays the registered sound for a detected class start", async () => {
  expect(
    messageListener()({ type: "SESSION_STARTED_DETECTED" }, contentSender),
  ).toBe(false);
  await vi.waitFor(() =>
    expect(runtimeSendMessage).toHaveBeenCalledWith({
      type: "PLAY_SOUND",
      target: "offscreen",
      soundId: "default",
      volume: 1,
      repeat: false,
    }),
  );
  expect(storageGet).toHaveBeenCalledWith([
    "soundEnabled",
    "selectedSoundId",
    "soundVolume",
    "repeatAlert",
  ]);
  expect(createDocument).toHaveBeenCalledWith({
    url: "offscreen/offscreen.html",
    reasons: ["AUDIO_PLAYBACK"],
    justification: expect.stringContaining("new iClicker question"),
  });
});

it("does not create the offscreen document when sound is disabled", async () => {
  storageGet.mockResolvedValue({ soundEnabled: false });
  messageListener()({ type: "NEW_QUESTION_DETECTED" }, contentSender);
  await vi.waitFor(() => expect(storageGet).toHaveBeenCalled());
  await Promise.resolve();
  expect(createDocument).not.toHaveBeenCalled();
  expect(runtimeSendMessage).not.toHaveBeenCalled();
});

it("reuses an existing offscreen document instead of creating another", async () => {
  getContexts.mockResolvedValue([
    { documentUrl: getURL("offscreen/offscreen.html") },
  ]);
  messageListener()({ type: "NEW_QUESTION_DETECTED" }, contentSender);
  await vi.waitFor(() => expect(runtimeSendMessage).toHaveBeenCalled());
  expect(createDocument).not.toHaveBeenCalled();
});

it("prevents concurrent offscreen creation for simultaneous requests", async () => {
  let release!: () => void;
  createDocument.mockReturnValue(
    new Promise<void>((resolve) => {
      release = resolve;
    }),
  );
  messageListener()({ type: "NEW_QUESTION_DETECTED" }, contentSender);
  messageListener()({ type: "NEW_QUESTION_DETECTED" }, contentSender);
  await vi.waitFor(() => expect(createDocument).toHaveBeenCalledTimes(1));
  release();
  await vi.waitFor(() => expect(runtimeSendMessage).toHaveBeenCalledTimes(2));
  expect(createDocument).toHaveBeenCalledTimes(1);
});

it("plays a manual preview even when sound is disabled", async () => {
  storageGet.mockResolvedValue({
    soundEnabled: false,
    selectedSoundId: "bubble",
  });
  messageListener()({ type: "PREVIEW_SOUND" }, testerSender);
  await vi.waitFor(() =>
    expect(runtimeSendMessage).toHaveBeenCalledWith({
      type: "PLAY_SOUND",
      target: "offscreen",
      soundId: "bubble",
      volume: 1,
      repeat: false,
    }),
  );
  expect(createDocument).toHaveBeenCalledTimes(1);
});

it("ignores malformed and untrusted preview requests", () => {
  const log = vi.spyOn(console, "info").mockImplementation(() => {});
  expect(
    messageListener()(
      { type: "PREVIEW_SOUND", soundId: "bubble" },
      testerSender,
    ),
  ).toBe(false);
  expect(
    messageListener()({ type: "PREVIEW_SOUND" }, { id: "other-extension" }),
  ).toBe(false);
  expect(storageGet).not.toHaveBeenCalled();
  expect(createDocument).not.toHaveBeenCalled();
  expect(runtimeSendMessage).not.toHaveBeenCalled();
  log.mockRestore();
});

it("falls back to the default sound id for an unknown persisted value", async () => {
  storageGet.mockResolvedValue({ selectedSoundId: "../../etc/passwd" });
  messageListener()({ type: "NEW_QUESTION_DETECTED" }, testerSender);
  await vi.waitFor(() =>
    expect(runtimeSendMessage).toHaveBeenCalledWith({
      type: "PLAY_SOUND",
      target: "offscreen",
      soundId: "default",
      volume: 1,
      repeat: false,
    }),
  );
});

it("logs preference read failures without leaking details or playing audio", async () => {
  const log = vi.spyOn(console, "info").mockImplementation(() => {});
  storageGet.mockRejectedValue(new Error("private storage failure"));
  messageListener()({ type: "NEW_QUESTION_DETECTED" }, contentSender);
  await vi.waitFor(() =>
    expect(JSON.stringify(log.mock.calls)).toContain(
      "sound preference read failed",
    ),
  );
  expect(JSON.stringify(log.mock.calls)).not.toContain(
    "private storage failure",
  );
  expect(createDocument).not.toHaveBeenCalled();
  expect(runtimeSendMessage).not.toHaveBeenCalled();
  log.mockRestore();
});

function storageChanged(changes: Record<string, { newValue?: unknown }>) {
  return (
    storageOnChanged.mock.calls[0]?.[0] as (
      changes: Record<string, { newValue?: unknown }>,
      area: string,
    ) => void
  )(changes, "local");
}

it("applies the saved volume and repeats a new-question alert when enabled", async () => {
  storageGet.mockResolvedValue({
    soundEnabled: true,
    selectedSoundId: "bubble",
    soundVolume: 40,
    repeatAlert: true,
  });
  messageListener()({ type: "NEW_QUESTION_DETECTED" }, contentSender);
  await vi.waitFor(() =>
    expect(runtimeSendMessage).toHaveBeenCalledWith({
      type: "PLAY_SOUND",
      target: "offscreen",
      soundId: "bubble",
      volume: 0.4,
      repeat: true,
    }),
  );
});

it("plays a class start once even when repeat is enabled", async () => {
  storageGet.mockResolvedValue({ repeatAlert: true });
  messageListener()({ type: "SESSION_STARTED_DETECTED" }, contentSender);
  await vi.waitFor(() =>
    expect(runtimeSendMessage).toHaveBeenCalledWith({
      type: "PLAY_SOUND",
      target: "offscreen",
      soundId: "default",
      volume: 1,
      repeat: false,
    }),
  );
});

it("stops a repeated alert when the content reports the question is over", async () => {
  getContexts.mockResolvedValue([
    { documentUrl: getURL("offscreen/offscreen.html") },
  ]);
  expect(
    messageListener()({ type: "STOP_ALERT_SOUND" }, contentSender),
  ).toBe(false);
  await vi.waitFor(() =>
    expect(runtimeSendMessage).toHaveBeenCalledExactlyOnceWith({
      type: "STOP_SOUND",
      target: "offscreen",
    }),
  );
  expect(createDocument).not.toHaveBeenCalled();
  expect(storageGet).not.toHaveBeenCalled();
});

it("does not create the offscreen document or send a stop when nothing is playing", async () => {
  messageListener()({ type: "STOP_ALERT_SOUND" }, contentSender);
  await Promise.resolve();
  await Promise.resolve();
  expect(createDocument).not.toHaveBeenCalled();
  expect(runtimeSendMessage).not.toHaveBeenCalled();
});

it("stops a repeated alert when sound or repeat is turned off in storage", async () => {
  getContexts.mockResolvedValue([
    { documentUrl: getURL("offscreen/offscreen.html") },
  ]);
  storageChanged({ repeatAlert: { newValue: false } });
  await vi.waitFor(() =>
    expect(runtimeSendMessage).toHaveBeenCalledExactlyOnceWith({
      type: "STOP_SOUND",
      target: "offscreen",
    }),
  );
  runtimeSendMessage.mockClear();
  storageChanged({ soundVolume: { newValue: 20 } });
  storageChanged({ repeatAlert: { newValue: true } });
  await Promise.resolve();
  expect(runtimeSendMessage).not.toHaveBeenCalled();
});

it("a manual preview plays once at the saved volume", async () => {
  storageGet.mockResolvedValue({
    selectedSoundId: "bubble",
    soundVolume: 30,
    repeatAlert: true,
  });
  messageListener()({ type: "PREVIEW_SOUND" }, testerSender);
  await vi.waitFor(() =>
    expect(runtimeSendMessage).toHaveBeenCalledWith({
      type: "PLAY_SOUND",
      target: "offscreen",
      soundId: "bubble",
      volume: 0.3,
      repeat: false,
    }),
  );
});

afterEach(() => vi.unstubAllGlobals());

const settingsSender = {
  id: "test-extension",
  frameId: 0,
  url: "https://student.iclicker.com/",
  tab: { id: 7, windowId: 3 },
};

it("opens settings in the requesting window and acknowledges completion", async () => {
  const respond = vi.fn();
  expect(
    messageListener()({ type: "OPEN_SETTINGS" }, settingsSender, respond),
  ).toBe(true);
  await vi.waitFor(() => expect(respond).toHaveBeenCalledWith({ ok: true }));
  expect(openPopup).toHaveBeenCalledExactlyOnceWith({ windowId: 3 });
  expect(createDocument).not.toHaveBeenCalled();
});

it("reports a popup failure without leaking the browser error", async () => {
  openPopup.mockRejectedValue(new Error("private browser error"));
  const respond = vi.fn();
  messageListener()({ type: "OPEN_SETTINGS" }, settingsSender, respond);
  await vi.waitFor(() => expect(respond).toHaveBeenCalledWith({ ok: false }));
});

it.each([
  { ...settingsSender, id: "other-extension" },
  { ...settingsSender, frameId: 1 },
  { ...settingsSender, url: "https://student.iclicker.com.example.com/" },
  { ...settingsSender, url: "invalid" },
  { ...settingsSender, tab: undefined },
])("rejects untrusted settings senders", (sender) => {
  expect(messageListener()({ type: "OPEN_SETTINGS" }, sender, vi.fn())).toBe(
    false,
  );
  expect(openPopup).not.toHaveBeenCalled();
});

it("rejects settings messages carrying extra data", () => {
  expect(
    messageListener()(
      { type: "OPEN_SETTINGS", extra: "data" },
      settingsSender,
      vi.fn(),
    ),
  ).toBe(false);
  expect(openPopup).not.toHaveBeenCalled();
});

it("does not reopen or report failure when settings is already open or dismissing", async () => {
  getContexts.mockResolvedValue([{ contextType: "POPUP" }]);
  const respond = vi.fn();
  messageListener()({ type: "OPEN_SETTINGS" }, settingsSender, respond);
  await vi.waitFor(() => expect(respond).toHaveBeenCalledWith({ ok: true }));
  expect(getContexts).toHaveBeenCalledExactlyOnceWith({
    contextTypes: ["POPUP"],
    windowIds: [3],
    documentUrls: ["chrome-extension://test-extension/popup/popup.html"],
  });
  expect(openPopup).not.toHaveBeenCalled();
});
