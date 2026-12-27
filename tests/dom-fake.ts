// Minimal DOM boundary fake: no browser layout or PiP visibility is implied.
function matchesSelector(element: ElementFake, selector: string): boolean {
  let rest = selector;
  const tag = /^[a-zA-Z][\w-]*/.exec(rest);
  if (tag) {
    if (!element.tagName || element.tagName.toLowerCase() !== tag[0].toLowerCase())
      return false;
    rest = rest.slice(tag[0].length);
  }
  while (rest.length > 0) {
    const part = /^([#.])([\w-]+)/.exec(rest);
    if (!part) return false;
    if (part[1] === "#" && element.id !== part[2]) return false;
    if (
      part[1] === "." &&
      !element.className.split(/\s+/).includes(part[2]!)
    )
      return false;
    rest = rest.slice(part[0].length);
  }
  return true;
}

export class ElementFake extends EventTarget {
  children: ElementFake[] = [];
  private ownText = "";
  get textContent(): string {
    return (
      this.ownText + this.children.map((child) => child.textContent).join("")
    );
  }
  set textContent(value: string) {
    this.ownText = value;
    this.children = [];
  }
  hidden = false;
  disabled = false;
  title = "";
  id = "";
  tagName = "";
  className = "";
  type = "";
  value = "";
  isConnected = false;
  style = { cssText: "" };
  attributes = new Map<string, string>();
  shadow?: ElementFake;
  append(...nodes: ElementFake[]) {
    this.children.push(...nodes);
    nodes.forEach((node) => {
      node.isConnected = true;
    });
  }
  replaceChildren(...nodes: ElementFake[]) {
    this.children = [];
    this.append(...nodes);
  }
  remove() {
    this.isConnected = false;
  }
  click() {}
  attachShadow() {
    this.shadow = new ElementFake();
    return this.shadow;
  }
  setAttribute(name: string, value: string) {
    this.attributes.set(name, value);
  }
  getAttribute(name: string): string | null {
    return this.attributes.get(name) ?? null;
  }
  removeAttribute(name: string) {
    this.attributes.delete(name);
  }
  querySelector(selector: string): ElementFake | undefined {
    for (const child of this.children) {
      if (!child.isConnected) continue;
      if (matchesSelector(child, selector)) return child;
      const nested = child.querySelector(selector);
      if (nested) return nested;
    }
    return undefined;
  }
  querySelectorAll(selector: string): ElementFake[] {
    const found: ElementFake[] = [];
    const visit = (element: ElementFake) => {
      for (const child of element.children) {
        if (!child.isConnected) continue;
        if (matchesSelector(child, selector)) found.push(child);
        visit(child);
      }
    };
    visit(this);
    return found;
  }
}
export class DocumentFake extends EventTarget {
  title = "";
  documentElement = { lang: "" };
  body = new ElementFake();
  head = new ElementFake();
  elements: ElementFake[] = [];
  createElement() {
    const element = new ElementFake();
    this.elements.push(element);
    return element;
  }
  querySelector(selector: string): ElementFake | undefined {
    return this.body.querySelector(selector);
  }
  querySelectorAll(selector: string): ElementFake[] {
    return this.body.querySelectorAll(selector);
  }
}
