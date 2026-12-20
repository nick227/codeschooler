/**
 * The `renders` check helper (docs/40). It runs inside the learner's sandbox
 * in every host: the browser's DOM Check frame, Node with the minimal
 * document, and the server's QuickJS. It mounts one component, runs the
 * authored steps the way a user would, and returns the first failure as a
 * plain sentence, or no failures.
 *
 * Elements are found by role and accessible name, by label, by exact text, or
 * by CSS selector. React updates are finished by stepping the deterministic
 * clock, which React's scheduler uses in evaluation (see bootstrap.ts).
 */
export const RENDERS_HARNESS = String.raw`
globalThis.__ct_renders = async function (Component, componentName, spec) {
  var React = globalThis.React;
  var ReactDOM = globalThis.ReactDOM;
  if (typeof Component !== "function") return { failures: ["Define a component named " + componentName + "."], missing: true };

  var ROLE_WORDS = {
    button: ["button", "buttons"], link: ["link", "links"], textbox: ["text box", "text boxes"],
    searchbox: ["search box", "search boxes"], spinbutton: ["number field", "number fields"],
    checkbox: ["checkbox", "checkboxes"], radio: ["radio button", "radio buttons"], combobox: ["select", "selects"],
    heading: ["heading", "headings"], listitem: ["list item", "list items"], list: ["list", "lists"],
    img: ["image", "images"], form: ["form", "forms"], paragraph: ["paragraph", "paragraphs"],
    row: ["row", "rows"], cell: ["cell", "cells"], columnheader: ["column header", "column headers"],
    table: ["table", "tables"], dialog: ["dialog", "dialogs"], navigation: ["navigation", "navigations"]
  };
  var spies = {};
  var container = document.createElement("div");
  document.body.appendChild(container);
  var root = null;
  var renderError = null;

  var collapse = function (text) { return String(text == null ? "" : text).replace(/\s+/g, " ").trim(); };
  var tagOf = function (el) { return String(el.tagName || el.nodeName || "").toLowerCase(); };
  var typeOf = function (el) { return String(el.getAttribute("type") || "text").toLowerCase(); };
  var elements = function () {
    var out = [];
    (function walk(node) {
      var kids = node.childNodes || [];
      for (var i = 0; i < kids.length; i++) if (kids[i].nodeType === 1) { out.push(kids[i]); walk(kids[i]); }
    })(container);
    return out;
  };
  var roleOf = function (el) {
    var explicit = el.getAttribute("role");
    if (explicit) return explicit;
    var tag = tagOf(el);
    if (tag === "button") return "button";
    if (tag === "a") return el.getAttribute("href") !== null ? "link" : null;
    if (tag === "input") {
      var type = typeOf(el);
      if (type === "button" || type === "submit" || type === "reset") return "button";
      if (type === "checkbox") return "checkbox";
      if (type === "radio") return "radio";
      if (type === "number") return "spinbutton";
      if (type === "search") return "searchbox";
      if (["text", "email", "tel", "url", "password"].indexOf(type) >= 0) return "textbox";
      return null;
    }
    if (tag === "textarea") return "textbox";
    if (tag === "select") return "combobox";
    if (/^h[1-6]$/.test(tag)) return "heading";
    var implicit = { li: "listitem", ul: "list", ol: "list", img: "img", form: "form", p: "paragraph", tr: "row", td: "cell", th: "columnheader", table: "table", dialog: "dialog", nav: "navigation" };
    return implicit[tag] || null;
  };
  // A label's text, leaving out the control inside it (a select's options are not part of its name).
  var textWithout = function (node, skip) {
    var parts = [];
    (function walk(current) {
      var kids = current.childNodes || [];
      for (var i = 0; i < kids.length; i++) {
        if (kids[i] === skip) continue;
        if (kids[i].nodeType === 3) parts.push(kids[i].data);
        else if (kids[i].nodeType === 1) walk(kids[i]);
      }
    })(node);
    return collapse(parts.join(" "));
  };
  var labelOf = function (el) {
    var aria = el.getAttribute("aria-label");
    if (aria) return collapse(aria);
    var id = el.getAttribute("id");
    var labels = elements().filter(function (item) { return tagOf(item) === "label"; });
    for (var i = 0; i < labels.length; i++) {
      if ((id && labels[i].getAttribute("for") === id) || (labels[i] !== el && labels[i].contains(el))) return textWithout(labels[i], el);
    }
    return null;
  };
  var nameOf = function (el) {
    var aria = el.getAttribute("aria-label");
    if (aria) return collapse(aria);
    var tag = tagOf(el);
    if (tag === "input" || tag === "textarea" || tag === "select") {
      var label = labelOf(el);
      if (label !== null) return label;
      if (tag === "input" && ["button", "submit", "reset"].indexOf(typeOf(el)) >= 0) return collapse(el.getAttribute("value"));
      return collapse(el.getAttribute("placeholder"));
    }
    if (tag === "img") return collapse(el.getAttribute("alt"));
    return collapse(el.textContent);
  };
  var find = function (target) {
    var all = elements();
    if (target.selector) return Array.prototype.slice.call(container.querySelectorAll(target.selector));
    if (target.role) return all.filter(function (el) { return roleOf(el) === target.role && (target.name === undefined || nameOf(el) === target.name); });
    if (target.label) return all.filter(function (el) { return labelOf(el) === target.label && tagOf(el) !== "label"; });
    if (target.text !== undefined) {
      var matches = all.filter(function (el) { return collapse(el.textContent) === target.text; });
      // The innermost element: drop any match that contains another match.
      return matches.filter(function (el) { return !matches.some(function (other) { return other !== el && el.contains(other); }); });
    }
    return [];
  };
  // "the button" for one element, "buttons" for several; counted is "1 button", with no article.
  var describe = function (target, many, counted) {
    var the = counted ? "" : "the ";
    if (target.selector) return (many ? "elements" : the + "element") + ' matching "' + target.selector + '"';
    if (target.role) {
      var words = ROLE_WORDS[target.role] || [target.role, target.role + " elements"];
      return (many ? words[1] : the + words[0]) + (target.name !== undefined ? ' "' + target.name + '"' : "");
    }
    if (target.label) return (many ? "fields" : the + "field") + ' labelled "' + target.label + '"';
    return (many ? "elements" : the + "element") + ' with the text "' + target.text + '"';
  };
  var one = function (target) {
    var found = find(target);
    if (found.length === 0) throw new Error("Could not find " + describe(target, false) + ".");
    if (found.length > 1) throw new Error("Found " + found.length + " " + describe(target, true) + "; expected exactly one.");
    return found[0];
  };
  var quote = function (value) { return JSON.stringify(value); };
  var settle = async function () {
    for (var i = 0; i < 20; i++) {
      if (globalThis.__ct_timers) globalThis.__ct_timers.runPending();
      await Promise.resolve();
      await Promise.resolve();
    }
    if (renderError) {
      var error = renderError;
      renderError = null;
      throw new Error(componentName + " threw an error while rendering: " + (error && error.message ? error.message : String(error)));
    }
  };
  var materialize = function (value) {
    if (Array.isArray(value)) return value.map(materialize);
    if (value && typeof value === "object") {
      var keys = Object.keys(value);
      if (keys.length === 1 && typeof value.$spy === "string") {
        var calls = [];
        spies[value.$spy] = calls;
        return function () { calls.push(Array.prototype.slice.call(arguments)); };
      }
      var out = {};
      for (var i = 0; i < keys.length; i++) out[keys[i]] = materialize(value[keys[i]]);
      return out;
    }
    return value;
  };

  class Boundary extends React.Component {
    constructor(props) { super(props); this.state = { failed: false }; }
    static getDerivedStateFromError() { return { failed: true }; }
    componentDidCatch(error) { renderError = error; }
    render() { return this.state.failed ? null : this.props.children; }
  }
  var render = function (props) {
    ReactDOM.flushSync(function () { root.render(React.createElement(Boundary, null, React.createElement(Component, props))); });
  };
  var setValue = function (el, value) {
    // Set the value through the element's own setter, as typing does, so
    // React sees the change.
    var proto = Object.getPrototypeOf(el);
    while (proto && !Object.getOwnPropertyDescriptor(proto, "value")) proto = Object.getPrototypeOf(proto);
    var descriptor = proto && Object.getOwnPropertyDescriptor(proto, "value");
    if (descriptor && descriptor.set) descriptor.set.call(el, value);
    else el.value = value;
  };
  var act = async function (verb, target, action) {
    var el = one(target);
    try { action(el); } catch (error) {
      throw new Error(verb + " " + describe(target, false) + " threw an error: " + (error && error.message ? error.message : String(error)));
    }
    await settle();
  };

  var assert = function (assertion) {
    var key = Object.keys(assertion)[0];
    var spec = assertion[key];
    if (key === "absent") {
      if (find(spec).length > 0) throw new Error("Expected " + describe(spec, false) + " not to be on the page, but it is.");
      return;
    }
    if (key === "count") {
      var count = find(spec).length;
      if (count !== spec.equals) throw new Error("Expected " + spec.equals + " " + describe(spec, spec.equals !== 1, true) + ", but found " + count + ".");
      return;
    }
    if (key === "called") {
      var calls = spies[spec.spy] || [];
      if (spec.times !== undefined && calls.length !== spec.times) {
        throw new Error("Expected " + spec.spy + " to be called " + spec.times + (spec.times === 1 ? " time" : " times") + ", but it was called " + calls.length + (calls.length === 1 ? " time." : " times."));
      }
      if (spec.calls !== undefined && JSON.stringify(calls) !== JSON.stringify(spec.calls)) {
        throw new Error("Expected " + spec.spy + " to be called with " + quote(spec.calls) + ", but it was called with " + quote(calls) + ".");
      }
      return;
    }
    if (key === "activeTimers") {
      var active = globalThis.__ct_timers ? globalThis.__ct_timers.activeCount() : 0;
      if (active !== spec) throw new Error("Expected " + spec + (spec === 1 ? " timer" : " timers") + " to be running, but " + active + (active === 1 ? " is." : " are."));
      return;
    }
    var el = one(spec);
    var what = describe(spec, false);
    if (key === "hasText") {
      var text = collapse(el.textContent);
      if (spec.equals !== undefined && text !== spec.equals) throw new Error("Expected " + what + " to read " + quote(spec.equals) + ", but it reads " + quote(text) + ".");
      if (spec.contains !== undefined && text.indexOf(spec.contains) < 0) throw new Error("Expected " + what + " to include " + quote(spec.contains) + ", but it reads " + quote(text) + ".");
    } else if (key === "hasValue") {
      if (String(el.value) !== spec.equals) throw new Error("Expected " + what + " to contain " + quote(spec.equals) + ", but it contains " + quote(String(el.value)) + ".");
    } else if (key === "isChecked") {
      if (Boolean(el.checked) !== spec.equals) throw new Error("Expected " + what + " to be " + (spec.equals ? "checked" : "unchecked") + ".");
    } else if (key === "isDisabled") {
      if (Boolean(el.disabled) !== spec.equals) throw new Error("Expected " + what + " to be " + (spec.equals ? "disabled" : "enabled") + ".");
    } else if (key === "hasAttribute") {
      var actual = el.getAttribute(spec.attribute);
      if (actual !== spec.equals) {
        var has = actual === null ? "no " + spec.attribute + " attribute" : spec.attribute + "=" + quote(actual);
        throw new Error("Expected " + what + " to have " + (spec.equals === null ? "no " + spec.attribute + " attribute" : spec.attribute + "=" + quote(spec.equals)) + ", but it has " + has + ".");
      }
    }
  };

  var props = materialize(spec.props || {});
  var steps = (spec.steps || []).concat(spec.expect ? [{ expect: spec.expect }] : []);
  try {
    root = ReactDOM.createRoot(container);
    render(props);
    await settle();
    for (var i = 0; i < steps.length; i++) {
      var step = steps[i];
      if (step.click) {
        await act("Clicking", step.click, function (el) {
          if (el.disabled) throw new Error("it is disabled");
          el.click();
        });
      } else if (step.type) {
        await act("Typing in", step.type, function (el) {
          setValue(el, step.type.value);
          el.dispatchEvent(new Event("input", { bubbles: true }));
        });
      } else if (step.select) {
        await act("Choosing in", step.select, function (el) {
          setValue(el, step.select.value);
          el.dispatchEvent(new Event("change", { bubbles: true }));
        });
      } else if (step.submit) {
        await act("Submitting", step.submit, function (el) {
          el.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
        });
      } else if (step.wait !== undefined) {
        if (globalThis.__ct_timers) globalThis.__ct_timers.advance(step.wait);
        await settle();
      } else if (step.rerender) {
        props = materialize(step.rerender.props || {});
        render(props);
        await settle();
      } else if (step.unmount) {
        ReactDOM.flushSync(function () { root.unmount(); });
        root = null;
        await settle();
      } else if (step.expect) {
        for (var j = 0; j < step.expect.length; j++) assert(step.expect[j]);
      }
    }
    return { failures: [] };
  } catch (error) {
    return { failures: [error && error.message ? error.message : String(error)] };
  } finally {
    try { if (root) ReactDOM.flushSync(function () { root.unmount(); }); } catch (error) {}
    if (container.parentNode) container.parentNode.removeChild(container);
  }
};
`
