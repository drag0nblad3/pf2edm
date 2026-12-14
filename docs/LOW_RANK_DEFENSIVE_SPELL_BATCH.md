# Low-rank defensive spell batch

Pinned archive: 7d3884d3ef447afbb4434ec4d0802cceaa615ac7. Both roots are absent from the explicit DNI list.

- Guided Introspection (rank 1 cleric focus, spells:R569jdqpNry8m0TJ): paid two-action cast; willing ally within 30 feet, one-minute source-owned +1 status saves against emotion or fear (+2 at rank 4). The shared native condition grant owner reduces newly applied Frightened/Stupefied values or finite Confused duration by one (minimum one) and consumes the same effect group. Existing condition refreshes, unknown Confused durations, non-native grant routes and cross-encounter elapsed time are not certified.
- Strength of Mind (rank 3 divine/occult/primal, spells:aMvjaIuPIWN7pbc3): paid one-action touch cast; ten-minute +1 status saves against mental effects and +2 against fear. Non-mental movement-hindering save eligibility remains unbound; do not infer it from generic physical or magical traits.

No new resolver or primitive. Both remain partial for census purposes. Existing basic modifier cast regression covers payment, scoped predicates, expiry, condition consumption and rank-4 scaling. Local execution unavailable; exact-head CI required.

## Continuation: Blur and Athletic Rush

- Blur (rank 2 occult/arcane, spells:3JG1t3T4mWn6vTke): native paid touch cast, one-minute targeting concealment. Source-owned concealment DC floor is validated and read by shared visibility after other sources; the stealth-shelter caller excludes it, preserving independent cover/lighting. Recast follows existing timed-buff replacement, and the group expires normally. Campaign-clock carryover and complete live targeting-route regression pending.
- Athletic Rush (rank 1 cleric focus, spells:UGJzJRJDoonfWqqI): paid one-action self cast, +10 status to land Speed and +2 status to Athletics for one round. Casting without the optional embedded movement is supported. Its optional free Stride/Leap/Climb/Swim composite remains unavailable; no banked or extra action is granted. Keep partial.
- Both sources checked against DNI. Extended native cast tests for slot/focus payment, scope, targeting flat check, independent concealment, checkpoint member validation and expiry. Corrected prior defensive tests to distinguish inapplicable numeric candidates from absent candidates and use typed stacking. Prior draft CI passed, but local runtime is unavailable and new exact-head checks remain required.

## Continuation: Healer's Blessing and Veil of Confidence

- Healer's Blessing (rank 1 cleric focus, spells:rhJyqB9g3ziImQgM): one-action paid living-ally cast, 30 feet, one-minute source-owned healing increment, +2 per effective focus rank. Native instantaneous Heal receives the increment once per recipient through its existing formula bonus and replay path. No bonus on mundane healing, Harm, or Soothe; other vitality healing sources and recurring per-cast identity are unbound. No extra healing transaction.
- Veil of Confidence (rank 1 cleric focus, spells:Q25JQAgnJSGgFDKZ): paid self cast, one-minute source-owned reduction, current Frightened reduced via the existing numeric condition reducer and future native Frightened grants reduced by one. Critical-failure-on-fear-save expiry still lacks a bound save-to-condition lifecycle; non-native grants and competing acquisition treatments remain unverified. Keep partial and do not award full automation.
- Both exact pinned sources checked against DNI. Added paid cast and rank tests, undead admission, direct Heal integration, ordinary healing exclusion, condition reduction and expiry; previous e3507e6 draft CI passed but selected regression coverage did not run all suites. New head requires fresh checks. No local execution.

## Continuation: Silence and Infernal Supervision

- Fixed the exact TS7006 reported by draft CI on e239d47: explicit unknown selector predicate parameter.
- Silence (rank 2 divine/occult, spells:gIdDLrbswTV3OBJy), rank 2–3: paid willing-ally touch cast, one-minute owned sound suppression; shared action restrictions block auditory and sonic-tagged actions; casting admission rejects non-subtle spells and explicit sonic spell damage, Strike admission rejects sonic base damage and sonic/auditory weapon traits. Sound-only detection, mixed/alternative sonic damage and non-native activity admission remain unverified. Rank 4+ aura deliberately remains manual, not approximated by the single target profile.
- Infernal Supervision (rank 2 divine/occult/arcane, spells:bFQBD4ogX22LtvFU): paid self cast, +1 status Deception and Intimidation, correct 10-minute/1-hour/8-hour heightening. Additional Lore (Legal Lore) and holy-target +2 are unbound. Both sources checked against DNI; regression tests added. No full credit and no local execution.

## Continuation: Bit of Luck
- Exact rank-1 cleric focus source spells:Fr2CGvWcgSyLcUi7 (not DNI). Two-action, 30-foot willing ally cast; one-minute live group. Known campaign clock required; target-owned 24-hour all-caster immunity uses the existing elapsed immunity store. A caster's successful new application removes their previous active blessing elsewhere but retains the old target's immunity.
- The existing native save-response choice sequence now offers an optional pre-roll fortune; accept rolls two dice and retains the higher, consumes the exact group without consuming a reaction or Hero Point, and suppresses post-roll fortune offers. Decline preserves the blessing. Receipt replay validates source ownership. Primitive saves without a response adapter reject a target with this available response instead of silently consuming it.
- Standalone encounters without a game clock cannot cast. Cross-encounter preservation, non-native saves, and interaction with independently sourced misfortune remain unverified. Tests added for paid cast, immunity, source replacement, accept/decline, and double-consumption. No local execution or full coverage promotion.

## Larger continuation: Soothing Words, Embrace the Pit, See the Unseen, Magic Hide
- Soothing Words: rank-1 cleric focus. One-action ally cast, 30 feet, minute; unconditional Will +1, +2 versus emotion, heightening at rank 5. Typed stacking selects the higher candidate. Optional counteract still manual.
- Embrace the Pit: rank-3 sorcerer focus. One-action self cast, minute. Fire/poison resistance 5 +5 per two ranks; physical resistance 1 +2 per two ranks except silver, through the existing component IWR pipeline, only with known material facts. Independent resistance remains distinct. Morph conflicts and unknown materials remain unverified.
- See the Unseen: rank-2 occult/divine/arcane, two-action self cast, 10 minutes or 8 hours at rank 5+. Existing source-owned wisp invisibility can be pierced as concealment without removing independent stealth or dark/light restrictions. Incorporeal vision through objects, generic invisibility and illusion disbelief still unbound.
- Magic Hide: migrate already-existing ranger focus spell to source-owned compiled AC grant and exact animal companion ownership. One action, 30 feet, minute. Other creatures rejected; old legacy UI route migration unverified.
- Previous Veil of Confidence: native direct spell saves now expire the group after the final critical failure against fear, after applying the incoming reduced Frightened. Other save adapters still need binding.
- Exact roots checked against DNI. Added regression cases for payment, rank/trait modifiers, owned companion targeting, damage-type/material exceptions, duration and expiry. No local execution; previous head c1aca5a had no CI run visible. Keep draft and partial census blockers.

## Continuation: Tempest Cloak
- Exact source spells:70BjbNRVc4OTLAgN, rank 3 arcane/primal, Pathfinder Rage of Elements, remastered OGL. Two-action willing ally cast at 30 feet, one minute. Reuses the existing typed, trait-scoped timed modifier group: +2 circumstance to Fortitude, Reflex and Will saves against explicitly auditory effects, not sonic alone. Slot payment, recipient ownership, type, trait scope and origin-start expiry are covered in the existing native cast regression.
- Moving difficult terrain, AC against physical ranged attacks and non-save auditory defenses remain unbound. Source checked against pinned archive, DNI and grouped review inventory. No full automation promotion, no new executor or workflow. Local runtime unavailable; exact-head checks required.
