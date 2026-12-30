# How iNoti works

This guide describes `main`. See [download versions](../CHANGELOG.md) for differences in the store and GitHub ZIP.

The iClicker tab decides when an event happens. The service worker handles Chrome APIs and audio requests. A student can close the floating overlay and keep receiving sounds because the tab continues monitoring.

## From a page change to an alert

```mermaid
flowchart TD
  A["Page hash changes"] --> C["Evaluate the route in the student tab"]
  B["Worker forwards a navigation change"] --> C
  C --> D{"New poll in the same class?"}
  D -->|Yes| E["Accept the question once"]
  D -->|No| F["Update the baseline or end the alert"]
  G["Join prompt becomes visible"] --> H["Accept a class start"]
  E --> I["Worker checks sound settings"]
  H --> I
  E --> J["Update an open overlay"]
  H --> J
  I -->|Enabled| K["Offscreen player plays a bundled WAV"]
```

The two acceptance functions live in `src/shared/new-question.ts` and `src/shared/session-start.ts`. Each sends one event to the worker and passes a local detection timestamp to the overlay controller. Neither opens a window. Automatic joining and answer clicks are separate opt-in actions.

## Ownership and lifetime

| Component | Responsibility | Lifetime |
| --- | --- | --- |
| `src/content/detector.ts` | Parse supported hashes and decide whether a transition starts a poll | Pure functions |
| `src/content/monitor.ts` | Hold the previous route, prompt visibility and temporary watchers | One live student document |
| `src/content/monitoring-control.ts` | Show the page panel and handle dragging, settings and overlay launch | Current tab |
| `src/content/pip-controller.ts`, `pip-view.ts`, `configured-pip-view.ts` | Open the window, manage transitions, render timers and results, follow pulse changes | Current opener and overlay |
| `src/background/service-worker.ts` | Forward navigation, open settings, read preferences and coordinate audio | Disposable worker |
| `src/offscreen/offscreen.ts` | Own the current audio element and repeat timer | Recreated on demand |
| `src/popup/popup.ts` | Bind controls, save preferences and request previews | Each popup opening |
| `src/dev-testing/dev-testing.ts` | Simulate panel and overlay states using the shared components | [Tester page](../dev-testing/README.md) |

At `document_start`, the page takes a baseline. Only a same-class transition from `WAITING` or `QUESTION_CLOSED` to `QUESTION_ACTIVE` starts a new poll alert. The class-start watcher takes a separate baseline when the document is ready. See [detection rules and markup](DETECTION_STRATEGY.md).

A class change or unsupported route closes the previous overlay and stops audio. On `pagehide`, the page also suspends monitoring and disconnects observers. A back/forward cache restore establishes fresh baselines without reopening the overlay. Restarting the worker leaves the live page baseline intact. There is no replay queue, cross-tab coordinator or persistent session history.

## Internal messages

`src/shared/messages.ts` validates message shapes. Sound requests contain only their type. The worker checks the extension sender and resolves settings locally.

| Message | Direction | Effect |
| --- | --- | --- |
| `NAVIGATION_CHANGED` | Worker → originating page | Forward a supported class hash or an empty marker for unsupported navigation. The page also handles native `hashchange`. |
| `NEW_QUESTION_DETECTED` | Page or tester → worker | Play the selected alert if enabled. Repetition is allowed. |
| `SESSION_STARTED_DETECTED` | Page or tester → worker | Play once if enabled. |
| `PREVIEW_SOUND` | Popup → worker | Play once at the chosen volume even when automatic alerts are off. |
| `STOP_ALERT_SOUND` | Page or tester → worker | Stop playback if the audio document exists. |
| `PLAY_SOUND` / `STOP_SOUND` | Worker → offscreen document | Address the offscreen player. Playback includes a registered ID, volume from 0 to 1 and a repeat flag. |
| `OPEN_SETTINGS` | Panel → worker | Request the toolbar popup in the sender’s Chrome window. |

The worker registers listeners synchronously. It filters history and fragment updates to top-frame HTTPS navigation on `student.iclicker.com`, targeting the originating document when possible. A missed delivery is logged without replay. Only the navigation path needs a transient hash. Audio and settings messages carry no class identifiers, page content, results or file paths.

## Local preferences

The extension reads and writes `chrome.storage.local`. Preferences survive closing Chrome. Monitoring state, answer text, panel position and elapsed times stay out of storage.

| Key | Default | Control and behavior |
| --- | --- | --- |
| `soundEnabled` | `true` | **Sound alerts** gates automatic sounds. |
| `selectedSoundId` | `ring` | **Chime (Default)** in the popup and tester. |
| `soundVolume` | `100` | **Volume** is a whole percentage from 0 to 100. |
| `repeatAlert` | `false` | **Repeat until answered** replays a question alert every five seconds. |
| `pulseAlerts` | `true` | **Pulse background** in the overlay. Reduced motion suppresses the animation. |
| `autoJoinClass` | `false` | **Auto join class** tries Join once per accepted prompt. |
| `randomAnswer` | `false` | **Random answer** tries a single visible, enabled choice for a newly accepted poll. |

### Sound playback

The popup and tester populate their menus from [the registry](../src/shared/sounds.ts). Chime uses `ring.wav` and Aura uses `tone.wav`. Prism, Dewdrop, Halo, Silver and Skip use their lowercase names. Stored `success` maps to Aura and `timer` to Chime. Retired IDs (`default`, `bubble`, `pop`, `bell`, `start`) and invalid values fall back to Chime. The player rejects unregistered playback IDs. A failed storage read suppresses sound.

Before playback the worker checks live contexts. Concurrent creation requests share a promise for the offscreen document with reason `AUDIO_PLAYBACK`. The player resolves the selected asset with `chrome.runtime.getURL`. A new request replaces previous playback and its timer. **Answered**, question end, class exit, page hide, or switching off sound or repeat stops the alert. Closing only the overlay leaves monitoring and repetition active.

### Overlay and panel

On a class page, **Open on-screen overlay** calls Document Picture-in-Picture during the click. The controller guards pending requests and closes a late window if the opener has moved on. The button is hidden while open. Use the window’s title bar to close it. Reopening starts idle, including during an existing question.

| State | Display and transitions |
| --- | --- |
| `CLOSED` | No window. A successful user click enters `OPEN_IDLE`. |
| `OPEN_IDLE` | **Waiting for a question**. |
| `SESSION_ACTIVE` | **Class started!** can replace idle or ended. A new question takes priority. |
| `QUESTION_ACTIVE` | **New question** shows the elapsed time and local start time. **Go to Question** focuses the opener. |
| `QUESTION_ANSWERED` | **Question still ongoing** keeps the original clock. **Answered** only acknowledges the alert. |
| `QUESTION_ENDED` | **Question ended** shows local end time and any available result for the displayed poll. |

The class-start and ended screens return to idle after two minutes unless replaced or closed. The active timer recomputes elapsed seconds from the original timestamp, using M:SS and then H:MM:SS. Start times use local hours and minutes. The pulse runs on a 1.75-second cycle during active question and class-start alerts.

The closed shadow root isolates the draggable 16rem × 12rem panel. Its initial position is vertically centered, 3rem from the right edge on a wide viewport. The course overview shows a waiting message while the Join prompt is hidden. The Settings gear requests `chrome.action.openPopup` on supported Chrome versions. The worker checks the sender, frame, origin and window, and avoids reopening a popup during dismissal. The toolbar icon remains the fallback.

## Build and diagnostics

The [build configuration](../vite.config.ts) emits five standalone JavaScript bundles. The content build clears `dist/` and copies the manifest, logos, palette and all sound assets. Subsequent builds preserve those files and add the worker, popup, tester and offscreen player. The panel and PiP styles are imported from CSS into their isolated documents. Chrome receives numeric CSS pixels for the requested 18rem × 8rem window, calculated from the opener’s root font size. Chrome can clamp the result.

`DEBUG` in `src/shared/logging.ts` enables scoped diagnostics. Log normalized events and failure categories, never page URLs, answers or raw errors. See [testing](TESTING.md), [privacy](PRIVACY.md) and [architecture decisions](DECISIONS.md).
