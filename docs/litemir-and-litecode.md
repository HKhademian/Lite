# LiteMIR, Binary `.lmir` Packages & LiteCode (`LTBC` v1)

This guide documents LiteScript's typed structured middle-end (**LiteMIR**), its semantic optimizer, and its two portable binary wire formats (**`.lmir`** and **`LTBC` v1**). For the full six-stage compiler tour, see the [Compiler Internals & Pipeline Overview](lite://doc/compiler/internals).

## 1. Typed Structured LiteMIR (`lmir.lt`, `lower.lt`, `opt.lt`, `validate.lt`)

LiteMIR ([`lmir.lt`](lite://repo/lib/lite/compiler/lmir.lt)) sits between semantic checking ([`check.lt`](lite://repo/lib/lite/compiler/check.lt)) and all three v2 backends (**C11**, **Direct `.wasm`**, and **LiteVM**):

- **Flat indexable arenas:** Types, fields, locals, expressions, statements, blocks, globals, and functions live in flat `List<T>` arenas indexed by typed integer handles (`LmirTypeId`, `LmirExprId`, `LmirStmtId`, `LmirBlockId`, `LmirFnId`).
- **Strict structured control flow:** LiteMIR contains only `Block`, `If`, `Loop`, `Break`, `Continue`, `Return`, and `RecoverBlock` — never raw CFG basic blocks or unstructured `goto`. Both [`emit-wasm.lt`](lite://repo/lib/lite/compiler/emit-wasm.lt) and [`emit-c.lt`](lite://repo/lib/lite/compiler/emit-c.lt) emit optimal structured code in a single linear pass with zero Relooper/Stackifier overhead.
- **Selective ANF (`lower.lt`):** Pure scalar/local expressions stay inline in expression trees while stateful/effectful subexpressions, multi-use values, and fallible `?`/`!` chains are explicitly sequenced left-to-right before reaching backends.
- **Explicit `#inline` policy:** Functions carry `LmirInlinePolicy` (`.Default`, `.Hint`, `.Always`, `.Never`), enforced in [`check.lt`](lite://repo/lib/lite/compiler/check.lt) (rejecting direct/mutual `#inline(.Always)` recursion cycles and bodyless `#extern` declarations), respected in `opt.lt`, and emitted as `LT_ALWAYS_INLINE` / `LT_INLINE` / `LT_NOINLINE` in [`emit-c.lt`](lite://repo/lib/lite/compiler/emit-c.lt).

### Semantic Optimization Passes (`opt.lt`)

[`opt.lt`](lite://repo/lib/lite/compiler/opt.lt) performs Lite-aware passes directly on LiteMIR before emission:

- **Constant folding & algebraic simplification:** Constant arithmetic, comparisons, boolean short-circuits, and dead branch elimination.
- **Trivial wrapper & `#inline(.Always)` inlining:** Eliminates forwarding wrappers, getter/setter shims, and explicit `#inline(.Always)` callees while honoring `#inline(.Never)` barriers.
- **Redundant zero-init & move elision:** Removes dead default initializers immediately overwritten by definite assignment and eliminates redundant temporary copies on owned values.
- **`no-panic` & `dyn` devirtualization:** Proves non-panicking leaf helpers (omitting unwind checks in C11/WASM) and devirtualizes concrete `dyn` interface receivers when the dynamic type is statically known.
- **Structural validation (`validate.lt`):** `--validate-lmir` checks arena index bounds, type consistency, `break`/`continue` loop nesting, and return-type compatibility before any backend runs.

## 2. Shared Binary Wire Primitives (`lib/lite/vm/bin-codec.lt`)

Both `.ltbc` and `.lmir` share the endian-independent binary wire layer in [`bin-codec.lt`](lite://repo/lib/lite/vm/bin-codec.lt):

- **Unsigned LEB128 (`uvarint`)** and **bijective 64-bit ZigZag signed varint (`svarint`)** for compact integer encoding.
- **Bit-exact portable IEEE-754 `Float64` codec** (`f64ToBits` / `bitsToF64`) implemented in pure Lite arithmetic with zero platform endianness or `libc` assumptions — producing identical bytes across C11, Direct `.wasm`, and LiteVM.
- **Deduplicated UTF-8 string pool and `Float64` constant pool** so repeated identifiers and literals are written once per module.
- **FNV-1a 32-bit framing checksum** covering payload integrity on decode.

## 3. Portable LiteCode Bytecode (`LTBC` v1)

[`lvm-codec.lt`](lite://repo/lib/lite/vm/lvm-codec.lt) encodes and decodes compiled `LvmProgram` bytecode into self-contained `.ltbc` binaries:

| Section | Contents |
|---|---|
| **Header** | 4-byte magic `"LTBC"`, format version (`1`), flags, entry PC (`uvarint`), payload byte length, FNV-1a 32-bit checksum |
| **Constant Pools** | Deduplicated UTF-8 string table, `Float64` IEEE-754 pool |
| **Function & Extern Table** | Exported function descriptors (`name`, `entryPc`, `paramCount`, `localCount`), required host extern names (`lvmRequiredExterns`) |
| **Instruction Stream** | Compact typed opcodes + varint operands (`Jump`, `JumpIfFalse`, `Call`, `CallExtern`, `GetLocal`, `SetLocal`, `MakeRecord`, `GetField`, arithmetic, comparisons, container ops) |

Decoding validates magic/version, checksum, string/float pool bounds, opcode ranges, `entryPc`, and every branch/call target PC before returning a runnable `LvmProgram`, rejecting truncated or corrupted buffers with structured errors.

## 4. Lossless Binary `.lmir` Packages (`lmir.lt`, `pkg.lt`)

[`lmir.lt`](lite://repo/lib/lite/compiler/lmir.lt) provides `encodeLmirBinary` and `decodeLmirBinary` (magic `"LMIR"`, version `2`), preserving every LiteMIR arena (types, fields, enums, globals, functions, locals, blocks, statements, expressions, inline policies, and attributes) losslessly across save/reload.

[`pkg.lt`](lite://repo/lib/lite/compiler/pkg.lt) writes binary `.lmir` modules inside compiled Lite packages, allowing downstream builds to emit C11, Direct `.wasm`, WAT, or `LTBC` bytecode directly from a pre-checked `.lmir` without re-running lex/parse/typecheck.

## 5. CLI Inspection & Execution Walkthrough

Every pipeline stage and portable artifact is directly inspectable from the CLI ([`driver.lt`](lite://repo/lib/lite/compiler/driver.lt)):

```bash
# Inspect frontend and IR stages
./bin/lite check --dump-tokens samples/programs/text/caesar-cipher.lts
./bin/lite check --dump-ast samples/programs/text/caesar-cipher.lts
./bin/lite check --dump-lmir-pre samples/programs/text/caesar-cipher.lts
./bin/lite check --dump-lmir --validate-lmir samples/programs/text/caesar-cipher.lts
./bin/lite check --dump-lvm samples/programs/text/caesar-cipher.lts

# Emit & execute portable LTBC bytecode
./bin/lite compile lvm samples/programs/text/caesar-cipher.lts -o /tmp/caesar.ltbc
./bin/lite check --run-ltbc /tmp/caesar.ltbc

# Emit & re-target portable binary .lmir to any backend (c, wasm, wat, lvm)
./bin/lite check --emit lmir-bin samples/programs/text/caesar-cipher.lts -o /tmp/caesar.lmir
./bin/lite check --run-lmir --target lvm /tmp/caesar.lmir
```

For embedding `.ltbc` bytecode inside native C11/C++/Rust/game hosts, see [Portable LiteVM & Freestanding Embedding](lite://doc/portable-vm-and-embedding). For browser-side inspection of all seven stages, see [Site, Academy & Live Playground](lite://doc/site-and-playground).
