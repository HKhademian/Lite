# Compiler Internals & Pipeline Overview

The self-hosted LiteScript v2 compiler lives in [`lib/lite/compiler/`](lite://repo/lib/lite/compiler/root.lts) and compiles Lite programs through six clean, arena-based stages into **Direct `.wasm`**, **Lean freestanding `C11`**, and **LiteVM (`.ltbc`)** bytecode with zero TypeScript or third-party runtime dependencies.

## End-to-End Pipeline

```text
Source (.lt / .lts)
  │
  ▼  1. LiteToken  (lexer.lt)            ── --dump-tokens
  │     Single-pass O(N) tokens, pre-matched brackets, attached comments
  ▼  2. LiteAST    (ast.lt, parser.lt)   ── --dump-ast
  │     Untyped flat arena AST + Layer 1 hash cache (cache.lt)
  ▼  3. LiteDecl   (ast.lt, cache.lt)
  │     Top-level pub DeclIndex, import graph, Layer 2 interface hash
  ▼  4. LiteCheck  (check.lt, lsp.lt)
  │     Demand-driven typecheck, cycle detection, dot/operator desugaring
  ▼  5. LiteMIR    (lmir.lt, lower*.lt, opt.lt, validate.lt) ── --dump-lmir --validate-lmir
  │     Typed structured IR, Selective ANF, Lite-aware semantic passes
  ▼  6. Backends   (emit-wasm.lt, emit-c.lt, lvm.lt, pkg.lt) ── --emit wasm|wat|c|h|lti|wit|pkg|lvm
        Direct .wasm / WAT, freestanding C11, LiteVM bytecode, ABI artifacts
```

## Stage Guides

| Stage | Guide | Primary Sources | CLI Inspection |
|---|---|---|---|
| **1. Lexer** | [LiteToken (Lexer)](lite://doc/compiler/internals/lite-token) | [`lexer.lt`](lite://repo/lib/lite/compiler/lexer.lt) | `--dump-tokens` |
| **2. Arena AST** | [LiteAST (Arena AST)](lite://doc/compiler/internals/lite-ast) | [`ast.lt`](lite://repo/lib/lite/compiler/ast.lt), [`parser.lt`](lite://repo/lib/lite/compiler/parser.lt), [`cache.lt`](lite://repo/lib/lite/compiler/cache.lt) | `--dump-ast` |
| **3. DeclIndex** | [LiteDecl (DeclIndex)](lite://doc/compiler/internals/lite-decl) | [`ast.lt`](lite://repo/lib/lite/compiler/ast.lt), [`cache.lt`](lite://repo/lib/lite/compiler/cache.lt) | `--dump-ast` |
| **4. TypeCheck** | [LiteCheck (TypeCheck)](lite://doc/compiler/internals/lite-check) | [`check.lt`](lite://repo/lib/lite/compiler/check.lt), [`lsp.lt`](lite://repo/lib/lite/compiler/lsp.lt) | `./bin/lite check` |
| **5. Typed MIR** | [LiteMIR (Typed IR)](lite://doc/compiler/internals/lite-mir) | [`lmir.lt`](lite://repo/lib/lite/compiler/lmir.lt), [`lower.lt`](lite://repo/lib/lite/compiler/lower.lt), [`opt.lt`](lite://repo/lib/lite/compiler/opt.lt), [`validate.lt`](lite://repo/lib/lite/compiler/validate.lt) | `--dump-lmir`, `--validate-lmir` |
| **6. Backends** | [Backends (WASM, C11, LiteVM)](lite://doc/compiler/internals/backends) | [`emit-wasm.lt`](lite://repo/lib/lite/compiler/emit-wasm.lt), [`emit-c.lt`](lite://repo/lib/lite/compiler/emit-c.lt), [`lvm.lt`](lite://repo/lib/lite/compiler/lvm.lt), [`pkg.lt`](lite://repo/lib/lite/compiler/pkg.lt) | `--emit wasm\|wat\|c\|lvm`, `--run-lvm` |

## Core Architectural Invariants

- **Flat indexable arenas everywhere:** Tokens, AST nodes, semantic types, LiteMIR expressions/statements/blocks, and LiteVM bytecode ops live in flat `List<T>` arenas indexed by integer IDs (`TokenId`, `AstExprId`, `CheckTypeId`, `LmirExprId`, `LvmPc`). There are no cyclic heap pointers or GC-dependent graphs.
- **Strict syntactic vs. semantic separation:** `LiteAST` never stores resolved types or lowered desugarings, so the same parsed `ModuleAst` is shared directly across typechecking, LSP queries, formatting, and doc extraction.
- **Strict structured LiteMIR:** LiteMIR contains only structured control flow (`Block`, `If`, `Loop`, `Break`, `Continue`, `Return`, `RecoverBlock`). Backends emit Direct `.wasm` and lean C11 in a single linear walk with zero Relooper or Stackifier reconstruction.
- **3-generation self-hosting:** The compiler compiles itself to both `compiler/bootstrap/compiler.c` and `compiler/bootstrap/compiler.wasm`, verified to a bit-identical generation 2 == generation 3 fixed point via `./bin/lite bootstrap verify`.

## Running Inspection Commands

Both the workspace CLI (`./bin/lite check`) and the standalone compiler driver ([`driver.lt`](lite://repo/lib/lite/compiler/driver.lt)) expose identical inspection flags:

```bash
./bin/lite check --dump-tokens samples/programs/text/caesar-cipher.lts
./bin/lite check --dump-ast samples/programs/text/caesar-cipher.lts
./bin/lite check --dump-lmir samples/programs/text/caesar-cipher.lts
./bin/lite check --emit wat samples/programs/text/caesar-cipher.lts
./bin/lite check --run-lvm samples/programs/text/caesar-cipher.lts
```

For permanent living guides on the binary IR/bytecode formats, freestanding C11/LiteVM embedding, Playground Pipeline Inspector, persistent LSP, and benchmarks, see [LiteMIR & LiteCode](lite://doc/litemir-and-litecode), [Portable LiteVM & Freestanding Embedding](lite://doc/portable-vm-and-embedding), [Site, Academy & Playground](lite://doc/site-and-playground), [Benchmarks](lite://doc/benchmarks), and [Compiler Overview](lite://doc/compiler/overview). For active execution plans, see the [Inline & Parameterized Modules Plan](lite://repo/docs/plans/inline-and-parameterized-modules-plan.md) (`Stages M0–M5`) and the [State Machines, Stackless Resumables, Streams & Cooperative Concurrency Plan](lite://repo/docs/plans/state-machines-and-resumables-plan.md) (`Stages C0–C7`).
