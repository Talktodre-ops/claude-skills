---
date: 2026-12-22
status: retired
tags: [project, desktop, tauri, python, llm, evaluation, charts]
---

# RealmQ Studio

A desktop workspace for writing hard, checkable questions about charts. It lived
inside the Diligently app as a second window, first committed on 2026-06-06 and
removed on 2026-12-22 to keep that app about one thing. This records how it
worked and what is worth reusing.

Written from the desktop half, about 4,000 lines of React and Rust. The Python
service was a separate project and its source was not available here, so what is
said about it comes from its API and from comments in the client.

## What it did

One person took a dataset and turned it into a finished question with a proven
answer:

1. **Pantry.** Pick a public domain dataset. Each one listed its licence, source
   link, columns and the chart types that suit it.
2. **Chart.** Render it from a named recipe and a seed.
3. **Compute.** Work out the true answer with a pandas expression on the same
   rows the chart was drawn from.
4. **Brainstorm.** Ask a model for five angles, for inspiration only.
5. **Pre-check.** Have vision models try the question several times, to see if it
   was too easy or too unclear.
6. **Assemble.** Write the final question and save it, once it was shown to be
   different from the model's drafts and from earlier work.

A tracker showed weekly output and which datasets were being overused.

## How it was built

| Part | Owned |
|---|---|
| Rust (Tauri) | The window, starting and stopping the Python process, passing its port on |
| React | Every screen, calling the service over local HTTP |
| Python (FastAPI) | Datasets, charts, pandas, model calls, saved work |

## Worth reusing

### Starting a helper process from a desktop app

The app started the Python service on first use, not at launch. The service chose
a free port and printed `READY :<port>` as a line on stdout. Rust waited for that
line for up to 30 seconds, then handed the port to the interface.

- No fixed port, so nothing to clash with.
- "Ready" means the server is up, not that the process exists.
- Starting twice returns the running one.
- If the line never came, the process was killed and the error said what to check.
- `kill_on_drop` stops the helper when the app lets go of it.

One gap to fix next time: after READY, nothing read stdout again and nothing read
stderr at all. A chatty helper can fill the pipe and hang. Keep draining both.

### A second window from the same bundle

One JavaScript build served both windows. The entry file read the Tauri window
label and mounted a different root for each. Opening it again focused the
existing window. This is cheap, and the windows share components without sharing
state. The catch is permissions: a Tauri capability lists window labels, so a new
window can call its own commands but gets no plugin or event access until its
label is added.

### Prove the answer, do not ask for it

The model never supplied the final answer. Every question carried an expression
that produced it from the chart's own data, so anyone could rerun it. Use this
wherever a model proposes something with a number in it: have it propose the
calculation, and run the calculation.

### Test a question with models before a person sees it

Run the same question several times against two models and count how often they
get it right. A strong model that is always right means the question is too easy.
A capable model that is never right usually means the wording is unclear or the
answer is wrong. One run tells you nothing; the rate does. Keep each run's full
reply, because the reason matters more than the score.

### Record "skipped" as skipped

One check could be turned off to save money. The saved record then stored null for
it, not zero, and the screen said the result was partial. A zero would have looked
like a failure for ever after, and a pass would have been a lie.

### Keep the person as the author

Drafts were labelled as drafts. Before saving, the final text was scored against
the model's drafts and all earlier work, and blocked when too close. Editing the
question threw away the old score, so a stale pass could not be used. The check
sat in the save step, where it could not be forgotten.

### Fingerprint what was rendered

Each chart had a fingerprint of its recipe, data, seed and options. It keyed the
tabs, so switching tabs kept your work but a new chart cleared it. It also showed
when the controls no longer matched the picture on screen.

### Push towards variety

The app counted how often each dataset and recipe pair had been used and offered
the least used first. Shuffle changed three things at once: the recipe, how the
data was treated, and the style. An earlier version changed only the seed, which
gave the same chart in new colours.

### Smaller things

- Suggested expressions were built from the columns actually present. The first
  version had fixed column names and failed on every dataset but one.
- An error boundary around each panel, so one broken panel did not blank the
  window. It was added after a hook order mistake did exactly that.
- Usage counts were advisory, so when they failed to load the screen carried on.

## What did not work

- **It was never part of the app it lived in.** It shared a menu and nothing else,
  and it added a Python dependency to a Rust and TypeScript app.
- **It could not run on a fresh machine.** It looked for a sibling folder by
  walking up the directory tree. Nothing installed Python or its packages, and the
  service was in no repository the app knew about.
- **The status screen was typed by hand** and went stale. It still called finished
  modules "next" and "soon". Show status only if something measures it.

## Where the code is

In the Diligently repository's history, under `diligent/src/realmq/` and
`diligent/src-tauri/src/realmq.rs`, up to the commit that removes it.

## Revisit when

There is a need to write or grade evaluation questions again. Start from the
pre-check and the proven answer, not from the chart screens.
