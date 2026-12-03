# Foundry content automation tool

The offline planner/compiler operates on the pinned open-license archive, not on a running Foundry instance. It never evaluates Foundry expressions or downloads dependencies. It checks file hashes, byte and record counts, source/parent IDs, and the complete manifest census. Run from the repository root:

```sh
node scripts/foundry-content-automation.mjs
node scripts/foundry-content-automation.mjs --out foundry-review.json
```

The first command prints counts and the largest low-level blockers. The second writes a fresh detailed report containing every source rule occurrence, exact IDs, source path, low-level priority, classification, candidate bindings, existing catalog evidence, reference graph edges and blocker counts. Priority is character/item level 5 or below, spell rank 3 or below and monster level 7 or below; embedded rules inherit their root's priority level. Unlevelled ancestry, heritage, class and background sources are included. Unknown levels elsewhere remain unknown.

## Candidate batches

The current translator recognizes bounded passive feat modifiers (initiative, save, action check), one-step degree improvements, worn skill modifiers and candidate worn save modifiers. It uses existing translator context mappings, rejects dynamic values and unknown predicate options, and never guesses an activation lifecycle. Worn candidates still need ownership, investment, slot, base-stat and prose verification. GrantItem and class progression references are indexed by actual Foundry collection and exact source ID; unique name references require review, ambiguous names never resolve. Grant reference resolution does not authorize granting an ability. Existing catalog source presence and exact known worn occurrences are reported separately from automation.

Copy selected proposal IDs, fingerprints and binding names into a review file **after** reviewing publication, RAW prose/sibling rules, owner identity, base-stat provenance, activation and runtime tests. Example structure (replace example values with actual report values):

```json
{"revision":"<report revision>","rules":[{"id":"<occurrence id>","fingerprint":"<proposal fingerprint>","binding":"<binding>"}]}
```

```sh
node scripts/foundry-content-automation.mjs --approvals approvals.json --draft-out reviewed-draft.json
```

The tool validates each approval against the current archive and produces an isolated draft of exact source records and selected occurrence bindings. It rejects duplicate, unknown or stale approvals, revision mismatch and unsupported binding choices. Output is create-only and disallowed in runtime/source directories. A draft is not a runtime catalog: the integration agent must merge the records into the appropriate existing adapter and explicit occurrence allowlist, reconcile sibling rules and run positive/negative regressions. No unreviewed content is enabled automatically. Existing catalog generation and published mechanics stay unchanged.

## Expansion

Use the blocker counts to choose engine work by affected low-level source count. Extend the candidate registry when a new actual runtime capability and authoritative context become available. In particular, ActiveEffectLike, ItemAlteration, ChoiceSet, RollOption activation, DamageDice, resistance/weakness/immunity, aura/lifetime and complex predicates need additional adapters or context bindings. Spells often encode essential mechanics in prose rather than rules, and the tool does not synthesize damage or save outcomes from descriptions. Entries with no RuleElements still require source-data, import and prose audits. The report measures candidate translation coverage, not verified character playability.

Regression tests include synthetic positive/negative cases and a complete pinned archive census; CI also emits the real report as a downloadable artifact. No upstream refresh or content catalog changes are needed to run it.
