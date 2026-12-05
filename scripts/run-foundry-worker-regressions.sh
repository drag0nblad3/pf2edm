#!/usr/bin/env bash
# Focused feedback only. The full ready-for-review and integrated gates remain mandatory.
set -euo pipefail
worker=${1:?explicit worker branch required}
case "$worker" in
  foundry-compat/a-context|foundry-compat/b-compiler|foundry-compat/c-acquisition|foundry-compat/d-alterations|foundry-compat/e-combat|foundry-compat/f-lifecycle|foundry-compat/g-verification) ;;
  *) echo "Unknown Foundry worker: $worker" >&2; exit 2 ;;
esac
bun run lint
bun tests/rules-core.test.ts
case "$worker" in
  foundry-compat/a-context)
    bun tests/rules-runtime-ownership.test.ts
    bun tests/rules-automatic-context-adapters.test.ts
    bun tests/rules-contextual-source-binding.test.ts
    PF2EDM_COMPILER_HANDOFF="$PWD/scripts/foundry-native-handoff.mjs" bun tests/rules-reviewed-roll-projection.test.ts
    ;;
  foundry-compat/b-compiler)
    # Fixture-focused compiler checks; full archive census runs at review.
    FOUNDRY_FULL_ARCHIVE=0 node --test tests/foundry-unified-compiler.test.mjs tests/foundry-rule-sources.test.mjs tests/integration-compiler-crosscheck.test.mjs
    ;;
  foundry-compat/c-acquisition)
    bun tests/rules-reviewed-grants.test.ts
    bun tests/integration-class-grants.test.ts
    ;;
  foundry-compat/d-alterations)
    bun tests/rules-reviewed-derived.test.ts
    bun tests/rules-reviewed-items-suppression.test.ts
    node scripts/build-passive-composition.mjs --out "$RUNNER_TEMP/focused-passive-composition.json"
    bun tests/automatic-integration-item-runtime-shadow.test.mjs "$RUNNER_TEMP/focused-passive-composition.json"
    bun tests/automatic-integration-derived-cohort.test.mjs "$RUNNER_TEMP/focused-passive-composition.json"
    ;;
  foundry-compat/e-combat)
    bun tests/rules-numerics.test.ts
    bun tests/rules-strike-planning.test.ts
    bun tests/rules-strike-riders.test.ts
    bun tests/rules-combat-damage.test.ts
    bun tests/rules-atomic-strike.test.ts
    ;;
  foundry-compat/f-lifecycle)
    bun tests/rules-effects.test.ts
    bun tests/rules-effects-lifecycle.test.ts
    bun tests/rules-effects-checks.test.ts
    bun tests/rules-effects-recovery.test.ts
    bun tests/rules-reviewed-effect-aura.test.ts
    bun tests/rules-source-scoped-effects.test.ts
    ;;
  foundry-compat/g-verification)
    node --test tests/integration-verification.test.mjs tests/integration-compiler-crosscheck.test.mjs
    bun tests/integration-verification-journey.test.ts
    bun tests/player-automation-report.test.ts
    bun tests/player-verification-policy.test.ts
    # Full archive/source-database fidelity remains a separate path-triggered gate.
    ;;
esac
