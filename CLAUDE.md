# Full-Stack Calculator: project rules

Take-home case study for Sezzle (Junior Software Engineer). React + TypeScript frontend, Go backend microservice. Graded on clean design, maintainability, testability, tests + coverage report, README, Dockerfile, shared prompts. Target ~2-4 hours.

## Workflow
- Work in the steps from the plan (0 to 6). Never run ahead to the next step.
- Gate per step:
  1. Writer (main Claude) implements the step and explains to Can what was done and why.
  2. Reviewer agent (staff engineer persona, read-only) reviews the diff.
  3. Every blocking point is fixed or argued with reasons.
  4. Reviewer gives an explicit APPROVE.
  5. Can gives OK.
  6. Record key decisions for PROMPTS.md, commit, push to `main`.
  7. Ask Can before starting the next step.
- Can is learning: explain mechanism first, then why, in plain Turkish.

## Principles
- Readable over clever. If it needs a second read, rewrite it.
- Short functions that do one thing. No premature abstraction.
- Domain code knows nothing about HTTP or React.
- Pure functions wherever possible; side effects at the edges.
- Correctness first: every edge case has a decision and a test.

## API contract
- One REST endpoint per operation: `POST /api/v1/{add,subtract,multiply,divide,power,sqrt,percent}`, plus `GET /healthz`.
- Body `{"a":"10","b":"4"}` (unary ops: `{"a":"9"}`). Response `{"result":"2.5"}`.
- Numbers travel as JSON strings, never JSON numbers.
- Errors: `{"error":{"code":"DIVISION_BY_ZERO","message":"..."}}`. `code` values are stable; the frontend maps them to its own text.
- Status codes: 400 invalid request, 404/405 as JSON under `/api/`, 413 body too large, 415 wrong Content-Type, 422 math domain error, 500 generic (no internals leaked).
- Operand format `^-?\d+(\.\d+)?$`, max 64 chars. Power exponent integer, |exp| <= 1000. Result over 1000 digits is 422 `RESULT_TOO_LONG`. Divide, sqrt and negative powers round to 16 decimal places, but tiny results keep 16 significant digits instead of rounding to 0.
- Percent is unary: `a / 100`.

## Go backend
- Layout: `cmd/server` (thin main, `run(ctx) error`), `internal/calculator` (domain), `internal/httpapi` (transport), `internal/web` (`go:embed` static files).
- Stdlib `net/http` routing (Go 1.22+ patterns), `log/slog`, no web framework.
- `github.com/shopspring/decimal` v1.6.0. One `Precision` constant; use `DivRound`, `SqrtRound`, `PowWithPrecision`. Never call `Div`/`Pow` directly, never mutate package globals like `DivisionPrecision`.
- Check zero before dividing (`Div` panics on zero).
- Sentinel errors in the domain, checked with `errors.Is`; wrap with `%w`.
- New operation = one entry in `calculator.Operations()` + its tests. Routes come from the registry automatically.
- `http.Server` with all timeouts set; graceful shutdown on SIGINT/SIGTERM.
- Log method, route, status, duration. Never log request bodies.
- `gofmt` and `go vet` clean.

## React frontend
- TypeScript strict, Vite, Tailwind only (no inline styles, no CSS beyond the single Tailwind entry file `src/index.css`).
- Typed `fetch` client with `AbortController` timeout. No Axios, no TanStack Query (repo-level exception, decided by Can: all UI state lives in one pure reducer).
- `reducer.ts` is pure and owns all calculator state including `idle | pending | error`. `useCalculator` hook does the network call and dispatches actions.
- Reducer state spec:
  - Left-to-right immediate evaluation (2 + 3 x 4 = 20).
  - Operator after operator replaces it. `5 + =` is a no-op. Repeated `=` is a no-op.
  - Keys: digits, `.`, `+ - x /`, `=`, `%`, `sqrt`, `x^y`, `+/-`, C, backspace.
  - Keys are ignored while `pending`. Each request carries an id; stale responses are dropped.
  - After an error, the next digit starts fresh and C resets.
  - Input is capped at 64 characters, matching the backend.
  - Results stay strings; never convert to `Number`.
- Accessible: `aria-live` display, labels on symbol buttons, visible focus, 44px targets, full keyboard support.

## Testing
- Every operation and every error path has a test.
- Go: table-driven tests, a fuzz test for no panics, a full-router test with `httptest.NewServer`.
- Frontend: Vitest + Testing Library (query by role/label), table-driven reducer key sequences, API client tests with the same JSON shapes as the Go tests. Coverage threshold 80%.
- Coverage reports are committed under `docs/coverage/`.
- No paid services, no external network calls in tests.

## Git and writing
- Commit messages are careful and self-explanatory: `<area>: <what changed>` in imperative mood, under ~72 chars, e.g. `backend: add decimal calculator domain with operation registry`. Areas: `backend`, `frontend`, `docker`, `ci`, `docs`, `chore`. Add a short body when the why is not obvious. No Co-Authored-By lines.
- Push to `main` only after reviewer APPROVE and Can's OK.
- Never use em dashes anywhere (code, docs, commits).
- No comments that explain what code does.
- Fact-check every claim in the README.
- Never commit `graphify-out/`.
