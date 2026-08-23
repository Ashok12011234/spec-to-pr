# Deterministic Spec-to-PR Pipeline

**A GitHub issue becomes a tested pull request — or it doesn't, and the gate says why.**

An AI coding agent proposes a change. A sandboxed test gate with no network
access decides whether that change is allowed to become a reviewable pull
request. The agent never marks its own homework, and it cannot reach the code
that judges it.

The interesting part is not the agent. It's the harness around it.

---

## The pipeline

```mermaid
flowchart LR
  I([Issue labelled<br/>agent-task]) --> P

  subgraph W["one workflow, four jobs"]
    direction LR
    P[Plan<br/><small>agent proposes<br/>full file contents</small>]
    G{{Guardrails<br/><small>allowlist · size · paths</small>}}
    A[Apply<br/><small>branch + draft PR</small>]
    Q[QA gate<br/><small>Docker · --network none<br/>Vitest + Playwright</small>]
    P --> G --> A --> Q
  end

  Q -->|green| R([PR marked<br/>ready for review])
  Q -->|red| D([PR held in draft<br/>+ failure log comment])
  G -.->|violation| X([Run stops.<br/>Nothing written.])
```

Four jobs in **one** workflow file, chained with `needs:` — deliberately.
A pull request opened with the default `GITHUB_TOKEN` does not trigger
`pull_request` workflows, so a QA gate living in its own workflow file would
silently never run. This is the single most common way this pattern is built
wrong.

---

## Two demo runs

The pipeline ships with two recorded specs, because a demo that only shows the
happy path proves nothing. The gate exists for the second one.

### 🟢 `add-tax-row` — the agent is right

Spec asks for an 8.5% sales tax row. The agent rewrites `src/invoice.ts` and
`src/render.ts`, and writes the unit and browser tests that pin the new figures
(tax $143.33, total $1,829.58). Gate goes green, PR flips from draft to **ready
for review**.

### 🔴 `round-total-to-nearest-5` — the agent is wrong

Spec asks for the total to round to the nearest 5-cent boundary and gives four
worked examples. The agent transcribes all four into tests correctly, writes a
confident rationale — and then implements `Math.floor` instead of rounding.
`roundToNearest5Cents(182958)` returns `182955` where the spec says `182960`.

Two assertions fail. The PR **stays in draft**, gets a `qa-failed` label, and
the failing log is posted as a comment.

Note what caught it: the browser tests still passed. The demo invoice subtotal
is already a multiple of 5, so the bug is invisible end-to-end and only the unit
layer sees it. That is the argument for gating on both.

---

## Guardrails

Every one of these is enforced in code with a test behind it, not described in a
prompt and hoped for.

| Guardrail | How | Where |
|---|---|---|
| **No accidental API spend** | `AGENT_MODE=stub` is the default; a fork runs the full pipeline with zero secrets | `harness/config.ts` |
| **No runaway cost** | Input tokens are counted and worst-case spend projected **before** the request; over `MAX_COST_USD` it never sends | `harness/planners/claude.ts` |
| **No loops** | `MAX_ATTEMPTS=1`. There is no retry-on-red path in the workflow, and the planner refuses `ATTEMPT > MAX_ATTEMPTS` | `harness/config.ts` |
| **No self-modification** | Path allowlist (`src/`, `tests/`, `e2e/`) plus an explicit denylist for `.github/`, `harness/`, `scripts/`. The agent cannot edit its own gate | `harness/guardrails.ts` |
| **No path escapes** | Absolute paths, `..` segments, backslashes, NUL bytes and duplicate entries are all rejected | `harness/guardrails.ts` |
| **No silent truncation** | A plan cut short by `max_tokens` is a hard failure, not a partial apply | `harness/planners/claude.ts` |
| **No routing around a refusal** | A model refusal stops the run. Falling back to another model would trade determinism for a green tick | `harness/planners/claude.ts` |
| **No network during tests** | The gate runs `--network none`, and `scripts/qa.sh` **proves** it by attempting an outbound connection and requiring it to fail | `scripts/qa-sandbox.sh` |
| **No mutable base image** | The Playwright image is pinned by SHA-256 digest, not by tag | `Dockerfile` |
| **No flake** | `retries: 0`, one worker, fixed viewport, fixed invoice data | `playwright.config.ts` |
| **No hangs** | Per-job timeouts; `concurrency` cancels superseded runs per issue | `.github/workflows/spec-to-pr.yml` |
| **No hidden failures** | Last 50 lines posted to the PR, full log kept as a run artifact | `.github/workflows/spec-to-pr.yml` |
| **No unauthorised triggers** | Only issues carrying the `agent-task` label start a run | `.github/workflows/spec-to-pr.yml` |

The guardrails run **twice** — once in `plan`, before the plan is persisted, and
again in `apply`, before anything is written. A plan having been validated once
already is not a reason to trust the file it arrived in.

---

## Two planners, one interface

```ts
interface Planner {
  plan(spec: Spec): Promise<{ rationale: string; files: PlannedFile[] }>;
}
```

| `AGENT_MODE` | Planner | Behaviour |
|---|---|---|
| `stub` *(default)* | `harness/planners/stub.ts` | Resolves the task id to a recorded plan. No network, no key, no variance. |
| `claude` | `harness/planners/claude.ts` | Real Claude API call — structured output, token pre-count, cost ceiling, refusal handling. |

Nothing downstream of the planner knows which one ran. The guardrails, the
apply step, the sandbox, and the verdict are identical either way — which is the
point: swapping the model is a one-variable change, and the harness is what
makes either mode safe.

To run the real thing: set the repository variable `AGENT_MODE=claude` and the
secret `ANTHROPIC_API_KEY`. Optional: `AGENT_MODEL` (default `claude-opus-5`),
`MAX_COST_USD` (default `$0.50`).

---

## Run it locally

Requires Node 22+ and Docker. No API key, no GitHub token.

```bash
npm install

# Plan from a local spec file instead of a GitHub issue
npm run plan -- --issue 1 --spec-file examples/add-tax-row.md
npm run apply

# The gate — same image, same flags, same script as CI
npm run qa:sandbox
```

Swap in `examples/round-total-to-nearest-5.md` to watch the gate reject a bad
plan. Reset with `git checkout -- src tests e2e`.

Faster loop without Docker: `npm run test:unit`, `npm run test:e2e`, `npm run typecheck`.

---

## Pointing it at your own repo

Fork it, then two settings:

1. **Settings → Actions → General → Workflow permissions** — tick *Allow GitHub
   Actions to create and approve pull requests*. Without it `gh pr create` from
   a workflow is refused outright. The default token permission can stay
   read-only; this workflow requests exactly what it needs per job.
2. Labels `agent-task`, `qa-passed`, `qa-failed` — the pipeline creates these on
   first run, or `gh label create` them ahead of time.

Nothing else. No secrets are required in stub mode.

---

## Layout

```
harness/            the pipeline
  config.ts         every guardrail as a validated env var
  spec.ts           issue body -> machine-readable spec
  guardrails.ts     what the agent may and may not write
  plan.ts           planning stage (writes nothing to the tree)
  apply.ts          the only writer; re-validates first
  planners/         stub.ts (deterministic) | claude.ts (real)
  fixtures/         recorded plans, one directory per task id
src/ tests/ e2e/    the app under test — an invoice page
scripts/qa.sh       the gate, as run inside the container
Dockerfile          the sandbox, pinned by digest
```

The harness has its own test suite — 32 tests covering spec parsing and every
guardrail rejection path. A gate you haven't tested is a gate you're guessing
about.

---

## What is and isn't real here

Being straight about it, since this is a portfolio piece:

- **Real:** the workflow, the guardrails and their tests, the Docker sandbox and
  its network assertion, the draft→ready transition, the failure comment, the
  Claude planner's code path including the cost ceiling and refusal handling.
- **Stubbed by default:** which plan the agent produces. `AGENT_MODE=stub`
  replays a recorded plan so the demo is free and byte-identical every run. The
  Claude path is written and flag-guarded, not exercised in CI.
- **A toy:** the invoice app. It's small on purpose — the harness is the subject,
  and a reviewer should be able to read the whole thing in ten minutes.

---

## Why this exists

Teams pointing coding agents at their repos hit the same three failures: the
agent breaks the build, the agent quietly edits the thing that was supposed to
catch it, and the retry loop burns the budget. None of those are model problems.
They're harness problems.

MIT licensed. Fork it, point it at your own repo, keep the guardrails.
