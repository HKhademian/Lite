# Atomic commits

Owner direction, 2026-11-02: always keep project changes in atomic commits.

- Apply this workflow to all project changes: compiler, language specification,
  investigations, tests, tooling, documentation, configuration and generated assets.
- Keep each commit to one coherent purpose, including the related tests,
  documentation and generated artifacts needed for that change to work.
- Split independent fixes, refactors, design decisions and release/version work
  into separate commits. Keep feature support and later compiler-source adoption
  separately reviewable, with working bootstrap steps between them.
- Review the diff and run checks appropriate to the scope before committing.
  Documentation-only work needs link/consistency checks; behavior changes need
  the applicable focused tests and project gates.
- Stage only owned files or hunks. Preserve unrelated and concurrent work;
  do not blanket-stage a mixed working tree.
- Create the commit before reporting a unit complete or moving to independent
  work. Report the commit ID and verification performed. If committing is blocked,
  report the blocker and exact uncommitted scope.
- Owner authorization, 2026-11-03 (amended 2026-12-07 per Topic 019): keep commits
  atomic per verified step locally on `main`, and publish linearly to the configured
  remote **once per completed wave** after the wave's final verification gate passes
  (no intermediate per-stage pushes mid-wave). **No-pre-promote-push rule:** whenever
  a wave modifies compiler sources or stdlib code relying on newly added compiler
  features, hold `git push` until `./bin/lite bootstrap promote` commits updated
  `bootstrap/compiler.c`, `bootstrap/compiler.wasm`, and `bootstrap/seed.ts` so
  tracked seeds and live `lib/**` never skew on `github/main`. Keep release
  preparation separate; tag its verified revision before the next feature.
  Verify remote CI/publication separately. Never amend others' commits, force-push,
  move published tags or rewrite published history. A commit/tag is not design acceptance.
  Follow [component releases and versioning](component-releases.md) when cutting
  component version bumps and annotated tags.

For example, commit a compiler fix with its regressions and contract updates;
commit an unrelated release workflow separately.

See [compiler development guidelines](compiler-development.md) for feature
coverage, experiments and seed adoption.
