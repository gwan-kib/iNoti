import { afterEach, expect, it, vi } from "vitest";
import {
  clickJoinButton,
  isJoinBoxVisible,
} from "../src/content/session-detector";
import { DocumentFake, ElementFake } from "./dom-fake";

afterEach(() => vi.unstubAllGlobals());

function joinBox(
  options: {
    className?: string;
    ariaHidden?: string | null;
    hidden?: boolean;
    withInner?: boolean;
    withButton?: boolean;
  } = {},
) {
  const document = new DocumentFake();
  const box = new ElementFake();
  box.tagName = "DIV";
  box.className = options.className ?? "course-join-container expanded";
  if (options.ariaHidden !== null)
    box.setAttribute("aria-hidden", options.ariaHidden ?? "false");
  box.hidden = options.hidden ?? false;
  if (options.withInner ?? true) {
    const inner = new ElementFake();
    inner.tagName = "DIV";
    inner.id = "join-inner-container";
    inner.setAttribute("role", "alert");
    if (options.withButton ?? true) {
      const button = new ElementFake();
      button.tagName = "BUTTON";
      button.id = "btnJoin";
      inner.append(button);
    }
    box.append(inner);
  }
  document.body.append(box);
  return document;
}

it("detects the owner-supplied visible class-start join box", () => {
  expect(isJoinBoxVisible(joinBox() as unknown as Document)).toBe(true);
});

it.each([
  ["collapsed class", { className: "course-join-container" }],
  ["aria-hidden true", { ariaHidden: "true" }],
  ["hidden attribute", { hidden: true }],
  ["missing inner container", { withInner: false }],
  ["missing join button", { withButton: false }],
] as const)("treats %s as not visible", (_name, options) => {
  expect(
    isJoinBoxVisible(joinBox(options) as unknown as Document),
  ).toBe(false);
});

it("fails closed when the join box is absent", () => {
  expect(isJoinBoxVisible(new DocumentFake() as unknown as Document)).toBe(
    false,
  );
});

it.each([
  { display: "none" },
  { visibility: "hidden" },
  { visibility: "collapse" },
  { opacity: "0" },
])("treats computed style %j as not visible", (style) => {
  vi.stubGlobal("getComputedStyle", () => style);
  expect(isJoinBoxVisible(joinBox() as unknown as Document)).toBe(false);
});

it("clicks the Join button once when the prompt is visible", () => {
  const document = joinBox();
  const click = vi.spyOn(document.querySelector("#btnJoin")!, "click");
  expect(clickJoinButton(document as unknown as Document)).toBe(true);
  expect(click).toHaveBeenCalledOnce();
});

it.each([
  ["collapsed class", { className: "course-join-container" }],
  ["aria-hidden true", { ariaHidden: "true" }],
  ["hidden attribute", { hidden: true }],
] as const)("does not click Join for %s", (_name, options) => {
  const document = joinBox(options);
  const click = vi.spyOn(document.querySelector("#btnJoin")!, "click");
  expect(clickJoinButton(document as unknown as Document)).toBe(false);
  expect(click).not.toHaveBeenCalled();
});

it("does not click Join when the button is missing", () => {
  const document = joinBox({ withButton: false });
  expect(clickJoinButton(document as unknown as Document)).toBe(false);
});

it("does not click a disabled Join button or a missing prompt", () => {
  const document = joinBox();
  const button = document.querySelector("#btnJoin")!;
  const click = vi.spyOn(button, "click");
  button.disabled = true;
  expect(clickJoinButton(document as unknown as Document)).toBe(false);
  expect(click).not.toHaveBeenCalled();
  expect(clickJoinButton(new DocumentFake() as unknown as Document)).toBe(false);
});

it("accepts a visible box under unrelated computed styles", () => {
  vi.stubGlobal("getComputedStyle", () => ({
    display: "block",
    visibility: "visible",
    opacity: "1",
  }));
  expect(isJoinBoxVisible(joinBox() as unknown as Document)).toBe(true);
});
