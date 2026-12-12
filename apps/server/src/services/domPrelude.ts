/**
 * Minimal document/#preview-root implementation injected into the QuickJS
 * isolate for environment: 'dom' challenges. Kept as a string so the sandbox
 * never receives Node host bindings — only this ECMAScript prelude.
 */
export const DOM_PRELUDE = `"use strict";
const document = (() => {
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
})();
`
