<p align="center">
  <img src="assets/inoti-logo.png" alt="iNoti logo" width="120" />
</p>

<h1 align="center">iNoti</h1>

iNoti is a Chrome extension that tells you the moment a new iClicker question opens or your instructor starts class, so you don't miss it while you're looking at another tab or window. It watches the iClicker page you already have open, plays a short sound when a new poll appears or the class-start Join prompt becomes visible, and can show an optional always-on-top notification window with the detected time, a live elapsed timer, and a shortcut back to your iClicker tab.

> **Install from the Chrome Web Store** — _link coming soon._
>
> Until the listing is live, you can build and load iNoti as an unpacked extension. See [Contributing](CONTRIBUTING.md) for the build commands.

## Why iNoti

iClicker questions open inside the class page, but you may be reading notes, a textbook, or another window when they appear. By the time you switch back, the poll may already be closed. iNoti runs quietly alongside the iClicker tab and alerts you as soon as a question starts.

## Features

- **Automatic monitoring.** While a supported iClicker class tab is open, iNoti starts monitoring by itself. There is no start button.
- **Class-start alert.** When your instructor starts class, iClicker shows a "Your instructor started class." Join prompt on the course page. iNoti watches for that prompt and plays the selected sound and, if the notification window is open, shows a **Class started!** alert.
- **Auto join class.** Turn on **Auto join class** in the popup and iNoti clicks the Join button once when the prompt appears. It is off by default.
- **Random answer.** Turn on **Random answer** in the popup and iNoti clicks one randomly chosen option once when a new question appears. While it is on, the notification window and the on-page panel show a warning with a **Stop** control; the PiP shows **Random answer on · Stop** in place of its status badge. It reads no question or choice text, never clicks an already answered question, and is off by default.
- **Sound alerts.** A short chime plays for each new question. Choose from six sounds, set the volume, preview the sound, and turn on **Repeat alert until answered** to replay the chime until you click **Answered**, the question ends, or you leave the class page. The popup describes the option as "Repeat alert until you click Answered or the question ends".
- **Optional notification window.** A small, always-on-top window shows when iNoti detected the question, an elapsed timer, and, during a question, **Go to Question** and **Answered** controls. **Answered** stops the alert sound and keeps the window on the question: it shows **Question still ongoing** with the elapsed timer until the question ends. It is optional: monitoring and sound keep working when it is closed.
- **Question-ended notice and results.** When a question closes, the window shows the local end time. If the notification window is open and iClicker shows results for that question, the window also shows your answer, the correct answer when one is shown, and **Correct** or **Incorrect**. The window returns to waiting about two minutes later.
- **Alert animation.** The alert gently pulses by default, with an option for a solid background. System reduced-motion settings are respected.

## Installation

iNoti requires desktop Chrome 123 or newer.

- **Chrome Web Store:** link coming soon.
- **Unpacked build:** build the extension and load its `dist/` folder from `chrome://extensions` with Developer mode enabled. Build steps are in [CONTRIBUTING.md](CONTRIBUTING.md).

## Using iNoti

1. Open `https://student.iclicker.com` and sign in. When your instructor starts class and the Join prompt appears, iNoti plays the selected sound and, if the notification window is open, shows **Class started!**. Join the class in iClicker as usual, or turn on **Auto join class** in the popup to click Join for you.
2. When the class moves to a new question, iNoti plays the selected sound. If the notification window is open, it also shows the alert.
3. To add the visual alert, click **Open notification window** in the on-page panel. Drag the panel by its top bar to move it anywhere in the tab. Close the window from its own title bar whenever you like; monitoring, the sound, and the panel continue.
4. Answer questions in iClicker as usual. If **Random answer** is on, the on-page panel and notification window show that it is active and let you stop it there; stopping turns the saved setting off. During an active alert, **Go to Question** focuses your iClicker tab without closing the window. **Answered** stops the alert sound and shows that the question is still ongoing; when the question ends, the window shows your answer and the correct answer when iClicker shows them.
5. Open the iNoti toolbar icon (or the Settings gear in the panel on Chrome 127+) to change your preferences.

## Settings

| Setting                    | Default | What it does                                                                                     |
| -------------------------- | ------- | ------------------------------------------------------------------------------------------------ |
| **Pulse iNoti background** | On      | Animates the alert background; turn it off for a solid background. Reduced motion also disables it. |
| **Play sound**             | On      | Plays a chime for each new question. Turning it off keeps monitoring and visual alerts working.  |
| **Volume**                 | 100%    | Sets the alert and preview sound volume. Range 0% to 100%.                                       |
| **Repeat alert until answered** | Off | Replays the sound every 5 seconds until you click **Answered** in the notification window, the question ends, or you leave the class page. Class starts play once. |
| **Sound**                  | Default | Picks the chime: Default, Bubble, Locked, Motion detected, Chime, or Aura.                       |
| **Auto join class**        | Off     | Clicks Join once when the class-start Join prompt becomes visible. You must still be signed in.  |
| **Random answer**          | Off     | Clicks one randomly chosen option once when a new iClicker question appears.                          |
| **Test sound**             | —       | Previews the selected sound.                                                                     |

Preferences are saved on this device and apply immediately.

## Permissions

iNoti requests only what it needs:

- **Site access** to `https://student.iclicker.com/*` and nothing else.
- **`webNavigation`** to observe iClicker's in-page route changes so new questions can be detected.
- **`storage`** to save your local preferences.
- **`offscreen`** to play the bundled notification sound.

It does not request `tabs`, `scripting`, `webRequest`, or broad host access. See [Privacy](docs/PRIVACY.md).

## Privacy

iNoti reads only iClicker URL/hash routes to recognize when a question starts, and checks only whether iClicker's class-start Join prompt element is visible. If you turn on **Auto join class**, it clicks that prompt's Join button once per class start. If you turn on **Random answer**, it clicks one randomly chosen multiple-choice button once per new question without reading the question or choice text. When a displayed question ends and the notification window is open, iNoti reads iClicker's question-result element locally to show your answer and the correct answer in that window; it does not store, log, or send that text. It never reads question text or answer choices, never stores your answers, grades, or unrelated browsing, and does not submit answers unless you turn on **Random answer**. Preferences stay local to your device and are not synced. The only external requests are the Google Fonts stylesheet and font used for interface icons; no iClicker data is sent. Full details are in [docs/PRIVACY.md](docs/PRIVACY.md).

## Known limitations

- Desktop Chrome 123 or newer, single iClicker tab.
- An already-active question present when the page loads is intentionally ignored as the baseline.
- Question detection is route-based: an iClicker poll URL has no per-question ID, so revisiting an old poll can alert again, and a new question without a route change cannot be detected.
- Class-start detection depends on iClicker's current Join prompt markup and visibility. If iClicker changes that markup, class-start alerts and auto join stop. A Join prompt already visible when the page is ready is treated as a baseline and does not alert; a refresh that renders the prompt after the page is ready can alert once. Class-start alerts work on any live iClicker page, including the course overview. On the course overview, the on-page widget reads **No active session. iNoti is watching and will alert you.** while the Join prompt is hidden, and hides while the prompt is visible.
- Opening the notification window during an already-active question does not replay the alert or sound.
- Reloading the iClicker page resumes monitoring once the page loads; leaving the class or closing the tab stops it.
- Memory Saver, frozen or discarded pages, reconnects, and sound while the iClicker tab is backgrounded or Chrome is minimized are not verified across every system.
- **Random answer** depends on iClicker's current multiple-choice button markup. It clicks only once for a question that starts after the page is ready, waits for the buttons if they render late, and skips a question that already has a selected choice. It does not click a question that was already active at page load or when you turn the setting on. Whether iClicker accepts the click as a submitted answer is not verified.
- Answer results depend on iClicker's current result markup and appear only when the notification window is open at the question end and iClicker shows a results element. If iClicker shows no correct answer, the window shows only your answer with "No correct answer shown." Result text is never stored or logged.
- Not implemented: saving the panel position across reloads, quiz alerts, cross-tab deduplication, notification history/stacking, and session recovery. Repeat alerts stop when the question ends; without the notification window open, there is no Answered button, so use **Play sound** or **Repeat alert** off to silence them sooner.

## Contributing

Contributions are welcome. [CONTRIBUTING.md](CONTRIBUTING.md) covers the development workflow, build and test commands, and loading the unpacked extension.

## License

iNoti is released under the [MIT License](LICENSE).

## Documentation

- [Contributing](CONTRIBUTING.md)
- [Architecture](docs/ARCHITECTURE.md)
- [Detection strategy](docs/DETECTION_STRATEGY.md)
- [Testing](docs/TESTING.md)
- [Privacy](docs/PRIVACY.md)
- [Architecture decisions](docs/DECISIONS.md)
