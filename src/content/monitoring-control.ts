import { createBrandLogo } from "../shared/brand-logo";
import controlStyles from "./monitoring-control.css?inline";
import { type PipStatus } from "./pip-controller";
import { logger } from "../shared/logging";
import { requestSettingsPopup } from "../shared/settings-request";

// Inline styles live in the closed shadow root, so they need explicit HMR to
// hot-update the panel without reloading the page or its state.
const liveStyles = new Set<HTMLStyleElement>();
let currentStyles = controlStyles;
if (import.meta.hot) {
  import.meta.hot.accept("./monitoring-control.css?inline", (updated) => {
    if (!updated) return;
    currentStyles = updated.default;
    for (const style of liveStyles) {
      if (style.isConnected) style.textContent = updated.default;
      else liveStyles.delete(style);
    }
  });
  import.meta.hot.dispose(() => liveStyles.clear());
}

export interface MonitoringPanelStatus {
  // True while this page is observing a supported iClicker class/session. It is
  // independent of the optional notification window.
  monitoring: boolean;
  // True on a course overview while waiting for the class-start Join prompt.
  // The panel then shows only the watching message and no window button.
  watching?: boolean;
  // Notification-window presentation state only.
  pip: PipStatus;
  // True while the opt-in Random answer setting is on for this page.
  randomAnswer?: boolean;
}

// Copy stays a normalized state/failure category: never surface arbitrary errors,
// routes, or identifiers from the page.
function explanationFor({
  monitoring,
  watching,
  pip,
}: MonitoringPanelStatus): string {
  if (watching) return "No active session. iNoti is watching and will alert you.";
  if (pip.issue === "unsupported")
    return "Notification window needs desktop Chrome 123 or newer.";
  if (pip.issue === "failed")
    return "The Notification window could not open. Click the button to try again.";
  if (pip.opening) return "Opening the Notification window…";
  if (!monitoring)
    return "Open a supported iClicker class to monitor for new questions.";
  // Monitoring is deliberately not tied to the window: the copy states both.
  if (pip.state === "CLOSED")
    return "iNoti is monitoring this class. Open the notification window for visual alerts.";
  return "iNoti is monitoring this class. Do not close the iClicker tab.";
}

// Lets the stylesheet target each state without separate elements.
function stateKey(
  { monitoring, watching, pip }: MonitoringPanelStatus,
): string {
  if (watching) return "watching";
  if (pip.issue) return pip.issue;
  if (pip.opening) return "opening";
  if (!monitoring) return "unmonitored";
  return pip.state === "CLOSED" ? "monitoring" : "pip-open";
}

export function createMonitoringControl(
  document: Document,
  toggle: () => void,
  openSettings = requestSettingsPopup,
  stopRandomAnswer: () => void | Promise<void> = () => {},
) {
  const host = document.createElement("div");
  host.id = "inoti-monitoring-control";
  // Keep the panel and its positioning isolated in the shadow stylesheet.
  // Only the panel captures input; there is no page-sized overlay.
  const root = host.attachShadow({ mode: "closed" });
  // Font faces must load in the owner document; the shadow stylesheet supplies
  // the isolated glyph styling without depending on iClicker's styles.
  const symbols = document.createElement("link");
  symbols.setAttribute("rel", "stylesheet");
  symbols.setAttribute(
    "href",
    "https://fonts.googleapis.com/css2?family=Material+Symbols+Rounded:opsz,wght,FILL,GRAD@24,400,0,0&icon_names=drag_indicator,close,settings&display=block",
  );
  symbols.setAttribute("referrerpolicy", "no-referrer");
  const style = document.createElement("style");
  // The closed shadow root needs its own copy of the shared palette and styles.
  style.textContent = currentStyles;
  if (import.meta.hot) liveStyles.add(style);
  const panel = document.createElement("section");
  panel.className = "monitoring-panel";
  panel.setAttribute("aria-label", "iNoti notifications");
  const brand = document.createElement("div");
  brand.className = "monitoring-brand";
  brand.title = "Drag to move iNoti";
  const dragHandle = document.createElement("span");
  dragHandle.className = "material-symbols-rounded monitoring-drag-handle";
  dragHandle.textContent = "drag_indicator";
  dragHandle.setAttribute("aria-hidden", "true");
  const brandText = document.createElement("span");
  brandText.className = "monitoring-brand-text";
  brandText.textContent = "iNoti";
  brand.append(dragHandle, createBrandLogo(document), brandText);
  const settings = document.createElement("button");
  settings.type = "button";
  settings.className = "monitoring-settings";
  settings.setAttribute("aria-label", "Settings");
  const settingsLabel = document.createElement("span");
  settingsLabel.className = "material-symbols-rounded monitoring-settings-icon";
  settingsLabel.textContent = "settings";
  settingsLabel.setAttribute("aria-hidden", "true");
  settings.append(settingsLabel);
  brand.append(settings);
  const settingsStatus = document.createElement("div");
  settingsStatus.className = "monitoring-settings-status";
  settingsStatus.setAttribute("role", "status");
  const settingsNotice = document.createElement("div");
  settingsNotice.className = "monitoring-settings-notice";
  settingsNotice.hidden = true;
  const dismiss = document.createElement("button");
  dismiss.type = "button";
  dismiss.className = "monitoring-settings-dismiss";
  dismiss.setAttribute("aria-label", "Dismiss settings message");
  const dismissIcon = document.createElement("span");
  dismissIcon.className = "material-symbols-rounded monitoring-settings-icon";
  dismissIcon.textContent = "close";
  dismissIcon.setAttribute("aria-hidden", "true");
  dismiss.append(dismissIcon);
  settingsNotice.append(settingsStatus, dismiss);
  const clearSettingsNotice = () => {
    settingsStatus.textContent = "";
    settingsNotice.hidden = true;
  };
  dismiss.addEventListener("click", () => {
    clearSettingsNotice();
    settings.focus();
  });
  settings.addEventListener("click", async () => {
    settings.disabled = true;
    clearSettingsNotice();
    try {
      if (!(await openSettings()))
        settingsStatus.textContent =
          "Couldn't open settings, use toolbar icon.";
    } catch {
      settingsStatus.textContent = "Couldn't open settings, use toolbar icon.";
    } finally {
      settingsNotice.hidden = !settingsStatus.textContent;
      settings.disabled = false;
    }
  });
  const explanation = document.createElement("div");
  explanation.className = "monitoring-explanation";
  explanation.textContent =
    "Open a supported iClicker class to monitor for new questions.";
  const button = document.createElement("button");
  button.type = "button";
  button.className = "monitoring-toggle";
  const label = document.createElement("span");
  label.className = "monitoring-label";
  button.append(label);
  button.addEventListener("click", toggle);
  // Random answer is opt-in and can submit answers, so the panel shows that it
  // is on and offers a direct stop. Appended last for stable DOM indices and
  // placed above the toggle by CSS order.
  const randomRow = document.createElement("div");
  randomRow.className = "monitoring-random";
  randomRow.hidden = true;
  const randomText = document.createElement("span");
  randomText.className = "monitoring-random-text";
  randomText.textContent = "Random answer is on";
  const randomStop = document.createElement("button");
  randomStop.type = "button";
  randomStop.className = "monitoring-random-stop";
  randomStop.setAttribute("aria-label", "Stop random answer");
  randomStop.textContent = "Stop";
  randomRow.append(randomText, randomStop);
  let stoppingRandom = false;
  randomStop.addEventListener("click", async () => {
    if (stoppingRandom || !stopRandomAnswer) return;
    stoppingRandom = true;
    randomStop.disabled = true;
    try {
      await stopRandomAnswer();
    } catch {
      randomText.textContent = "Could not stop random answer. Try again.";
    } finally {
      stoppingRandom = false;
      randomStop.disabled = false;
    }
  });
  panel.append(brand, explanation, button);
  panel.append(settingsNotice);
  panel.append(randomRow);
  root.append(style, panel);

  // Drag the fixed host by its brand row. The first move switches from the
  // stylesheet's right/top anchor to explicit left/top, then clamps to the
  // viewport so the panel cannot be dragged out of reach. Position lasts for
  // this page only and is not persisted.
  let drag:
    | {
        pointerId: number;
        startX: number;
        startY: number;
        left: number;
        top: number;
        width: number;
        height: number;
      }
    | undefined;
  const endDrag = (event: PointerEvent) => {
    if (!drag || event.pointerId !== drag.pointerId) return;
    if (brand.hasPointerCapture?.(drag.pointerId))
      brand.releasePointerCapture?.(drag.pointerId);
    drag = undefined;
    host.removeAttribute("data-dragging");
  };
  brand.addEventListener("pointerdown", (event) => {
    if (event.button !== 0) return;
    // The Settings button lives in the brand row and must stay clickable.
    if ((event.target as Element | null)?.closest?.("button")) return;
    const rect = host.getBoundingClientRect();
    drag = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      left: rect.left,
      top: rect.top,
      width: rect.width,
      height: rect.height,
    };
    try {
      brand.setPointerCapture?.(event.pointerId);
    } catch {
      // Pointer capture is an enhancement; drag still works without it.
    }
    host.setAttribute("data-dragging", "true");
    event.preventDefault();
  });
  brand.addEventListener("pointermove", (event) => {
    if (!drag || event.pointerId !== drag.pointerId) return;
    let left = drag.left + event.clientX - drag.startX;
    let top = drag.top + event.clientY - drag.startY;
    const view = document.defaultView;
    if (view && view.innerWidth > 0 && view.innerHeight > 0) {
      left = Math.min(Math.max(0, left), Math.max(0, view.innerWidth - drag.width));
      top = Math.min(Math.max(0, top), Math.max(0, view.innerHeight - drag.height));
    }
    host.style.left = `${left}px`;
    host.style.top = `${top}px`;
    host.style.right = "auto";
    host.style.transform = "none";
    event.preventDefault();
  });
  brand.addEventListener("pointerup", endDrag);
  brand.addEventListener("pointercancel", endDrag);

  return {
    show() {
      if (!host.isConnected) {
        document.head.append(symbols);
        document.body.append(host);
        logger("content")("monitoring control shown");
      }
    },
    hide() {
      host.remove();
      symbols.remove();
      liveStyles.delete(style);
    },
    render(status: MonitoringPanelStatus) {
      // The window is closed from its own title bar, so the panel offers no close
      // action: remove the button entirely while the window is open.
      const open = status.pip.state !== "CLOSED";
      // The course overview has no class session yet, so the window button is
      // removed there; only the watching message remains.
      button.hidden = open || Boolean(status.watching);
      button.disabled =
        status.pip.opening || status.pip.issue === "unsupported";
      label.textContent =
        status.pip.issue === "unsupported"
          ? "Document PiP unavailable"
          : status.pip.issue === "failed"
            ? "PiP failed - Try again"
            : status.pip.opening
              ? "Opening notification window..."
              : "Open notification window";
      button.title =
        status.pip.issue === "unsupported"
          ? "Notification window needs desktop Chrome 123+."
          : status.pip.issue === "failed"
            ? "Could not open the Notification window. Click to try again."
            : "Open the notification window for visual alerts";
      button.setAttribute(
        "aria-label",
        status.pip.issue === "failed"
          ? "Could not open the Notification window. Try again"
          : label.textContent,
      );
      explanation.textContent = explanationFor(status);
      explanation.setAttribute("data-state", stateKey(status));
      if (!status.randomAnswer) randomText.textContent = "Random answer is on";
      randomRow.hidden = !status.randomAnswer;
    },
  };
}
