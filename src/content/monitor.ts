import {
  isCourseOverview,
  isNewPoll,
  parseRoute,
  type Route,
} from "./detector";
import { clickJoinButton, isJoinBoxVisible } from "./session-detector";
import { readQuestionResult } from "./answer-results";
import { isNavigationChangedMessage } from "../shared/messages";
import { watchAutoJoinPreference } from "../shared/auto-join-preference";
import {
  saveRandomAnswer,
  watchRandomAnswerPreference,
} from "../shared/random-answer-preference";
import { clickRandomAnswer } from "./question-answer";
import { logger } from "../shared/logging";
import {
  createPipController,
  documentPip,
  type PipStatus,
} from "./pip-controller";
import {
  createMonitoringControl,
  type MonitoringPanelStatus,
} from "./monitoring-control";
import { createNewQuestionAlerts } from "../shared/new-question";
import { createSessionStartAlerts } from "../shared/session-start";
import {
  requestAlertStop,
  requestNewQuestionSound,
  requestSessionStartSound,
} from "../shared/sound-request";

const log = logger("content");
log("loaded");

// Monitoring is page-owned and automatic: while this page is on a supported
// class route it keeps observing, whether or not the notification window is
// open. The window is an optional visual surface, not a monitoring switch.
let previous: Route = parseRoute(window.location.hash);
let courseOverview = isCourseOverview(window.location.hash);
let suspended = false;
let pipStatus: PipStatus = { state: "CLOSED", opening: false };
// Popup preference; off unless the user opted in to random answers.
let randomAnswer = false;

function panelStatus(): MonitoringPanelStatus {
  const monitoring = !suspended && previous.state !== "UNSUPPORTED";
  return {
    monitoring,
    // The course overview widget explains that no session is active while
    // iClicker waits for the Join prompt. Hide it once that prompt is visible.
    watching:
      !monitoring && courseOverview && !joinBoxWasVisible,
    pip: pipStatus,
    randomAnswer,
  };
}

function controlShouldShow(): boolean {
  const status = panelStatus();
  return status.monitoring || Boolean(status.watching);
}

const controller = createPipController(
  documentPip(window),
  (next) => {
    pipStatus = next;
    // Answer results belong to the ended screen only; stop looking as soon as
    // the window leaves that screen or closes.
    if (next.state !== "QUESTION_ENDED") stopResultWatch();
    control.render(panelStatus());
  },
  undefined,
  undefined,
  // Marking the question answered in the window stops a repeated alert sound.
  () => requestAlertStop(),
);

const control = createMonitoringControl(
  document,
  () => {
    if (suspended || previous.state === "UNSUPPORTED") return;
    // The button only opens or closes the visual window; monitoring continues.
    if (pipStatus.state !== "CLOSED") controller.close();
    else void controller.open();
  },
  undefined,
  // The panel's stop control turns the saved setting off, which also cancels a
  // pending choice through the storage watcher below.
  () => saveRandomAnswer(false),
);

const alerts = createNewQuestionAlerts({
  requestSound: () => requestNewQuestionSound(),
  showQuestion: (detectedAt) => controller.question(detectedAt),
  showEnded: (endedAt) => {
    // The question is over, so a repeated alert sound must stop.
    requestAlertStop();
    controller.ended(endedAt);
  },
});

const sessionAlerts = createSessionStartAlerts({
  requestSound: () => requestSessionStartSound(),
  showSession: (detectedAt) => controller.session(detectedAt),
});

// Answer results are read from the owner-supplied results element only after a
// displayed question ends. They are shown transiently in the notification
// window and are never stored, logged, or sent to another component.
let resultObserver: MutationObserver | undefined;

function stopResultWatch() {
  resultObserver?.disconnect();
  resultObserver = undefined;
}

function publishResult(): boolean {
  const result = readQuestionResult(document);
  if (!result) return false;
  stopResultWatch();
  controller.result(result);
  return true;
}

function watchResult() {
  stopResultWatch();
  // iClicker renders results after the route change, so read once and then wait
  // for the results element with an event-driven observer (no polling).
  if (publishResult()) return;
  if (typeof MutationObserver !== "function") return;
  resultObserver = new MutationObserver(() => publishResult());
  resultObserver.observe(document, {
    childList: true,
    subtree: true,
    characterData: true,
  });
}

// Random answer is opt-in and runs only for a newly accepted question, not for
// the baseline route or a question that was already active. It works with the
// notification window closed, like monitoring and auto join.
let answerObserver: MutationObserver | undefined;

function stopRandomAnswerWatch() {
  answerObserver?.disconnect();
  answerObserver = undefined;
}

function tryRandomAnswer(): boolean {
  if (!randomAnswer) {
    stopRandomAnswerWatch();
    return false;
  }
  if (!clickRandomAnswer(document)) return false;
  stopRandomAnswerWatch();
  // Log only the click decision; the chosen option is never logged or stored.
  log("random answer selected", { clicked: true });
  return true;
}

function watchRandomAnswer() {
  stopRandomAnswerWatch();
  if (!randomAnswer) return;
  // iClicker may render the answer buttons after the route change, so try once
  // and then wait with an event-driven observer (no polling). One click per
  // accepted question; once clicked the observer stops.
  if (tryRandomAnswer()) return;
  if (typeof MutationObserver !== "function") return;
  answerObserver = new MutationObserver(() => {
    if (!answerObserver) return;
    tryRandomAnswer();
  });
  answerObserver.observe(document, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: [
      "class",
      "aria-pressed",
      "aria-disabled",
      "disabled",
      "hidden",
    ],
  });
}

// Popup preference; off unless the user opted in to random answers. Turning it
// off cancels a pending choice for the current question; turning it on applies
// from the next accepted question.
watchRandomAnswerPreference((enabled) => {
  randomAnswer = enabled;
  log("random answer preference", { enabled });
  if (!enabled) stopRandomAnswerWatch();
  control.render(panelStatus());
});

// The join prompt appears on the course overview route, which the question
// route parser treats as UNSUPPORTED. Class-start watch therefore runs on any
// live iClicker page and is independent of route state and the PiP window.
let joinBoxWasVisible = false;
let sessionObserver: MutationObserver | undefined;
// Popup preference; off unless the user opted in to auto join.
let autoJoin = false;
watchAutoJoinPreference((enabled) => {
  autoJoin = enabled;
  log("auto join preference", { enabled });
});

function evaluateSessionBox() {
  if (suspended || !sessionObserver) return;
  const visible = isJoinBoxVisible(document);
  if (visible === joinBoxWasVisible) return;
  joinBoxWasVisible = visible;
  log("session join box visibility changed", { visible });
  if (visible) {
    sessionAlerts.accepted(Date.now());
    // Opt-in auto join clicks Join once per accepted hidden-to-visible
    // transition. Repeated mutations while the prompt stays visible return
    // above, so the button cannot be clicked twice for one class start.
    if (autoJoin) {
      const clicked = clickJoinButton(document);
      log("auto join attempt", { clicked });
    }
  }
  syncControl();
  control.render(panelStatus());
}

function stopSessionWatch() {
  sessionObserver?.disconnect();
  sessionObserver = undefined;
}

function startSessionWatch() {
  if (sessionObserver || suspended) return;
  // Baseline when the page is ready: a prompt already visible at load never
  // alerts, so a refresh cannot replay a class-start alert. Only a later
  // hidden-to-visible transition is accepted.
  joinBoxWasVisible = isJoinBoxVisible(document);
  log("session baseline", { joinBoxVisible: joinBoxWasVisible });
  if (typeof MutationObserver !== "function") return;
  // Event-driven observation of the owner-confirmed join box only. No polling,
  // no page text, and no other elements are inspected.
  sessionObserver = new MutationObserver(evaluateSessionBox);
  sessionObserver.observe(document, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ["class", "aria-hidden", "style", "hidden"],
  });
}

control.render(panelStatus());
log("baseline state", { state: previous.state });

function syncControl() {
  if (!controlShouldShow()) control.hide();
  else if (document.body) control.show();
}
function onDocumentReady() {
  startSessionWatch();
  syncControl();
  control.render(panelStatus());
}
// document_start can precede body creation; DOMContentLoaded is not polling.
if (document.readyState === "loading")
  document.addEventListener("DOMContentLoaded", onDocumentReady, { once: true });
else onDocumentReady();
syncControl();

function evaluateHash(hash: string, source: "hashchange" | "webNavigation") {
  if (suspended) return;
  const next = parseRoute(hash);
  const accepted = isNewPoll(previous, next);
  log("navigation update received", {
    source,
    previous: previous.state,
    next: next.state,
    eligibleNewPoll: accepted,
  });
  if (
    next.state === "UNSUPPORTED" ||
    (previous.state !== "UNSUPPORTED" && previous.classId !== next.classId)
  ) {
    // Leaving the class/session ends the old session and closes its window; a
    // supported replacement session stays monitored without a new user action.
    requestAlertStop();
    stopRandomAnswerWatch();
    controller.close();
  }
  previous = next;
  courseOverview = isCourseOverview(hash);
  syncControl();
  if (accepted) {
    stopResultWatch();
    alerts.accepted(Date.now());
    watchRandomAnswer();
  } else if (next.state === "WAITING" || next.state === "QUESTION_CLOSED") {
    stopRandomAnswerWatch();
    alerts.ended(Date.now());
    // Only an open window that just moved to the ended screen shows results.
    if (pipStatus.state === "QUESTION_ENDED") watchResult();
  }
  control.render(panelStatus());
}

window.addEventListener("hashchange", (event) => {
  // Event URLs preserve the order of rapid, queued route changes.
  evaluateHash(new URL(event.newURL).hash, "hashchange");
});
window.addEventListener("pagehide", () => {
  suspended = true;
  stopSessionWatch();
  stopResultWatch();
  stopRandomAnswerWatch();
  // Leaving or reloading the page ends any repeated alert sound.
  requestAlertStop();
  controller.close();
  control.hide();
});
window.addEventListener("pageshow", () => {
  // A BFCache restore re-establishes the route and join-box baselines;
  // monitoring resumes without reopening the window.
  if (!suspended) return;
  suspended = false;
  stopResultWatch();
  stopRandomAnswerWatch();
  previous = parseRoute(window.location.hash);
  courseOverview = isCourseOverview(window.location.hash);
  startSessionWatch();
  syncControl();
  control.render(panelStatus());
});

chrome.runtime.onMessage.addListener(
  (message: unknown, sender, sendResponse) => {
    // Only our worker may supply navigation state; page scripts cannot use this channel.
    if (
      sender.id !== chrome.runtime.id ||
      sender.tab ||
      !isNavigationChangedMessage(message)
    ) {
      log("rejected navigation update");
      return false;
    }
    evaluateHash(message.hash, "webNavigation");
    sendResponse({ ok: true });
    return false;
  },
);
