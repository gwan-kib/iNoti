# Testing iNoti

These checks target the code on `main`. Compare downloads against the [version history](../CHANGELOG.md). A local build, the GitHub ZIP and the store listing can differ even when two display the same version number.

## Automated checks

Run `npm ci` in a fresh checkout, then `npm run check`. The [developer guide](../CONTRIBUTING.md) covers Node and npm versions, individual commands and extension loading.

| Area | What the automated tests cover |
| --- | --- |
| Routes and lifecycle | Exact hashes, UUID normalization, same-class transitions, duplicate signals, initial load, class changes, page hide and restore |
| Class starts | Join prompt visibility, hidden-to-visible transitions, baseline suppression, optional Join clicks and disabled controls |
| Optional answers and results | Choice availability, selection guards, delayed rendering, observer cleanup, result variants and missing markup |
| Worker and messages | Origin and frame filtering, rejected senders and payloads, delivery failures, popup opening, offscreen creation and stop requests |
| Sound and preferences | Local WAV headers, unique IDs, fallback and migration, invalid settings, volume, repeat cancellation, preview and rejected playback |
| Overlay and panel | Pending opens, closure, state transitions, timer cleanup, result rendering, pulse, dimensions, icons, drag and tester wiring |

Tests use synthetic examples. Keep them free of real routes, student identifiers and submitted work. For the exact observed markup and known limits, see [detection strategy](DETECTION_STRATEGY.md).

## Build inspection

1. Confirm the five builds produce `content.js`, `background.js` and the popup, tester and offscreen pages with their scripts. Verify all manifest targets, icons, shared styles and page dependencies exist. Rebuild over an old output directory to catch stale assets.
2. Check Manifest V3, Chrome 123 minimum, the single student-site match and the three [documented permissions](PRIVACY.md#why-chrome-asks-for-permissions). The extension must contain no remote scripts, Vite client, native notification fallback or obsolete alert window.
3. Compare the names and bytes of `dist/assets/sounds/` with `assets/sounds/` and the [registry](../src/shared/sounds.ts). Expect exactly seven WAVs on `main`. No generation files or unused recordings belong in the build.
4. Open `chrome://extensions`, reload the extension, inspect the errors and service worker, and refresh any open student and tester tabs. Confirm only one iNoti copy is enabled.

## Preview and playback

Use the [tester guide](../dev-testing/README.md) for the exact URL. The popup shortcut is hidden by default. The Vite preview is useful for layout. The extension-owned tester can reach the real worker and audio player.

### Visual checks

- **Hot reload.** With `npm run dev`, edit a surface stylesheet and verify that only the intended surface changes. Check the embedded popup, panel, inline preview and an open PiP window.
- **Overlay.** Test the requested 18rem × 8rem footprint, browser-clamped sizes, resizing, increased fonts and keyboard navigation. Keep the logo and pulse control visible in opposite corners. Confirm the inline preview follows the real window size. Static styles use rem. Runtime window dimensions use CSS pixels.
- **Clock.** Start a question. Verify a local start time in hours and minutes and a timer beginning at 0:00. Check rollover at one minute and one hour, recovery after a delayed tick, and no repeated screen-reader announcements. **Answered** keeps the clock. Ending or closing clears it.
- **Appearance.** Check **Waiting for a question**, **Class started!**, **New question**, **Question still ongoing** and **Question ended**. Check the three result fixtures. Verify the pulse only animates for class starts and active questions. Test the concentric-circle toggle and reduced motion. Check persistence in a real student overlay because the tester can override pulse locally.
- **Panel.** Exercise all six simulated states. Check the initial right inset, narrow screens, viewport bounds and drag handle. Verify the picture-in-picture icon appears beside **Open on-screen overlay**. The launcher hides while open. An unsupported API disables it and an open failure allows retry.
- **Settings.** On Chrome 127+ check that the gear opens the toolbar popup in the correct window. Click it again during dismissal, then retry after closing with Escape. Check focus, keyboard access, the dismissible toolbar fallback on failure, and that dragging does not trigger settings.

### Sound and preferences

Start with a fresh profile or record the existing preferences and restore them after testing.

| Action | Expected result |
| --- | --- |
| Open popup and tester | Chime (Default), Aura, Prism, Dewdrop, Halo, Silver and Skip appear in order. Fresh settings use Chime at 100%, sound on and repeat off. |
| Select each sound, change volume, click **Play**, then reopen | Selection and percentage persist. Preview plays once even with **Sound alerts** off. Test 0%, an intermediate setting and 100%. |
| Click **Test sound** with sound off | The worker skips playback and creates no new audio document. Visual monitoring remains available. |
| Enable sound, disable repeat and test each recording | One local WAV plays. Compare loudness with Chime and Aura at a fixed volume. Check clean edges, both Skip taps and Dewdrop’s pitch lift. |
| Load retired IDs in a test profile | `default`, `bubble`, `pop`, `bell`, `start` and unknown IDs fall back to Chime. `success` resolves to Aura and `timer` to Chime. |
| Enable repeat, then trigger a new question | Playback repeats about every five seconds. A new alert replaces the old loop. Verify **Answered**, end, exit, mute and disabling repeat separately. A class start plays once. |

## Live class checks

Use an authorized test class. Keep both automation options off except for their dedicated checks. Record the commit or package, OS, Chrome version, date, initial state, expected and actual behavior. Mark skipped cases explicitly.

| Scenario | Expected behavior or measurement |
| --- | --- |
| Open course overview before class | The waiting widget appears without an overlay launcher while Join is hidden. The widget disappears when the prompt appears. |
| Show Join after the baseline | One class-start alert. A visible prompt at baseline stays silent. Repeated mutations while visible stay silent. Hide and show again to test a second start. |
| Toggle **Auto join class** | Off means no action. On attempts one click for a new visible prompt with an enabled button. Check whether the site actually joins. |
| Enter a waiting class, then start a poll | One sound with the overlay closed. Repeat with an open overlay and check both outputs. No poll should open a new window. |
| Deliver the same transition through both navigation sources | One accepted question. A steady active route does not trigger another event. Test rapid, distinct transitions separately. |
| Load or refresh on an active poll | No retroactive sound, answer click or active overlay. Opening the overlay starts idle. |
| Click **Go to Question** from another app | The original tab gains focus and PiP stays open. No navigation, timer reset or answer click. |
| Click **Answered** | Pulse and audio stop. The timer continues with the original timestamp. No answer is submitted by this button. |
| End the displayed question or return to waiting | Audio stops. The open overlay shows the end time, then returns to waiting after about two minutes. A new poll cancels that timeout. |
| Reveal results immediately or after a delay | Check correct, incorrect, no key and missing markup. No invented answer or stale result. Closing the overlay or starting another question ends the watch. |
| Enable **Random answer** in a test class | At most one eligible choice is clicked for a new poll, including late-rendered choices. Check selected, disabled, hidden and stale buttons. Turning it off cancels pending work. Verify site acceptance separately. |
| Close PiP from its title bar and reopen | Sound monitoring continues. No replay on reopen. A pending open that finishes after leaving the class is closed. |
| Change class, visit an unsupported route or leave the page | The previous alert stops and PiP closes. A restored page takes fresh baselines. Quiz routes do not trigger poll alerts. |
| Suspend and restart the worker | The tab keeps its baseline. The next valid alert can recreate the audio document. Check failures before a content receiver is ready. |
| Background the tab, switch apps, then minimize Chrome | Test each condition separately. Record missed, late or duplicate sounds and overlay visibility. |
| Freeze, discard, reconnect or use Memory Saver | Record missed transitions and recovery. No replay is guaranteed while the document cannot run. |
| Open a second class tab for a diagnostic check | Record duplicate alerts or one tab interrupting audio. Only single-tab use is supported. |

## Diagnosis

Filter the student page, worker, tester and offscreen consoles by `[iNoti]`. The debug switch is in `src/shared/logging.ts`. Use sanitized local notes in `dev-testing/logs/`.

- **No panel.** Check the extension version and site access, refresh the student page and look for `loaded` and `baseline state`. A first state of `UNSUPPORTED` can precede the application loading.
- **No new question.** Compare worker history/fragment events with `navigation update received` and `new question accepted` in the tab. Verify the previous route and class match the transition rules without copying raw URLs.
- **No sound.** Check mute, output device, volume, the worker’s preference read and the offscreen player. A logged request alone cannot establish audible output.
- **No overlay.** Open it from the panel on a class page before the next poll. Check feature availability, user activation and opener lifetime.

## Verification record

On December 30, 2026, revision `e7ac5fd` passed lint, type-checking, 303 tests across 20 files and all five builds. Both local builds contained seven matching WAVs. The Chrome tester listed all seven, retained a saved Prism choice and showed **Chime (Default)**. The earlier five-sound addition was exercised through the popup and tester. These checks do not establish live class behavior.

Earlier build-specific records are preserved in the [previous testing notes](https://github.com/gwan-kib/iNoti/blob/e7ac5fd51ef689e79127e717c275d718c27613c7/docs/TESTING.md). Live class, minimized playback, reconnect and cross-platform cases remain open until a dated result is recorded.

## Release checklist

- [ ] Run the checks on the candidate commit and inspect CI.
- [ ] Verify the exact distribution archive in a clean Chrome profile. Extract it and select the directory containing `manifest.json`.
- [ ] Run the relevant live checks. Document failures, missing coverage and platform limits.
- [ ] Review permissions, bundled assets, debug settings, popup tester visibility, privacy disclosures and release notes.
- [ ] Verify the public listing and ZIP link independently. Match the student instructions to what each download actually contains.
