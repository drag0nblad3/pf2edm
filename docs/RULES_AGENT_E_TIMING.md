# Agent E — reaction and activity timing requirements

Status: Wave 1 requirements/fixtures, not a live resolver. Public event and transaction contracts belong to Agent A. Files here do not change existing combat behavior.

## Rules baseline

Use remastered Player Core encounter rules and current published errata for compatible legacy classes; retain source/version when content differs. Fixture source URLs are recorded in tests/fixtures/rules/agent-e-events.json. Spellstrike is explicitly based on Paizo's remaster-compatibility errata, not an assumption about the original Secrets of Magic wording.

### Timing requirements for A, B, C, D, H

- A: distinguish action definition ID from execution instance ID, root activity ID, parent instance ID and trigger occurrence ID. A declared action is not yet an executed action. Costs are committed once, before an interruptible effect; paid costs and effects already legitimately resolved are not automatically undone on disruption. Resume must be single-use and revalidate the latest state. No unrelated untriggered action may interleave an activity.
- B: keep child traits and parent traits separate unless an explicit rule grants inheritance. A child still carries its own triggers. A parent's flourish is not duplicated onto each child. Step suppresses movement-triggered responses, not every possible event.
- C: differentiate attack count snapshot, penalty calculation and count advancement. Double Slice snapshots the pre-activity count but calculates each weapon's MAP from its own traits; the second non-agile weapon has a separate penalty. Hunted Shot and Flurry advance MAP per Strike; same-target mitigation grouping does not imply delayed MAP. Spellstrike uses one attack resolution and counts twice, with delayed advancement. Reactive Strike has an explicit exemption from both MAP and increment, including on the reactor's turn. C owns damage grouping, precision and mitigation math.
- D: reaction availability is actor-specific; before first turn is encounter-adjudicated. Ordinary reactions refresh on own turn and do not accumulate. Extra reactions can be restricted by action/trigger. Declining is not spending. Restricted quickened actions validate against the actual parent action, not its children. Disrupted activities retain committed costs.
- H: player, AI and simulator must consume the same continuation data and legal choices. UI must not decide eligibility or spend actions itself. Keep old paths until new paths have parity; never execute both.

## Suggested internal lifecycle (not a competing contract)

1. Validate declaration and reserve/commit parent costs transactionally. Record the action instance.
2. Publish applicable trigger occurrence before the interruptible effect (not a global after-action poll). Targeting reactions such as Nimble Dodge run before attack resolution. Manipulate/ranged attack triggers are evaluated before relevant effects.
3. Resolve eligible triggered actions, optionally suspend for choice. A selected reaction gets its own action instance and can emit nested events. Keep a stack of suspended frames and resume innermost first.
4. Revalidate pending targets, actor ability to act, equipment and resource conditions at applicable boundaries. If disrupted, mark action/parent appropriately and retain committed costs and prior legitimate effects. Do not treat an ordinary critical hit against a move action as automatic disruption.
5. During movement, evaluate departure from each square using reach at departure. For movement that does not leave a square, evaluate at end of the move action. Each reactor gets at most one movement trigger per move-action instance. Distinct subordinate Strides get distinct identities. Apply Step and other explicit exceptions.
6. For damage reactions, offer the window once the triggering damage is known but before HP loss. Shield Block requires raised usable shield and applicable physical attack damage; delegate Hardness and damage math to C. Do not infer exceptions for additional feats.
7. Publish completion/disruption and lifecycle effects exactly once. Advance activity steps in order, skipping optional illegal steps when the definition permits, not blindly executing them.

## Deduplication and adjudication

Separate the occurrence identity used for one triggered action per creature per trigger from the move-instance/reactor identity used to collapse repeated threatened exits. Distinct reactors can respond to one occurrence. Duplicate UI clicks, replayed network-like commands and resumed continuations must not spend or apply effects again. Do not conflate identical action definitions used at different times. Candidate discovery and preview must be pure; only accepted execution commits.

Ordering between multiple eligible creatures when rules do not establish priority is an explicit GM/engine policy, not claimed as RAW. A deterministic default should be configurable, traceable, and applied equally to AI and players. Avoid silently dropping a legal reaction because another creature acted; revalidate eligibility after any state change. If rules require adjudication (e.g., unusual consequences of a disrupted jump, ambiguous simultaneous choices), surface it instead of inventing RAW. Movement path commitment, shield damage ordering with mixed damage, Ready, Delay, Aid, champion reactions, and exceptional disruption clauses require further focused fixtures before migration.

## Fixture interface

The JSON input and expect objects are test vocabulary, not proposed runtime types or a second engine. Inputs describe independent isolated scenarios; omitted actor details are supplied by the eventual fixture adapter (valid prerequisites unless explicitly overridden, no unlisted effects). Expected fields are observable outputs, including projected trace fields. The adapter must derive observations from the actual resolver, never read expected values. Exact comparisons are performed per named expected field by the focused test helper; extra observations may be returned. E33–E35 include architecture/transaction regression expectations in addition to RAW, and are not claims about official event names.

Run `node --test tests/agent-e-fixtures.test.mjs` for fixture integrity and harness self-tests. This is not a gameplay test until an actual resolver adapter invokes runAgentEFixtures. Agent E will wire the adapter after A's event/state contracts exist. G owns cross-subsystem integration tests; these fixtures are E's focused scenarios. No modifications to main, shared types, generated data, or existing runtime paths.
