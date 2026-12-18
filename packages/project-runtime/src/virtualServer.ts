/**
 * `virtual:server` — an educational, in-browser HTTP server simulation.
 *
 * This is NOT Node.js. Learner "server" files run in the same sandboxed
 * JavaScript realm as the client (Worker, opaque iframe, or QuickJS), and
 * `fetch('/api/...')` calls in client modules are routed to the registered
 * app through the linker. There are no sockets, no real network and no
 * persistence beyond the in-memory data the learner's server code keeps.
 *
 * The module source below is linked like any learner module, so the exact
 * same code runs in preview, browser Judgment and server QuickJS Judgment.
 */
export const VIRTUAL_SERVER_SPECIFIER = 'virtual:server'

export const VIRTUAL_SERVER_SOURCE = String.raw`
const STATUS_TEXT = {
  200: "OK", 201: "Created", 204: "No Content", 400: "Bad Request", 401: "Unauthorized",
  403: "Forbidden", 404: "Not Found", 405: "Method Not Allowed", 409: "Conflict",
  422: "Unprocessable Entity", 429: "Too Many Requests", 500: "Internal Server Error",
};
const NETWORK_DISABLED = "Network access is disabled. This project uses a simulated server — request a path like /api/items.";
let connected = null;
let connectedOptions = {};
const serverLog = [];

function escapeRegex(text) {
  return text.replace(/[.*+?^$(){}|[\]\\]/g, "\\$&");
}

function compilePath(pattern, prefixOnly) {
  const keys = [];
  const trimmed = String(pattern).replace(/\/+$/, "") || "/";
  const body = trimmed === "/" ? "" : trimmed.split("/").map((segment) => {
    if (segment.charAt(0) === ":") { keys.push(segment.slice(1)); return "([^/]+)"; }
    if (segment === "*") return ".*";
    return escapeRegex(segment);
  }).join("/");
  const regex = new RegExp("^" + body + (prefixOnly ? "(?:/.*)?$" : "/?$"));
  return { keys: keys, regex: regex };
}

function parseUrl(url) {
  const text = String(url);
  const hashless = text.split("#")[0];
  const index = hashless.indexOf("?");
  const path = index === -1 ? hashless : hashless.slice(0, index);
  const query = {};
  if (index !== -1) {
    for (const pair of hashless.slice(index + 1).split("&")) {
      if (!pair) continue;
      const eq = pair.indexOf("=");
      const key = decodeURIComponent((eq === -1 ? pair : pair.slice(0, eq)).replace(/\+/g, " "));
      const value = eq === -1 ? "" : decodeURIComponent(pair.slice(eq + 1).replace(/\+/g, " "));
      query[key] = value;
    }
  }
  return { path: path || "/", query: query };
}

function lowerHeaders(headers) {
  const out = {};
  if (!headers) return out;
  if (typeof headers.forEach === "function" && typeof headers.get === "function") {
    headers.forEach((value, key) => { out[String(key).toLowerCase()] = String(value); });
    return out;
  }
  for (const key of Object.keys(headers)) out[key.toLowerCase()] = String(headers[key]);
  return out;
}

function log(message) {
  serverLog.push(message);
  if (serverLog.length > 200) serverLog.shift();
  if (connectedOptions.log !== false && typeof console !== "undefined") console.log("[server] " + message);
}

function createResponseRecorder() {
  const res = {
    statusCode: 200,
    headers: {},
    body: "",
    finished: false,
    status(code) {
      const value = Number(code);
      if (!Number.isInteger(value) || value < 100 || value > 599) throw new Error("res.status() needs an HTTP status code between 100 and 599");
      res.statusCode = value;
      return res;
    },
    set(name, value) { res.headers[String(name).toLowerCase()] = String(value); return res; },
    get(name) { return res.headers[String(name).toLowerCase()]; },
    json(value) {
      if (res.finished) throw new Error("A response was already sent for this request");
      res.headers["content-type"] = "application/json";
      res.body = value === undefined ? "" : JSON.stringify(value);
      res.finished = true;
      return res;
    },
    send(value) {
      if (res.finished) throw new Error("A response was already sent for this request");
      if (value !== null && typeof value === "object") return res.json(value);
      if (!res.headers["content-type"]) res.headers["content-type"] = "text/plain";
      res.body = value === undefined ? "" : String(value);
      res.finished = true;
      return res;
    },
    end() { if (!res.finished) { res.finished = true; } return res; },
    sendStatus(code) { res.status(code); return res.send(STATUS_TEXT[code] || String(code)); },
  };
  return res;
}

function parseBody(body, headers) {
  if (body === undefined || body === null) return undefined;
  if (typeof body !== "string") return body;
  const type = headers["content-type"] || "";
  if (type.indexOf("json") !== -1 || /^\s*[{[]/.test(body)) {
    try { return JSON.parse(body); } catch (error) { return { __invalidJson: true, raw: body }; }
  }
  return body;
}

export function createServer() {
  const layers = [];
  const add = (method, path, handlers) => {
    if (typeof path !== "string" || path.charAt(0) !== "/") throw new Error("Route paths must start with / (got " + String(path) + ")");
    const compiled = compilePath(path, method === null);
    for (const handler of handlers) {
      if (typeof handler !== "function") throw new Error("Route handlers must be functions (" + (method || "USE") + " " + path + ")");
      layers.push({ method: method, path: path, keys: compiled.keys, regex: compiled.regex, handler: handler, isRoute: method !== null });
    }
    return app;
  };
  const app = {
    get(path) { return add("GET", path, Array.prototype.slice.call(arguments, 1)); },
    post(path) { return add("POST", path, Array.prototype.slice.call(arguments, 1)); },
    put(path) { return add("PUT", path, Array.prototype.slice.call(arguments, 1)); },
    patch(path) { return add("PATCH", path, Array.prototype.slice.call(arguments, 1)); },
    delete(path) { return add("DELETE", path, Array.prototype.slice.call(arguments, 1)); },
    use(path) {
      if (typeof path === "function") return add(null, "/", Array.prototype.slice.call(arguments));
      return add(null, path, Array.prototype.slice.call(arguments, 1));
    },
    routes() { return layers.filter((layer) => layer.isRoute).map((layer) => layer.method + " " + layer.path); },
    async handle(input) {
      const method = String((input && input.method) || "GET").toUpperCase();
      const parsed = parseUrl((input && (input.url || input.path)) || "/");
      const headers = lowerHeaders(input && input.headers);
      const body = parseBody(input && input.body, headers);
      const req = { method: method, url: String((input && (input.url || input.path)) || "/"), path: parsed.path, query: parsed.query, headers: headers, params: {}, body: body };
      req.get = (name) => headers[String(name).toLowerCase()];
      const res = createResponseRecorder();
      const matched = layers.filter((layer) => (layer.method === null || layer.method === method) && layer.regex.test(parsed.path));
      let index = 0;
      let routeMatched = false;
      const next = async (error) => {
        if (error) throw error;
        if (res.finished) return;
        const layer = matched[index];
        index += 1;
        if (!layer) return;
        if (layer.isRoute) routeMatched = true;
        const values = layer.regex.exec(parsed.path) || [];
        const params = {};
        layer.keys.forEach((key, position) => { params[key] = decodeURIComponent(values[position + 1]); });
        req.params = params;
        let pending = null;
        await layer.handler(req, res, (nextError) => { pending = next(nextError); return pending; });
        if (pending) await pending;
      };
      try {
        if (body && body.__invalidJson) {
          res.status(400).json({ error: "Request body is not valid JSON" });
        } else {
          await next();
        }
        if (!res.finished) {
          if (!routeMatched) res.status(404).json({ error: "No route for " + method + " " + parsed.path });
          else res.status(500).json({ error: "The route handler for " + method + " " + parsed.path + " finished without sending a response" });
        }
      } catch (error) {
        const message = error && error.message ? error.message : String(error);
        log("Error in " + method + " " + parsed.path + ": " + message);
        res.statusCode = 500;
        res.headers = { "content-type": "application/json" };
        res.body = JSON.stringify({ error: message });
        res.finished = true;
      }
      log(method + " " + parsed.path + " -> " + res.statusCode);
      return { status: res.statusCode, statusText: STATUS_TEXT[res.statusCode] || "", headers: res.headers, body: res.body };
    },
  };
  return app;
}

function toResponse(record) {
  return {
    ok: record.status >= 200 && record.status < 300,
    status: record.status,
    statusText: record.statusText,
    headers: { get: (name) => record.headers[String(name).toLowerCase()] || null, has: (name) => String(name).toLowerCase() in record.headers },
    text() { return Promise.resolve(record.body); },
    json() {
      try { return Promise.resolve(JSON.parse(record.body)); }
      catch (error) { return Promise.reject(new SyntaxError("Response body is not JSON (status " + record.status + ")")); }
    },
  };
}

export function connect(app, options) {
  if (!app || typeof app.handle !== "function") throw new Error("connect(app) needs an app created with createServer()");
  connected = app;
  connectedOptions = options || {};
  return app;
}

export function disconnect() {
  connected = null;
  connectedOptions = {};
}

export function serverLogs() {
  return serverLog.slice();
}

export function virtualFetch(input, init) {
  const options = init || {};
  const url = typeof input === "string" ? input : input && input.url ? input.url : String(input);
  if (/^[a-z][a-z0-9+.-]*:/i.test(url)) return Promise.reject(new TypeError(NETWORK_DISABLED));
  if (!connected) return Promise.reject(new TypeError("No simulated server is running for this project."));
  let body = options.body;
  if (body !== undefined && body !== null && typeof body !== "string") {
    log("Warning: request body was not a string — did you forget JSON.stringify()?");
    body = String(body);
  }
  const signal = options.signal && typeof options.signal.addEventListener === "function" ? options.signal : null;
  if (signal && signal.aborted) return Promise.reject(abortReason(signal));
  const app = connected;
  const run = () => signal && signal.aborted
    ? Promise.reject(abortReason(signal))
    : app.handle({ method: options.method || "GET", url: url, headers: options.headers, body: body }).then(toResponse);
  const latency = Number(connectedOptions.latencyMs || 0);
  const response = latency > 0 && typeof setTimeout === "function"
    ? new Promise((resolve) => setTimeout(resolve, latency)).then(run)
    : Promise.resolve().then(run);
  if (!signal) return response;
  // Like fetch: aborting before the response settles rejects with the
  // signal's reason. A request aborted before dispatch never reaches the
  // server; one already dispatched may still have been handled.
  return new Promise((resolve, reject) => {
    const onAbort = () => reject(abortReason(signal));
    signal.addEventListener("abort", onAbort, { once: true });
    response.then(
      (value) => { signal.removeEventListener("abort", onAbort); resolve(value); },
      (error) => { signal.removeEventListener("abort", onAbort); reject(error); },
    );
  });
}

function abortReason(signal) {
  if (signal.reason !== undefined) return signal.reason;
  if (typeof DOMException === "function") return new DOMException("This operation was aborted", "AbortError");
  const error = new Error("This operation was aborted");
  error.name = "AbortError";
  return error;
}

export async function request(app, method, url, body, headers) {
  const record = await app.handle({ method: method, url: url, headers: Object.assign({ "content-type": "application/json" }, headers || {}), body: body === undefined ? undefined : JSON.stringify(body) });
  let data = null;
  try { data = record.body ? JSON.parse(record.body) : null; } catch (error) { data = record.body; }
  return { status: record.status, body: data, headers: record.headers };
}
`
