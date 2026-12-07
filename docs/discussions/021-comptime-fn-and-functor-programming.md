# Topic 021 — `comptime fn` & Compile-Time Functor Programming

Status: **Queued (not yet opened — awaiting owner pick)**.

## Initial Queue Scope
- Split out from Topic 017 (`comptime` expressions returning modules) per owner direction: functions that operate at compile time and return `Module` / `Module<Contract>` / `Type` are distinct `comptime fn` (compile-time functor programming), not ordinary `fn`.
- Design `comptime fn` declaration/call rules, functor composition, `Module<Contract>` return narrowing, `alias` / `distinct` at call/binding sites, and how `comptime fn` interacts with `comptime op()` meta-upgrade mode.
- Awaiting owner pick to open and design.
