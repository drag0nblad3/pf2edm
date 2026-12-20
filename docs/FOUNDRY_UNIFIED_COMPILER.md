# Unified Foundry content compiler

Offline, deterministic review pipeline; not a second gameplay runtime. Start with [data map](FOUNDRY_DATA_MAP.md) and [composition quick reference](COMPOSITION_QUICK_REF.md).

```sh
node --test tests/foundry-unified-compiler.test.mjs
FOUNDRY_FULL_ARCHIVE=1 node --test tests/foundry-unified-compiler.test.mjs
node scripts/foundry-unified-compiler.mjs --out /tmp/foundry-unified.json
node scripts/foundry-unified-compiler.mjs --previous /tmp/foundry-unified.json --out /tmp/foundry-next.json --delta-out /tmp/foundry-delta.json
```

- Verify pinned archive hashes, identities and census; retain every occurrence (including disabled/malformed), raw fields, fingerprints, blockers and dependencies. Reuse existing automation/spell/effect translators. No executable upstream expressions, network, platform globals or runtime writes.
- Keep syntax/translation candidates, review definitions and native readiness separate. Unknown fields, predicates, dynamic values and non-exact references fail closed. An exact grant or choice reference does not activate anything; name candidates require explicit revision/fingerprint-bound approval.
- Native activation requires complete occurrence inventory, scoped capability IDs, ownership/context, provenance, lifecycle and actual behavior evidence. Preserve existing audited bindings. Compiler output cannot certify runtime-bound, executable or verified stages.
- Follow old and new dependency/embedded ownership edges transitively; track removals and translator identity. Previous reports are advisory, outputs deterministic and create-only, outside source/runtime directories.
- Rank distinct low-level roots, single observed blockers then wider impact; overlapping counts are opportunities, not automation promises. Do not commit generated reports.

[Historical compiler batches and detailed review formats](archive/FOUNDRY_UNIFIED_COMPILER.md).
