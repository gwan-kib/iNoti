# Detection strategy

The following rules describe `main`. [Packaged versions](../CHANGELOG.md#available-downloads) have fewer features.

| Signal | When it is checked | Effect |
| --- | --- | --- |
| Same-class route enters a poll from waiting or closed | Navigation events in one student tab | One new-question event, even with the overlay closed |
| Join prompt changes from hidden to visible | After the page-ready visibility baseline | One class-start event and an optional Join attempt |
| Eligible multiple-choice buttons appear | Only for an accepted question with **Random answer** enabled | At most one click |
| iClicker renders an answer summary | While the overlay shows the end of a displayed question | Local result display only |

## Confirmed project evidence

The project owner supplied the following observations for the route detector. They replace the earlier investigation spike; they are not a claim that this checkout has passed an authenticated browser test.

Supported origin: `https://student.iclicker.com`.

| Hash route                                | Normalized state  |
| ----------------------------------------- | ----------------- |
| `#/class/<classId>`                       | `WAITING`         |
| `#/class/<classId>/poll`                  | `QUESTION_ACTIVE` |
| `#/class/<classId>/question/<questionId>` | `QUESTION_CLOSED` |
| Everything else, including quiz routes    | `UNSUPPORTED`     |

The observed sequence is waiting, poll, question, poll, question. Closed question routes expose different question UUIDs, but the poll route has no question UUID. Hash routes were observed changing in a background tab. Refreshing on a poll leaves the URL on that poll.

Only placeholders and synthetic UUIDs belong in committed evidence or tests. Browser/OS versions and real-session verification of this implementation remain to be recorded.

Latest owner-supplied real Chrome evidence: the content console showed `loaded` and baseline `UNSUPPORTED` at document_start, and the worker showed startup. Joining a class and visibly entering `/poll` did not produce the expected hashchange log or alert. Injection is therefore verified for the previous build, but hashchange alone is insufficient. History API navigation is the likely explanation; the site's implementation was not directly inspected. The webNavigation fix and real alert delivery still require re-testing.

## Implemented detector

`src/content/detector.ts` parses the hash with anchored route patterns and hexadecimal UUID-shaped identifiers (8-4-4-4-12). Extra segments, trailing slashes, query suffixes, malformed IDs, and quiz routes fail closed. Class identifiers normalize to lowercase; question IDs are validated but not retained in normalized state.

`src/content/monitor.ts` reads the initial hash as a baseline. One evaluation function handles `hashchange` event URLs and validated `NAVIGATION_CHANGED` hashes from the worker. The worker uses Chrome `onHistoryStateUpdated` and `onReferenceFragmentUpdated`, filtered by hostname plus exact HTTPS origin and top frame. It forwards only supported route hashes; unsupported routes become an empty marker to reset the baseline without disclosing arbitrary route content. Poll detection uses navigation events alone. The separate page observers for Join, results and optional answer clicks are described below.

| Transition                                                      | Candidate                              |
| --------------------------------------------------------------- | -------------------------------------- |
| Initial active route, including refresh                         | No                                     |
| Same-class waiting to active                                    | Yes                                    |
| Same-class closed to active                                     | Yes                                    |
| Active to closed, active to active, waiting to waiting          | No                                     |
| Unsupported to active, or changing classes directly into active | No                                     |
| Unsupported to waiting/closed, then same-class active           | Yes, on the later supported transition |

Previous state advances before updating the monitoring controller. Consecutive reports of the same route from either source cannot resend it, without cooldown timers. An eligible transition is the single accepted new-question event: it requests the configured sound and supplies only local detection time to an already-open PiP; it never opens a window. Leaving active for waiting/closed after a displayed alert shows Question Ended with the local end-detection time. Repeated waiting/closed reports do not replace that timestamp. Initial waiting/closed routes remain idle; an active route that never alerted does not produce an ended screen. Unsupported routes end monitoring for that session, while a supported replacement class keeps monitoring active for the new class. NAVIGATION_CHANGED carries a transient route hash, potentially containing class/question IDs, only to the originating page; it is neither persisted nor logged. State stays in the content script so worker suspension cannot erase the baseline.

Content diagnostics log startup, baseline, navigation source, previous/next states, eligibility, and control visibility. Worker logs distinguish history/fragment observation, forwarding, delivery, and failure. Raw hashes and UUIDs are not logged. D017 separates automatic monitoring from the optional, user-opened overlay.

## Class-start join prompt (D019)

The project owner supplied the iClicker course-overview markup for the class-start prompt:

```html
<div class="course-join-container expanded" aria-hidden="false">
  <div id="join-inner-container" role="alert">
    <div class="join-title-box"><span class="join-title">Your instructor started class.</span></div>
    <div class="join-button-container"><button id="btnJoin" class="join-button">Join</button></div>
  </div>
</div>
```

`src/content/session-detector.ts` checks that one prompt only. It matches `.course-join-container.expanded`, requires both `#join-inner-container` and `#btnJoin` inside it, rejects `hidden`, `aria-hidden="true"`, and computed `display: none`, `visibility: hidden|collapse`, and `opacity: 0`, and fails closed when the markup is absent. No prompt text or other page content is read.

`src/content/monitor.ts` uses one `MutationObserver` on the document (child lists/subtree plus `class`, `aria-hidden`, `style`, and `hidden` attributes). There is no polling. The watcher is independent of route state because the prompt appears on the course overview route, which the question parser marks `UNSUPPORTED`. It is active on any live iClicker page, disconnects on `pagehide`, and re-baselines on `pageshow`.

| Join-prompt observation                                 | Candidate class start |
| ------------------------------------------------------- | --------------------- |
| Prompt already visible at page ready or BFCache restore | No (baseline)         |
| Hidden to visible after baseline                        | Yes, once             |
| Repeated mutations while visible                        | No                    |
| Visible to hidden                                       | No. Allows a later start |
| Route, class, or window changes                         | No                    |

An accepted appearance calls `createSessionStartAlerts` once. It requests sound via `SESSION_STARTED_DETECTED`. An open overlay can show **Class started!** when idle or displaying an ended question. An active or acknowledged question keeps priority. It never opens PiP. The alert returns to idle after the shared two-minute timeout.

If the popup's **Auto join class** setting (`autoJoinClass`, off by default) is on, the same accepted transition clicks `#btnJoin` inside that visible prompt once. `clickJoinButton` rechecks visibility and refuses a missing or disabled button. A baseline prompt and repeated mutations while the prompt stays visible never click. The click is a convenience only: iClicker still decides whether the join succeeds, and the user must be signed in.

On the iClicker course overview (`#/course/<id>/overview`, matched by `isCourseOverview` in `src/content/detector.ts`), the on-page panel shows a short watching widget while the Join prompt is hidden: **No active session. iNoti is watching and will alert you.** It has no notification-window button. It hides while the Join prompt is visible and returns when the prompt hides. The widget is independent of the notification window and adds no new route state, observer, or data collection.

## Question results (D021)

The project owner supplied the iClicker result markup in three variants. No correct answer selected by the instructor:

```html
<div class="answers-container">
  <div class="answer"> Your Answer <p> D </p></div>
</div>
```

Incorrect:

```html
<div class="answers-container">
  <div class="answer"> Your Answer <p> D </p>
    <div class="answer-incorrect-label">Incorrect</div></div>
  <div class="answer instructor-answer"> Correct Answer <p> C </p></div>
</div>
```

Correct: the same as incorrect, with class `answer-correct-label` and the instructor answer text (for example `C, D`).

`src/content/answer-results.ts` reads only `.answers-container` (the most recent one if an older container remains). The `.answer` row without `instructor-answer` supplies **Your Answer** from its `<p>`; `.answer.instructor-answer` supplies the optional **Correct Answer**; `.answer-correct-label` or `.answer-incorrect-label` supplies the outcome. It fails closed when the container or a non-empty Your Answer is absent, collapses whitespace, and bounds each answer to 32 characters. No other page text is read.

Results are read only after a displayed question ends (the same active-to-`WAITING` or active-to-`QUESTION_CLOSED` transition that shows the ended screen) and only while the open overlay shows that ended screen. iClicker may render results after the route change, so `monitor.ts` reads once synchronously and then waits with a temporary `MutationObserver` limited to child lists, subtree, and character data. It never polls. The observer stops when the result is published, the next question arrives, the window leaves the ended screen or closes, or the page hides. The result is shown transiently in the window as your answer, the correct answer when present, and Correct/Incorrect; the no-answer-key variant shows "No correct answer shown." Answer text is never stored, logged, or sent in a message; diagnostics log only the outcome category and whether a correct answer was present. If the window is closed at the question end, no result is read.

## Random answer selection (D022)

The project owner supplied the iClicker answer markup. While a question accepts an answer:

```html
<div class="question-answer-container">
  <div class="polling-status-label">
    <div id="status-text-container-id" class="status-text-container"> Answer </div>
  </div>
  <div class="answer-controls-container multiple-choice-buttons">
    <button id="multiple-choice-a" class="btn" aria-pressed="false" aria-disabled="false"> A </button>
    <button id="multiple-choice-b" class="btn" aria-pressed="false" aria-disabled="false"> B </button>
    <button id="multiple-choice-c" class="btn" aria-pressed="false" aria-disabled="false"> C </button>
    <button id="multiple-choice-d" class="btn" aria-pressed="false" aria-disabled="false"> D </button>
    <button id="multiple-choice-e" class="btn" aria-pressed="false" aria-disabled="false"> E </button>
  </div>
</div>
```

After an answer, the status reads `Answer Received` and the chosen button gains `btn-selected` and `aria-pressed="true"`.

`src/content/question-answer.ts` checks only `.question-answer-container`, `.answer-controls-container.multiple-choice-buttons`, and `#multiple-choice-a` through `#multiple-choice-e`. It reads no question text, choice text, or status text. It treats any button with `aria-pressed="true"` or `btn-selected` as an already-answered question and fails closed. It skips disabled, `aria-disabled="true"`, `hidden`, and non-visible buttons, then clicks one available button chosen at random.

Random answer is off by default. The popup stores `randomAnswer` in `chrome.storage.local`. `src/content/monitor.ts` follows live changes and starts a watch only at the single accepted new-question transition (same-class waiting/closed to active). It tries once synchronously and then waits with a temporary event-driven `MutationObserver` restricted to child lists, subtree, and the `class`, `aria-pressed`, `aria-disabled`, `disabled`, and `hidden` attributes; there is no polling. The observer stops after one click, when the preference turns off, when the next question arrives, when the question ends, when the class is left or an unsupported route is shown, or on `pagehide`. It never clicks an already-active question at page load, a question that was already answered, or a question that started before the setting was turned on. It works with the notification window closed. Diagnostics log only the boolean click decision; the extension does not log, store or send the chosen option through its messages. iClicker handles the click and may record the response.

## Boundaries

Question detection is route-transition detection, not question identity. Manually navigating back into a poll from waiting/closed can alert again; an unchanged poll URL cannot reveal a new question. Initial active observation deliberately misses the already-open question to avoid refresh alerts.

Multiple tabs may each alert; there is no global deduplication, reconnect policy, or persistent state. An event lost before the content receiver is ready is logged but not replayed; a later active route alone does not prove a new poll. Cross-source ordering across multiple rapid distinct transitions still needs browser testing. Quiz support remains deferred. Additional page signals or network inspection would require new evidence and a separate decision.

Class-start detection is DOM-based and depends on iClicker's current prompt markup; a site change can disable it without affecting question alerts. A prompt rendered during initial page boot after the observer starts can alert once on refresh.

Question-result display is also DOM-based and depends on iClicker's current result markup. A site change can hide the answer comparison without affecting question alerts, end detection, or sound. The read needs the notification window open when the question ends, and the result appears only if iClicker renders the result element on that ended route.

Random answer selection is DOM-based and depends on iClicker's current multiple-choice button markup. A site change can disable random answer without affecting question alerts, class-start alerts, sound, or end detection. Whether iClicker accepts a scripted click as a submitted answer is not verified.

See [tests and manual verification](TESTING.md), [architecture](ARCHITECTURE.md), and D009/D012/D017/D019/D021/D022 in [decisions](DECISIONS.md).
