# LiteMIR — Typed Structured Mid-Level IR

**Owning sources:** [`lib/lite/compiler/lmir.lt`](lite://repo/lib/lite/compiler/lmir.lt), [`lib/lite/compiler/lower.lt`](lite://repo/lib/lite/compiler/lower.lt), [`lib/lite/compiler/lower-types.lt`](lite://repo/lib/lite/compiler/lower-types.lt), [`lib/lite/compiler/lower-expr.lt`](lite://repo/lib/lite/compiler/lower-expr.lt), [`lib/lite/compiler/lower-call.lt`](lite://repo/lib/lite/compiler/lower-call.lt), [`lib/lite/compiler/lower-stmt.lt`](lite://repo/lib/lite/compiler/lower-stmt.lt), [`lib/lite/compiler/opt.lt`](lite://repo/lib/lite/compiler/opt.lt), [`lib/lite/compiler/validate.lt`](lite://repo/lib/lite/compiler/validate.lt)  
**CLI inspection:** `--dump-lmir`, `--validate-lmir` (or `LITE_VALIDATE_LMIR=1`)

`LiteMIR` is the single typed, target-parameterized intermediate representation shared by every backend ([Direct `.wasm`](lite://doc/compiler/internals/backends#direct-wasm--wat-backend), [Lean `C11`](lite://doc/compiler/internals/backends#lean-freestanding-c11-backend), and [LiteVM](lite://doc/compiler/internals/backends#litevm-bytecode-backend)).

## Arena Structure & Layout Model

`LmirModule` ([`lmir.lt`](lite://repo/lib/lite/compiler/lmir.lt)) stores all lowered program data in flat integer-indexed arenas:

- `types: List<LmirType>` & `fields: List<LmirField>` — exact bit/byte sizes, alignment (`#packed`, `#align(N)`), niche packing (`Option<Bool>` = 1 byte, `#no_niche`), and target profile constants (`TARGET_PTR_BITS` = 32 on `wasm32`, 64 on `native64`; `TARGET_WORD_BITS = 64`; `TARGET_SIMD_BITS = 128`).
- `exprs: List<LmirExpr>` — typed expressions with canonical enum opcodes (`LmirIntrinsicOp`, `LmirBinaryOp`, `LmirUnaryOp`) rather than raw operator strings.
- `stmts: List<LmirStmt>` & `blocks: List<LmirBlock>` — strictly nested structured statement blocks.
- `locals: List<LmirLocal>`, `fns: List<LmirFn>`, and `globals: List<LmirGlobal>` — explicit local slots with `defInitProven`, `needsZeroInit`, `hasInitGuard`, `needsDrop`, and function-level `noPanic` flags.

## Strict Structured Control-Flow Invariant

LiteMIR **forbids** unstructured CFGs, arbitrary `goto`, and irreducible loops. Control flow uses only structured forms:

- `Block`, `If`, `Loop`, `Break`, `Continue`, `Return`
- `DeferCleanup`, `DropCall`, `CopyCall` (explicit deterministic LIFO resource management)
- `RecoverBlock`, `PanicTrap`, `UnwindCheck` (cooperative panic unwinding)

Because every function body is already a structured tree of `LmirBlock`s, Direct `.wasm` emits native `block`/`loop`/`br`/`br_if` and C11 emits structured `if`/`while`/`break`/`continue` directly—with **zero Relooper or Stackifier reconstruction**.

[`validate.lt`](lite://repo/lib/lite/compiler/validate.lt) enforces every structural invariant (valid IDs, typed opcodes, resolved call targets, valid `UnwindCheck`/`PanicTrap` cleanup nesting, and sentinel consistency) whenever `--validate-lmir`, `--dump-lmir`, or `LITE_VALIDATE_LMIR=1` is active.

## Selective Structured ANF

During lowering (`lower-types.lt`, `lower-expr.lt`, `lower-call.lt`, `lower-stmt.lt`), operands that may have side effects, mutate shared state, allocate/`Drop`, propagate `T ! E` (`!`), or panic are hoisted into sequential `$anf_N` local bindings in exact left-to-right evaluation order whenever a subsequent operand can also observe or cause effects.

Pure leaf and pure scalar arithmetic expressions stay inline in `LmirExpr`, avoiding `-O0` WebAssembly local-set/local-get bloat while guaranteeing identical stdout, `Drop`/`defer` LIFO order, and panic behavior across `C11 -O0`, `C11 -O3`, Direct `.wasm`, and `LiteVM`.

## Lite-Aware Semantic Optimization Passes (`opt.lt`)

`optimizeLmir` in [`opt.lt`](lite://repo/lib/lite/compiler/opt.lt) runs seven focused passes that exploit Lite semantics unavailable to downstream C/WASM optimizers:

1. **Known-concrete `dyn` devirtualization (`devirtualizeDynCalls`):** Resolves `IndirectCall` sites on single-definition boxed `dyn Interface` values and closures straight to `DirectCall`s on the concrete implementation (`T$Iface.method`).
2. **Small wrapper inlining (`inlineSmallWrappers`):** Inlines single-return `<= 12`-node `#intrinsic`, operator (`Plus`/`Index`), and newly devirtualized wrappers with pure-argument/use-count safety checks.
3. **Expanded constant folding (`foldConstants`):** Iteratively folds canonical `Unary`, `Binary`, and `IntrinsicCall` constant expressions (`IntAddWrap`, `IntSubWrap`, `IntMulWrap`, `SignedIntDiv`/`Rem`, `IntEq`, `SignedIntLt`, boolean ops) without signed-overflow UB.
4. **Structured definite-initialization & guard elision (`runDefInitAndGuardElision`):** Proves overwrite-before-read across `Block`/`If`/`Loop`/`RecoverBlock`, strips synthetic zero-inits (`[zero-init-elided]`), and eliminates statically constant 1-byte `$alive_*` drop guards.
5. **Constant-branch & dead-temp DCE (`foldConstBranchesAndDeadTemps`):** Replaces constant-condition `if true`/`if false` branches, drops empty blocks, and removes dead `$dyn_*`/`$icls_*` temporaries left behind by devirtualization.
6. **Fixed-point `no-panic` propagation (`propagateNoPanicFixedPoint`):** Recursively scans all nested control-flow blocks across the full call graph to a true fixed point so callers of proven `[no-panic]` functions omit cooperative `UnwindCheck`s.
7. **Generalized `Copy`+`Drop` → `Move` elision & tail DCE:** Eliminates pure ARC `CopyCall` + last-use `DropCall` pairs across intervening statements and block wrappers, strips no-panic `UnwindCheck`s, and drops unreachable statements after terminators.

## `--dump-lmir` Walkthrough

Running `./bin/lite check --dump-lmir pipeline_demo.lts` on the `Point`/`dot` example from [LiteToken](lite://doc/compiler/internals/lite-token) prints the optimization summary, laid-out types, and lowered functions:

```text
LMIR pipeline_demo.lts target=wasm/wasm32 ptrBits=32 simdBits=128 types=81 fns=3 globals=38
Opts: constFold=0 copyDropElided=0 zeroInitElided=0 dceRemoved=0 wrappersInlined=1 devirtualized=0
Type#0 Unit Unit bits=0 bytes=0 align=1
Type#1 Bool Bool bits=1 bytes=1 align=1 niche(7b)
Type#2 SignedBits Int bits=64 bytes=8 align=8
Type#7 Record Point bits=128 bytes=16 align=8
Fn dot ret=#2 [no-panic] {
  local_slot a : #7 [zero-init-elided]
  local_slot b : #7 [zero-init-elided]
  return #intrinsic.intAddWrap(#intrinsic.intMulWrap(%a.x, %b.x), #intrinsic.intMulWrap(%a.y, %b.y))
}
Fn $main ret=#0 {
  ...
  p = Point { ... }
  eval call $host_write_line_int(#intrinsic.intAddWrap(#intrinsic.intMulWrap(@p.x, @p.x), #intrinsic.intMulWrap(@p.y, @p.y)))
}
```

Notice `wrappersInlined=1`: `dot(p, p)` is inlined directly into `#intrinsic.intAddWrap(#intrinsic.intMulWrap(@p.x, @p.x), ...)` inside `$main`, and `dot` itself is proven `[no-panic]`.

## Next Stage

Continue to [Backends (WASM, C11, LiteVM)](lite://doc/compiler/internals/backends) to see how each backend lowers LiteMIR into executable artifacts.
