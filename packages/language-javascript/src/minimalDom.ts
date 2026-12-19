/**
 * Minimal document/#preview-root for non-browser Execution adapters
 * (QuickJS isolate string inject + Vitest host install). The opaque iframe
 * in domRunner remains the real-DOM adapter for learner Run.
 *
 * One factory source — both adapters evaluate the same ECMAScript.
 *
 * Supported subset (see docs/23-projects-v2-spec.md "Judgment DOM subset"):
 * elements and text nodes, a tolerant HTML parser for innerHTML, attributes,
 * id/className/classList/dataset, form control value/checked/disabled,
 * tree mutation (append/prepend/insertBefore/remove/replaceChildren/clone),
 * selectors (tag, #id, .class, [attr], [attr=value], :checked, :disabled,
 * descendant and child combinators, comma lists), events with bubbling,
 * preventDefault/stopPropagation, click() default actions, and form reset.
 * No layout, CSSOM, focus management, timers or navigation.
 */

/** Factory expression that returns a document with #preview-root. */
export const MINIMAL_DOM_FACTORY = String.raw`(() => {
  const VOID = { area: 1, base: 1, br: 1, col: 1, embed: 1, hr: 1, img: 1, input: 1, link: 1, meta: 1, source: 1, track: 1, wbr: 1 };
  const RAW_TEXT = { script: 1, style: 1, textarea: 1, title: 1 };
  const BOOLEAN_ATTRS = ["disabled", "hidden", "required", "readonly", "multiple", "selected", "autofocus"];
  const REFLECTED_ATTRS = { type: "type", name: "name", placeholder: "placeholder", href: "href", src: "src", alt: "alt", title: "title", htmlFor: "for", min: "min", max: "max", step: "step", role: "role", action: "action", method: "method", rows: "rows", cols: "cols", maxLength: "maxlength", tabIndex: "tabindex" };
  const decode = (text) => String(text).replace(/&(#x[0-9a-fA-F]+|#[0-9]+|amp|lt|gt|quot|apos|nbsp);/g, (match, entity) => {
    if (entity === "amp") return "&";
    if (entity === "lt") return "<";
    if (entity === "gt") return ">";
    if (entity === "quot") return '"';
    if (entity === "apos") return "'";
    if (entity === "nbsp") return "\u00a0";
    if (entity.charAt(1) === "x") return String.fromCodePoint(parseInt(entity.slice(2), 16));
    return String.fromCodePoint(parseInt(entity.slice(1), 10));
  });
  const escapeText = (text) => String(text).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/\u00a0/g, "&nbsp;");
  const escapeAttr = (text) => escapeText(text).replace(/"/g, "&quot;");
  const camelToData = (name) => "data-" + String(name).replace(/[A-Z]/g, (c) => "-" + c.toLowerCase());
  const dataToCamel = (name) => name.slice(5).replace(/-([a-z])/g, (m, c) => c.toUpperCase());

  function MiniEvent(type, init) {
    this.type = String(type);
    this.bubbles = Boolean(init && init.bubbles);
    this.cancelable = Boolean(init && init.cancelable);
    this.defaultPrevented = false;
    this.target = null;
    this.currentTarget = null;
    this.__stopped = false;
  }
  MiniEvent.prototype.preventDefault = function () { if (this.cancelable) this.defaultPrevented = true; };
  MiniEvent.prototype.stopPropagation = function () { this.__stopped = true; this.cancelBubble = true; };
  MiniEvent.prototype.stopImmediatePropagation = function () { this.__stopped = true; this.__immediate = true; };
  const makeEvent = (type, init) => new MiniEvent(type, init);
  const setEventField = (event, key, value) => {
    try { Object.defineProperty(event, key, { value: value, configurable: true, writable: true }); } catch (error) { event[key] = value; }
  };

  const nodeProto = {
    get parentElement() { return this.parentNode && this.parentNode.nodeType === 1 ? this.parentNode : null; },
    get nextSibling() { return siblingAt(this, 1, false); },
    get previousSibling() { return siblingAt(this, -1, false); },
    // React (docs/40) reads ownerDocument to find where to listen for events.
    get ownerDocument() { return documentNode; },
    get nextElementSibling() { return siblingAt(this, 1, true); },
    get previousElementSibling() { return siblingAt(this, -1, true); },
    remove() { if (this.parentNode) this.parentNode.removeChild(this); },
  };
  const siblingAt = (node, step, elementsOnly) => {
    const parent = node.parentNode;
    if (!parent) return null;
    const list = parent.childNodes;
    let index = list.indexOf(node) + step;
    while (index >= 0 && index < list.length) {
      if (!elementsOnly || list[index].nodeType === 1) return list[index];
      index += step;
    }
    return null;
  };

  const createText = (text) => {
    const node = Object.create(nodeProto);
    node.nodeType = 3;
    node.nodeName = "#text";
    node.data = String(text);
    node.parentNode = null;
    Object.defineProperty(node, "textContent", { get() { return this.data; }, set(value) { this.data = String(value); }, enumerable: true });
    Object.defineProperty(node, "nodeValue", { get() { return this.data; }, set(value) { this.data = String(value); } });
    node.cloneNode = function () { return createText(this.data); };
    return node;
  };

  const detach = (node) => { if (node.parentNode) node.parentNode.removeChild(node); };
  const toNodes = (items) => {
    const out = [];
    for (const item of items) {
      if (item && item.nodeType === 11) { for (const child of item.childNodes.slice()) out.push(child); }
      else if (item && (item.nodeType === 1 || item.nodeType === 3)) out.push(item);
      else out.push(createText(String(item)));
    }
    return out;
  };

  const elementProto = Object.create(nodeProto);
  Object.assign(elementProto, {
    appendChild(child) { this.insertBefore(child, null); return child; },
    insertBefore(child, reference) {
      const nodes = toNodes([child]);
      for (const node of nodes) {
        if (node === this || (node.nodeType === 1 && node.contains(this))) throw new Error("HierarchyRequestError: cannot insert an ancestor");
        detach(node);
        const index = reference ? this.childNodes.indexOf(reference) : -1;
        if (index === -1) this.childNodes.push(node);
        else this.childNodes.splice(index, 0, node);
        node.parentNode = this;
      }
      return child;
    },
    append() { for (const node of toNodes(Array.prototype.slice.call(arguments))) this.insertBefore(node, null); },
    prepend() { const first = this.childNodes[0] || null; for (const node of toNodes(Array.prototype.slice.call(arguments))) this.insertBefore(node, first); },
    removeChild(child) {
      const index = this.childNodes.indexOf(child);
      if (index === -1) throw new Error("NotFoundError: node is not a child");
      this.childNodes.splice(index, 1);
      child.parentNode = null;
      return child;
    },
    replaceChild(next, previous) { this.insertBefore(next, previous); this.removeChild(previous); return previous; },
    replaceChildren() {
      for (const child of this.childNodes.slice()) this.removeChild(child);
      this.append.apply(this, arguments);
    },
    replaceWith() {
      const parent = this.parentNode;
      if (!parent) return;
      const reference = this.nextSibling;
      parent.removeChild(this);
      for (const node of toNodes(Array.prototype.slice.call(arguments))) parent.insertBefore(node, reference);
    },
    contains(node) {
      let current = node;
      while (current) { if (current === this) return true; current = current.parentNode; }
      return false;
    },
    hasChildNodes() { return this.childNodes.length > 0; },
    cloneNode(deep) {
      const copy = createElement(this.localName);
      for (const key of Object.keys(this.__attrs)) copy.__attrs[key] = this.__attrs[key];
      if (this.__value !== undefined) copy.__value = this.__value;
      if (this.__checked !== undefined) copy.__checked = this.__checked;
      if (deep) for (const child of this.childNodes) copy.appendChild(child.cloneNode(true));
      return copy;
    },
    getAttribute(name) { const key = String(name).toLowerCase(); return Object.prototype.hasOwnProperty.call(this.__attrs, key) ? this.__attrs[key] : null; },
    setAttribute(name, value) { this.__attrs[String(name).toLowerCase()] = String(value); },
    removeAttribute(name) { delete this.__attrs[String(name).toLowerCase()]; },
    hasAttribute(name) { return Object.prototype.hasOwnProperty.call(this.__attrs, String(name).toLowerCase()); },
    toggleAttribute(name, force) {
      const present = this.hasAttribute(name);
      const next = force === undefined ? !present : Boolean(force);
      if (next) this.setAttribute(name, ""); else this.removeAttribute(name);
      return next;
    },
    getAttributeNames() { return Object.keys(this.__attrs); },
    querySelector(selector) { return queryAll(this, selector, true)[0] || null; },
    querySelectorAll(selector) { return queryAll(this, selector, false); },
    getElementsByTagName(tag) { return queryAll(this, String(tag), false); },
    getElementsByClassName(names) { return queryAll(this, String(names).trim().split(/\s+/).map((name) => "." + name).join(""), false); },
    matches(selector) { return parseSelector(selector).some((chain) => matchesChain(this, chain)); },
    closest(selector) {
      const chains = parseSelector(selector);
      let current = this;
      while (current && current.nodeType === 1) {
        if (chains.some((chain) => matchesChain(current, chain))) return current;
        current = current.parentNode;
      }
      return null;
    },
    addEventListener(type, handler, options) {
      if (typeof handler !== "function" && !(handler && typeof handler.handleEvent === "function")) return;
      const signal = listenerSignal(options);
      if (signal && signal.aborted) return;
      const key = String(type);
      if (!this.__listeners[key]) this.__listeners[key] = [];
      if (this.__listeners[key].some((entry) => entry.handler === handler)) return;
      this.__listeners[key].push({ handler: handler, once: Boolean(options && typeof options === "object" && options.once) });
      if (signal) signal.addEventListener("abort", () => this.removeEventListener(key, handler), { once: true });
    },
    removeEventListener(type, handler) {
      const key = String(type);
      if (!this.__listeners[key]) return;
      this.__listeners[key] = this.__listeners[key].filter((entry) => entry.handler !== handler);
    },
    dispatchEvent(event) { return dispatch(this, event); },
    click() {
      if (this.disabled) return;
      const type = String(this.getAttribute("type") || "").toLowerCase();
      const isCheckable = this.localName === "input" && (type === "checkbox" || type === "radio");
      const previous = this.checked;
      if (isCheckable) {
        if (type === "radio") uncheckRadioGroup(this);
        this.checked = type === "radio" ? true : !previous;
      }
      const event = makeEvent("click", { bubbles: true, cancelable: true });
      const proceed = dispatch(this, event);
      if (isCheckable) {
        if (!proceed) { this.checked = previous; return; }
        if (previous !== this.checked) {
          dispatch(this, makeEvent("input", { bubbles: true }));
          dispatch(this, makeEvent("change", { bubbles: true }));
        }
        return;
      }
      if (!proceed) return;
      const isSubmitter = (this.localName === "button" && (type === "" || type === "submit")) || (this.localName === "input" && type === "submit");
      if (isSubmitter) {
        const form = this.closest("form");
        if (form) dispatch(form, makeEvent("submit", { bubbles: true, cancelable: true }));
      }
      if (this.localName === "button" && type === "reset") {
        const form = this.closest("form");
        if (form) form.reset();
      }
    },
    focus() { documentNode.activeElement = this; },
    blur() { if (documentNode.activeElement === this) documentNode.activeElement = null; },
    reset() {
      if (this.localName !== "form") return;
      for (const control of queryAll(this, "input, textarea, select", false)) {
        delete control.__value;
        delete control.__checked;
      }
      dispatch(this, makeEvent("reset", { bubbles: true, cancelable: true }));
    },
    requestSubmit() { if (this.localName === "form") dispatch(this, makeEvent("submit", { bubbles: true, cancelable: true })); },
  });

  const defineAccessor = (name, get, set) => Object.defineProperty(elementProto, name, { get: get, set: set, enumerable: true, configurable: true });
  defineAccessor("namespaceURI", function () { return "http://www.w3.org/1999/xhtml"; });
  defineAccessor("id", function () { return this.getAttribute("id") || ""; }, function (value) { this.setAttribute("id", value); });
  defineAccessor("className", function () { return this.getAttribute("class") || ""; }, function (value) { this.setAttribute("class", value); });
  defineAccessor("children", function () { return this.childNodes.filter((node) => node.nodeType === 1); });
  defineAccessor("childElementCount", function () { return this.children.length; });
  defineAccessor("firstChild", function () { return this.childNodes[0] || null; });
  defineAccessor("lastChild", function () { return this.childNodes[this.childNodes.length - 1] || null; });
  defineAccessor("firstElementChild", function () { return this.children[0] || null; });
  defineAccessor("lastElementChild", function () { const list = this.children; return list[list.length - 1] || null; });
  defineAccessor("textContent", function () {
    let text = "";
    for (const child of this.childNodes) text += child.textContent;
    return text;
  }, function (value) {
    for (const child of this.childNodes.slice()) this.removeChild(child);
    const text = value === null || value === undefined ? "" : String(value);
    if (text.length > 0) this.appendChild(createText(text));
  });
  defineAccessor("innerText", function () { return this.textContent; }, function (value) { this.textContent = value; });
  defineAccessor("innerHTML", function () { return this.childNodes.map(serialize).join(""); }, function (value) {
    for (const child of this.childNodes.slice()) this.removeChild(child);
    parseHTML(String(value === null || value === undefined ? "" : value), this);
  });
  defineAccessor("outerHTML", function () { return serialize(this); });
  defineAccessor("classList", function () {
    const element = this;
    const read = () => element.className.split(/\s+/).filter(Boolean);
    const write = (list) => { element.className = list.join(" "); };
    return {
      add() { const list = read(); for (const name of arguments) if (list.indexOf(String(name)) === -1) list.push(String(name)); write(list); },
      remove() { const names = Array.prototype.map.call(arguments, String); write(read().filter((name) => names.indexOf(name) === -1)); },
      contains(name) { return read().indexOf(String(name)) !== -1; },
      toggle(name, force) {
        const has = read().indexOf(String(name)) !== -1;
        const next = force === undefined ? !has : Boolean(force);
        if (next && !has) this.add(name);
        if (!next && has) this.remove(name);
        return next;
      },
      replace(previous, next) { const list = read(); const index = list.indexOf(String(previous)); if (index === -1) return false; list[index] = String(next); write(list); return true; },
      get length() { return read().length; },
      item(index) { return read()[index] || null; },
      toString() { return element.className; },
    };
  });
  defineAccessor("dataset", function () {
    const element = this;
    if (typeof Proxy !== "function") {
      const snapshot = {};
      for (const key of Object.keys(element.__attrs)) if (key.indexOf("data-") === 0) snapshot[dataToCamel(key)] = element.__attrs[key];
      return snapshot;
    }
    return new Proxy({}, {
      get(target, key) { return typeof key === "string" ? (element.getAttribute(camelToData(key)) === null ? undefined : element.getAttribute(camelToData(key))) : undefined; },
      set(target, key, value) { element.setAttribute(camelToData(key), value); return true; },
      has(target, key) { return element.hasAttribute(camelToData(key)); },
      deleteProperty(target, key) { element.removeAttribute(camelToData(key)); return true; },
      ownKeys() { return Object.keys(element.__attrs).filter((key) => key.indexOf("data-") === 0).map(dataToCamel); },
      getOwnPropertyDescriptor(target, key) {
        const value = element.getAttribute(camelToData(key));
        return value === null ? undefined : { value: value, enumerable: true, configurable: true, writable: true };
      },
    });
  });
  defineAccessor("value", function () {
    if (this.localName === "select") {
      const options = queryAll(this, "option", false);
      const chosen = options.find((option) => option.selected) || options[0];
      return chosen ? chosen.value : "";
    }
    if (this.localName === "option") return this.hasAttribute("value") ? this.getAttribute("value") : this.textContent.trim();
    if (this.__value !== undefined) return this.__value;
    if (this.localName === "textarea") return this.textContent;
    const type = String(this.getAttribute("type") || "").toLowerCase();
    if (this.hasAttribute("value")) return this.getAttribute("value");
    return type === "checkbox" || type === "radio" ? "on" : "";
  }, function (value) {
    if (this.localName === "select") {
      for (const option of queryAll(this, "option", false)) option.selected = option.value === String(value);
      return;
    }
    if (this.localName === "option") { this.setAttribute("value", value); return; }
    this.__value = value === null || value === undefined ? "" : String(value);
  });
  defineAccessor("defaultValue", function () { return this.getAttribute("value") || ""; }, function (value) { this.setAttribute("value", value); });
  defineAccessor("valueAsNumber", function () { const text = this.value; return text === "" ? NaN : Number(text); }, function (value) { this.value = String(value); });
  defineAccessor("checked", function () { return this.__checked !== undefined ? this.__checked : this.hasAttribute("checked"); }, function (value) { this.__checked = Boolean(value); });
  defineAccessor("selected", function () { return this.__selected !== undefined ? this.__selected : this.hasAttribute("selected"); }, function (value) { this.__selected = Boolean(value); });
  defineAccessor("form", function () { return this.closest("form"); });
  defineAccessor("elements", function () { return queryAll(this, "input, select, textarea, button", false); });
  defineAccessor("options", function () { return queryAll(this, "option", false); });
  for (const attr of BOOLEAN_ATTRS) {
    if (attr === "selected") continue;
    const prop = attr === "readonly" ? "readOnly" : attr;
    defineAccessor(prop, function () { return this.hasAttribute(attr); }, function (value) { if (value) this.setAttribute(attr, ""); else this.removeAttribute(attr); });
  }
  for (const prop of Object.keys(REFLECTED_ATTRS)) {
    const attr = REFLECTED_ATTRS[prop];
    defineAccessor(prop, function () {
      const value = this.getAttribute(attr);
      if (prop === "type" && value === null) return this.localName === "button" ? "submit" : this.localName === "input" ? "text" : "";
      return value === null ? "" : value;
    }, function (value) { this.setAttribute(attr, value); });
  }

  const uncheckRadioGroup = (input) => {
    const name = input.getAttribute("name");
    if (!name) return;
    let scope = input.closest("form");
    if (!scope) { scope = input; while (scope.parentNode) scope = scope.parentNode; }
    for (const other of queryAll(scope, "input", false)) {
      if (other !== input && String(other.getAttribute("type")).toLowerCase() === "radio" && other.getAttribute("name") === name) other.checked = false;
    }
  };

  const createElement = (tagName) => {
    const element = Object.create(elementProto);
    const local = String(tagName).toLowerCase();
    element.nodeType = 1;
    element.localName = local;
    element.tagName = local.toUpperCase();
    element.nodeName = element.tagName;
    element.childNodes = [];
    element.parentNode = null;
    element.__attrs = {};
    element.__listeners = Object.create(null);
    element.style = { setProperty(name, value) { this[name] = String(value); }, removeProperty(name) { delete this[name]; }, getPropertyValue(name) { return this[name] || ""; } };
    element.onclick = null;
    element.oninput = null;
    element.onchange = null;
    element.onsubmit = null;
    element.onkeydown = null;
    return element;
  };

  // An AbortSignal passed as { signal } removes the listener when it aborts,
  // as in browsers. Duck-typed: the AbortController prelude may load later.
  const listenerSignal = (options) => {
    const signal = options && typeof options === "object" ? options.signal : undefined;
    return signal && typeof signal.addEventListener === "function" ? signal : undefined;
  };

  const callListeners = (node, event) => {
    setEventField(event, "currentTarget", node);
    const entries = (node.__listeners && node.__listeners[event.type]) || [];
    for (const entry of entries.slice()) {
      if (entry.once) node.removeEventListener(event.type, entry.handler);
      if (typeof entry.handler === "function") entry.handler.call(node, event);
      else entry.handler.handleEvent(event);
      if (event.__immediate) return;
    }
    const property = node["on" + event.type];
    if (typeof property === "function") property.call(node, event);
  };
  const dispatch = (target, event) => {
    setEventField(event, "target", target);
    const path = [];
    let current = target;
    while (current) { path.push(current); current = current.parentNode; }
    for (let index = 0; index < path.length; index += 1) {
      if (index > 0 && !event.bubbles) break;
      callListeners(path[index], event);
      if (event.__stopped || event.cancelBubble === true) break;
    }
    setEventField(event, "currentTarget", null);
    return !event.defaultPrevented;
  };

  const serialize = (node) => {
    if (node.nodeType === 3) return escapeText(node.data);
    let attrs = "";
    for (const key of Object.keys(node.__attrs)) attrs += " " + key + (node.__attrs[key] === "" ? "" : '="' + escapeAttr(node.__attrs[key]) + '"');
    const open = "<" + node.localName + attrs + ">";
    if (VOID[node.localName]) return open;
    return open + node.childNodes.map(serialize).join("") + "</" + node.localName + ">";
  };

  const parseAttributes = (source, element) => {
    const pattern = /([^\s"'>\/=]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>]+)))?/g;
    let match;
    while ((match = pattern.exec(source))) {
      const value = match[2] !== undefined ? match[2] : match[3] !== undefined ? match[3] : match[4] !== undefined ? match[4] : "";
      element.setAttribute(match[1], decode(value));
    }
  };
  const IMPLIED_END = { li: ["li"], option: ["option"], tr: ["tr", "td", "th"], td: ["td", "th"], th: ["td", "th"], p: ["p"], dt: ["dt", "dd"], dd: ["dt", "dd"] };
  const parseHTML = (html, parent) => {
    const stack = [parent];
    const pattern = /<!--[\s\S]*?-->|<!doctype[^>]*>|<\/([a-zA-Z][\w-]*)\s*>|<([a-zA-Z][\w-]*)((?:\s+[^\s"'>\/=]+(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s"'=<>]+))?)*)\s*(\/?)>|([^<]+)|(<)/gi;
    let match;
    while ((match = pattern.exec(html))) {
      const top = stack[stack.length - 1];
      if (match[1]) {
        const name = match[1].toLowerCase();
        for (let index = stack.length - 1; index > 0; index -= 1) {
          if (stack[index].localName === name) { stack.length = index; break; }
        }
      } else if (match[2]) {
        const name = match[2].toLowerCase();
        const implied = IMPLIED_END[name];
        if (implied && stack.length > 1 && implied.indexOf(stack[stack.length - 1].localName) !== -1) stack.pop();
        const element = createElement(name);
        parseAttributes(match[3] || "", element);
        stack[stack.length - 1].appendChild(element);
        if (RAW_TEXT[name]) {
          const closing = html.toLowerCase().indexOf("</" + name, pattern.lastIndex);
          const end = closing === -1 ? html.length : closing;
          const text = html.slice(pattern.lastIndex, end);
          if (text.length > 0) element.appendChild(createText(name === "textarea" || name === "title" ? decode(text) : text));
          const after = closing === -1 ? html.length : html.indexOf(">", closing) + 1;
          pattern.lastIndex = after > 0 ? after : html.length;
        } else if (!VOID[name] && !match[4]) {
          stack.push(element);
        }
      } else if (match[5] !== undefined) {
        top.appendChild(createText(decode(match[5])));
      } else if (match[6]) {
        top.appendChild(createText("<"));
      }
    }
  };

  const parseCompound = (text) => {
    const compound = { tag: null, ids: [], classes: [], attrs: [], pseudos: [] };
    const pattern = /^(\*|[a-zA-Z][\w-]*)|#([\w-]+)|\.([\w-]+)|\[\s*([\w-]+)\s*(?:([~|^$*]?=)\s*(?:"([^"]*)"|'([^']*)'|([^\]\s]+)))?\s*\]|:([\w-]+)/g;
    let match;
    let consumed = 0;
    while ((match = pattern.exec(text))) {
      if (match.index !== consumed) throw new Error("Unsupported selector: " + text);
      consumed = pattern.lastIndex;
      if (match[1]) compound.tag = match[1] === "*" ? null : match[1].toLowerCase();
      else if (match[2]) compound.ids.push(match[2]);
      else if (match[3]) compound.classes.push(match[3]);
      else if (match[4]) compound.attrs.push({ name: match[4].toLowerCase(), op: match[5] || null, value: match[6] !== undefined ? match[6] : match[7] !== undefined ? match[7] : match[8] });
      else if (match[9]) compound.pseudos.push(match[9]);
    }
    if (consumed !== text.length) throw new Error("Unsupported selector: " + text);
    return compound;
  };
  const parseSelector = (selector) => String(selector).split(",").map((group) => {
    const tokens = group.trim().replace(/\s*>\s*/g, " > ").split(/\s+/).filter(Boolean);
    const chain = [];
    let combinator = " ";
    for (const token of tokens) {
      if (token === ">") { combinator = ">"; continue; }
      chain.push({ combinator: combinator, compound: parseCompound(token) });
      combinator = " ";
    }
    if (chain.length === 0) throw new Error("Empty selector");
    return chain;
  });
  const matchesCompound = (element, compound) => {
    if (!element || element.nodeType !== 1) return false;
    if (compound.tag && element.localName !== compound.tag) return false;
    for (const id of compound.ids) if (element.id !== id) return false;
    if (compound.classes.length) {
      const classes = element.className.split(/\s+/);
      for (const name of compound.classes) if (classes.indexOf(name) === -1) return false;
    }
    for (const attr of compound.attrs) {
      const value = element.getAttribute(attr.name);
      if (value === null) return false;
      if (attr.op === "=" && value !== attr.value) return false;
      if (attr.op === "~=" && value.split(/\s+/).indexOf(attr.value) === -1) return false;
      if (attr.op === "^=" && value.indexOf(attr.value) !== 0) return false;
      if (attr.op === "$=" && value.slice(-attr.value.length) !== attr.value) return false;
      if (attr.op === "*=" && value.indexOf(attr.value) === -1) return false;
    }
    for (const pseudo of compound.pseudos) {
      if (pseudo === "checked" && !element.checked && !element.selected) return false;
      else if (pseudo === "disabled" && !element.disabled) return false;
      else if (pseudo === "enabled" && element.disabled) return false;
      else if (pseudo === "first-child" && element.previousElementSibling) return false;
      else if (pseudo === "last-child" && element.nextElementSibling) return false;
      else if (["checked", "disabled", "enabled", "first-child", "last-child"].indexOf(pseudo) === -1) throw new Error("Unsupported selector pseudo-class :" + pseudo);
    }
    return true;
  };
  const matchesChain = (element, chain, scope) => {
    let index = chain.length - 1;
    if (!matchesCompound(element, chain[index].compound)) return false;
    let current = element;
    while (index > 0) {
      const combinator = chain[index].combinator;
      index -= 1;
      if (combinator === ">") {
        current = current.parentNode;
        if (!current || current === scope || !matchesCompound(current, chain[index].compound)) return false;
      } else {
        current = current.parentNode;
        while (current && current !== scope && !matchesCompound(current, chain[index].compound)) current = current.parentNode;
        if (!current || current === scope) return false;
      }
    }
    return true;
  };
  const queryAll = (root, selector, firstOnly) => {
    const chains = parseSelector(selector);
    const out = [];
    const walk = (node) => {
      for (const child of node.childNodes) {
        if (child.nodeType !== 1) continue;
        if (chains.some((chain) => matchesChain(child, chain, null))) {
          out.push(child);
          if (firstOnly) return true;
        }
        if (walk(child) && firstOnly) return true;
      }
      return false;
    };
    walk(root);
    return out;
  };

  const body = createElement("body");
  const previewRoot = createElement("div");
  previewRoot.id = "preview-root";
  body.appendChild(previewRoot);
  const html = createElement("html");
  html.appendChild(body);
  const documentListeners = Object.create(null);
  const documentNode = {
    nodeType: 9,
    nodeName: "#document",
    ownerDocument: null,
    // React checks "oninput" in document to choose its input events. Without
    // it, React falls back to old events and typing never reaches onChange.
    oninput: null,
    onchange: null,
    body: body,
    documentElement: html,
    activeElement: null,
    childNodes: [html],
    getElementById(id) {
      const key = String(id);
      if (key === "preview-root") return previewRoot;
      const walk = (node) => {
        for (const child of node.childNodes) {
          if (child.nodeType !== 1) continue;
          if (child.id === key) return child;
          const found = walk(child);
          if (found) return found;
        }
        return null;
      };
      return walk(body);
    },
    createElement(tag) { return createElement(tag); },
    createTextNode(text) { return createText(text); },
    createDocumentFragment() {
      const fragment = createElement("#fragment");
      fragment.nodeType = 11;
      return fragment;
    },
    querySelector(selector) { return queryAll(body, selector, true)[0] || null; },
    querySelectorAll(selector) { return queryAll(body, selector, false); },
    getElementsByTagName(tag) { return queryAll(body, String(tag), false); },
    getElementsByClassName(names) { return body.getElementsByClassName(names); },
    addEventListener(type, handler, options) {
      const signal = listenerSignal(options);
      if (signal && signal.aborted) return;
      const key = String(type);
      (documentListeners[key] = documentListeners[key] || []).push(handler);
      if (signal) signal.addEventListener("abort", () => documentNode.removeEventListener(key, handler), { once: true });
    },
    removeEventListener(type, handler) { const key = String(type); documentListeners[key] = (documentListeners[key] || []).filter((entry) => entry !== handler); },
    dispatchEvent(event) { for (const handler of (documentListeners[event.type] || []).slice()) handler(event); return !event.defaultPrevented; },
    __Event: MiniEvent,
  };
  return documentNode;
})`

/**
 * Browser globals that libraries test for. A page's global object is its
 * window, and React checks iframes with instanceof HTMLIFrameElement; the
 * minimal document has no iframes, so nothing is ever an instance.
 */
const MINIMAL_WINDOW_GLOBALS = `if (typeof globalThis.window === "undefined") globalThis.window = globalThis;\nif (typeof globalThis.HTMLIFrameElement !== "function") globalThis.HTMLIFrameElement = function HTMLIFrameElement() {};\n`

/** Prelude prepended inside the QuickJS sandbox before learner source. */
export function minimalDomPrelude(): string {
  // Assign globalThis.document so linked multi-file factories (and probes) share
  // the same minimal document as classic single-buffer DOM challenges.
  return `"use strict";\nconst document = ${MINIMAL_DOM_FACTORY}();\nglobalThis.document = document;\nif (typeof globalThis.Event !== "function") globalThis.Event = document.__Event;\n${MINIMAL_WINDOW_GLOBALS}`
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
  const added = (['window', 'HTMLIFrameElement'] as const).filter((name) => !(name in globalThis))
  new Function(MINIMAL_WINDOW_GLOBALS)()
  return () => {
    for (const name of added) Reflect.deleteProperty(globalThis, name)
    if (previous) Object.defineProperty(globalThis, 'document', previous)
    else Reflect.deleteProperty(globalThis, 'document')
  }
}
