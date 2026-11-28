# Builder brief template

The shape of a contract file for a round handed to builder subagents (for example a
backend and a frontend builder working in parallel). Keep the filled-in brief in the
product's own private repo; it names real decisions, people and findings.

```markdown
# <Round name> (build contract)

Decisions of record: <path to the decisions file>. Mock-ups: <link>. Approved <date>.

## 0. House rules (every builder)
- Voice and copy rules (house-rules skill). No AI attribution in commits, PRs or comments.
- Branches: <repo-a> `<round>-be`, <repo-b> `<round>-fe`, cut from <integration branch>.
  ONE PR per repo. Do not merge or deploy. Never touch production.
- Everything user-visible sits behind ONE flag, `<flag>`, seeded off. Flag off = today's
  product exactly. Security fixes found on the way are NOT gated.
- How to install, test, typecheck and lint (project-guide skill); one heavy run at a time.
- Reuse existing pages and components; list the only new screens allowed.
- The full test run each builder must pass before finishing.

## 1. Words
The product terms and exact UI labels for this round, and the ones never to use.

## 2. Phase 0 (not gated): the audit
What must be checked before building (for example every endpoint that reads the
tenant/context header goes through the role check, every list hides what the caller
may not see). Output: a table of everything checked, fixed or fine, in the PR body,
plus tests acting as each role from outside.

## 3. Backend (behind `<flag>`)
Endpoints, rules, migrations, notification routing, error codes.

## 4. Frontend (behind `<flag>`)
Screens, state (context in the address so reload, new tabs and links keep it), shell,
role-based hiding, error handling, copy.

## 5. End to end, like a real user
The journeys the lead runs after both PRs, on local then the staging environment,
desktop and phone, with which test accounts.

## 6. Report back
PR URL; audit table; every surface flag off vs on; tests with counts; screenshots;
anything not done and why.

## 7. API as built (backend fills this in EARLY)
Exact paths, methods, request and response JSON, error codes. The frontend wires
against this section, not its assumptions.

## 8. Done means: every part, first time
(Copy the "done means" list from SKILL.md: copy everywhere, every width, no leaks
proven by tests, proper code, notifications follow settings, the report hides nothing.)
```
