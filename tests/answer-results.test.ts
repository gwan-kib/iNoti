import { expect, it } from "vitest";
import { readQuestionResult } from "../src/content/answer-results";
import { DocumentFake, ElementFake } from "./dom-fake";

function element(tag: string, className = "", text = "") {
  const node = new ElementFake();
  node.tagName = tag.toUpperCase();
  node.className = className;
  if (text) node.textContent = text;
  return node;
}

function answer(text: string, extra: { className?: string; label?: string } = {}) {
  const node = element("div", `answer${extra.className ? " " + extra.className : ""}`);
  const paragraph = element("p", "", ` ${text} `);
  node.append(paragraph);
  if (extra.label) node.append(element("div", extra.label, "label"));
  return node;
}

function resultDocument(...answers: ElementFake[]) {
  const document = new DocumentFake();
  const container = element("div", "answers-container");
  container.append(...answers);
  document.body.append(container);
  return document;
}

it("reads your answer when iClicker shows no correct answer", () => {
  const document = resultDocument(answer("D"));
  expect(readQuestionResult(document as unknown as Document)).toEqual({
    yourAnswer: "D",
    outcome: "unknown",
  });
});

it("reads your answer, the correct answer, and an incorrect outcome", () => {
  const document = resultDocument(
    answer("D", { label: "answer-incorrect-label" }),
    answer("C", { className: "instructor-answer" }),
  );
  expect(readQuestionResult(document as unknown as Document)).toEqual({
    yourAnswer: "D",
    correctAnswer: "C",
    outcome: "incorrect",
  });
});

it("reads your answer, the correct answer, and a correct outcome", () => {
  const document = resultDocument(
    answer("D", { label: "answer-correct-label" }),
    answer("C, D", { className: "instructor-answer" }),
  );
  expect(readQuestionResult(document as unknown as Document)).toEqual({
    yourAnswer: "D",
    correctAnswer: "C, D",
    outcome: "correct",
  });
});

it("normalizes whitespace and bounds long answer text", () => {
  const long = "A".repeat(40);
  const document = resultDocument(
    answer("  D   "),
    answer(`  ${long}  `, { className: "instructor-answer" }),
  );
  const result = readQuestionResult(document as unknown as Document);
  expect(result?.yourAnswer).toBe("D");
  expect(result?.correctAnswer).toBe("A".repeat(32));
});

it("uses the most recent results container when an older one remains", () => {
  const document = resultDocument(answer("A"));
  const newer = element("div", "answers-container");
  newer.append(answer("B", { label: "answer-correct-label" }));
  newer.append(answer("B", { className: "instructor-answer" }));
  document.body.append(newer);
  expect(readQuestionResult(document as unknown as Document)).toEqual({
    yourAnswer: "B",
    correctAnswer: "B",
    outcome: "correct",
  });
});

it.each([
  ["no container", new DocumentFake()],
  ["empty container", resultDocument()],
  ["correct answer only", resultDocument(answer("C", { className: "instructor-answer" }))],
  ["answer without a paragraph", resultDocument(element("div", "answer", "D"))],
  ["blank answer text", resultDocument(answer("   "))],
])("fails closed for %s", (_name, document) => {
  expect(readQuestionResult(document as unknown as Document)).toBeUndefined();
});
