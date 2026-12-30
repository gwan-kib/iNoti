# iNoti Privacy Policy

**Updated December 30, 2026**

iNoti checks the iClicker Student page you have open so it can alert you to new questions. It saves your settings on your device. The extension does not send your browsing history, class activity or answers to the developer.

## Which features apply to you?

The [Chrome Web Store version](https://chromewebstore.google.com/detail/inoti/knggcddpmnhfnlljnkfaabepamoedogg) provides question alerts. The [GitHub release](https://github.com/gwan-kib/iNoti/releases/latest) also watches for the class-start Join prompt and can display results. Auto join and random answers are both off by default. See the [version history](../CHANGELOG.md) for availability.

## What iNoti accesses

| Feature | Information used and why |
| --- | --- |
| Question alerts | iNoti checks navigation on `https://student.iclicker.com/*`. The part of the address after `#` can contain class and question identifiers. iNoti uses the current and previous page states to recognize a new poll. |
| Class-start alerts | On supported builds, iNoti checks whether the Join prompt and button are present and visible. It does not read the prompt text. |
| Floating window | iNoti uses local detection times for the clock and elapsed timer. In builds with results, it reads the displayed answer, correct answer if shown, and result label from iClicker after a displayed question ends with the overlay open. |
| Optional actions | **Auto join class** checks whether Join is available. **Random answer** checks which multiple-choice buttons are available and whether one is already selected. Neither feature reads the question or choice text. |

**Auto join class** and **Random answer** are off by default where available. If enabled, they can click Join or a randomly selected answer on your behalf. iClicker may record those interactions as class participation or an answer under its own policies. **Answered** in the overlay only acknowledges an alert.

## What stays on your device

- **Preferences.** Depending on your version, Chrome’s local extension storage holds the sound choice, sound switch, volume, repeat setting, pulse setting, auto-join setting and random-answer setting. iNoti does not sync them. They remain until you change or clear them or remove the extension.
- **Current activity.** The page keeps temporary monitoring state in memory. iNoti does not maintain a browsing history, session archive or answer history. It displays result text only in the current overlay and does not save it or send it through extension messages.
- **Diagnostics.** Local console messages can contain event names, state changes, sound IDs, settings, timing information, success or failure categories, and whether an answer click occurred. Builds with results may log the outcome category and whether a correct answer was available. Logs exclude raw addresses, class identifiers, question and answer text, and the selected option.

iNoti does not collect names, student numbers, login credentials, grades, personal communications, payment information, health data, precise location, browsing activity outside iClicker or advertising identifiers. It does not track general keyboard or mouse activity. It has no analytics, advertising, tracking service or developer-operated database.

## Why Chrome asks for permissions

| Access | Purpose |
| --- | --- |
| iClicker Student site access | Run the page monitor and show controls on `student.iclicker.com`. |
| `webNavigation` | Detect changes within the student page even when it updates without a full reload. iNoti filters these events to the student site and does not query Chrome’s history database. |
| `storage` | Keep preferences locally. |
| `offscreen` | Play bundled audio even when the toolbar popup and floating window are closed. The player receives only playback controls. |

## Network requests and sharing

The extension bundles its JavaScript and audio files. It does not download or run remote JavaScript or WebAssembly. Interface icons use Google Fonts at `fonts.googleapis.com` and `fonts.gstatic.com`. These requests can expose ordinary network information such as your IP address to Google. The stylesheet requests use a no-referrer policy. iNoti does not include iClicker content, identifiers or answers in font requests. See [Google’s privacy policy](https://policies.google.com/privacy).

iNoti does not sell user data or transfer it for advertising, profiling, lending or unrelated purposes. Its use of information received from Chrome and Google APIs is limited to the features described here, in accordance with the [Chrome Web Store Limited Use requirements](https://developer.chrome.com/docs/webstore/program-policies/limited-use/).

## Updates and contact

We update this page when features, permissions or data practices change. For privacy questions, [open a GitHub issue](https://github.com/gwan-kib/iNoti/issues). Issues are public. Please leave out student names, class codes, answers and screenshots containing personal information.
