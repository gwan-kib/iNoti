import { afterEach, expect, it, vi } from "vitest";
import { DocumentFake, ElementFake } from "./dom-fake";
import { pipDimensionsInPixels } from "../src/shared/pip-dimensions";

const base = "#/class/11111111-1111-4111-8111-111111111111";
const closed = `${base}/question/22222222-2222-4222-8222-222222222222`;
const overview = "#/course/33333333-3333-4333-8333-333333333333/overview";
const watchingCopy = "No active session. iNoti is watching and will alert you.";
const monitoringCopy = "iNoti is monitoring this class. Open the notification window for visual alerts.";
const alertsOpenCopy = "iNoti is monitoring this class. Do not close the iClicker tab.";
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

let observers: ObserverFake[] = [];
class ObserverFake {
  observed = false;
  constructor(readonly callback: MutationCallback) {
    observers.push(this);
  }
  observe() {
    this.observed = true;
  }
  disconnect() {
    this.observed = false;
  }
}

function addJoinBox(document: DocumentFake) {
  const box = new ElementFake();
  box.tagName = "DIV";
  box.className = "course-join-container expanded";
  box.setAttribute("aria-hidden", "false");
  const inner = new ElementFake();
  inner.tagName = "DIV";
  inner.id = "join-inner-container";
  const button = new ElementFake();
  button.tagName = "BUTTON";
  button.id = "btnJoin";
  inner.append(button);
  box.append(inner);
  document.body.append(box);
  return box;
}

function answerValue(tag: string, className: string, text: string) {
  const node = new ElementFake();
  node.tagName = tag.toUpperCase();
  node.className = className;
  node.textContent = text;
  return node;
}

// Owner-supplied iClicker result markup variants.
function addAnswerResult(
  document: DocumentFake,
  kind: "correct" | "incorrect" | "none",
) {
  const container = answerValue("div", "answers-container", "");
  const yourAnswer = answerValue("div", "answer", "");
  yourAnswer.append(answerValue("p", "", " D "));
  if (kind !== "none") {
    yourAnswer.append(
      answerValue(
        "div",
        kind === "correct" ? "answer-correct-label" : "answer-incorrect-label",
        kind === "correct" ? "Correct" : "Incorrect",
      ),
    );
  }
  container.append(yourAnswer);
  if (kind !== "none") {
    const instructor = answerValue("div", "answer instructor-answer", "");
    instructor.append(answerValue("p", "", kind === "correct" ? " C, D " : " C "));
    container.append(instructor);
  }
  document.body.append(container);
  return container;
}

async function start(
  hash: string,
  supported = true,
  beforeLoad?: (document: DocumentFake) => void,
  autoJoin = false,
  randomAnswer = false,
) {
  vi.resetModules();
  observers = [];
  const document = new DocumentFake();
  const pipDocument = new DocumentFake();
  const pip = Object.assign(new EventTarget(), { document: pipDocument, closed: false, close: vi.fn() });
  pip.close.mockImplementation(() => {
    pip.closed = true;
    pip.dispatchEvent(new Event("pagehide"));
  });
  const requestWindow = vi.fn().mockResolvedValue(pip);
  const page = Object.assign(new EventTarget(), {
    location: { hash },
    documentPictureInPicture: supported ? { requestWindow } : undefined,
  });
  const addListener = vi.fn();
  const sendMessage = vi.fn().mockResolvedValue(undefined);
  const storageListeners: ((changes: Record<string, unknown>, area: string) => void)[] = [];
  const storageGet = vi
    .fn()
    .mockResolvedValue({ autoJoinClass: autoJoin, randomAnswer });
  const storageSet = vi.fn().mockResolvedValue(undefined);
  const setAutoJoin = (value: boolean) => {
    for (const listener of storageListeners)
      listener({ autoJoinClass: { newValue: value } }, "local");
  };
  const setRandomAnswer = (value: boolean) => {
    for (const listener of storageListeners)
      listener({ randomAnswer: { newValue: value } }, "local");
  };
  vi.stubGlobal("getComputedStyle", () => ({ fontSize: "16px" }));
  vi.stubGlobal("document", document);
  vi.stubGlobal("window", page);
  vi.stubGlobal("chrome", {
    runtime: { id: "test-extension", onMessage: { addListener }, sendMessage },
    storage: {
      local: { get: storageGet, set: storageSet },
      onChanged: {
        addListener: (listener: (changes: Record<string, unknown>, area: string) => void) =>
          storageListeners.push(listener),
        removeListener: vi.fn(),
      },
    },
  });
  vi.stubGlobal("MutationObserver", ObserverFake);
  beforeLoad?.(document);
  await import("../src/content/monitor");
  const host = document.elements.find((el) => el.id === "inoti-monitoring-control")!;
  const explanation = () => host.shadow!.children[1]!.children[1]!;
  const button = host.shadow!.children[1]!.children[2]!;
  const navigate = (hash: string) => {
    page.location.hash = hash;
    page.dispatchEvent(Object.assign(new Event("hashchange"), { newURL: `https://student.iclicker.com/${hash}` }));
  };
  const receive = (message: unknown, sender: unknown = { id: "test-extension" }) => {
    const respond = vi.fn();
    addListener.mock.calls[0]?.[0](message, sender, respond);
    return respond;
  };
  const navigation = (hash: string) => receive({ type: "NAVIGATION_CHANGED", hash });
  const click = () => button.dispatchEvent(new Event("click"));
  const open = async () => {
    click();
    await Promise.resolve();
  };
  const active = () => pipDocument.body.attributes.get("data-question-active") === "true";
  const mutation = () => {
    const observer =
      [...observers].reverse().find((item) => item.observed) ??
      observers[observers.length - 1];
    observer?.callback([], observer as unknown as MutationObserver);
  };
  return {
    mutation,
    host,
    button,
    explanation,
    navigate,
    navigation,
    receive,
    click,
    open,
    active,
    requestWindow,
    sendMessage,
    pip,
    pipDocument,
    page,
    document,
    setAutoJoin,
    setRandomAnswer,
    storageSet,
  };
}

// Owner-supplied iClicker answer markup: .question-answer-container with
// .answer-controls-container.multiple-choice-buttons and A-E choice buttons.
function addAnswerChoices(
  document: DocumentFake,
  options: { selected?: string; disabled?: string } = {},
) {
  const question = new ElementFake();
  question.tagName = "DIV";
  question.className = "question-answer-container";
  const controls = new ElementFake();
  controls.tagName = "DIV";
  controls.className = "answer-controls-container multiple-choice-buttons";
  const buttons = new Map<string, ElementFake>();
  for (const letter of ["a", "b", "c", "d", "e"]) {
    const button = new ElementFake();
    button.tagName = "BUTTON";
    button.id = `multiple-choice-${letter}`;
    button.className =
      options.selected === letter ? "btn btn-selected" : "btn";
    button.setAttribute(
      "aria-pressed",
      options.selected === letter ? "true" : "false",
    );
    button.setAttribute("aria-disabled", "false");
    if (options.disabled === letter) button.disabled = true;
    controls.append(button);
    buttons.set(letter, button);
  }
  question.append(controls);
  document.body.append(question);
  return buttons;
}

// Sound requests other than the alert stop, so repeat-stop messages do not skew
// counts of accepted new-question or class-start alerts.
const soundRequests = (app: { sendMessage: ReturnType<typeof vi.fn> }) =>
  app.sendMessage.mock.calls.filter(
    ([message]) =>
      (message as { type?: string } | null)?.type !== "STOP_ALERT_SOUND",
  );

it("shows the monitoring panel only on supported routes and reflects the window state", async () => {
  const app = await start("#/home");
  expect(app.host.isConnected).toBe(false);
  app.navigation(base);
  expect(app.host.isConnected).toBe(true);
  expect(app.explanation().textContent).toBe(monitoringCopy);
  expect(app.explanation().attributes.get("data-state")).toBe("monitoring");
  expect(app.button.hidden).toBe(false);
  expect(app.button.textContent).toBe("Open notification window");
  app.navigation("");
  expect(app.host.isConnected).toBe(false);
});

it("shows the watching widget on the course overview while the join box is hidden", async () => {
  const app = await start(overview);
  expect(app.host.isConnected).toBe(true);
  expect(app.explanation().textContent).toBe(watchingCopy);
  expect(app.explanation().attributes.get("data-state")).toBe("watching");
  expect(app.button.hidden).toBe(true);
  const box = addJoinBox(app.document);
  app.mutation();
  expect(app.sendMessage).toHaveBeenCalledExactlyOnceWith({
    type: "SESSION_STARTED_DETECTED",
  });
  // The session is active while the prompt is visible, so the widget hides.
  expect(app.host.isConnected).toBe(false);
  box.setAttribute("aria-hidden", "true");
  app.mutation();
  expect(app.host.isConnected).toBe(true);
  expect(app.explanation().textContent).toBe(watchingCopy);
  app.navigation("#/home");
  expect(app.host.isConnected).toBe(false);
});

it("hides the watching widget when the join box is already visible at page ready", async () => {
  const app = await start(overview, true, (document) => {
    addJoinBox(document);
  });
  app.mutation();
  expect(app.sendMessage).not.toHaveBeenCalled();
  expect(app.host.isConnected).toBe(false);
  const box = app.document.querySelector(".course-join-container.expanded")!;
  box.setAttribute("aria-hidden", "true");
  app.mutation();
  expect(app.host.isConnected).toBe(true);
  expect(app.explanation().textContent).toBe(watchingCopy);
});

it("shows the watching widget after BFCache restore on the course overview", async () => {
  const app = await start(overview);
  app.page.dispatchEvent(new Event("pagehide"));
  expect(app.host.isConnected).toBe(false);
  app.page.dispatchEvent(new Event("pageshow"));
  expect(app.host.isConnected).toBe(true);
  expect(app.explanation().textContent).toBe(watchingCopy);
});

it("opens the window synchronously once per user action, suppressing duplicate pending clicks", async () => {
  const app = await start(base);
  app.click();
  expect(app.requestWindow).toHaveBeenCalledExactlyOnceWith(pipDimensionsInPixels(16));
  app.click();
  expect(app.requestWindow).toHaveBeenCalledTimes(1);
  await Promise.resolve();
  expect(app.active()).toBe(false);
  // While the window is open the panel has no toggle button at all.
  expect(app.button.hidden).toBe(true);
  expect(app.explanation().textContent).toBe(alertsOpenCopy);
  expect(app.explanation().attributes.get("data-state")).toBe("pip-open");
});

it("keeps monitoring and requests exactly one sound when a new question arrives with the window closed", async () => {
  const app = await start(base);
  app.navigation(`${base}/poll`);
  expect(app.requestWindow).not.toHaveBeenCalled();
  expect(app.active()).toBe(false);
  expect(app.sendMessage).toHaveBeenCalledExactlyOnceWith({ type: "NEW_QUESTION_DETECTED" });
  expect(app.explanation().textContent).toBe(monitoringCopy);
});

it("still requests a sound after the window is closed and never stops monitoring", async () => {
  const app = await start(base);
  await app.open();
  app.navigation(`${base}/poll`);
  expect(app.active()).toBe(true);
  expect(app.sendMessage).toHaveBeenCalledTimes(1);
  app.click();
  expect(app.sendMessage).toHaveBeenCalledTimes(1);
  expect(app.button.textContent).toBe("Open notification window");
  app.navigation(base);
  app.navigation(`${base}/poll`);
  expect(soundRequests(app)).toHaveLength(2);
  // The window stayed closed: no new PiP was opened for the next question.
  expect(app.requestWindow).toHaveBeenCalledTimes(1);
  expect(app.button.textContent).toBe("Open notification window");
});

it("does not replay a sound or alert when the window opens during an active question", async () => {
  const app = await start(base);
  app.navigation(`${base}/poll`);
  expect(app.sendMessage).toHaveBeenCalledTimes(1);
  await app.open();
  expect(app.active()).toBe(false);
  expect(app.sendMessage).toHaveBeenCalledTimes(1);
});

it.each([base, closed])("shows the question end time in the same PiP: %s", async (end) => {
  const app = await start(base);
  await app.open();
  app.navigate(`${base}/poll`);
  expect(app.active()).toBe(true);
  const center = () => app.pipDocument.body.children[0]!.children[1]!;
  const time = center().children[1]!.children[0]!.textContent;
  app.navigate(`${base}/poll`);
  expect(center().children[1]!.children[0]!.textContent).toBe(time);
  const now = vi.spyOn(Date, "now").mockReturnValue(1_700_000_060_000);
  app.navigate(end);
  expect(app.active()).toBe(false);
  const main = app.pipDocument.body.children[0]!;
  expect(main.children[1]!.children[0]!.textContent).toBe("Question ended");
  expect(main.children[1]!.children[0]!.hidden).toBe(false);
  const endedText = `Ended at ${new Date(Date.now()).toLocaleTimeString()}`;
  expect(main.children[1]!.children[1]!.textContent).toBe(endedText);
  now.mockReturnValue(1_700_000_120_000);
  app.navigation(end);
  app.navigate(base);
  expect(main.children[1]!.children[1]!.textContent).toBe(endedText);
  app.navigate(`${base}/poll`);
  expect(app.active()).toBe(true);
  expect(main.children[1]!.children[0]!.textContent).toBe("New iClicker question!");
  expect(app.requestWindow).toHaveBeenCalledTimes(1);
  expect(app.pip.close).not.toHaveBeenCalled();
  // One accepted question per transition: the replay of the poll route is silent.
  expect(soundRequests(app)).toHaveLength(2);
});

it.each(["worker-first", "hashchange-first"])("suppresses duplicate source reports: %s", async (order) => {
  const log = vi.spyOn(console, "info").mockImplementation(() => {});
  const app = await start(base);
  await app.open();
  for (const source of order === "worker-first" ? [app.navigation, app.navigate] : [app.navigate, app.navigation])
    source(`${base}/poll`);
  expect(log.mock.calls.filter((call) => call[0] === "[iNoti][pip] PiP -> question active")).toHaveLength(1);
  expect(app.sendMessage).toHaveBeenCalledTimes(1);
  expect(JSON.stringify(log.mock.calls)).not.toMatch(/11111111|student.iclicker.com/);
});

it("suppresses initial active baselines across reloads and unsupported-to-active", async () => {
  for (const initial of ["", `${base}/poll`, `${base}/poll`]) {
    const app = await start(initial);
    app.navigation(`${base}/poll`);
    expect(app.sendMessage).not.toHaveBeenCalled();
    await app.open();
    app.navigation(`${base}/poll`);
    expect(app.active()).toBe(false);
    expect(app.sendMessage).not.toHaveBeenCalled();
  }
});

it("does not request a sound for waiting/end transitions", async () => {
  const app = await start(base);
  await app.open();
  app.navigation(`${base}/poll`);
  expect(app.sendMessage).toHaveBeenCalledTimes(1);
  app.navigation(base);
  app.navigation(closed);
  expect(soundRequests(app)).toHaveLength(1);
  // End transitions still ask the worker to stop any repeated alert sound.
  expect(app.sendMessage.mock.calls.map(([message]) => message.type)).toEqual([
    "NEW_QUESTION_DETECTED",
    "STOP_ALERT_SOUND",
    "STOP_ALERT_SOUND",
  ]);
});

it("closes the window and keeps monitoring when leaving for another supported class", async () => {
  const app = await start(base);
  await app.open();
  app.navigation("#/class/22222222-2222-4222-8222-222222222222/poll");
  expect(app.pip.close).toHaveBeenCalledTimes(1);
  expect(app.sendMessage).toHaveBeenCalledExactlyOnceWith({
    type: "STOP_ALERT_SOUND",
  });
  expect(app.host.isConnected).toBe(true);
  expect(app.button.textContent).toBe("Open notification window");
});

it("hides the panel and closes the window on an unsupported route", async () => {
  const app = await start(base);
  await app.open();
  app.navigation("");
  expect(app.pip.close).toHaveBeenCalledTimes(1);
  expect(app.host.isConnected).toBe(false);
});

it("keeps monitoring after opener pagehide and BFCache restore without reopening the window", async () => {
  const app = await start(base);
  await app.open();
  app.page.dispatchEvent(new Event("pagehide"));
  expect(app.pip.close).toHaveBeenCalledTimes(1);
  expect(app.host.isConnected).toBe(false);
  app.page.location.hash = base;
  app.page.dispatchEvent(new Event("pageshow"));
  expect(app.host.isConnected).toBe(true);
  expect(app.button.textContent).toBe("Open notification window");
  app.requestWindow.mockClear();
  app.navigation(`${base}/poll`);
  expect(app.requestWindow).not.toHaveBeenCalled();
  expect(soundRequests(app)).toHaveLength(1);
});

it("handles unavailable Document PiP without changing iClicker or opening a fallback", async () => {
  const app = await start(base, false);
  await app.open();
  expect(app.button.textContent).toContain("Document PiP unavailable");
  expect(app.button.disabled).toBe(true);
  expect(app.requestWindow).not.toHaveBeenCalled();
  expect(app.page.location.hash).toBe(base);
});

it.each([
  null,
  { type: "NEW_POLL", detectedAt: 0 },
  { type: "NAVIGATION_CHANGED", hash: 7 },
  { type: "NAVIGATION_CHANGED", hash: `https://student.iclicker.com/${base}/poll` },
  { type: "NAVIGATION_CHANGED", hash: `${base}/poll`, extra: "private" },
  { type: "NAVIGATION_CHANGED", hash: "#/" + "a".repeat(300) },
  { type: "NAVIGATION_CHANGED", hash: "#/class/\n" },
])("rejects malformed/wrong-direction message %j", async (message) => {
  const app = await start(base);
  await app.open();
  expect(app.receive(message)).not.toHaveBeenCalled();
  expect(app.active()).toBe(false);
  expect(app.sendMessage).not.toHaveBeenCalled();
});

it.each([{ id: "other-extension" }, { id: "test-extension", tab: { id: 1 } }])(
  "rejects untrusted navigation sender %j",
  async (sender) => {
    const app = await start(base);
    await app.open();
    expect(app.receive({ type: "NAVIGATION_CHANGED", hash: `${base}/poll` }, sender)).not.toHaveBeenCalled();
    expect(app.active()).toBe(false);
    expect(app.sendMessage).not.toHaveBeenCalled();
  },
);

it("does not request a sound for opening, closing, or reopening the window", async () => {
  const app = await start(base);
  await app.open();
  expect(app.sendMessage).not.toHaveBeenCalled();
  app.click();
  expect(app.sendMessage).not.toHaveBeenCalled();
  const reopened = Object.assign(new EventTarget(), { document: app.pipDocument, closed: false, close: vi.fn() });
  app.requestWindow.mockResolvedValueOnce(reopened);
  await app.open();
  expect(app.sendMessage).not.toHaveBeenCalled();
});

it("shows an opening failure and permits explicit retry", async () => {
  const app = await start(base);
  app.requestWindow.mockRejectedValueOnce(new Error("private route"));
  await app.open();
  expect(app.button.textContent).toContain("PiP failed");
  expect(app.button.disabled).toBe(false);
  await app.open();
  expect(app.button.hidden).toBe(true);
});

it("alerts once when the class-start join box becomes visible and resets when hidden", async () => {
  const app = await start(base);
  await app.open();
  const box = addJoinBox(app.document);
  app.mutation();
  expect(app.sendMessage).toHaveBeenCalledExactlyOnceWith({
    type: "SESSION_STARTED_DETECTED",
  });
  const center = () => app.pipDocument.body.children[0]!.children[1]!;
  expect(center().children[0]!.textContent).toBe("Class started!");
  expect(app.pipDocument.body.attributes.get("data-question-active")).toBe(
    "true",
  );
  // Repeated mutations while the prompt stays visible do not replay the alert.
  app.mutation();
  expect(app.sendMessage).toHaveBeenCalledTimes(1);
  // aria-hidden hides the prompt; showing it again is a new class start.
  box.setAttribute("aria-hidden", "true");
  app.mutation();
  box.setAttribute("aria-hidden", "false");
  app.mutation();
  expect(app.sendMessage).toHaveBeenCalledTimes(2);
  // The next question replaces the class-start alert in the same window.
  app.navigation(`${base}/poll`);
  expect(app.sendMessage).toHaveBeenCalledTimes(3);
  expect(center().children[0]!.textContent).toBe("New iClicker question!");
});

it("requests a class-start sound with the window closed without opening PiP", async () => {
  const app = await start(base);
  addJoinBox(app.document);
  app.mutation();
  expect(app.requestWindow).not.toHaveBeenCalled();
  expect(app.sendMessage).toHaveBeenCalledExactlyOnceWith({
    type: "SESSION_STARTED_DETECTED",
  });
});

it("treats an already-visible join box at page ready as a silent baseline", async () => {
  const app = await start(base, true, (document) => {
    addJoinBox(document);
  });
  app.mutation();
  expect(app.sendMessage).not.toHaveBeenCalled();
  await app.open();
  expect(app.active()).toBe(false);
  const box = app.document.querySelector(".course-join-container.expanded")!;
  box.className = "course-join-container";
  app.mutation();
  box.className = "course-join-container expanded";
  app.mutation();
  expect(app.sendMessage).toHaveBeenCalledExactlyOnceWith({
    type: "SESSION_STARTED_DETECTED",
  });
});

it("clicks Join once per accepted class start when auto join is on", async () => {
  const app = await start(base, true, undefined, true);
  await Promise.resolve();
  const box = addJoinBox(app.document);
  const click = vi.spyOn(box.querySelector("#btnJoin")!, "click");
  app.mutation();
  expect(click).toHaveBeenCalledOnce();
  // Repeated mutations while the prompt stays visible never click again.
  app.mutation();
  expect(click).toHaveBeenCalledOnce();
  // Hide and show again is a new class start, so one more click is allowed.
  box.setAttribute("aria-hidden", "true");
  app.mutation();
  box.setAttribute("aria-hidden", "false");
  app.mutation();
  expect(click).toHaveBeenCalledTimes(2);
});

it("does not click Join when auto join is off and honors a live toggle", async () => {
  const app = await start(base);
  await Promise.resolve();
  const box = addJoinBox(app.document);
  const click = vi.spyOn(box.querySelector("#btnJoin")!, "click");
  app.mutation();
  expect(click).not.toHaveBeenCalled();
  app.setAutoJoin(true);
  box.setAttribute("aria-hidden", "true");
  app.mutation();
  box.setAttribute("aria-hidden", "false");
  app.mutation();
  expect(click).toHaveBeenCalledOnce();
});

it("does not click a Join button that is already visible at page ready", async () => {
  const app = await start(
    base,
    true,
    (document) => {
      addJoinBox(document);
    },
    true,
  );
  await Promise.resolve();
  const click = vi.spyOn(app.document.querySelector("#btnJoin")!, "click");
  app.mutation();
  expect(click).not.toHaveBeenCalled();
});

it("stops watching on pagehide and baselines again after BFCache restore", async () => {
  const app = await start(base);
  app.page.dispatchEvent(new Event("pagehide"));
  expect(app.sendMessage).toHaveBeenCalledExactlyOnceWith({
    type: "STOP_ALERT_SOUND",
  });
  app.sendMessage.mockClear();
  const box = addJoinBox(app.document);
  app.mutation();
  expect(soundRequests(app)).toHaveLength(0);
  // Visible at restore time becomes the new baseline without alerting.
  app.page.dispatchEvent(new Event("pageshow"));
  app.mutation();
  expect(soundRequests(app)).toHaveLength(0);
  box.className = "course-join-container";
  app.mutation();
  box.className = "course-join-container expanded";
  app.mutation();
  expect(app.sendMessage).toHaveBeenCalledExactlyOnceWith({
    type: "SESSION_STARTED_DETECTED",
  });
});

it("stops a repeated alert when the question is marked answered in the window", async () => {
  const app = await start(base);
  await app.open();
  app.navigate(`${base}/poll`);
  app.sendMessage.mockClear();
  const actions = app.pipDocument.body.children[0]!.children[1]!.children[5]!;
  actions.children[1]!.dispatchEvent(new Event("click"));
  expect(app.sendMessage).toHaveBeenCalledExactlyOnceWith({
    type: "STOP_ALERT_SOUND",
  });
});

it("shows your answer and the correct answer when a question ends", async () => {
  const log = vi.spyOn(console, "info").mockImplementation(() => {});
  const app = await start(base);
  await app.open();
  app.navigate(`${base}/poll`);
  app.navigate(closed);
  const center = () => app.pipDocument.body.children[0]!.children[1]!;
  const result = center().children[4]!;
  expect(center().children[0]!.textContent).toBe("Question ended");
  // iClicker renders results after the route change; the observer picks it up.
  expect(result.hidden).toBe(true);
  addAnswerResult(app.document, "correct");
  app.mutation();
  expect(result.hidden).toBe(false);
  expect(result.children[0]!.textContent).toBe("Correct");
  expect(result.children[0]!.attributes.get("data-outcome")).toBe("correct");
  expect(result.children[1]!.children[0]!.textContent).toBe("Your AnswerD");
  expect(result.children[1]!.children[1]!.textContent).toBe(
    "Correct AnswerC, D",
  );
  // Answer text stays in the PiP window only; logs carry normalized booleans.
  expect(JSON.stringify(log.mock.calls)).not.toContain("C, D");
  expect(JSON.stringify(log.mock.calls)).not.toContain("Your Answer");
});

it("keeps the window on the question after Answered and shows results at the end", async () => {
  const app = await start(base);
  await app.open();
  app.navigate(`${base}/poll`);
  const center = () => app.pipDocument.body.children[0]!.children[1]!;
  app.sendMessage.mockClear();
  center().children[5]!.children[1]!.dispatchEvent(new Event("click"));
  expect(center().children[0]!.textContent).toBe("Question still ongoing");
  expect(app.active()).toBe(false);
  expect(app.sendMessage).toHaveBeenCalledExactlyOnceWith({
    type: "STOP_ALERT_SOUND",
  });
  addAnswerResult(app.document, "incorrect");
  app.navigate(closed);
  expect(center().children[0]!.textContent).toBe("Question ended");
  const result = center().children[4]!;
  expect(result.hidden).toBe(false);
  expect(result.children[0]!.textContent).toBe("Incorrect");
  expect(result.children[1]!.children[0]!.textContent).toBe("Your AnswerD");
  expect(result.children[1]!.children[1]!.textContent).toBe(
    "Correct AnswerC",
  );
});

it("stops waiting for results when the next question arrives", async () => {
  const app = await start(base);
  await app.open();
  app.navigate(`${base}/poll`);
  app.navigate(closed);
  app.navigate(`${base}/poll`);
  addAnswerResult(app.document, "correct");
  app.mutation();
  const center = app.pipDocument.body.children[0]!.children[1]!;
  expect(center.children[0]!.textContent).toBe("New iClicker question!");
  expect(center.children[4]!.hidden).toBe(true);
});

it("shows random answer on in the panel and stops it from the panel", async () => {
  const app = await start(base);
  await Promise.resolve();
  const row = app.document.elements.find(
    (element) => element.className === "monitoring-random",
  )!;
  const text = app.document.elements.find(
    (element) => element.className === "monitoring-random-text",
  )!;
  const stop = app.document.elements.find(
    (element) => element.className === "monitoring-random-stop",
  )!;
  expect(row.hidden).toBe(true);
  app.setRandomAnswer(true);
  expect(row.hidden).toBe(false);
  expect(text.textContent).toBe("Random answer is on");
  stop.dispatchEvent(new Event("click"));
  await vi.waitFor(() =>
    expect(app.storageSet).toHaveBeenCalledWith({ randomAnswer: false }),
  );
  // The saved change cancels any pending choice and hides the warning row.
  app.setRandomAnswer(false);
  expect(row.hidden).toBe(true);
  app.navigate(`${base}/poll`);
  const buttons = addAnswerChoices(app.document);
  const spies = [...buttons.values()].map((button) =>
    vi.spyOn(button, "click"),
  );
  app.mutation();
  for (const spy of spies) expect(spy).not.toHaveBeenCalled();
});

it("does not click an answer choice when random answer is off", async () => {
  const app = await start(base);
  app.navigate(`${base}/poll`);
  const buttons = addAnswerChoices(app.document);
  const spies = [...buttons.values()].map((button) =>
    vi.spyOn(button, "click"),
  );
  app.mutation();
  for (const spy of spies) expect(spy).not.toHaveBeenCalled();
});

it("clicks one random choice once per accepted question with the window closed", async () => {
  const log = vi.spyOn(console, "info").mockImplementation(() => {});
  vi.spyOn(Math, "random").mockReturnValue(0.5);
  const app = await start(base, true, undefined, false, true);
  await Promise.resolve();
  app.navigate(`${base}/poll`);
  const buttons = addAnswerChoices(app.document);
  const spies = new Map(
    [...buttons].map(([letter, button]) => [
      letter,
      vi.spyOn(button, "click"),
    ]),
  );
  app.mutation();
  expect(spies.get("c")).toHaveBeenCalledOnce();
  for (const [letter, spy] of spies)
    if (letter !== "c") expect(spy).not.toHaveBeenCalled();
  // Repeated mutations never click the same question twice.
  app.mutation();
  expect(spies.get("c")).toHaveBeenCalledOnce();
  expect(app.requestWindow).not.toHaveBeenCalled();
  expect(app.sendMessage).toHaveBeenCalledExactlyOnceWith({
    type: "NEW_QUESTION_DETECTED",
  });
  // The chosen option or its element id never reaches logs or messages.
  expect(JSON.stringify(log.mock.calls)).not.toMatch(/multiple-choice/);
  expect(JSON.stringify(app.sendMessage.mock.calls)).not.toMatch(
    /multiple-choice/,
  );
  // A later accepted question gets one fresh click on its own markup.
  app.document.querySelector(".question-answer-container")?.remove();
  app.navigate(base);
  app.navigate(`${base}/poll`);
  const next = addAnswerChoices(app.document);
  const nextClick = vi.spyOn(next.get("c")!, "click");
  app.mutation();
  expect(nextClick).toHaveBeenCalledOnce();
  expect(spies.get("c")).toHaveBeenCalledOnce();
});

it("waits for fresh choices and skips an already-answered question", async () => {
  vi.spyOn(Math, "random").mockReturnValue(0);
  const app = await start(base, true, undefined, false, true);
  await Promise.resolve();
  app.navigate(`${base}/poll`);
  const old = addAnswerChoices(app.document, { selected: "d" });
  const oldSpies = [...old.values()].map((button) =>
    vi.spyOn(button, "click"),
  );
  app.mutation();
  for (const spy of oldSpies) expect(spy).not.toHaveBeenCalled();
  app.document.querySelector(".question-answer-container")?.remove();
  const fresh = addAnswerChoices(app.document, { disabled: "a" });
  const freshSpies = new Map(
    [...fresh].map(([letter, button]) => [
      letter,
      vi.spyOn(button, "click"),
    ]),
  );
  app.mutation();
  expect(freshSpies.get("b")).toHaveBeenCalledOnce();
  expect(freshSpies.get("a")).not.toHaveBeenCalled();
});

it("applies a live random-answer toggle from the next question and can cancel a pending choice", async () => {
  const app = await start(base);
  await Promise.resolve();
  app.navigate(`${base}/poll`);
  const before = addAnswerChoices(app.document);
  const beforeSpies = [...before.values()].map((button) =>
    vi.spyOn(button, "click"),
  );
  app.mutation();
  for (const spy of beforeSpies) expect(spy).not.toHaveBeenCalled();
  app.setRandomAnswer(true);
  app.mutation();
  for (const spy of beforeSpies) expect(spy).not.toHaveBeenCalled();
  app.document.querySelector(".question-answer-container")?.remove();
  app.navigate(base);
  app.navigate(`${base}/poll`);
  const fresh = addAnswerChoices(app.document);
  const freshSpies = [...fresh.values()].map((button) =>
    vi.spyOn(button, "click"),
  );
  app.mutation();
  expect(
    freshSpies.reduce((count, spy) => count + spy.mock.calls.length, 0),
  ).toBe(1);
  // Turning it off while waiting cancels the pending click for this question.
  app.document.querySelector(".question-answer-container")?.remove();
  app.navigate(base);
  app.navigate(`${base}/poll`);
  app.setRandomAnswer(false);
  const cancelled = addAnswerChoices(app.document);
  const cancelledSpies = [...cancelled.values()].map((button) =>
    vi.spyOn(button, "click"),
  );
  app.mutation();
  for (const spy of cancelledSpies) expect(spy).not.toHaveBeenCalled();
});

it("does not click an answer for a question that was already active at page load", async () => {
  const app = await start(
    `${base}/poll`,
    true,
    (document) => {
      addAnswerChoices(document);
    },
    false,
    true,
  );
  await Promise.resolve();
  const spies = app.document
    .querySelectorAll("button")
    .map((button) => vi.spyOn(button, "click"));
  app.mutation();
  for (const spy of spies) expect(spy).not.toHaveBeenCalled();
});

it("stops a pending random answer when the question ends, the class is left, or the page hides", async () => {
  const ended = await start(base, true, undefined, false, true);
  await Promise.resolve();
  ended.navigate(`${base}/poll`);
  ended.navigate(closed);
  const afterEnd = [...addAnswerChoices(ended.document).values()].map((button) =>
    vi.spyOn(button, "click"),
  );
  ended.mutation();
  for (const spy of afterEnd) expect(spy).not.toHaveBeenCalled();

  const left = await start(base, true, undefined, false, true);
  await Promise.resolve();
  left.navigate(`${base}/poll`);
  left.navigate("");
  const afterLeave = [...addAnswerChoices(left.document).values()].map(
    (button) => vi.spyOn(button, "click"),
  );
  left.mutation();
  for (const spy of afterLeave) expect(spy).not.toHaveBeenCalled();

  const hidden = await start(base, true, undefined, false, true);
  await Promise.resolve();
  hidden.navigate(`${base}/poll`);
  hidden.page.dispatchEvent(new Event("pagehide"));
  const afterHide = [...addAnswerChoices(hidden.document).values()].map(
    (button) => vi.spyOn(button, "click"),
  );
  hidden.mutation();
  for (const spy of afterHide) expect(spy).not.toHaveBeenCalled();
});
