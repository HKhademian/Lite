# Cleanup, scoped resources (`defer` / `do`), and `try` panic capture

Status: **implemented across C11, Direct `.wasm`, and LiteVM (`Plan 12 Stage S4.1 & S4.3`)**.

## Scoped cleanup (`defer` and extended `do` headers)

- **`defer` statements (`defer cleanup();` / `defer { ... }`):** Register LIFO cleanup actions executed on normal scope exit, early `return`, `!` error propagation, and panic unwinding. Suspension (`yield` and `.await`) is rejected at compile time inside `defer` blocks (`Plan 7 Stage C2.3`).
- **Scoped `do` resource headers (`do [binding :=] expr, ... { ... } [finally { ... }]`):**
  - Supports named bindings (`do a := openA()! { ... }`), bare anonymous expression headers (`do makeGuard(1) { ... }`), and comma-separated multi-headers (`do a := openA()!, b := openB()!, makeGuard(3) { ... }`).
  - Acquired headers live strictly for the `do` block and run `Drop` in reverse LIFO order on exit.

## Unified 5-rule error & panic capture model (`try`)

Lite's error and panic model uses five uniform rules (superseding `LP-0009`'s legacy postfix `?`/`?!` panic-capture syntax):

1. Fallible functions return `T ! E`.
2. Postfix `!` propagates errors.
3. `else` handles Results (`op() else(err) { ... }`).
4. Panics propagate implicitly by default.
5. **`try { ... }` (and unambiguous `try <expr>`)** captures panics into a flat Result value using `Panic` ([`lib/type/error.lt`](lite://repo/lib/type/error.lt), re-exported in [`lib/$preload.lt`](lite://repo/lib/$preload.lt)), lowering directly onto LiteMIR's `RecoverBlock`:
   - `op(): T` ⇒ `try { op() } : T ! Panic`
   - `op(): T ! E` ⇒ `try { op() } : T ! (E | Panic)` (flattening and deduplicating `Panic` if already present in `E`).

## Uniform blockless sugar and Law 0 (Zero Silent Ambiguity)

`defer <expr>`, `try <expr>`, and `comptime <expr>` desugar cleanly to their braced forms (`defer { <expr> }`, `try { <expr> }`, `comptime { <expr> }`). Under **Law 0 (Zero Silent Ambiguity)**, bare `try op() else { -1 }` and bare `comptime op() else { -1 }` are parse errors requiring explicit grouping:

```lite
/* Explicit grouping required when combining try/comptime with else: */
a := (try op()) else { -1 };
b := try { op() } else { -1 };
c := try (op() else { -1 });
d := try { op() else { -1 } };
```

---

## Historical boundary notes and open lifecycle questions

## Existing boundaries

- Recovery for a construct belongs inside its body; external error-catching tails on whole if/loop/match constructs remain retired.
- Operation-level `operation() else { fallback() }` and `operation() else(failure) { ... }` remain available.
- Returned Results still require explicit handling or propagation. Postfix ! retains its function/closure target and runs applicable construct-level `finally` cleanup before the error leaves; panics propagate implicitly. Body-wide returned-error interactions remain part of this deferred review.
- Cleanup-only `finally` has no receiver, recovery behavior, or transformation; when applicable cleanup completes normally, it preserves the pending outcome. For construct-level loop/conditional hooks, `then` precedes `finally` on normal completion. During language-managed typed-panic propagation, applicable `finally` blocks run inner-to-outer before an outer matching handler. Construct-level cleanup failure preserves any already pending failure as primary and retains cleanup failures as secondary; otherwise the first cleanup failure becomes primary and cancels normal completion. Body-wide attachment, whether this precedence applies to other cleanup mechanisms, and hard-abort behavior remain deferred. Declaration-ordered member-wise handling is selected for aggregated failures; the bound aggregate's public type/operations, inspection, and duplicate-member rules remain open.
- Ordinary branch selection, loop completion hooks, and exhaustive match arms keep their existing roles.

## Questions to revisit together

- Body-wide recovery/finally sections: attachment, delimiters, activation scope, and values. Retain the [body-section examples](lite://doc/body-recovery#concrete-body-section-proposal) as candidates only, including their unselected semicolon rule.
- Deferred actions: registration order, when captured expressions are evaluated, and which exits execute them.
- Scoped resources: acquisition, ownership, disposal, partial initialization, and invalidation after cleanup. Async disposal belongs to a future async design; it is not introduced here.
- Interaction with function returns, tagged returns, break/continue, propagated errors, and panics at body-wide scope.
- Cleanup ordering across nested bodies/resources, and whether the selected construct-level failure precedence also governs proposed body-wide cleanup, defer, and resource-disposal mechanisms.
- Definite initialization, accessible bindings, and implementation costs consistent with the language's small-runtime goal.

Review these as one lifecycle design before selecting syntax. Do not independently finalize the body-wide semicolon proposal or infer automatic collection of inner Results from these examples.

## Reference for the future review

[TypeScript 5.2: using declarations and explicit resource management](https://www.typescriptlang.org/docs/handbook/release-notes/typescript-5-2.html) provides a reference for using/await using and scoped disposal. This is comparison material, not adopted LiteScript syntax.

Related: [body-owned recovery](lite://doc/body-recovery), [finally](lite://doc/finally), [operation recovery](lite://doc/expression-recovery), and [decisions](lite://doc/decisions-and-open-questions).
