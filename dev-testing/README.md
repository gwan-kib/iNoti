# iNoti development tester

Use the tester to preview the overlay and panel without joining a class. For a student installation, follow the [README](../README.md).

## Open the tester

| Goal | How to open it |
| --- | --- |
| Review layout while editing | Run `npm run dev` and open [the local preview](http://127.0.0.1:5173/src/dev-testing/index.html). This version also shows the popup. It has no extension storage or worker. |
| Check saved settings or hear alerts | [Build and load the extension](../CONTRIBUTING.md#choose-a-test-environment). In `chrome://extensions`, copy the unpacked iNoti ID. Replace `EXTENSION_ID` in `chrome-extension://EXTENSION_ID/dev-testing/index.html` and open it in the same profile. |

The **Dev testing** popup button is hidden by default on `main`. Set `DEV_TESTING_ENABLED` in `src/shared/dev-settings.ts` to `true` and rebuild if you want that shortcut during development. The flag controls the button only.

## Try the controls

1. Click **Open PiP**. **New Question** starts the timer. **Answered** keeps it running and stops repeated audio. **Go to Question** focuses the opener. The tester itself is the opener in this exercise.
2. Use **End Question** or a sample result button to check the ended screen. Start a new question before each result case. Test **Idle**, **Class Started** and **Close PiP** separately.
3. In **Monitoring panel**, try **Watching**, **Monitoring**, **Opening**, **Unsupported** and **Failed**. **Not monitoring** shows the inactive example. These controls simulate the panel without changing iClicker.
4. In the extension tester, note the current settings. Turn sound on, turn repeat off and choose a sound. Click **Test sound**. The tester sends a new-question request, so it respects mute and repeat. The popup’s **Play** previews once even when alerts are muted.
5. Restore the original settings. The extension tester shares them with the real popup and worker. **Clear log** clears only the on-page log.

The tester cannot verify live poll detection, joining, choice submission, background delivery or reconnects. See the [manual matrix](../docs/TESTING.md#live-class-checks). Use sanitized notes in `logs/`, which Git ignores except for `.gitkeep`. Keep student information, answers, live URLs and tokens out of captures.
