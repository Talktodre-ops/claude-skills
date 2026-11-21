# Testing Rust without eating the machine

In a Rust test run, the memory and time go into building, not into the tests. Most
of that is linking: every test binary links the whole crate and all of its
dependencies. The layout of the test files decides how many times that happens.
Get it right before the suite grows. See the lesson
`lesson/2026-11-21-forty-test-files-link-forty-times.md` for what happens when you don't.

## How cargo turns tests into binaries

| Where the test lives | What cargo builds |
|---|---|
| `#[cfg(test)] mod tests` inside `src/` | One binary for the library's unit tests (one more for `main.rs` if there is one) |
| Each file directly under `tests/` | **Its own binary**, linking the crate and every dependency again |
| `tests/it/main.rs` with modules | One binary for all of them |
| `tests/common/mod.rs` | Not a binary (a directory with `mod.rs` is skipped), but every file that says `mod common;` compiles its own copy |

Forty files under `tests/` means forty full links. Cargo runs them in parallel, one
per core, so the memory peak grows with the core count, not with the test count.

## The layout

```
tests/
  it/
    main.rs        # mod common; mod fixture; mod auth; mod billing; ...
    common/mod.rs  # the TestApp harness
    fixture.rs     # shared seed data
    auth.rs
    billing.rs
```

`main.rs` holds a short doc comment and the module list. Each test file reaches the
helpers with `use crate::common;` (or `use crate::fixture;`), and its existing
`use common::TestApp;` lines keep working. Run one area with a filter:

```bash
cargo test --test it auth::          # one module
cargo test --test it auth::signup    # one test
```

**Moving an existing suite:**

1. Run `git mv` on each file into `tests/it/` without the `_test` suffix, so the history follows.
2. Replace `mod common;` and any `#[path = ...] mod fixture;` with `use crate::...;`.
3. Generate `main.rs` from the file list.

**Before moving:**
- Grep the tests for process-wide state: `set_var`, `static`, `OnceLock`, `thread_local`, a global tracing subscriber. Files that used to run in separate processes now share one.
- Count `#[test]` and `#[tokio::test]` before and after, so you can show nothing was lost.

**Costs of one binary:**
- A change to one test file recompiles the whole test crate, about 20 seconds on a mid-size API, against relinking one small binary.
- A panic in a shared static now affects every test, not one file's.

Both are worth one link instead of forty.

## The profile

```toml
# Local and test builds. Panics and failed tests still show file and line in
# our code; debuggers lose variable values, and library frames lose their lines.
[profile.dev]
debug = "line-tables-only"

[profile.dev.package."*"]
debug = false
```

**What you keep:**
- The `assert_eq!` message with both values.
- The `panicked at tests/it/x.rs:4:5` line.
- Backtrace frames with function names everywhere, and file and line in your own code.

**What you lose:**
- Local variable inspection in gdb, lldb or a VS Code debugger.
- File and line inside dependency frames.

Turn full debug info back on locally (`debug = true`) for a debugging session if
you need it. Release builds are unaffected.

## The build-jobs cap

Set it in the script that runs the suite, so humans, agents and CI all get it:

```bash
# Compiling and linking are the memory peak, not the tests.
export CARGO_BUILD_JOBS="${CARGO_BUILD_JOBS:-4}"
cargo test "$@"
```

A cap of 4 suits a laptop that is also running browsers and dev servers. A dedicated
CI runner can raise it.

## Before a heavy run

- `free -g`: if less than about 4 GB is available, close something or lower the jobs.
- Serialise heavy work (full suites, clippy on all targets, browser suites) with
  `flock <lockfile> <command>`, so two agents or terminals never build at once.
- Do not chain `cargo test` and `cargo clippy --all-targets` in one command on a
  loaded machine. They build different artifacts, so the second does not reuse the first.
- Iterate with a filter (`--test it auth::`), then run the full suite once before the commit.
- Measure instead of guessing. `/usr/bin/time -v cargo test --no-run` reports
  "Maximum resident set size" (the largest single process) and the wall time.
- If `target/` is tens of GB, run `cargo clean` once after changing the layout or
  profile. It is only build cache.

## Checklist for a new Rust service

- [ ] Integration tests live in `tests/it/`, one binary.
- [ ] `[profile.dev]` uses `debug = "line-tables-only"`, and dependencies have no debug info.
- [ ] The test script exports `CARGO_BUILD_JOBS` with an override.
- [ ] The test script is what CI runs, so the limits apply there too.
- [ ] The README or test script shows how to run one module.
