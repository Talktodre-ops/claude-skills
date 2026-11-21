---
date: 2026-11-21
tags: [rust, testing, performance, process]
---

# Forty Rust test files link the whole app forty times

## What happened

Running the Diligently backend suite (`scripts/test.sh`, then `cargo clippy --all-targets`) on a 32 GB, 12-core laptop took another 6 GB on top of the 24 GB already in use by Next, Edge and Firefox. The machine ran out of memory. The process list showed a dozen `rust-lld` processes at about 370 MB each, plus `rustc`. The `target/` directory had grown to 85 GB.

It looked like a leak, but it wasn't one. The tests themselves used little memory; the peak was all in building them.

## Why it bit

Two mistakes stacked up.

The first was in how the tests were laid out. Every file directly under `tests/` is its own crate and its own test binary. With 40 files, cargo linked the full API and every dependency (axum, sqlx, the AWS S3 client, tokio) 40 times. It ran those links in parallel, one per core, all with full debug info. Nobody had looked at this while the suite grew one file per feature, because each new file only added a little.

The second was how I ran it. I started the full suite and clippy without checking the machine's free memory, and without capping the build jobs. Running three test files at a time had been fine, so I assumed forty would be too.

## The rule

- **One integration test binary per crate.**
  - Put the files under `tests/it/` as modules of `tests/it/main.rs`.
  - Shared helpers become sibling modules (`mod common; mod fixture;`), and each file says `use crate::common;`.
  - Run one area with `cargo test --test it <module>::`.
- **Lighter debug info in the dev profile.** `debug = "line-tables-only"` keeps file and line in panics and backtraces for our code. Add `[profile.dev.package."*"] debug = false` for dependencies.
- **Cap build jobs in the test script.** Set `CARGO_BUILD_JOBS` to 4 by default, so the peak is set on purpose instead of by the core count.
- **Check before a heavy run.**
  - Run `free -g` before a full build.
  - Serialise heavy runs with `flock`.
  - Never start a full suite and clippy at the same time on a loaded machine.

On Diligently, a clean build afterwards peaked at 1.6 GB in its largest process and took about two minutes. It left a 2 GB `target/` instead of 85 GB. All 201 tests were still present, and a failed `assert_eq!` still printed file, line and both values.

## How to spot it next time

- `ls tests/*.rs | wc -l` is more than a handful.
- Many `rust-lld` (or `ld`, `mold`) processes appear at once in a process list.
- `target/` is tens of GB.
- Builds are slow at the very end even when one line changed: that's the linking.

See [[2026-10-17-library-defaults-assume-more-cores]] for the same shape: a default sized for a machine nobody checked.
