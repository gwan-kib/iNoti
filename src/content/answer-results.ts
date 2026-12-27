// Owner-supplied iClicker question-result markup. Three observed variants:
//
// No correct answer selected by the instructor:
// <div class="answers-container">
//   <div class="answer"> Your Answer <p> D </p></div>
// </div>
//
// Incorrect:
// <div class="answers-container">
//   <div class="answer"> Your Answer <p> D </p>
//     <div class="answer-incorrect-label">Incorrect</div></div>
//   <div class="answer instructor-answer"> Correct Answer <p> C </p></div>
// </div>
//
// Correct: the same as incorrect, with class "answer-correct-label" and the
// instructor answer text.
//
// Only this known element is read, and only while a displayed question has
// ended. Answer text is used transiently for the notification window and is
// never stored, logged, or sent in a message.
export type AnswerOutcome = "correct" | "incorrect" | "unknown";

export interface QuestionResult {
  yourAnswer: string;
  correctAnswer?: string;
  outcome: AnswerOutcome;
}

const RESULT_SELECTOR = ".answers-container";
const ANSWER_SELECTOR = ".answer";
const INSTRUCTOR_CLASS = "instructor-answer";
// Bound displayed text so a markup change cannot flood the small PiP window.
const MAX_ANSWER_LENGTH = 32;

function hasClass(element: Element, name: string): boolean {
  return element.className.split(/\s+/).includes(name);
}

function answerValue(element: Element | undefined): string | undefined {
  const text = element
    ?.querySelector("p")
    ?.textContent?.replace(/\s+/g, " ")
    .trim();
  if (!text) return undefined;
  return text.slice(0, MAX_ANSWER_LENGTH);
}

// Fails closed when the result markup is absent or has no readable "Your
// Answer", so stale or partial DOM never invents a result.
export function readQuestionResult(root: Document): QuestionResult | undefined {
  const containers = root.querySelectorAll<Element>(RESULT_SELECTOR);
  // Use the most recently rendered results container if an older one remains.
  const container = containers[containers.length - 1];
  if (!container) return undefined;
  const answers = Array.from(
    container.querySelectorAll<Element>(ANSWER_SELECTOR),
  );
  const yours = answers.find((answer) => !hasClass(answer, INSTRUCTOR_CLASS));
  const instructor = answers.find((answer) =>
    hasClass(answer, INSTRUCTOR_CLASS),
  );
  const yourAnswer = answerValue(yours);
  if (!yourAnswer) return undefined;
  const outcome: AnswerOutcome = container.querySelector(".answer-correct-label")
    ? "correct"
    : container.querySelector(".answer-incorrect-label")
      ? "incorrect"
      : "unknown";
  const correctAnswer = answerValue(instructor);
  return correctAnswer
    ? { yourAnswer, correctAnswer, outcome }
    : { yourAnswer, outcome };
}
