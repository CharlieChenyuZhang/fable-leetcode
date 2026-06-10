# FableCode

A full-stack LeetCode-style coding practice app. Browse problems, write solutions in a Monaco editor (JavaScript or Python), run them against sample test cases, and submit for a full verdict — Accepted, Wrong Answer, Time Limit Exceeded, Runtime Error, or Compile Error.

## Stack

- **Next.js 15** (App Router) + **TypeScript** + **Tailwind CSS** — frontend and API in one app
- **SQLite + Prisma** — problems, test cases, users, submissions
- **Monaco Editor** — the VS Code editor in the browser
- **Judge** — user code runs in isolated child processes (`node` / `python3`) with per-test time limits; output is deep-compared against stored expected values (with order-insensitive and float-tolerant modes where a problem needs them)

## Getting started

```bash
npm install
npx prisma db push      # create prisma/dev.db
npx prisma db seed      # load the 15 problems + test cases
npm run dev             # http://localhost:3000
```

Requires Node 20+ and `python3` on PATH (for judging Python submissions).

## Features

### Problems
- 15 classic seeded problems (Two Sum → 3Sum) with LeetCode-style markdown descriptions, worked examples, and constraints; all 157 test cases machine-verified against reference solutions
- Problem list with title search, difficulty filter, topic tags, per-user solved/attempted indicators, and a "Solved X/Y" summary
- Author attribution on user-created problems ("by username" in the list, "Created by username" on the problem page)

### Workspace
- Monaco editor (the VS Code editor) with JavaScript and Python support, separate per-language buffers and undo stacks, and code persistence to localStorage per problem+language
- Resizable split layout: markdown description + submissions history on the left, editor + console on the right
- Testcase viewer for sample cases; "Reset code" restores the starter stub
- **Run** judges against the visible sample cases; **Submit** judges against all test cases and persists the result
- Per-test results: input, expected, your output, captured stdout, error tracebacks, and runtime; hidden test cases stay hidden on submit except the first failing one (LeetCode-style)
- Submission history per problem: verdict, language, pass count, runtime, timestamp, and the submitted code

### Judge
- Executes untrusted solutions in isolated child process groups (`node` / `python3`) with a minimal environment, per-test time limits, and a hard process-group SIGKILL — runaway code and spawned subprocesses are reaped
- Five verdicts: Accepted, Wrong Answer, Time Limit Exceeded, Runtime Error, Compile Error
- Three comparison modes per problem: exact deep equality, unordered (arrays as multisets, e.g. 3Sum), and float tolerance (1e-6)
- Identical comparison semantics implemented in both language harnesses; incremental NDJSON result streaming so a hang still reports completed tests; error messages scrubbed of server paths

### Problem authoring
- **Create your own problems** at `/problems/new` (sign-in required): title, difficulty, tags, markdown description, starter code for both languages, 3–30 test cases with sample flags, and a reference solution
- Quality gate: the server runs the reference solution against every test case with the real judge and only publishes on an Accepted verdict — every user-created problem is guaranteed solvable; failures come back as a per-case report in the form
- Template generator fills starter stubs and a reference skeleton from the function name; function names are validated to be legal in **both** languages so a problem can never be unsolvable in one of them
- Slugs derived from the title with automatic de-duplication; created problems are immediately solvable by everyone

### Accounts
- Username/password auth: bcrypt-hashed passwords, httpOnly JWT session cookie, timing-equalized login (no username enumeration)
- Anonymous use works too — runs and submissions work without an account; solved status and problem authoring require one

## Notes

- The judge sandboxes by process isolation + timeouts only. That is fine for a local practice app; do not expose it to the public internet as-is.
- `.env` is committed intentionally — it holds only the local SQLite path and a dev cookie secret.

## Structure

```
prisma/schema.prisma        # User, Problem, TestCase, Submission
prisma/seed.ts              # loads src/data/problems into the DB
src/data/problems/          # problem content + machine-verified test cases
src/lib/types.ts            # shared contracts (judge, API, seed shapes)
src/lib/judge/              # child-process judge (JS + Python harnesses)
src/app/api/                # REST routes: problems (list/detail/create), run, submit, auth
src/app/problems/           # list page, [slug] workspace, new (authoring form)
src/components/             # navbar, auth, problem list, workspace + create UI
```
