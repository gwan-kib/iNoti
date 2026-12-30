# Architecture

## Overview

iNoti is a TypeScript/Vite Manifest V3 Chrome extension with no framework or runtime dependencies. It detects new iClicker questions from the student page's URL/hash route and class starts from the owner-supplied iClicker Join prompt, then delivers an offscreen sound alert and, optionally, a Document Picture-in-Picture (PiP) visual alert.

Three ideas shape the design:

1. **The page owns detection and monitoring.** The content script keeps the previous-route baseline in the page, so worker suspension cannot erase it. A supported class route on a live page is monitored automatically, whether or not the PiP window is open.
2. **The service worker is disposable.** It registers listeners synchronously, stores no session state, and recreates the offscreen audio document on demand.
3. **There is one acceptance point per event.** A same-class waiting/closed-to-active transition (`isNewPoll`) and a hidden-to-visible class-start Join prompt each fan out to sound and the optional window once, so they can never disagree or replay.

## Project structure

```text
iNoti/
├── src/
│   ├── background/
│   │   └── service-worker.ts          # filtered navigation forwarding, sound delivery, popup open
│   ├── content/
│   │   ├── detector.ts                # pure route parser and transition decision
│   │   ├── monitor.ts                 # page-owned baseline, evaluation, acceptance
│   │   ├── session-detector.ts        # owner-supplied join prompt visibility check
│   │   ├── answer-results.ts          # owner-supplied question-result element reader
│   │   ├── question-answer.ts         # owner-supplied answer-choice detector and random click
│   │   ├── pip-controller.ts          # optional Document PiP lifecycle and state
│   │   ├── pip-view.ts                # shared idle/alert/ended DOM view
│   │   ├── pip-view.css               # PiP document styles
│   │   ├── configured-pip-view.ts     # view + opener callbacks (Go to Question / Answered)
│   │   ├── monitoring-control.ts      # on-page shadow-root panel
│   │   └── monitoring-control.css     # panel styles
│   ├── popup/
│   │   ├── popup.html
│   │   ├── popup.css
│   │   └── popup.ts                   # preference binding and actions
│   ├── offscreen/
│   │   ├── offscreen.html
│   │   └── offscreen.ts               # bundled-sound playback
│   ├── dev-testing/
│   │   ├── index.html                 # extension-owned tester page
│   │   ├── dev-testing.ts
│   │   ├── dev-testing.css
│   │   └── preview-size.ts            # development-only viewport sync
│   └── shared/
│       ├── alert-preference.ts        # pulse preference storage boundary
│       ├── sound-preference.ts        # sound on/off + selected id
│       ├── auto-join-preference.ts    # auto-join on/off preference
│       ├── random-answer-preference.ts # random-answer on/off preference
│       ├── sounds.ts                  # the only source of sound ids/paths
│       ├── sound-request.ts           # content/tester -> worker sound request
│       ├── settings-request.ts        # content -> worker OPEN_SETTINGS request
│       ├── new-question.ts            # the single question acceptance fan-out
│       ├── session-start.ts           # the single class-start acceptance fan-out
│       ├── messages.ts                # validated message contracts
│       ├── pip-dimensions.ts          # shared rem footprint
│       ├── logging.ts                 # privacy-safe diagnostics
│       ├── brand-colors.css           # shared palette custom properties
│       ├── brand-logo.ts              # inlined logo for page-owned documents
│       └── dev-settings.ts            # DEV_TESTING_ENABLED gate
├── assets/
│   ├── inoti-logo.png                 # shared full-size logo
│   ├── icon-128.png                   # scaled 128px extension icon
│   └── sounds/                        # eleven bundled WAV chimes
├── tests/                             # Vitest suites and DOM fakes
├── docs/                              # architecture, detection, testing, privacy, decisions
├── dev-testing/                       # local Git-ignored capture folder
├── manifest.json                      # MV3 manifest, Chrome 123 minimum
├── vite.config.ts                     # five-stage extension packaging
├── vitest.config.ts
├── eslint.config.js
├── tsconfig.json
└── package.json
```

The optional `dev-testing/` folder at the repository root holds local, Git-ignored console/screenshot captures; it is separate from the built `src/dev-testing/` tester page. `tooling/` is not tracked.

## Components and responsibilities

| Component                             | Responsibility and interactions                                                                                                                                       |
| ------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `manifest.json`                       | Chrome 123 minimum, exact student-site match, `webNavigation`/`storage`/`offscreen` permissions, classic worker, local icon.                                            |
| `src/content/detector.ts`             | Pure route parser and same-class transition decision. No Chrome APIs, no DOM.                                                                                          |
| `src/content/monitor.ts`              | Per-page route baseline, shared `hashchange`/message evaluation, monitoring lifecycle, single new-question and class-start acceptance points, join-prompt observer, panel and controller wiring. |
| `src/content/session-detector.ts`     | Visibility check and Join-button click helper for the owner-supplied class-start Join prompt; no text reading. |
| `src/content/answer-results.ts`       | Reader for the owner-supplied iClicker question-result element (`.answers-container`); returns your answer, optional correct answer, and outcome, bounded and trimmed, or `undefined` when absent. Used only for the open ended screen and never stored, logged, or sent. |
| `src/content/question-answer.ts`      | Checks the owner-supplied multiple-choice answer controls (`#multiple-choice-a` to `#multiple-choice-e`) and clicks one available choice chosen at random. Fails closed when the markup is absent or already answered; reads no question or choice text. |
| `src/content/monitoring-control.ts`   | Namespaced 16rem × 12rem panel in a closed shadow root; reports monitoring and window state; opens/closes the window and can be dragged by its brand row (marked with a drag-handle icon), clamped to the viewport (position not persisted).                                             |
| `src/content/pip-controller.ts`       | Optional-window API detection, user-gesture request, pending-open guard, window reference, presentation state, close and cleanup. Never decides monitoring.            |
| `src/content/pip-view.ts`, `pip-view.css`, `configured-pip-view.ts` | Generic idle/alert/ended DOM and local time rendering; `configured-pip-view.ts` adds opener-owned callbacks for Go to Question and Answered. Stylesheet is injected into the dynamic PiP document. |
| `src/shared/new-question.ts`          | The one accepted-new-question fan-out to sound and the optional PiP window.                                                                                              |
| `src/shared/session-start.ts`         | The one accepted-class-start fan-out to sound and the optional PiP window.                                                                                                |
| `src/shared/messages.ts`              | Validated `NAVIGATION_CHANGED`, `NEW_QUESTION_DETECTED`, `SESSION_STARTED_DETECTED`, `PREVIEW_SOUND`, `STOP_ALERT_SOUND`, `PLAY_SOUND`, `STOP_SOUND`, and `OPEN_SETTINGS` contracts. |
| `src/shared/sounds.ts`                | Central sound registry; the only source of sound file paths and ids, plus the 5-second repeat interval.                                                                 |
| `src/shared/sound-preference.ts`      | Local `soundEnabled`/`selectedSoundId`/`soundVolume`/`repeatAlert` schema and lenient fallback.                                                                         |
| `src/shared/auto-join-preference.ts`  | Local `autoJoinClass` boolean, off by default, with live storage updates for the content script.                                                                        |
| `src/shared/random-answer-preference.ts` | Local `randomAnswer` boolean, off by default, with live storage updates for the content script.                                                                      |
| `src/shared/sound-request.ts`         | Content/tester → worker sound request and alert-stop request; sends no path or user data.                                                                               |
| `src/shared/settings-request.ts`      | Content → worker `OPEN_SETTINGS` request.                                                                                                                               |
| `src/shared/logging.ts`               | Privacy-safe content/worker/pip/offscreen diagnostics.                                                                                                                  |
| `src/background/service-worker.ts`    | Filtered navigation forwarding plus sound delivery through the offscreen document. Owns enabled/volume/repeat decisions, forwards alert stops, and stops repeats when sound or repeat is turned off; no session state. |
| `src/offscreen/offscreen.ts`          | Plays a validated registered sound id through `chrome.runtime.getURL` at the validated volume; repeats it every 5 seconds until `STOP_SOUND`.                           |
| `src/popup/popup.ts`                  | Sound preferences (including volume and repeat), auto join, random answer, sound preview, and the development-tester link.                         |
| `src/dev-testing/dev-testing.ts`      | Development-only PiP state simulator and local event log; reuses the production PiP controller/view and sound request.                                                  |

## Runtime flow

```text
iClicker page (supported class route)
        │  hashchange
        ▼
Content script (src/content/)
  detector.ts  →  monitor.ts  (page-owned previous-route baseline,
                               monitoring lifecycle, single acceptance point)
        ▲                                  │ accepted new question (isNewPoll)
        │ NAVIGATION_CHANGED (route hash)   ▼
Service worker ◄── filtered          new-question.ts fan-out
  webNavigation events              ├──► sound-request.ts ──► Service worker ──► Offscreen player
  (history + fragment)              └──► pip-controller.ts / pip-view.ts ──► optional PiP window

Content script (any live student page)
  join-prompt MutationObserver → session-detector.ts → session-start.ts
        ├──► sound-request.ts ──► Service worker ──► Offscreen player
        └──► pip-controller.ts / pip-view.ts ──► optional PiP window (Class started!)

Content script (accepted new question, random answer on)
  temporary answer-button MutationObserver → question-answer.ts → one random choice .click()

Content script ── OPEN_SETTINGS ──► Service worker ──► chrome.action.openPopup (toolbar popup)
Toolbar popup  ── PREVIEW_SOUND ──► Service worker ──► Offscreen player
Toolbar popup, worker, and PiP views share chrome.storage.local preferences.
```

The worker has no monitoring state: it only forwards route changes and delivers sound. The popup and PiP window read and write the same local preferences.

## State and responsibilities

- **Previous route and monitoring state** live in the content page (`src/content/monitor.ts`) and survive worker suspension. Leaving the class, an unsupported route, or `pagehide` ends monitoring for that page; a supported class route resumes it after a refresh.
- **Class-start join-box baseline** is a boolean in the content page. It starts from the prompt's visibility when the page is ready and after a BFCache `pageshow`, updates only on observed visibility changes, and is independent of route state and monitoring.
- **PiP presentation state** is per page in `src/content/pip-controller.ts`: `CLOSED → OPEN_IDLE → SESSION_ACTIVE | QUESTION_ACTIVE → QUESTION_ANSWERED → QUESTION_ENDED`, with any close returning to `CLOSED`. Class-start and ended screens return to idle after the shared two-minute timeout. It is independent of monitoring.
- **Preferences** live in `chrome.storage.local`: the booleans `pulseAlerts`, `soundEnabled`, `repeatAlert`, `autoJoinClass`, and `randomAnswer`, and the registered `selectedSoundId` and whole-percent `soundVolume`. They are not synced and contain no session or student data.
- **Worker state** is limited to an in-flight offscreen-creation promise. No registry or session data is kept.

## Event flow and lifecycle

1. At `document_start` the content script reads a route baseline. Initial active routes never alert. Monitoring is active whenever the current route is a supported class and the page is not suspended; the panel mounts after the body exists (DOMContentLoaded if needed), only on supported class routes.
2. The worker synchronously registers history/fragment listeners with a student-host filter. Before logging or forwarding it checks top frame, tab target, and exact HTTPS student origin. It forwards a supported hash or an empty unsupported marker to the originating document when available. No full URLs, arbitrary route content, or history are retained.
3. The content receiver validates the contract and worker sender. It shares one evaluation function with `hashchange` event URLs. Previous state advances before rendering, preserving consecutive duplicate suppression in either source order.
4. The panel button opens or closes only the optional window. `open()` calls `requestWindow` before its first await; only this user action opens PiP, and an in-flight guard suppresses repeated clicks. Successful initialization begins idle; events before completion are not replayed. Closing the window (title bar, pagehide, class change, or unsupported route) never stops monitoring.
5. The single acceptance point is a same-class `WAITING`/`QUESTION_CLOSED` → `QUESTION_ACTIVE` transition (`isNewPoll`). `createNewQuestionAlerts` fans it out exactly once: `requestNewQuestionSound()` asks the worker for the configured sound, and `controller.question(detectedAt)` updates the window only if it is open. Repeated active events, duplicate reports, waiting/closed transitions, and initial baselines never reach the acceptance point.
6. With the window open, the accepted question changes it to the alert with `Date.now()`; closed/results/waiting after an alerted or answered question changes the same window to Question Ended with the local end-detection time. Duplicate end reports retain the original time. The ended screen returns to idle after a fixed two-minute timer (`QUESTION_END_IDLE_MS`), cleared by a new question, an explicit idle, or a close. If the window was open at the end, `monitor.ts` then reads the owner-supplied answer-result element and passes it to `controller.result()` to show your answer and the correct answer on that ended screen (D021).
7. Leaving the class/session, changing class, an unsupported route, or opener `pagehide` closes the window and clears references. A generation token closes stale pending opens; a late old-window close cannot affect a newer window. BFCache restoration re-establishes the route baseline without reopening the window. Unsupported Document PiP or an opening failure shows a clear panel state while monitoring and sound continue; failure can be retried with another click.

8. On the same accepted new-question transition, if the popup's **Random answer** setting (`randomAnswer`, off by default) is on, `monitor.ts` tries once and then watches with a temporary event-driven `MutationObserver` for the owner-supplied choice buttons (`#multiple-choice-a` to `#multiple-choice-e`). It clicks one available, visible, enabled choice at random once, then stops. It fails closed when the markup is absent, any choice is already selected, or no usable choice exists. The watcher stops on click, when the setting turns off, on the next question, when the question ends, when the class is left or an unsupported route appears, and on `pagehide`. It never clicks an already-active baseline question. It works with the notification window closed and reads no question or choice text; logs carry only the boolean click decision (D022).
9. Class-start watch is separate from route monitoring. On any live iClicker page (including the unsupported course overview route), the content script checks the owner-supplied Join prompt when the page is ready and observes document mutations limited to child lists and the `class`, `aria-hidden`, `style`, and `hidden` attributes. Only a hidden-to-visible transition accepts a class start. It runs the single `createSessionStartAlerts` fan-out: `requestSessionStartSound()` asks the worker for the configured sound and `controller.session(detectedAt)` updates the window only if it is open. The window shows **Class started!** with local detection time and no question actions, then returns to idle after two minutes. Repeated visible checks, a prompt already visible at baseline, route changes, and the window being closed never alert. `pagehide` disconnects the observer; `pageshow` re-baselines it.
10. On the course overview (`#/course/<id>/overview`), the same on-page panel shows a short watching widget while the Join prompt is hidden: **No active session. iNoti is watching and will alert you.** It has no notification-window button. It hides while the Join prompt is visible and returns when the prompt hides. Other unsupported routes keep the panel hidden, and question-route monitoring is unchanged.

## Sound alerts

Sound is enabled by default (`soundEnabled`) and is requested after the same acceptance decision that feeds the window, so there is no separate sound dedupe. The content script or tester sends a generic `NEW_QUESTION_DETECTED` message; the worker reads the local preference, resolves the registered `selectedSoundId` (falling back to `DEFAULT_SOUND_ID`), and ensures the offscreen audio document exists. Only then does it send `PLAY_SOUND` with a registered id. The offscreen document resolves the file with `chrome.runtime.getURL`, stops any previous chime, and creates a fresh audio element per alert. No path, question text, route, class id, or student data crosses a message boundary, and no external audio is loaded.

Disabling sound skips offscreen creation entirely while monitoring and the visual window keep working. The popup and development tester share eleven sounds from the registry, including Default, Bubble, Locked, Motion detected, Chime, Aura, Prism, Dewdrop, Halo, Silver, and Skip. Malformed or unknown stored values fall back to `DEFAULT_SOUND_ID`, so storage can never become an audio URL. The popup's **Play** button sends a `PREVIEW_SOUND` request that plays the selected sound through the same offscreen path even when `soundEnabled` is off, because it is an explicit user preview. Adding another sound only needs the file under `assets/sounds/` plus one registry entry in `src/shared/sounds.ts` — playback, worker, and message code do not change.

## Alert appearance preference

`src/shared/alert-preference.ts` owns the Chrome storage boundary for the boolean `pulseAlerts` preference (default true). `configured-pip-view.ts` subscribes the notification window to changes and detaches on `pagehide`. The PiP button updates its pressed state and background together, then saves the preference. A failed write restores the previous state. In the tester, both pulse buttons and the checkbox share a session-only override. A live storage change wins over a pending initial read; disposal ignores late reads. Views remain solid until the preference loads, and on read failure. The localhost tester has no extension storage and uses the enabled default.

Active questions and class-start alerts receive the pink alert surface. On a 1.75-second CSS cycle a lavender pulse expands from the center across the entire overlay and fades. The pulse is clipped to the window so its overflow never adds scrollbars or changes the PiP footprint. Disabling the preference or enabling system reduced motion leaves a solid soft pink alert. The pulse uses no JavaScript animation timers, detection changes, or worker state.

## Go to Question and Answered

The active alert shows **Go to Question** and **Answered** outside the status live region. `configured-pip-view.ts` supplies opener-owned callbacks that run synchronously from the button click.

- **Go to Question** calls `window.focus()` on the opener (Chrome 123+), without closing PiP, navigating, resetting the timer, or changing monitoring state. Idle and ended screens hide it. No worker message, tab registry, or extra permission is needed.
- **Answered** stops any repeated alert sound and moves the controller from `QUESTION_ACTIVE` to `QUESTION_ANSWERED` without stopping monitoring, closing PiP, or navigating. The pulse stops, the action buttons hide, and the window shows **Question still ongoing** with the elapsed timer continuing; when the question ends it moves to the normal ended screen and can show results. The callback ignores stale clicks once no question is active or PiP is closed.

## Question results

After a displayed question ends (route to `WAITING` or `QUESTION_CLOSED`) while the notification window is open, `monitor.ts` reads the owner-supplied iClicker result element `.answers-container` through `readQuestionResult()` in `src/content/answer-results.ts`: the `.answer` row without `instructor-answer` gives **Your Answer**, `.answer.instructor-answer` gives the optional **Correct Answer**, and `.answer-correct-label` / `.answer-incorrect-label` give the outcome. The reader fails closed when the container or your answer is absent, trims and bounds answer text to 32 characters, and uses the most recent container if an older one remains. iClicker can render results after the route change, so the content script reads once synchronously and then waits with a temporary `MutationObserver` restricted to `childList`, `subtree`, and `characterData`. The observer stops when the result appears, the next question arrives, the window leaves the ended screen, or the page hides; there is no polling. The view shows the outcome label, your answer, the correct answer when present, and "No correct answer shown." for the no-answer-key variant. Answer text stays in the PiP document only: it is not stored, logged, or sent in any message, and diagnostics log only the outcome category and whether a correct answer was present.

## PiP window and build

Static surface styles use `rem` lengths, converted at a default 16px root size, and retain relative viewport/percentage units. The on-page shadow control follows the iClicker document root font size; standalone extension and PiP documents follow their own root. The PiP footprint is defined in `src/shared/pip-dimensions.ts` and converted using the opener root font size at each user-started open (18rem × 8rem, i.e. 288 × 128 CSS pixels at a 16px root). Chrome controls placement, chrome, and size clamping; there is no automatic resize, positioning, or fallback alert.

The overlay and tester use the same centered layout. The logo and concentric-circle toggle stay in opposite corners across waiting, class start, active, answered, and ended views. The active and answered views place the local detection time under the timer. Both class and question start times use local hours and minutes. Ended views replace it with the end time and show available results.

The shared view refreshes elapsed time once per second from `Date.now()` minus the detection timestamp, so delayed ticks catch up instead of drifting. Idle, question end, and PiP `pagehide` clear the interval; each new alert resets it. This is a display timer only, not detection polling.

`assets/inoti-logo.png` is the shared logo used for the popup, tester, and extension-page favicons. `assets/icon-128.png` is its transparent 128 × 128 variant used by the manifest for the extension icon. PiP and the monitoring control import an inline copy through `src/shared/brand-logo.ts`, avoiding web-accessible resources or new permissions. `src/shared/brand-colors.css` is the shared palette (pale lavender surfaces, purple buttons, soft pink active alerts) exposed as `--inoti-*` custom properties.

Five standalone Vite IIFE builds emit content, worker, toolbar-popup, dev-tester, and offscreen code. The content build clears `dist/` and copies the manifest, icon, shared palette, and the entire `assets/sounds/` directory; later builds preserve output and copy their local HTML/CSS. Production PiP DOM/CSS is bundled into `content.js`; the dev tester bundles the same PiP controller/view code for isolated testing.

```text
dist/
  manifest.json
  content.js
  background.js
  assets/inoti-logo.png
  assets/icon-128.png
  assets/sounds/{default,bubble,pop,bell,ring,tone,prism,dewdrop,halo,silver,skip}.wav
  shared/brand-colors.css
  popup/{popup.html,popup.css,popup.js}
  dev-testing/{index.html,dev-testing.css,dev-testing.js}
  offscreen/{offscreen.html,offscreen.js}
```

## Diagnostics and limits

`DEBUG` in `src/shared/logging.ts` enables `[iNoti][content]`, `[iNoti][worker]`, `[iNoti][pip]`, and `[iNoti][offscreen]` logs. The development tester additionally emits `[iNoti][dev]` events and shows a safe event summary on-page. Only event names, normalized states, boolean decisions, and safe error categories are logged — no raw routes, IDs, payloads, arbitrary exceptions, or page content. Class-start logs report only baseline/visibility booleans and the normalized acceptance event.

The worker remains disposable. Failed navigation delivery is not replayed; no polling, history patching, or network interception is used. DOM observation is limited to the owner-authorized join prompt (D019), the optional random-answer choice buttons while one accepted question waits for them (D022), and, briefly after a displayed question ends, the owner-authorized answer-result element (D021). The offscreen audio document is created on demand and never assumed to persist. Always-on-top is an API property, not evidence of tested background detection or UI compatibility. See [testing](TESTING.md) and [privacy](PRIVACY.md).

The 16rem by 12rem monitoring panel contains branding, a state-specific explanation, and an **Open on-screen overlay** button with a Picture-in-Picture icon. It starts vertically centered and inset 3rem from the right viewport edge. The brand row stays pinned at the top, the button is anchored to the bottom, and the explanation centers in the remaining space. The button only opens the optional window: while the window is open the button is removed (`hidden`), so the window's title bar is the only close control, and closing it leaves monitoring active. On viewports at or below 21.5rem wide, the right inset becomes 0.75rem.

## Panel settings shortcut

The monitoring brand row aligns the logo/name left and a rounded Settings gear button right (accessible name: Settings; no tooltip). An explicit click sends the payload-free `OPEN_SETTINGS` message to the worker, which validates the extension id, top-frame student origin (or extension tester), and sender window before calling `chrome.action.openPopup` for that window. It first queries live `POPUP` contexts for this popup URL and window; if one still exists (including while the page click is dismissing it), the request is acknowledged without trying to open it again. No cached popup lifecycle state is kept, and the reply reports only success/failure. Chrome 127+ supports this for unpacked extensions; older versions and rejected calls leave an inline message directing the user to the toolbar icon.
