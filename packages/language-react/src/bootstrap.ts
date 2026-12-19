import { RENDERS_HARNESS } from './harness'
import { REACT_MODULES_GLOBAL } from './modules'

/** The React version the runtime provides. package.json pins the same one. */
export const REACT_VERSION = '18.3.1'

/** The production builds of React and React DOM, as text. */
export interface ReactSources {
  react: string
  reactDom: string
}

/**
 * Script that loads React in the sandbox. It runs after the document and, in
 * evaluation, after the deterministic clock.
 *
 * React's scheduler picks setImmediate or MessageChannel when they exist and
 * setTimeout otherwise. Both are hidden while React loads, so React always
 * schedules with setTimeout. In evaluation that is the deterministic clock,
 * so the browser, Node and QuickJS finish updates the same way; in the
 * preview it is the real setTimeout.
 */
export function reactBootstrap(sources: ReactSources): string {
  return `;(function () {
  var g = globalThis;
  var hidden = {};
  ["setImmediate", "MessageChannel"].forEach(function (name) {
    if (typeof g[name] !== "undefined") { hidden[name] = g[name]; g[name] = undefined; }
  });
  var addedSelf = typeof g.self === "undefined";
  if (addedSelf) g.self = g;
  try {
    (function () {
${sources.react}
    }).call(g);
    (function () {
${sources.reactDom}
    }).call(g);
  } finally {
    Object.keys(hidden).forEach(function (name) { g[name] = hidden[name]; });
    if (addedSelf) delete g.self;
  }
  var React = g.React;
  var ReactDOM = g.ReactDOM;
  // The automatic JSX runtime, built on createElement: key and ref are read
  // from the props, and children stay in props.children.
  var jsx = function (type, config, maybeKey) {
    var props = {};
    for (var name in config) if (Object.prototype.hasOwnProperty.call(config, name)) props[name] = config[name];
    if (maybeKey !== undefined) props.key = maybeKey;
    return React.createElement(type, props);
  };
  g.${REACT_MODULES_GLOBAL} = {
    "react": React,
    "react/jsx-runtime": { jsx: jsx, jsxs: jsx, Fragment: React.Fragment },
    "react-dom": ReactDOM,
    "react-dom/client": { createRoot: ReactDOM.createRoot, hydrateRoot: ReactDOM.hydrateRoot }
  };
})();
${RENDERS_HARNESS}
`
}
