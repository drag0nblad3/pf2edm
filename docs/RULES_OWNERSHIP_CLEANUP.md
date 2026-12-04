# Rules ownership cleanup
The live combatant condition list remains the sole persisted condition owner; shared condition queries accept it directly. A canonical catalog derives the public type and adjudication choices. Generic effect scheduler applications retain their richer source metadata where required.
Medicine, Repair, frightened decay, turn advancement and Strike lethality are shared engine rules rather than screen formulas. Ordinary Strike intent travels through transaction choices, pending check/damage and replay; special activities retain existing fallback handling. Nonlethal defeat uses unconsciousness rather than Dying for fresh knockouts. Mixed paired attacks are nonlethal only when all hits are nonlethal.
Loot exact matches are reference-only, not purchased equipment or proof of ownership. Authored enemies receive reference-only links for unique name/level matches, without granting published mechanical authority or changing stats. Bespoke and ambiguous records remain custom.
Character-sheet and inspection status distinguish automation from resolved text. Historical agent progress reports may move to archive; active contracts remain in docs.

## Follow-up ownership extraction
Prepared Aid, forced displacement, Heroic Recovery, dying recovery checks, parallel exploration recovery, nightly condition changes and remaining legacy defensive reaction planning now live in the rules engine. The UI retains prompts, logs, animations and dispatch. The defensive reaction fallback retains its prior mitigation order and cause-choice policy; this is not a claim that all reactions are fully migrated to transactional resolution.

## Cohesive rule domains
Keep new rules within the existing domain files. Avoid one-file-per-action fragmentation; substantial maintained modules should generally be 200–500 lines, without padding or arbitrary splitting. Turn boundaries and objective checks share `combat/encounterFlow.ts`; displacement joins reachability; prepared Aid and legacy defensive reactions share `integration/combatReactions.ts`; Medicine and exploration recovery share `resolution/recovery.ts`; aura checks join spell checks; condition names and rules share `effects/conditions.ts`; strike lethality belongs with attack statistics; feat presentation status belongs with feat source tracking. Superseded helper files are deleted rather than retained as import facades. Independent transactional components remain distinct when their contracts warrant it.

### Tactical skill ownership
The tactical skill domain owns Escape, maneuver eligibility and check construction, degree-based condition changes, Regrip and Take Cover. Aid preparation joins reaction rules. Voluntary movement and Shove use the same tile hazard roll, and Shove reuses forced displacement. The board retains hero-point prompts, state dispatch and visual feedback.

### Shared spell and narrative checks
Elemental Blast validates targeting and calculates its attack/damage in the existing spell-check module. Dialogue, hotspot and secret checks share the generic check resolver and authored outcome selection; the SessionRunner still controls secret GM-only presentation. No new per-action files are needed.

### Consumable ownership
The shared combat consumable module owns availability, target fallback and range, authored bomb checks and damage, attack count, condition application, inventory expenditure and session ledger reconciliation. The board still handles action dispatch, healing/damage dispatch, hidden AC knowledge and presentation. Legacy range, target-only splash and name-ledger behavior are preserved; this is not a RAW expansion or a migration to published transactional item execution.

### Strike ownership
The legacy and transactional Strike paths share pre-roll state consumption, check settlement and hidden/off-guard AC resolution. Explicit settlement options preserve existing Guidance timing, reaction target history and enemy follow-up receipt differences. Legacy critical specialization planning shares activation and duration rules with the transactional planner, and owns the legacy save fallback, pinning surface, bleed, displacement and secondary-target eligibility. The transaction's unsupported-choice gate remains intact. No new per-action modules are introduced.

### Spell ownership
Spell targeting owns the shared preview/cast range, target-mode eligibility, legacy aim validation, offensive target selection and friendly buff selection/application. Vitality/void spell checks own the shared damage roll, physiology-based mode, action-dependent healing and timed Lay on Hands riders. Presentation, action debit, reactive interruptions and resource dispatch stay in the board. Existing legacy policies (including fixed Lay on Hands healing and friendly-only buff targeting) remain unchanged.

### Enemy action ownership
Enemy AI now owns follow-up validation/checks, Grab and Knockdown transitions, authored area ability geometry, shared-HP damage grouping and persistent riders. Escape planning retains the existing NPC modifier policy but shares the player Escape state transition. Board timers, hero-point prompts and damage dispatch remain in the UI. The legacy area pool dispatch recipient is deliberately unchanged.

### Companion turn ownership
Encounter flow owns linked-unit selection, Command/Sustain, Mature Companion, Act Together, Support and mount/dismount planning and state transitions. Shared action-pool views belong to combat action debit. The board still controls camera, selection, timing and debit dispatch. Existing action availability and mount-search behavior are unchanged.

### Class action ownership
A cohesive class action domain handles Rage preparation and effects, Battle Medicine eligibility and recovery, activity locks, Vicious Swing dice, Confident Finisher, Devise a Stratagem and Exploit Vulnerability. The existing paired activity module owns legacy weapon validation and second-Strike snapshots, while retaining exclusive transaction dispatch and its stricter grant checks. These adapters preserve existing legacy mechanics and do not certify additional published feat automation.

### Session progression and campaign policy
SessionRunner delegates milestone XP, generic transition XP, merchant access, skill actor selection and completed session records to a campaign progression module. Starstone-authored milestones, bypass exclusions, merchant nodes and NPC ties live in its content pack and are gated by campaignDefinitionId (legacy missing identity still maps to Starstone). Other packs retain generic awards without inheriting Starstone-specific rules.

### Combat presentation
The camera hook owns viewport state, clamping, resizing, animation, zoom, pinch and drag handling, and camera cleanup. The board retains gameplay-driven focus requests and token movement animation. Camera behavior and gesture thresholds are preserved.

### Casting resource and condition ownership
Legacy direct spell debits now share a pure resource plan/apply boundary, without replacing selected casting authority. Spell checks own cast restrictions, concealment removal, temporary immunity checks and the Runic Weapon, Guidance, Bless/Bane and Sure Strike condition transitions. Existing durations and legacy slot conventions are preserved.

### Session persistence boundary
The session persistence module owns the saved payload shape, conversation transcript initialization, save-scoped storage keys, restricted caster restoration and checkpoint cleanup. SessionRunner owns the React state and requests persistence. A storage-injected fixture checks schema mismatch, independent saves and cleanup of only the current save's obsolete checkpoints.
