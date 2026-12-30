import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { createPipView } from "../src/content/pip-view";
import { DocumentFake } from "./dom-fake";

// Guards the "rounded Material Symbols only" rule from AGENTS.md, with the
// documented exception for third-party brand logos used as labeled link buttons.

it("keeps the popup on the rounded Google Fonts link with only brand-logo SVGs", () => {
  const html = readFileSync(
    new URL("../src/popup/popup.html", import.meta.url),
    "utf8",
  );
  expect(html).toContain("family=Material+Symbols+Rounded");
  expect(html).toContain('class="material-symbols-rounded"');
  expect(html).not.toMatch(/class="material-symbol"/);
  expect(html.match(/<svg/g) ?? []).toHaveLength(2);
  expect(html).toContain("https://github.com/gwan-kib/iNoti");
  expect(html).toContain("https://www.linkedin.com/in/gwantanakiboigo/");
});

it("renders PiP icons with the rounded symbol class", () => {
  const document = new DocumentFake();
  createPipView(document as unknown as Document);
  const icon = document.querySelector(".pulse-icon")!;
  expect(icon.className).toBe("material-symbols-rounded pulse-icon");
  expect(icon.textContent).toBe("circle_circle");
  expect(icon.getAttribute("aria-hidden")).toBe("true");
  expect(document.querySelector(".clock-icon")).toBeUndefined();
  expect(document.querySelector(".timer-icon")).toBeUndefined();
  expect(document.head.children[0]!.attributes.get("href")).toContain(
    "family=Material+Symbols+Rounded",
  );
});
