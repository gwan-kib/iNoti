import { afterEach, expect, it, vi } from "vitest";
import { createMonitoringControl } from "../src/content/monitoring-control";
import { requestSettingsPopup } from "../src/shared/settings-request";
import { DocumentFake } from "./dom-fake";

afterEach(() => vi.unstubAllGlobals());

it.each([true, false])(
  "opens settings independently of the PiP toggle and reports failures: %s",
  async (ok) => {
    const document = new DocumentFake();
    const toggle = vi.fn();
    const open = vi.fn().mockResolvedValue(ok);
    createMonitoringControl(document as unknown as Document, toggle, open);
    const settings = document.elements.find(
      (element) => element.className === "monitoring-settings",
    )!;
    const status = document.elements.find(
      (element) => element.className === "monitoring-settings-status",
    )!;
    settings.dispatchEvent(new Event("click"));
    expect(settings.disabled).toBe(true);
    await vi.waitFor(() => expect(settings.disabled).toBe(false));
    expect(open).toHaveBeenCalledOnce();
    expect(toggle).not.toHaveBeenCalled();
    expect(status.textContent).toBe(
      ok ? "" : "Couldn't open settings, use toolbar icon.",
    );
  },
);

it("drags the monitoring panel by its brand row and clamps it inside the viewport", () => {
  const document = new DocumentFake();
  Object.assign(document, {
    defaultView: { innerWidth: 1000, innerHeight: 800 },
  });
  createMonitoringControl(document as unknown as Document, vi.fn());
  const host = document.elements.find(
    (element) => element.id === "inoti-monitoring-control",
  )!;
  const brand = host.shadow!.children[1]!.children[0]!;
  // A drag-handle icon marks the grab area in the brand row.
  expect(brand.children[0]!.textContent).toBe("drag_indicator");
  expect(brand.children[0]!.className).toContain("monitoring-drag-handle");
  Object.assign(host, {
    getBoundingClientRect: () => ({
      left: 700,
      top: 300,
      width: 256,
      height: 192,
    }),
  });
  Object.assign(brand, {
    setPointerCapture: vi.fn(),
    releasePointerCapture: vi.fn(),
    hasPointerCapture: vi.fn(() => true),
  });
  const pointer = (type: string, clientX: number, clientY: number) =>
    brand.dispatchEvent(
      Object.assign(new Event(type), {
        clientX,
        clientY,
        pointerId: 1,
        button: 0,
      }),
    );
  const style = host.style as unknown as Record<string, string>;
  pointer("pointerdown", 720, 320);
  expect(host.getAttribute("data-dragging")).toBe("true");
  pointer("pointermove", 620, 420);
  expect(style.left).toBe("600px");
  expect(style.top).toBe("400px");
  expect(style.right).toBe("auto");
  expect(style.transform).toBe("none");
  // Clamp to the right/bottom and then left/top viewport edges.
  pointer("pointermove", 2000, 2000);
  expect(style.left).toBe("744px");
  expect(style.top).toBe("608px");
  pointer("pointermove", -2000, -2000);
  expect(style.left).toBe("0px");
  expect(style.top).toBe("0px");
  pointer("pointerup", 0, 0);
  expect(host.getAttribute("data-dragging")).toBeNull();
  pointer("pointermove", 500, 500);
  expect(style.left).toBe("0px");
});

it("sends only the settings action and checks the acknowledgement", async () => {
  const sendMessage = vi.fn().mockResolvedValue({ ok: true });
  vi.stubGlobal("chrome", { runtime: { sendMessage } });
  expect(await requestSettingsPopup()).toBe(true);
  expect(sendMessage).toHaveBeenCalledExactlyOnceWith({
    type: "OPEN_SETTINGS",
  });
  sendMessage.mockResolvedValue(undefined);
  expect(await requestSettingsPopup()).toBe(false);
  sendMessage.mockRejectedValue(new Error("unavailable"));
  expect(await requestSettingsPopup()).toBe(false);
});

it("shows the random-answer warning in the panel and reports stop failures", async () => {
  const document = new DocumentFake();
  const stop = vi.fn().mockRejectedValue(new Error("private"));
  const control = createMonitoringControl(
    document as unknown as Document,
    vi.fn(),
    vi.fn().mockResolvedValue(true),
    stop,
  );
  const row = document.elements.find(
    (element) => element.className === "monitoring-random",
  )!;
  const text = document.elements.find(
    (element) => element.className === "monitoring-random-text",
  )!;
  const stopButton = document.elements.find(
    (element) => element.className === "monitoring-random-stop",
  )!;
  expect(row.hidden).toBe(true);
  control.render({
    monitoring: true,
    pip: { state: "CLOSED", opening: false },
    randomAnswer: true,
  });
  expect(row.hidden).toBe(false);
  expect(text.textContent).toBe("Random answer is on");
  stopButton.dispatchEvent(new Event("click"));
  await vi.waitFor(() => expect(stopButton.disabled).toBe(false));
  expect(stop).toHaveBeenCalledOnce();
  expect(text.textContent).toContain("Could not stop");
  expect(text.textContent).not.toContain("private");
  control.render({
    monitoring: true,
    pip: { state: "CLOSED", opening: false },
    randomAnswer: false,
  });
  expect(row.hidden).toBe(true);
});

it("dismisses a settings error and allows a later failure to appear again", async () => {
  const document = new DocumentFake();
  const open = vi.fn().mockResolvedValue(false);
  createMonitoringControl(document as unknown as Document, vi.fn(), open);
  const settings = document.elements.find(
    (element) => element.className === "monitoring-settings",
  )!;
  const focus = vi.fn();
  Object.assign(settings, { focus });
  const notice = document.elements.find(
    (element) => element.className === "monitoring-settings-notice",
  )!;
  const dismiss = document.elements.find(
    (element) => element.className === "monitoring-settings-dismiss",
  )!;
  const status = document.elements.find(
    (element) => element.className === "monitoring-settings-status",
  )!;
  expect(notice.hidden).toBe(true);
  settings.dispatchEvent(new Event("click"));
  await vi.waitFor(() => expect(notice.hidden).toBe(false));
  dismiss.dispatchEvent(new Event("click"));
  expect(notice.hidden).toBe(true);
  expect(status.textContent).toBe("");
  expect(focus).toHaveBeenCalledOnce();
  expect(open).toHaveBeenCalledOnce();
  settings.dispatchEvent(new Event("click"));
  await vi.waitFor(() => expect(notice.hidden).toBe(false));
});
