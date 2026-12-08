# Full-Stack Calculator

A calculator with a React + TypeScript frontend and a Go backend microservice. The frontend is a keypad UI; every arithmetic operation is done by the backend over a small REST API using exact decimal arithmetic.

I built this as a take-home case study. The prompts I used with Claude Code are in [PROMPTS.md](PROMPTS.md).

## Setup and running

### Option 1: Docker (no other tools needed)

```sh
docker build -t calculator .
docker run --rm -p 8080:8080 calculator
```

Open http://localhost:8080. The image serves both the UI and the API from one Go binary.

### Option 2: Frontend and backend separately (for development)

Prerequisites: Go 1.26.4+ and Node 24 (see `frontend/.nvmrc`).

```sh
cd frontend && npm ci && cd ..   # install frontend dependencies once

make run    # terminal 1: backend API on http://localhost:8080
make dev    # terminal 2: frontend on the URL Vite prints (http://localhost:5173 by default)
```

Without `make`: `cd backend && go run ./cmd/server` and `cd frontend && npm run dev`. Use the Vite URL in this mode: Vite proxies `/api` to the backend, while the backend alone on :8080 only serves a placeholder page.

The Vite proxy target can be changed with `API_TARGET` (default `http://localhost:8080`). The backend port can be changed with `PORT`.

### Make targets

| Target | What it does |
|---|---|
| `make test` | Backend: `go vet` + `go test -race`. Frontend: lint, tests, type-checked build |
| `make coverage` | Regenerates `docs/coverage/backend.txt` and `docs/coverage/frontend.txt` |
| `make run` | Runs the backend |
| `make dev` | Runs the Vite dev server |
| `make docker` | Builds and runs the Docker image |

Run `npm ci` in `frontend/` once before using the frontend targets.

## API

One endpoint per operation. All operations are `POST` with a JSON body, and numbers travel as JSON strings so no precision is lost in JSON parsing.

| Endpoint | Body | Result |
|---|---|---|
| `POST /api/v1/add` | `{"a":"10","b":"4"}` | `a + b` |
| `POST /api/v1/subtract` | `{"a":"10","b":"4"}` | `a - b` |
| `POST /api/v1/multiply` | `{"a":"10","b":"4"}` | `a × b` |
| `POST /api/v1/divide` | `{"a":"10","b":"4"}` | `a ÷ b` |
| `POST /api/v1/power` | `{"a":"2","b":"10"}` | `a ^ b` |
| `POST /api/v1/sqrt` | `{"a":"9"}` | `√a` |
| `POST /api/v1/percent` | `{"a":"50"}` | `a ÷ 100` |
| `GET /healthz` | | `{"status":"ok"}` |

```sh
curl -X POST -H 'Content-Type: application/json' \
  localhost:8080/api/v1/divide -d '{"a":"10","b":"4"}'
# {"result":"2.5"}

curl -X POST -H 'Content-Type: application/json' \
  localhost:8080/api/v1/sqrt -d '{"a":"2"}'
# {"result":"1.414213562373095"}

curl -X POST -H 'Content-Type: application/json' \
  localhost:8080/api/v1/divide -d '{"a":"1","b":"0"}'
# {"error":{"code":"DIVISION_BY_ZERO","message":"cannot divide by zero"}}
```

`Content-Type: application/json` is required (otherwise 415).

[`contract/examples.json`](contract/examples.json) is the source of truth for request and response shapes. The Go tests run every example against a real server, and the frontend API client tests use the same file, so the two sides cannot drift apart silently.

### Errors

Errors have the shape `{"error":{"code":"...","message":"..."}}`. The `code` is stable; the frontend maps it to its own text and never shows the backend message.

| Status | Codes | When |
|---|---|---|
| 400 | `INVALID_JSON`, `MISSING_OPERAND`, `UNEXPECTED_OPERAND`, `INVALID_OPERAND`, `OPERAND_TOO_LONG` | The request is malformed |
| 404 | `NOT_FOUND` | Unknown path under `/api/` |
| 405 | `METHOD_NOT_ALLOWED` | Wrong method on an operation (with an `Allow` header) |
| 413 | `BODY_TOO_LARGE` | Body over 1 KiB |
| 415 | `UNSUPPORTED_MEDIA_TYPE` | Content-Type is not `application/json` |
| 422 | `DIVISION_BY_ZERO`, `NEGATIVE_SQRT`, `EXPONENT_NOT_INTEGER`, `EXPONENT_TOO_LARGE`, `ZERO_TO_NEGATIVE_POWER`, `RESULT_TOO_LONG` | The request is valid but the math is undefined or too large |
| 500 | `INTERNAL_ERROR` | Anything unexpected; no internals are leaked |

### Limits

- Operands match `^-?\d+(\.\d+)?$` (no exponents, no `+`, no spaces) and are at most 64 characters.
- The exponent of `power` must be an integer with absolute value at most 1000.
- Results with more than 1000 digits are rejected with `RESULT_TOO_LONG`.

These limits keep a single request from using unbounded CPU or memory.

## Design decisions and assumptions

### Calculator behaviour

- **Exact decimals.** The backend uses [`shopspring/decimal`](https://github.com/shopspring/decimal), so `0.1 + 0.2` is `0.3`, not `0.30000000000000004`.
- **Precision.** Add, subtract, multiply and positive powers are exact. Divide, square root and negative powers round to 16 decimal places, and results smaller than 1 keep 16 significant digits instead of rounding to 0. Trailing zeros are trimmed, so `√2` is `1.414213562373095`. One consequence: `1 ÷ 3 × 3` is `0.9999999999999999`.
- **`0 ^ 0` is 1**, the same as Go's `math.Pow` and JavaScript's `Math.pow`.
- **Percent is unary**: it divides the current number by 100. So `50 + 10 %` is `50 + 0.1`, which differs from the iOS calculator (where it would be `50 + 5`). I chose the simple, predictable rule.
- **Left-to-right evaluation**, like a basic pocket calculator: `2 + 3 × 4` is `20`, not `14`.
- An operator after an operator replaces it. `5 + =` does nothing. Pressing `=` again does nothing.
- After an error, the next digit starts a new number, and `C` resets everything.
- Input is capped at 64 characters, the same as the backend. A result longer than that is shown but cannot be used in another calculation ("Result is too long to keep calculating").
- Long values scroll horizontally, and the display keeps the newest digits in view.

#### Keyboard

Digits, `.` or `,`, `+ - * / ^`, `%`, `Enter` or `=`, `Backspace`, and `Escape` or `Delete` for clear. Square root and `±` are only on the keypad.

### Architecture

```
backend/
  cmd/server/          main: config, wiring, timeouts, graceful shutdown
  internal/calculator/ domain: operand parsing, operations, limits, errors
  internal/httpapi/    transport: routing, decoding, error mapping, middleware
  internal/web/        go:embed of the built frontend
frontend/src/
  api/                 typed fetch client
  features/calculator/ reducer, hooks, keyboard map, formatting, components
  pages/               the calculator page
contract/              shared API examples used by both test suites
docs/coverage/         committed coverage reports
```

#### Backend

- The domain package knows nothing about HTTP. Each operation is an entry in one registry (`calculator.Operations()`) with a name, an arity and a function. The router loops over the registry, so adding an operation means adding one registry entry and its tests; the route appears on its own.
- Domain errors are sentinel values. The transport maps them to status codes and stable codes in one table (`httpapi/errors.go`).
- Standard library only for HTTP: `net/http` routing with Go 1.22+ patterns and `log/slog` for JSON logs. Logs record method, path, status and duration, never request bodies.
- The server sets read, write, header and idle timeouts. On SIGINT or SIGTERM it stops accepting requests and drains for up to 10 seconds; a second signal quits immediately.
- Every response carries `X-Content-Type-Options`, `Referrer-Policy` and a `Content-Security-Policy` (`default-src 'self'; frame-ancestors 'none'`). A panic in a handler becomes a JSON 500 and is logged with its stack trace.
- The built frontend is embedded in the binary with `go:embed`. A placeholder `index.html` is committed so the backend builds without a frontend build. `/api/...` paths never fall back to static files. There is no CORS: in development Vite proxies `/api`, in production the UI and API share one origin.

#### Frontend

- All calculator state lives in one pure reducer (`reducer.ts`): the display, the pending operation, and the request status (`idle`, `pending`, `error`). It is tested with table-driven key sequences, plus an invariant test that replays 1000 seeded random key sequences.
- The API client is a small typed `fetch` wrapper with a 5 second timeout. It turns every outcome (success, API error, timeout, network failure, or an unexpected response) into a typed result, so the reducer never sees an exception.
- **Why a small dispatcher instead of `useReducer` + `useEffect`:** `useCalculator` runs the reducer and starts the request in the same key event, then dispatches the response back into the reducer. Requests are not started from an effect, so React StrictMode cannot send a request twice, and the reducer stays the single source of truth. Each request carries an id, and a response whose id is not the current one is dropped. I did not use `useSyncExternalStore` because there is a single consumer, so a subscribe/snapshot API would add code without a benefit.
- `src/pages/` holds the one page. With a single page it could live in `App.tsx`, but the folder keeps the page (layout and wiring) apart from the reusable components.
- Accessibility: the value is an `aria-live` region, symbol keys have spoken names ("multiply", "square root"), errors use `role="alert"`, focus rings are visible on every key, and keys are at least 44px. Tests query elements by role and accessible name, so a missing label fails a test.

## Testing and coverage

```sh
make test
make coverage
```

- **Backend:** table-driven tests for every operation and every error path, a fuzz test that checks no input can panic, a full-router test over `httptest.NewServer` that runs the shared contract, and tests for timeouts and graceful shutdown.
- **Frontend:** Vitest and Testing Library. Reducer key-sequence tables, the random invariant test, API client tests against the shared contract, and component tests that use roles and labels. Coverage under 80% fails the coverage run (`npm run coverage`, used by CI and `make coverage`).

Current numbers (see [`docs/coverage/`](docs/coverage/)):

- **Backend: 93.3% of statements.** `calculator` and `httpapi` are at 100%. The gaps:
  - `main()` (0%) only wires signals and calls `run`, which is tested.
  - `run` (81.8%) misses rare listen and shutdown error branches.
  - `web.Files` (75%) has a panic for an `fs.Sub` error that cannot happen with a fixed directory name.
- **Frontend: 100% of statements, functions and lines, and 99.32% of branches.** The one uncovered branch is a null check on a ref inside a layout effect, where the ref is always set.

## Docker and CI

The root `Dockerfile` has three stages:

1. Node builds the frontend after running lint and tests.
2. Go copies the built frontend into `internal/web/dist`, runs `go vet` and the tests, and builds a static binary.
3. The final image is `gcr.io/distroless/static-debian12:nonroot`: the binary only, no shell, running as uid 65532. It is about 9 MB.

A failing test fails the image build. The Go tests in Docker run without `-race` because the race detector needs cgo, which the static build turns off; CI runs them with `-race`. There is no `HEALTHCHECK` because distroless has no curl or wget. An orchestrator such as Kubernetes would use `GET /healthz` for its liveness and readiness probes.

GitHub Actions ([`.github/workflows/ci.yml`](.github/workflows/ci.yml)) runs three jobs on every push to `main` and every pull request:

- **backend:** `gofmt` check, `go vet`, `go test -race -cover`.
- **frontend:** `npm ci`, lint, tests with the coverage threshold, build.
- **docker:** `docker build`, after the other two pass.

The jobs map one-to-one onto GitLab CI stages. The Docker build runs the tests again on purpose, so the image verifies itself even when built outside CI. Base images and actions are pinned by tag; in production I would pin them by digest or commit SHA.

## Browser checks

I checked the Docker image in Chrome:

- Calculations and error messages work end to end.
- Tab reaches every key, including `=`, and each one shows a focus ring.
- After a reload the console shows no errors and no CSP violations.
- Chrome would not size its window below 500px, so I forced the page root to 320px wide (the layout has no breakpoints, so this gives the same layout). Nothing overflowed, keys stayed at least 44px, and the longest error message wrapped inside the card.

These checks found two bugs the unit tests could not see, since jsdom does no layout: a stray vertical scrollbar on the display, and long numbers showing their first digits instead of the newest. Both are fixed.

## Known limitations

- Keys pressed while a request is in flight are ignored, except `C`, which cancels it. This only happens after an operator, `=`, `%` or `√`, not while typing digits. A key queue was not worth the complexity here.
- Go's `encoding/json` matches keys case-insensitively and keeps the last of duplicate keys, so `{"A":"1","b":"2"}` is accepted.
- Some edge responses come from the standard library and are not JSON: `POST /healthz` returns a plain-text 405, and unclean paths such as `/api//v1/add` get a 307 redirect to the clean path.
- If a handler panicked after it had started writing a response, the recovery middleware could not replace that response with a clean 500. No handler writes before it has finished computing.
- The display scrolls to the newest digits when the value changes, not when the window is resized.
