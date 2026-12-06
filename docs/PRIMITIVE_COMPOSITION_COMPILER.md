# Primitive composition compiler — first generic contract

The merged translator produces review-only candidate trees. The initial compiler
recursively lowers sequence, turn-event and degree-branch nodes, with a registry
of independent leaf contracts. Check/save, literal damage/heal and exact owning
effect removal are first contracts. This replaces recognition of complete clause
families as the future generalization route; the existing retry proof in #325
remains a useful native settlement adapter. No executable status is granted.

Output uses ordered effect descriptors, explicit producer edges and target/action
scope compatible in concept with #323's EffectRegistry. Scheduled bodies are
isolated from immediate operations. The current target gate backend does not
support nested conjunctions, so such gates are explicitly blocked. Missing
handler contracts, ambiguous producer aliases, malformed input and incompatible
scopes are reported by tree path. Runtime registration, source authority, costs,
targets, rank/profile selection and cross-source arbitration remain separate.
An output marked compiled-unbound is not authorized executable code; do not
pass it directly to a resolver. Existing native kernels retain all mechanics.

CI runs actual translator output through the compiler and streams the generated
database's composition review clauses into compilation-census.json. The census
reports supported syntax and missing contracts, not playable spells, source
completeness, production readiness or verification. Structured/rank profile
lanes and full source dependencies are not included in this first clause census.
Next: bind the normalized operations to native handlers using #323 and #325;
add typed slots, full action/target plans, rank selection, and per-source
validation. Avoid separate interpreter, scheduler and rule implementation.

The recurring-save grammar now accepts grammatical "a new" and "another" instead
of demanding "a another". This fixes the observed failing translation test.

Second batch normalizes the translator's periodic-healing event/body into a nested schedule, adds a single-operation healing value contract (literal formula or reviewed instance value), adds finite source-bound immunity, and preserves explicit each-recipient fanout requirements. These are component-level syntax contracts only; family arbitration, suppression, immunity scope and live dispatch remain native binding responsibilities. Existing flat event declarations are deliberately not guessed into schedules.

## Native binding vertical slice

PrimitiveNativeRegistry pairs each normalized leaf with the actual native EffectRegistry handler and a pure binding contract, recompiling independently pinned reviewed input rather than accepting precompiled client plans. Only complete independently reviewed immediate actions and singleton recipient scopes are admitted in this first backend. Gated, scheduled, multi-target and unregistered operations remain explicit blockers. A native healing handler uses ordinary applyCombatHealing, native formula rolling and checked dice, with independently reviewed healing/eligibility policy and deterministic mutation replay. The new CI fixture translates actual prose, binds the resulting action, executes through native ActionResolver, checks one receipt, rejects invalid targets before RNG, and verifies replay and forged-result rejection. It is a synthetic headless source, not a production spell allowlist or an alternate execution path. Native receipt authentication and full action targeting/payment are still the enclosing resolver's responsibility.
