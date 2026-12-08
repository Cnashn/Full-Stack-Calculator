# Prompts

I built this with Claude Code in two roles: the main agent that worked alongside me writing the code, and a separate read-only reviewer agent that had to approve every step before I committed it. These are the three prompts that shaped the project the most.

## 1. Planning

```
Plan a full-stack calculator take-home for a junior engineer role: a React + TypeScript frontend and a Go backend microservice that exposes REST endpoints for add, subtract, multiply, divide, power, square root and percent. The plan is done when it fixes the API contract, error codes and status codes, numeric precision, the frontend state model, the test strategy with a coverage report, a single-container Dockerfile that embeds the built frontend with go:embed, and an ordered list of small steps, each ending in one reviewable commit. Graders score clean design, maintainability, testability and tests, so every edge case (division by zero, negative square roots, float rounding) needs a decision. I want to learn from this, so note the rationale for key decisions in your final answer. Don't add features beyond the brief; prefer the simplest design that works. Do not write code yet.
```

## 2. Plan review

I gave the plan to a separate reviewer agent before starting. Its findings went into the plan: percent semantics, the keypad state machine, limits on exponents and result size, `Div` panicking on zero, and committing the coverage report.

```
Act as a staff engineer with 20+ years of experience who hires junior engineers for Go and React fintech teams. Review the plan at <plan file> for a full-stack calculator take-home and find everything a hiring panel would mark down before any code is written. You are read-only: do not create or edit files. The review is done when it gives a verdict (APPROVE, APPROVE WITH CHANGES or REJECT), the blocking issues each with a concrete fix, what the plan overlooks (edge cases, API contract, limits, timeouts, security headers, testing gaps, CI), over-engineering risks, and likely interview questions with what a strong answer contains. Verify library facts such as how shopspring/decimal handles Div, Sqrt and Pow against its source or docs; if you cannot verify something, say so instead of guessing. Be specific and concise.
```

## 3. Step review

I did not type this one: the main agent sent it to the reviewer automatically after every step, filling in the step and its decisions. Nothing was committed without the reviewer's APPROVE and my OK.

```
Review the uncommitted changes for step <N> of a Go + React calculator take-home (see git status and git diff in <repo>). Project rules are in CLAUDE.md and the plan is in <plan file>. You are read-only: do not edit files or change git state, but you may run the tests and linters. The review is done when you reply APPROVE, or list only blocking items, each with what is wrong, why a hiring panel would care and a concrete fix, followed by at most three nits. Challenge these decisions if you disagree: <decisions made in this step>. Check every claim against an actual command result, and say plainly what you could not verify. Do not suggest features or refactors beyond this step's scope.
```

## Where I steered the AI

- Claude first proposed a single `POST /calculate` endpoint. I chose one endpoint per operation, because the brief asks for endpoints for the operations. The routes are still generated from one registry.
- I chose a small typed `fetch` client and one pure reducer for all UI state over Axios and TanStack Query, after the plan review.
- I chose exact decimal math with `shopspring/decimal` over `float64` with rounding.
- When the reviewer found that tiny results such as 1 / 10^17 rounded to "0", I chose to keep 16 significant digits for them instead of only documenting it.
- I set up the two-agent review gate, and I asked for smaller sub-steps, each reviewed before it was committed.
