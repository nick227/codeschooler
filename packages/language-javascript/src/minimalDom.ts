/**
 * Minimal document/#preview-root for non-browser Execution adapters
 * (QuickJS isolate string inject + Vitest host install). The opaque iframe
 * in domRunner remains the real-DOM adapter for learner Run.
 *
 * One factory source — both adapters evaluate the same ECMAScript.
 */

/** Factory expression that returns a document with #preview-root. */
export const MINIMAL_DOM_FACTORY = `(() => {
  const createNode = (tagName) => {
    const node = {
      id: "",
      tagName: String(tagName),
      textContent: "",
      className: "",
      children: [],
      onclick: null,
      listeners: Object.create(null),
      appendChild(child) { this.children.push(child); return child; },
      setAttribute(name, value) {
        if (name === "id") this.id = String(value);
        if (name === "class") this.className = String(value);
      },
      addEventListener(type, handler) {
        const key = String(type);
        if (!this.listeners[key]) this.listeners[key] = [];
        this.listeners[key].push(handler);
      },
      click() {
        const handlers = this.listeners.click || [];
        for (const handler of handlers) handler({ type: "click" });
        if (typeof this.onclick === "function") this.onclick({ type: "click" });
      },
    };
    return node;
  };
  const previewRoot = createNode("div");
  previewRoot.id = "preview-root";
  const findById = (id, root) => {
    if (root.id === id) return root;
    for (const child of root.children) {
      const found = findById(id, child);
      if (found) return found;
    }
    return null;
  };
  return {
    getElementById(id) {
      return id === "preview-root" ? previewRoot : findById(String(id), previewRoot);
    },
    createElement(tag) { return createNode(tag); },
    querySelector(selector) {
      const s = String(selector);
      if (s.charAt(0) === "#") return this.getElementById(s.slice(1));
      return null;
    },
  };
})`

/** Prelude prepended inside the QuickJS sandbox before learner source. */
export function minimalDomPrelude(): string {
  // Assign globalThis.document so linked multi-file factories (and probes) share
  // the same minimal document as classic single-buffer DOM challenges.
  return `"use strict";\nconst document = ${MINIMAL_DOM_FACTORY}();\nglobalThis.document = document;\n`
}

/** Install the same minimal document on the current host (Vitest/Node). */
export function installMinimalDom(): () => void {
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'document')
  const createDocument = new Function(`return ${MINIMAL_DOM_FACTORY}()`) as () => unknown
  Object.defineProperty(globalThis, 'document', {
    value: createDocument(),
    configurable: true,
    writable: true,
    enumerable: true,
  })
  return () => {
    if (previous) Object.defineProperty(globalThis, 'document', previous)
    else Reflect.deleteProperty(globalThis, 'document')
  }
}
