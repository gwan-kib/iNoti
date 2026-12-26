// Owner-supplied iClicker overview markup for the class-start prompt:
// <div class="course-join-container expanded" aria-hidden="false">
//   <div id="join-inner-container" role="alert">
//     ...<button id="btnJoin">Join</button>
//   </div>
// </div>
// Only this known element is checked; no page text or other content is read.
const JOIN_BOX_SELECTOR = ".course-join-container.expanded";

// Reports whether the class-start join prompt is currently visible. Fails
// closed when the markup is absent or explicitly hidden so iClicker markup
// changes suppress the alert instead of inventing one.
export function isJoinBoxVisible(root: Document): boolean {
  const box = root.querySelector<HTMLElement>(JOIN_BOX_SELECTOR);
  if (!box) return false;
  if (!box.querySelector("#join-inner-container")) return false;
  if (!box.querySelector("#btnJoin")) return false;
  if (box.hidden) return false;
  if (box.getAttribute("aria-hidden") === "true") return false;
  // Computed styles catch the prompt's own CSS hide without relying on layout.
  if (typeof getComputedStyle === "function") {
    const style = getComputedStyle(box);
    if (
      style.display === "none" ||
      style.visibility === "hidden" ||
      style.visibility === "collapse" ||
      style.opacity === "0"
    )
      return false;
  }
  return true;
}

// Clicks the Join button inside the visible prompt. Returns false when the
// prompt is not visible or the button is disabled, so a hidden or stale
// button is never clicked.
export function clickJoinButton(root: Document): boolean {
  if (!isJoinBoxVisible(root)) return false;
  const button = root
    .querySelector<HTMLElement>(JOIN_BOX_SELECTOR)
    ?.querySelector<HTMLButtonElement>("#btnJoin");
  if (!button || button.disabled) return false;
  button.click();
  return true;
}
