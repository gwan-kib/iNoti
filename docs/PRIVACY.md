# iNoti Privacy Policy

**Effective date:** December 27, 2026

iNoti is a Chrome extension that alerts users when a new answerable iClicker question becomes active or when their instructor starts class. This Privacy Policy explains what information iNoti accesses, how that information is used, what is stored, and what is shared.

## Summary

iNoti is designed to minimize data access.

- iNoti only runs on `https://student.iclicker.com/*`.
- iNoti processes supported iClicker URL/hash routes locally to determine whether a class is waiting, a question is active, or a question has ended.
- iNoti checks only whether iClicker's class-start Join prompt element is currently visible, so it can alert when the instructor starts class. It does not read that prompt's text or other page content.
- iNoti does not read question text, answer choices, grades, student identity, or unrelated browsing activity.
- When a displayed question ends while the notification window is open, iNoti reads iClicker's question-result element locally to show your answer and the correct answer in that window. That text is transient and is never stored, logged, or sent.
- iNoti does not submit answers by default. If the user turns on the optional **Auto join class** setting, iNoti clicks the Join button once when the class-start prompt becomes visible. If the user turns on the optional **Random answer** setting, iNoti clicks one randomly chosen available answer choice once for each newly detected question; it reads no question or choice text and does not record the chosen option.
- iNoti does not use analytics, advertising, tracking, or developer-operated data collection servers.
- User preferences are stored locally on the user's device.

## Information iNoti accesses

### iClicker navigation information

To detect new questions, iNoti processes navigation changes on `student.iclicker.com`, including supported URL/hash routes. These routes may temporarily contain iClicker class or question identifiers.

This information is used only to determine the current iClicker state and whether a new question should trigger an alert.

iNoti does not store a browsing history, query Chrome's history database, or monitor navigation on unrelated websites.

### Class-start prompt visibility

To alert when the instructor starts class, iNoti watches the iClicker student page for the appearance of the class-start Join prompt element (its container, inner container, and Join button). It checks only that element's presence and visibility attributes and styles; it does not read or store the prompt text, student answers, or other page content. This check runs locally, sends only a generic "class started" event to the extension's own sound player, and is not logged with page content or identifiers. If the user turns on **Auto join class**, iNoti also clicks that same Join button once for an accepted prompt appearance. It clicks no other element and reads no prompt text.

### Question result display

When a displayed question ends while the notification window is open, iNoti reads only iClicker's question-result element (`.answers-container`), including your answer, the correct answer when shown, and the Correct or Incorrect label. It uses this text only to display the answer comparison on the ended screen of the notification window. The element is checked only after a displayed question ends and only while the window shows that ended screen; a temporary observer stops as soon as the result appears, a new question arrives, the window leaves the ended screen, or the page is left. Result text is not stored, logged, or sent to any other extension component or external server.

### Random answer selection

When the user turns on **Random answer**, iNoti checks only the owner-supplied multiple-choice answer controls inside iClicker's `.question-answer-container` element after a newly detected question. It reads no question text or choice text, no status text, and no other page content. It tries once and then waits with a temporary event-driven observer for the choice buttons (`#multiple-choice-a` through `#multiple-choice-e`) to appear. It clicks one available, visible, enabled button chosen at random once, then stops the observer. It removes the observer without clicking when the question ends, the class page is left, the page hides, or the user turns the setting off. It does not click when the question was already active at page load or when any choice is already selected, disabled, or hidden. A **Stop** control in the notification window or on-page panel turns the saved `randomAnswer` setting off, which cancels any pending wait and prevents future clicks. Logs carry only the click decision as a boolean; the selected option is never logged, stored, or sent in a message.

### Extension preferences

iNoti stores the following preferences in `chrome.storage.local`:

- whether sound alerts are enabled;
- which bundled notification sound is selected;
- the sound volume (0-100%);
- whether **Repeat alert until answered** is enabled;
- whether the visual alert uses a pulsing background; and
- whether **Auto join class** is enabled; and
- whether **Random answer** is enabled.

These settings remain on the user's device and are not synced by iNoti to an external server.

### Local alert timing

When a question is detected or ends, iNoti may use the local detection time to display the alert state and elapsed time in its notification window. These values are used locally and are not transmitted to the developer.

## Information iNoti does not collect

iNoti does not collect or store:

- names, email addresses, student numbers, or other identity information;
- passwords or authentication credentials;
- question text or answer choices;
- stored answers or records of which option was clicked or submitted (outside the transient result display described above);
- grades or course results;
- personal communications;
- financial, health, or payment information;
- precise location information;
- keyboard input, mouse movement, scrolling activity, or general click activity;
- browsing activity outside the supported iClicker Student site; or
- analytics or advertising identifiers.

iNoti does not maintain user accounts or a developer-operated database.

## How information is used

The limited information processed by iNoti is used only to provide the extension's core functionality:

1. determine whether the user is on a supported iClicker class route;
2. detect a transition into a new answerable question;
3. detect when iClicker's class-start Join prompt becomes visible, and click its Join button when **Auto join class** is enabled;
4. click one randomly chosen available answer choice once for a newly detected question when **Random answer** is enabled;
5. play the user's selected notification sound at the saved volume, and repeat it while a question is unanswered when the user turns on **Repeat alert until answered**;
6. update the optional visual notification window, including showing your answer and the correct answer when a displayed question ends; and
7. remember the user's local extension preferences.

Information accessed for these purposes is not used for advertising, profiling, creditworthiness, lending, or any unrelated purpose.

## Browser permissions

iNoti requests only the permissions required for its functionality.

### Site access

iNoti's content script is limited to:

`https://student.iclicker.com/*`

This access allows iNoti to monitor supported iClicker class and question routes, check whether the class-start Join prompt is visible, read the question-result element after a displayed question ends while the notification window is open, click an answer choice when **Random answer** is enabled, and display its monitoring interface. iNoti does not request access to all websites.

### `webNavigation`

The `webNavigation` permission is used to detect iClicker's single-page application route and fragment changes when ordinary page events are not sufficient.

Navigation events are filtered to the top-level `https://student.iclicker.com` origin before they are processed. iNoti does not store navigation history.

### `storage`

The `storage` permission is used only to save local extension preferences such as sound selection, sound enabled/disabled state, volume, repeat-alert setting, the visual pulse setting, the auto-join setting, and the random-answer setting.

### `offscreen`

The `offscreen` permission is used only to create a Manifest V3 audio playback document for bundled notification sounds.

The offscreen document receives only the selected sound identifier, a volume value, and a repeat flag. It does not receive question text, answers, class content, or browsing history.

## Sound files

Notification sounds are bundled with the extension and loaded locally using Chrome extension URLs. iNoti does not download notification audio from an external service.

## Third-party resources

Some iNoti interface icons currently use Material Symbols Rounded loaded from Google Fonts through `fonts.googleapis.com` and `fonts.gstatic.com`.

As with normal requests to an external web service, these requests may expose standard network information such as the user's IP address to Google. The font request does not include iClicker question content, answers, class identifiers, or other iClicker data. iNoti also uses `referrerpolicy="no-referrer"` for these stylesheet requests.

Google's handling of requests to its services is governed by Google's own privacy policies.

Other than these font asset requests, iNoti does not send user or iClicker data to third-party services.

## Data sharing and sale

iNoti does not sell user data.

iNoti does not transfer user data to advertisers, data brokers, or other third parties for advertising, profiling, lending, or unrelated purposes.

iNoti does not use or transfer information for purposes unrelated to its single purpose of detecting new iClicker questions and alerting the user.

## Data retention

iNoti does not operate a server-side user database.

Extension preferences remain in Chrome's local extension storage until they are changed, cleared, or the extension is removed.

Supported iClicker route information is processed transiently while monitoring and is not retained as a browsing-history record by iNoti.

## Remote code

iNoti does not download or execute remote JavaScript or WebAssembly. Executable extension code is included in the extension package.

## Security and data minimization

iNoti is designed to minimize the information it accesses and stores. It restricts site access to the iClicker Student origin and avoids broad permissions such as access to all websites.

Logs are limited to normalized states, event names, boolean decisions, and safe failure categories. iNoti is designed not to log question content, answer text, route payloads, or unnecessary student information. Result logs carry only the outcome category and whether a correct answer was present. Random-answer logs carry only whether a choice was clicked.

## Chrome Web Store Limited Use

iNoti's use of information received from Chrome and Google APIs complies with the Chrome Web Store User Data Policy, including the Limited Use requirements.

## Changes to this policy

This Privacy Policy may be updated when iNoti's functionality, permissions, or data practices change. Material changes will be reflected in this document and, where appropriate, in the extension's release documentation.

The effective date at the top of this page identifies the current version of the policy.

## Contact

Questions or concerns about iNoti's privacy practices can be submitted through the project's GitHub repository:

https://github.com/gwan-kib/iNoti/issues
