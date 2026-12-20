# Community performance baseline

Measurements for `/community` and the Railway services, taken on 2026-12-20. Each change that claims a
performance or cost benefit adds a dated row here, measured with the same scripts.

## How to measure

| What | Command | Where |
|---|---|---|
| Browser: requests, bytes, first card, scroll, tab return, idle | `pnpm --filter web perf:community [webBase] [apiHost] [--signin]` | Local or production. `--signin` is refused unless the API is local |
| Queries, time and size per endpoint | `pnpm --filter server perf:queries` | Local API and database only. `--clean` removes the `@perf.test` accounts |
| Server and replica timings | RailQL: `http{service=*} rollup histogram(upstream_req_duration) by service \| p50` (and `p95`) | Railway |
| Idle memory and CPU | RailQL: `metric railway.memory.usage \| sum by service`, `metric railway.cpu.time \| sum by service \| rate` | Railway. Read a quiet window: during a deploy, old and new containers add together |

Browser timings from a development machine include its network distance to Railway's US-East region
(0.3–1 s per request from the machine used here), so time-to-first-card is noisy and reported as a range.
Requests and bytes are exact.

## Browser, production, signed out

| Scenario | Before #98 | After #98 |
|---|---|---|
| First visit | 15 requests (3 API), 1,022 KB | 14 requests (3 API), 188 KB |
| Repeat visit | 16 requests (4 API), 1,021 KB | 14 requests (3 API), 1 KB (304s and API) |
| Returning to the tab after 2 min | 2 API requests: whole first page and `/auth/me` | 2 API requests: `limit=1` head and `/auth/me` |
| Idle 30 min, tab visible | 0 requests | 5 `limit=1` requests (the 3-minute freshness interval) |
| First card visible | 0.9 s (one run) | 0.75–4.7 s over four runs (network-bound, see above) |

Main JavaScript file: 260 KB uncompressed with no caching before #98; 73 KB brotli, `immutable` for a year after.

## API, local, warm requests

| Endpoint | Queries | Time | Size |
|---|---|---|---|
| `GET /auth/me` signed out / signed in | 0 / 2 | 2–3 ms | 0.2 KB |
| `GET /community/entries` signed out / signed in | 4 / 6 | 5–7 ms | 13 KB |
| `GET /community/entries?limit=1` | 3 | 3–4 ms | 1.1 KB |
| `GET /community/rails` (in-process cache) | 0 | 1–2 ms | 2.2 KB |
| `GET /community/me/rails` | 8 | 9–12 ms | 0.3 KB |

Query plans with 318 entries, 105 progress rows and 79 users: the feed reads 20 rows from
`(isPublished, isHidden, showInFeed, activityAt, id)` and joins authors by primary key; featured members scan
all 105 progress rows once per 5 minutes. Neither needs a new index or column at this size.

## Railway, production

Replica time (edge to response, last hour after #98): server p50 10 ms, p95 103 ms; web p50 3 ms, p95 10 ms.

| Service | Idle memory before #98 | Notes |
|---|---|---|
| server | 208.5 MB | Started as `pnpm --filter server start`. Locally, startup loads 97 MB of server code and content and 30 MB of TypeScript compiler |
| web | 92.2 MB | Started as `pnpm --filter web start`. Locally, the pnpm process holds 106 MB and the file server 57 MB |
| MySQL | 444 MB | Railway's managed image; not tuned at this stage |

Cold start: container start to `Server listening` in 0.5 s (after the pre-deploy schema push). Idle CPU about
0.0025 cores for the server and MySQL, 0.0003 for web.

## Railway start commands

The services start Node directly instead of through pnpm, which kept a second Node process (about 100 MB)
alive for the life of each container. Railway's config-as-code files are closed to these services, so the
settings live in the Railway dashboard and are recorded here:

| Service | Build command | Start command |
|---|---|---|
| server | `pnpm --filter server build` (pre-deploy: `pnpm db:push`) | `node apps/server/dist/index.js` |
| web | `pnpm --filter web build` | `node apps/web/scripts/serve.mjs` |

Both entry points resolve their files from their own location, not the working directory, and handle
SIGTERM: started directly, Node is PID 1 in the container, and PID 1 ignores SIGTERM unless it is handled.
Locally, run as PID 1 in a new PID namespace, the file server without a handler was still running 15 s after
SIGTERM; with the handlers both servers exit in about 260 ms.

## Changes measured on 2026-12-20

| Change | Where measured | Before | After |
|---|---|---|---|
| #100 direct `node` start (server) | Production, idle memory | 202–214 MB | 169–177 MB |
| #100 direct `node` start (web) | Production, idle memory | 54–59 MB | 19–21 MB |
| #100 SIGTERM handlers | Local, PID 1 in a PID namespace | still running 15 s after SIGTERM | exits in ~260 ms |
| #101 no freshness interval | Production browser, 30 idle minutes, visible tab | 5 requests | 0 requests |
| #101 return to the tab | Production browser | 2 requests (`limit=1`, `/auth/me`) | unchanged |
| #102 stable scrolling | Local unit tests | the last cards could move when a page loaded | shown cards never move |
| #103 activity cooldown | Local database test | every event moved a rollup to the top | at most once per 60 minutes, same single statement |
| #104 rediscovery | Local page test | — | one `sort=top` request only when the newest entry is over a day old; none otherwise |

The direct start saved about 35–40 MB per service in production, less than the ~100 MB the pnpm process
held when measured locally.

Lazy-loading the TypeScript compiler was measured and dropped: in the production bundle it is loaded
5 s after start, and loading content (on the first request and the startup sync) transpiles the
TypeScript project with it, so a lazy import would only move the load to the first request and save
nothing at idle.
