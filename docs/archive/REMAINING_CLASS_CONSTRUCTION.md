# Remaining class construction (draft)

The pinned archive contains 29 classes; native construction previously exposed 21. This slice adds eight source-backed construction baselines, uses exact category rank floors for weapons/armor and source rank floors for saves/perception/class DC. It is deliberately **not release-ready**: mandatory class-specific starting choices and features are not yet settled, and Animist/Necromancer spell pools are not implemented here. Do not merge until initial acquisition and normal level advancement are working.

| Class | Remaining basic functionality |
| --- | --- |
| Guardian | Taunt and Intercept Attack execution, armor-specific benefits |
| Commander | five initial tactics, banner and drilled reactions |
| Exemplar | three ikons, immanence and epithets |
| Runesmith | rune repertoire, trace and invoke effects |
| Inventor | innovation choices, Overdrive and Explode |
| Gunslinger | way choice, initial deed, reload activity and precision |
| Animist | practice, apparition choices and separate spell pools |
| Necromancer | fatal method, grim fascination, grave spells and thralls |

Next: shared source-owned initial feature grant settlement (literal actions/feats and explicit choices); implement ordinary class mechanics through reusable primitives and exact spell pools. Fill actual class feat picks, then create and advance each class from 1 to 8 via the existing validated transaction rather than direct high-level construction. This test probes construction only and is not end-to-end advancement evidence.

## Direct ownership checkpoint

Initial construction now binds complete passive class edges and exact literal action/feat children; conditional or choice-dependent parents stay unresolved. Shared advancement admits reviewed literal feat grants (Shield Block, Diehard, Inventor, Magical Crafting). Basic feat recommendations, Runesmith's level-one feat slot, and source-floor save metadata are wired. Focused CI invokes the construction/ownership regression. Remaining: ChoiceSet selection persistence and settlement, mixed grants, class-specific combat effects and resources, both caster spell pools, actual full progression. Acquiring a source item does not certify combat execution.

## Tagged choice checkpoint

Commander initial five and level-seven two tactics, Exemplar root epithet and the non-nested dominion option (Peerless under Heaven), and Necromancer grim fascination are now selected by exact pinned source identities. Default draft choices, creation history and existing advancement transactions share selection validation; duplicate and already-owned choices reject. Acquisition only: no prepared tactics, ikon activation or thrall effects are claimed. Nested choices and grants remain blocked. The builder exposes these choices for editing and validates them again at confirmation.

## Gunslinger choice and proficiency checkpoint

Four ordinary ways (Sniper, Drifter, Triggerbrand, Vanguard) select the exact published feature, its two literal class-conditioned actions and the fixed trained skill. Pistolero's nested skill choice and Spellshot archetype remain outside this slice. The pinned weapon-category projection now covers both firearms and crossbows, including advanced categories; no ordinary combat execution of reload/deeds or precision rider is claimed.

## Follow-up

Previous head passed focused character regression and web build. Fixed the two independent census assumptions to account for all 29 class roots and source-reviewed level-five weapon grants; extracted choice fields to respect the existing module budget. Added Pistolero's two legal skill choices, Seer/Liturgist starting practice grants, and Puppeteer/Consume Thrall ownership. Other practice/fatal-method choices require companion, apparition or proficiency mechanics; no claim of execution.

## Ordinary Necromancer spellcasting

The known occult dirge has eight initial cantrips, four chosen rank-one spells and the separately granted Harm. Daily preparation has five cantrips and the reduced one/two slot schedule, with two new known spells per validated advancement. Rank 10, grave spells and thrall mechanics remain separate. Spell-slot table verified against https://pathdb.net/classes/necromancer (Impossible Magic) and reduced prepared schedule against https://pf2e.fyi/class/animist (War of Immortals).

## Animist construction and ordinary advancement checkpoint

All 13 common apparition entries are projected from the pinned archive; select distinct source IDs with the primary first. Ordinary divine preparation and apparition casting own separate capacities and spent slots. Apparition spell acquisition and vessel identities are source-bound; all apparition ranked spells are signature spells. Level-seven attunement selection and both pool projections are connected to the validated advancement path. Newly gained prepared slots remain empty; existing expended slots stay spent. Source-granted Warfare and Undead Lore receive published rank floors. The focused test covers the two-pool transition and third apparition. Still missing: daily attunement switching, Refocus primary switching, vessel same-round restriction, apparition-specific effects, remaining practice choices, and full campaign level-up/play verification. Additional innate/archetype pools are not yet supported by the two-pool advancement transaction; this is an explicit blocker, not a silent resource reset.

Source-size workflow passed on ef2f0e1; latest follow-up requires fresh CI. Previous Necromancer and class census checkpoints passed focused character-system regression and installable web build. Do not merge as a finished eight-class implementation.

## Native daily class resources checkpoint

Commander daily preparation now derives its native folio from acquired class-choice action identities, rather than allowing arbitrary tactic acquisition during daily preparation. Old selections are filtered to owned tactics and retained across level-seven folio growth; the imported-character legacy route is unchanged. Animist apparition ranked signature choices are no longer editable in daily preparation. These changes concern preparation and ownership, not tactical action execution. Focused Commander regression added; exact-head CI required.

## Daily primary apparition

Daily session preparation now selects a primary from the existing attuned identities; the native owner validates the choice and replaces the exact previous vessel without accumulating focus spells, changing slot counts or changing the focus pool. Full attunement-set replacement is deferred until temporary Lore ownership/removal is represented, and Refocus switching still needs a separate time/action integration. Focused identity regression added; CI pending.

## Weapon-group precision

Pinned Slinger's Precision now contributes +2 precision to ordinary non-repeating crossbow Strikes or 1d4 precision to ordinary non-repeating firearm Strikes through the existing registry and native Strike damage path, not the stored weapon base. Critical multiplication and precision immunity remain with the ordinary damage owner. Exact feature ownership is required. Level 13+ upgrade and combination melee proficiency are not implemented here; the route is bounded below 13. Focused ownership/group/trait tests added, no whole-class promotion.

## Fixed skill progression

Inventor Expert/Master/Legendary Overdrive grants their exact Crafting rank floors; Exemplar root epithets grant their source-selected trained skills. Native builder and its shadow base share the floor, and validated advancement projects mandatory ranks on the old-level base before elective skill increases, retaining existing higher proficiency. No extra elective slots are spent. Combat components of Overdrive and epithets remain incomplete. Focused regression added; CI required.

## Additional native Strike damage

Runic Optimization (7) uses explicit owned striking rune tiers 1–3 for +2/+3/+4 ordinary weapon damage. The published prose specifies weapons bearing striking runes, so the source formula's no-rune +1 is intentionally not projected. Spirit Striking (7) contributes separately typed spirit damage based on ordinary source class proficiency, not the stored weapon bonus. Both reuse the registry and native critical/packet settlement. Unknown categories and rune tiers fail closed; individual proficiency grants and level-15 greater upgrades remain outside this slice. Focused tests added, exact-head CI pending.

## Reaper fatal method

The exact Reaper choice now acquires its published feature; its martial weapon and medium armor floors feed the native weapon rank and armor calculation paths, including mundane inventory weapon acquisition and advancement. Later expert floors are recorded from the source. The Puppeteer remains the default. Thrall Teamwork requires the Create Thrall action lifecycle and is not marked executable. Focused choice and rank tests added; CI pending.

## Grave spell acquisitions

Necromancer now receives Necrotic Bomb, the exact selected Grim Fascination grave spell, Create Thrall and Thrall Charge. The two grave cantrips do not consume focus capacity, and the two starting ranked grave spells yield two Focus Points. Source identity and manual-only status are retained by level advancement and cast option projection; ordinary spell targeting must not execute these thrall-dependent spells. This adds actual resource/acquisition state, not the still-missing thrall creation/command/destruction and spell settlement. Tests added, CI pending.

## Thrall transaction foundation

Added source-owned thrall entity placement, exact action debit, range/line-of-effect/occupancy validation, one-minute owner-start duration via the existing duration primitive, optional once-per-round Puppeteer proliferation via the existing ability ledger, owned sacrifice preflight, and Bone/Blood/Spirit profile facts. The pinned class journal is not archived; the published class Thralls section was cross-checked at https://conjurvtt.com/codex/class/75 (Impossible Magic pp. 27–31). Thralls intentionally remain outside the ordinary minion/summon scheduler. This is a tested-by-CI-pending transaction foundation, not yet wired to board targeting, movement, attacks, automatic destruction, healing, or saved encounter state. The two-thrall mode is implemented in the planner; one-thrall plus immediate Command needs nested activity settlement. No manual-only spell promotion. Focused regression cases added.

## Thrall command and destruction settlement

Native ground-route validation and shared action debit now support Command a Thrall to Stride and the Create Thrall one-plus-immediate-Stride mode, including optional Puppeteer extra placement. Command Strike preflight establishes caster spell attack, reach, selected damage type and shared MAP debit without yet rolling or resolving a Strike. Blood fascination uses ordinary healing on exact destruction, including duration expiration; Flesh terrain is emitted as an explicit pending choice. Sparse maps no longer reject implicit open squares. Casting restrictions and unresolved disruption checks fail closed. Published Thralls section verified at https://conjurvtt.com/codex/class/75. No board UI, save persistence, push-through terrain, independent check outcomes, spell reaction handling or target damage settlement enabled yet. Tests added; CI pending.

## Inventor Overdrive

Exact source action actions:3D9kGfwg4LUZBR9A and effect feat-effects:1XlJ9xLzL19GHoOL now connect Crafting versus level DC, one action and once-per-round ledger, scoped one-minute effects and cooldowns, published level 3/7/15 damage increases, separate failure fire packet and critical failure fire self-damage / d4 cooldown. Retry improvements preserve original duration. Board feat activation uses the native shared planner and replays dice on mutation; ordinary Strike settlement consumes the damage contribution. Manipulation reaction windows and regeneration transactions fail closed. No innovation or ally Overdrive propagation. Tests added; CI pending.

## CI repair pass

The first full CI run on efbbdd99 identified a failed Necromancer starting focus pool, Overdrive board dice callback type mismatch, and an oversized character construction regression module. Corrected the exact-grant exception for grave cantrip source identity (the source omits ordinary focus traits), numeric dice return, and split the combat cases into a separate imported module with valid fixture terrain/statistics. Earlier enemy-greenlight duplicate import was reported from the merge-context build and is not modified here; branch is behind main and merge conflicts need separate reconciliation. New CI pending.

## Guardian action foundation

Added exact source-owned Taunt activation, sensory mode, range/line checks, exclusive duration-backed mark, whole-hostile-activity typed circumstance penalty and Off-Guard settlement. Intercept Attack preflight uses existing reaction eligibility and Step/Stride route planning, with 10-foot ordinary and 15-foot taunted-source reach. These are engine helpers with focused cases; not exposed in the UI or promoted to executable until the hostile activity and damage-reaction owners call them with complete target/packet authority. No automatic damage redirection is claimed. CI pending.

## Guardian Taunt live Strike integration

Board feat activation now applies the exact owned mark with a combined audible/visible delivery. Both resolver and legacy Strike entry consume the shared circumstance candidates and settle Off-Guard even on a missed targeting flat check, through the existing transaction/condition boundaries. Ordinary single-target Strikes are the admitted path; full-target DC effects, multi-target activities and splash/area target authority still need an activity-level adapter. Intercept Attack remains preflight only. The board chooses both sensory modes rather than adding a dedicated choice UI. CI pending.

## Gunslinger Covered Reload

Source-owned Sniper Covered Reload (actions:gBhWEy3ToxQeCLQm) uses the existing Take Cover + Reload equipment transaction for a held unloaded reload-1 firearm or crossbow. Registered with the shared equipment resolver and exposed per weapon in the Strike tab. The cover effect settles before the manipulation window, so it survives a disrupted reload. Hide alternative remains manual; no blanket reload reaction suppression. Source-ownership and invalid equipment regressions added, CI pending.

CI follow-up: c8fa7731 had 33 successful workflows including installable web build, and three failures (two from the boardClassActions module budget and one missing fixture Speed in Guardian route enumeration). Extracted additional-class board dispatch to boardAdditionalClassActions and supplied fixture speed/AC/perception. New run pending.

## Pistolero Raconteur's Reload (Demoralize)

The exact native Pistolero action now reuses the equipment action and manipulation continuation for its reload-first order, then resolves the subordinate Intimidation check with shared check, Will DC, language penalty, condition grant and existing Demoralize target-immunity bookkeeping. The weapon tab exposes this choice. Does not yet implement Create a Diversion, skill Aid/Guidance windows, or all alternative Demoralize skill modes; these unsupported paths are not promoted. New source-owned positive/negative cases added; CI pending.

## Drifter Reloading Strike

Added the source-owned action to the native sequential activity resolver: subordinate melee Strike with ordinary MAP/damage windows, then shared loaded-weapon setter with the explicit free-hand and reload-reaction exceptions. Reload is attempted after a completed Strike regardless of hit or miss, and retains its Manipulate flat check. Weapon tab lists eligible melee selections for the held unloaded reload-1 firearm/crossbow. New ownership cases added; no live transaction test or CI verification yet. Other weapon/reload modes remain deferred.

## Main reconciliation

Reconciled original head 298beb45 (30 unique commits, 67 changed paths, 589 commits behind) against pinned main cb3ad4e50383c9f4c73c59d03c0fbc0963892854 in separate staging branch character/remaining-class-reconcile. Verified all 67 paths present with identical per-file change counts against the respective base, preserving nonoverlapping main changes and merging conflicting imports/registry additions by context. Staging head 796232d87230d13ccd6e80a9cba7fc29fe70df57. Merge commit retains original head and reconciliation history. No changes pushed to main. This is a source reconciliation, not a verified build; fresh installable web build, character regression, source budget and census results required before readiness.

## Reconciled transaction verification

Main moved ten commits after the first reconciliation; the seven changed paths were disjoint from this class branch and synchronized in eef58ee2. Added an end-to-end native Reloading Strike regression using the existing Strike fixture, actual acquired Drifter choice and two occupied hands, covering one paid action, subordinate MAP, reload after either attack outcome, and unowned rejection. Test authored, not executed; CI was queued on inspection. Do not claim a green transaction or merge before evidence.

## Exemplar body-ikon acquisition

The pinned Divine Spark and Ikons feature has one unconditional literal action grant (Shift Immanence) and three tagged ChoiceSet grants. Extended the existing tagged selection projection to handle that exact mixed acquisition shape. Four published body ikons and their exact transcendence child actions are available; native creation requires three distinct choices and grants Shift Immanence exactly once. Weapon and worn ikons are deliberately excluded pending actual free item/owned-equipment binding; their source requirements are not approximated. Body-ikon immanence and transcendence execution, Skin Hard as Horn daily attunement, and initiative Shift remain unimplemented. Construction cases added, CI unverified. Clear a Path still needs authoritative immediately-prior activity MAP evidence; Touch and Go needs physical combination-mode support.

## Exemplar spark lifecycle and Scar healing

Registered source-owned body-ikon Shift Immanence and No Scar but This with the ordinary native resolver, action debit, round-use ledger, shared exclusive scope, replayed healing dice, and shared HP healing. Explicit destination selection is mandatory; transcendence transfers to another owned ikon after healing and has a separate once-per-round limit. Dedicated feat-tab controls replace the generic buttons. This is partial combat functionality: immanence modifiers, the initiative free shift, other transcendence actions, epithet riders and cross-encounter spark persistence remain blocked. No unsupported passive benefit is claimed. Source trait transfer/frequency confirmed at https://pf2e.fyi/trait/transcendence?tab=connections. CI unverified.

Added a focused source-ownership/spark/healing/round-limit case imported by the character regression entry. This tests state settlement, not the board-to-resolver transaction; execution still awaits CI.

## Gaze transcendence — A Moment Unending

The pinned action's next-successful-Strike precision rider now activates through the existing spark transaction, transfers to a different owned body ikon and uses the shared owner-turn-end clock for its two-boundary duration. A generic scoped successful-Strike rider projection feeds the existing DamageDice registry and precision packet settlement; both native and legacy successful Strike paths consume the effect against an enemy, without spending it on misses or previews. Exact granted action and selected ikon are required; scaling is 1/2/3d6 at levels 1/10/18. The focused cases cover ownership, transfer, duration, typed precision and critical multiplication. No local execution or census promotion. Remaining body-ikon passives and other transcendence actions remain blocked; exact-head CI required.

## Scoped immanence statistics

Exact owned Scar and Gaze spark selections now bind the pinned source's FlatModifier occurrences through the native registry: Scar +1 status Fortitude and maximum Dying 5; Gaze +1 status Perception and +2 status AC against an explicitly ranged attack. Benefits vanish on spark transfer, do not stack with same-type bonuses, and cannot arise from a name-only feat or a forged unowned spark. A bounded dying-maximum actor-value domain is reused by the existing vitality owner; no base sheet mutation. Eye-Catching Spot needs explicit mental/visual attack context, Skin Hard as Horn needs persisted attunement and critical-hit exception, and initiative/free shift and other transcendence actions remain open. Focused cases authored, no local test run or census promotion.

## Animist primary switching during Refocus

Ordinary session recovery exposes a ten-minute Refocus action to select a different already attuned apparition. The existing source-owned primary vessel replacement is reused; no new spells or slots are created, no spent slot or live HP ledger is overwritten, and the parallel recovery clock restores Focus and consumes one window normally. Invalid, unowned, incapacitated or unavailable choices reject before time/state changes. A production session recovery case covers ordinary transfer and blocked windows. Full daily set replacement still requires temporary Lore ownership; vessel round-use and spell effects remain open. CI pending.

## Guardian's class-granted Diehard

Tough To Kill's exact level-three parent and literal Diehard child now produce an acquisition proof through the existing encounter/session vitality owner rather than requiring a general feat slot. The proof is revalidated against both owned source IDs, class and level when resolving death or restoring combat; a class grant does not stack with general or heritage Diehard. Regression cases cover normal creation, session and encounter thresholds and missing parent rejection. The separate first-daily Dying 3+ prevention requires shared daily resource consumption on all damage/recovery/noncombat paths and remains manual. CI pending.

## Commander squadmate drill

Native Commander preparations now explicitly select character IDs for trained squadmates, respecting 2 + Intelligence modifier and the source-owned folio and prepared tactic limit. The commander is implicitly their own squadmate; neither untrained allies nor duplicate/foreign identities can enter the drill selection. A ten-minute exploration drill replaces the prepared tactics and squadmates in the live daily ledger while other party members may recover normally. The commander occupies their own recovery activity. This is the prerequisite for actual tactic reactions; the banner, shared reaction grants and individual tactical activities remain manual. CI pending.


## Reusable class primitive audit

Pinned source scan: 197 records in `data/pf2e-source/actions-001.jsonl` with `actions/class/` paths. Case-insensitive prose matches (after removing HTML tags) found 29 explicit class-DC saves (13 Exemplar, 11 Commander, 2 Thaumaturge, 1 each Gunslinger/Rogue/Kineticist); 41 when spell/spellcasting DC language is included; 27 actions with "as a reaction" / "using ... reaction"; 21 free/subordinate-action phrases; 9 move-plus-Strike matches. These are overlapping text leads, not claims of unique unsupported mechanics or census automation.

| Reusable contract | Action/feature examples | Current decision |
| --- | --- | --- |
| Recipient save against native class DC | Fling Magic, Captivating Charm, Tactical Takedown, Master Strike, Extract Element | **Implemented leaf:** explicit `check.roll` class-dc binding through existing `check.save` native registry and shared defender check. No fabricated spell rank or spell-only modifiers. Distinct nonspell incapacitation level threshold. Source owner still supplies exact targeting, roll/fortune and reaction authority. |
| Restricted reaction grant and debit | Commander Drilled Reactions, Guardian Ever Ready/Reaction Time, extra reaction feats | **Implemented primitive:** exact recipient/grantor/source/occurrence/action set, encounter+window or recipient-start clock, normal condition gate, separate expenditure and exact window cleanup. Uses existing source-scoped duration store. Producer must enforce frequency/replay; actual source grant and reaction window integration pending. |
| Delegated subordinate action with recipient choice | Strike Hard!, Shields Up!, Reload!, Gather to Me!, other Commander tactics; ally-granted reactions and free actions | Extend existing sequential activity/child resolver and strike, movement, equipment action owners. Do not create parallel activity executors. The missing leaf is trusted child selection, source-covered payment/reaction mode across actors, optional consent, and event continuation. |
| Incoming damage redirection before IWR | Intercept Attack, other damage substitution/protection abilities | Use existing damage window and packet/vitality pipeline. Needs authoritative original packet instance, redirect destination and accepted movement, original recipient's IWR must not settle first. Do not model as healing plus secondary damage. |
| Source-bound daily/encounter resource pools and recovery | Guardian Tough To Kill daily prevention, Commander limited tactics, Inventor Unstable, Runesmith repertoire/etch capacity | Existing owned-resource/debit/recovery and encounter ability ledgers are useful; connect to campaign persistent ownership and complete grants. Do not duplicate counters. |
| Conditional per-actor/cross-actor effect expiry and granted equipment/summon lifecycle | Captivating Charm hostile-action expiry, Exemplar spark, Animist attunement, Necromancer thralls, Inventor innovations | Reuse scoped effects, condition ownership, duration and equipment/linked entity primitives. Hostility target history and authoritative non-initiative entity actions still require native integration. |

The first two are parameterized primitives, not complete class action implementations. Focused native resolver/class-save leaf and restricted-reaction cases are included in existing suites. No class census promotion or claim of complete class automation.

### Shared primitive implementation follow-up

- Delegated child preparation now accepts explicit cross-actor grants, consent/authorization and named action-cost conversion to free or reaction payment. The caller must still integrate the grant and pay the recipient's reaction; this does not implement Commander tactics.
- A native Strike can redirect its ordinary physical packets through an exclusive pre-IWR reaction window. Adjacent Guardian Intercept Attack is the first bounded consumer; movement, compound packets, persistent riders, other damage owners and restricted extra reactions remain out of scope.
- Source/application-owned condition expiry accepts recipient-only or recipient-and-allies hostile-action policy; native Strike is the first action producer. Other hostile action owners and actual class condition declarations remain to be wired.
- Owned encounter entity placement and lifetime now back thrall creation and expiry, preserving range, line, footprint, collision and source ownership. Non-initiative entities still need authoritative board targeting and command execution.
- Physical weapon source binding uses exact sheet item and live weapon identity and wielding evidence. This is not a finished innovation, ikon or rune selection system.
- Character-owned persistent resource pools reuse existing resource reconciliation, debit and daily recovery; the Guardian's Tough To Kill daily capacity is the first admitted definition. The prevention reaction itself and further sources still need effect binding.

Focused test cases accompany these contracts. The concept registry marks the bounded primitives implemented, not the entire class abilities automated. No new census credit is claimed pending verified source/action coverage.

### Native class composition checkpoint

- Pistolero Raconteur's Reload now offers the pinned action's distracting-words option after the existing Manipulate/reload transaction. The paid activity calls the same registered skill-versus-defense effect used by ordinary Create a Diversion, with a subordinate occurrence, explicit selected observer and no second debit. History and Hidden are observer-relative. Demoralize remains available. Current UI admits one selected opponent; complete multiple-observer selection remains follow-up.
- Guardian Reaction Time (level 7, exact mandatory source edge) refreshes the existing restricted reaction pool after ordinary start-duration expiration at the shared turn boundary. Native adjacent Intercept Attack and physical Shield Block can consume it without consuming the ordinary reaction. Shield hardness now requires an accepted response receipt rather than inferring acceptance from an unavailable ordinary reaction. Other Guardian triggers, movement Intercept and initial initiative/Ever Ready binding remain outstanding.
- Both slices have ordinary native transaction regression cases. Neither is promoted to automated census status until exact-head checks and full source coverage are established. The delegated allied activity, damage-prevention, temporary-entity command and equipment-choice families remain open; do not duplicate their existing primitives.

### Scoped incoming attack modifier

Eye-Catching Spot's pinned defensive EphemeralEffect links to feat-effects:N8d1R833ojGFj1Mt, whose FlatModifier is a −1 circumstance modifier on melee attack rolls. The scoped incoming modifier adapter requires an exact acquired, empowered ikon; ordinary hostile Strike owners supply actual sight and ranged/melee facts. Mental/visual immunity and mindless creatures are excluded. The native and compatibility paths feed the same typed attack stack, not AC or persistent actor modifiers. The focused native receipt case compares inactive and active immanence and mental immunity; direct gates cover ranged, hidden and unowned cases. Captivating Charm, non-Strike melee spell attacks, and other body/weapon/worn ikons remain separate. No census promotion; exact-head CI required.


### Class audit — vitality, native composition and choice-owned modifiers

- Guardian Tough To Kill now uses its source-owned daily pool in shared combat vitality settlement, including the first qualifying rise to Dying 3 or more from damage, recovery checks and direct HP loss. The same transition caps Dying at 2 and spends the pool. Out-of-combat treatment/hazard paths and save/resume verification are not complete.
- Captivating Charm is a paid two-action native composition: class-DC Will save, failure/critical-failure gated Fascinated with origin-start expiration and recipient-specific hostility expiry, then mandatory divine spark transfer. The board supplies a selected visible hostile recipient; exact owned action and ikon, range, sight and immunity gates are checked. Other hostile action producers still need the common expiry hook.
- Seer defenses use exact practice ownership and source creature traits (haunt, spirit, or undead plus incorporeal) in the shared typed AC/save modifier stack. Level-nine resistance and vessel actions remain open.
- Ten Paces contributes its +2 circumstance initiative modifier for the exact owned Pistolero choice; optional draw and first-action free Step remain open. The same class choice authority can be reused by further consumers.
- These slices have authored regression coverage, but no local execution or exact-head passing CI evidence. No census promotion. Commander banner ownership and delegated tactic settlement, physical Inventor innovation selection and Explode, Runesmith actual rune definitions and trace/invoke, and Necromancer non-initiative entity targeting/command settlement are still incomplete. Reuse the existing primitives rather than introducing a parallel action engine.


### Class audit — recovery, resistance and delegated tactics

- `f41b3680`: Tough To Kill uses the same prevention transition in combat and session emergency recovery, first aid and risky surgery/Treat Wounds. Session recovery carries the consumed daily pool to persistent party daily state. Hazard and checkpoint coverage still needs verification.
- `3e4f067d`: Seer level-nine spirit/void resistance and Skin Hard as Horn's daily choice of physical damage type enter shared damage mitigation. Skin resistance requires empowered immanence and does not apply on a critical hit. Crash Against Me remains separate.
- `99f98ded`, `67a38262`: prepared Strike Hard! and Shields Up! admit explicit consenting, visible, in-range squadmates. Strike Hard! delegates the existing Strike window; Shields Up! delegates held-shield Raise a Shield or wielded-weapon Parry. Drilled Reactions consumes the exact once-per-round source and the immediately granted restricted reaction rather than the recipient's ordinary reaction. The board requires explicit banner confirmation; physical banner inventory, Shield cantrip responses, further tactics, and unsupported ranged reaction Strike windows remain open.
- `77d68b9a`: actual turn ownership determines reaction Strike MAP and Parry expiration, including reactions on the acting character's own turn.

Authored regression cases are not passing-test evidence. No exact-head workflow runs were returned for `77d68b9a`; the checkout environment cannot resolve GitHub. Main has advanced significantly and PR #565 reports nonmergeable. No census promotion or full-class completion claim.

Still open: Guardian remaining trigger/hazard routes and checkpoint tests; Commander physical banner and additional tactics; Exemplar remaining transcendence and item-bound ikons; Inventor physical innovation and Explode; Runesmith repertoire/trace/invoke with verified individual rune definitions (not found in reviewed pinned item/action sources); Necromancer authoritative non-initiative thrall board settlement; Animist vessel action coverage; Gunslinger remaining initiative deeds and reload variants.

### Class audit — next ordinary content batch

- `6b8c2895`: Commander Reload! uses the prepared-tactic delegated reaction owner and ordinary native equipment Reload mutation. Explicit consent and weapon selection; no extra recipient action debit. Unstable Manipulate flat checks and threatened reloads are conservatively deferred rather than skipping their response windows. Peerless under Heaven grants ordinary critical specialization from the exact owned level-seven epithet; Grievous augmentation and post-transcendence fear remain open.
- `174c8e02`: Sniper One Shot, One Kill and Vanguard Living Fortification bind their actual initiative trigger and the existing exact acquired deed. A uniquely legal stowed firearm/crossbow is drawn using normal hand-state mutation. Weapon-specific first-successful-Strike precision dice and typed first-turn AC feed the existing native and compatibility pipelines. Ambiguous draw choices, threatened Interact and remaining deeds are not admitted.
- Guardian Ever Ready now initializes source-restricted initiative reactions via the existing reaction policy store. Level-seven Reaction Time grants the additional restricted reaction before the first turn; the first active Guardian starts with the ordinary turn reaction and one Reaction Time grant. No global change to other classes' initial reactions. Native Intercept Attack and Shield Block consume these resources; legacy reaction UI and other Guardian triggers remain separate.

Authored focused regressions; not executed locally because DNS prevents checkout. Exact-head CI remains unverified, no census promotion. No full class completion claim. The draft still requires main reconciliation and actual verification.
