# Manual whole-pack parent routing — 3,623 additional source records

Pinned Foundry revision: 7d3884d3ef447afbb4434ec4d0802cceaa615ac7. Source: data/pf2e-source/manifest.json and the eight indicated JSONL files. This is a separately labeled **parent-role census**, NOT 3,623 individual prose translations. It establishes where each root belongs and which translation obligations apply. Existing detailed reviews remain authoritative for their rows. No inference/classifier program was created; retrieval counted exact source types and action metadata, and the decisions below were manually authored.

## Exact cohort assignments

Ranges are inclusive, 1-based source lines; the JSONL file digest in the pinned manifest identifies each cohort. The remaining class feature range excludes the 55 previously reviewed. All eight ranges were retrieved and checked for root type/action metadata. The two exceptions were inspected by full source record.

| Source file | Range | Count | Parent route | Evidence |
|---|---:|---:|---|---|
| class-features-001.jsonl | 56–882 | 827 | FEATURE, except two IDs below | 825 feat/passive, 1 feat/action, 1 equipment |
| equipment-effects-001.jsonl | 1–773 | 773 | EFFECT | 773 effect, no actionType |
| spell-effects-001.jsonl | 1–553 | 553 | EFFECT | 553 effect, no actionType |
| backgrounds-001.jsonl | 1–547 | 547 | ACQUISITION | 547 background, no actionType |
| heritages-001.jsonl | 1–357 | 357 | ACQUISITION | 357 heritage, no actionType |
| ancestries-001.jsonl | 1–54 | 54 | ACQUISITION | 54 ancestry, no actionType |
| classes-001.jsonl | 1–29 | 29 | ACQUISITION | 29 class, no actionType |
| deities-001.jsonl | 1–483 | 483 | PATRON_PROFILE | 483 deity, no actionType |
| **Total** | | **3,623** | | **3,622 non-action roots, 1 explicit activation** |

### Class-feature exceptions and manual interpretations

- Row 323, class-features:NLHHHiAcdnZ5ohc2, Flurry of Blows — ACTION. One action, flourish, monk. Compose two unarmed Strikes; MAP applies normally to each; if both hit same creature, combine their damage for resistance/weakness application (not a single attack roll). Once per turn by flourish. Reuse existing Strike, action budget, damage aggregation and trait-frequency primitives. Resolve duplicate linked action records without losing the source variant.
- Row 643, class-features:iVBCLXJt3bxf2ERM, Censer Implement — EQUIPMENT. Held-in-one-hand implement, level0, Bulk0, no parent activation. Its description embeds class-features:X1xuYSTJ7ojsoLxY; resolve that reference as feature dependency. Source RollOptions include implement-held and implement:regalia:equipped; latter appears mismatched to Censer name and requires verification rather than silent correction. Preserve equipment instance identity.

## Parent-role decisions (manually interpreted)

### FEATURE — 825 remaining class-feature parents

Acquisition and advancement are not the same as activation. Install each feature according to actual class prerequisites, level, choices and grants. Child activities can still be callable, including free actions, reactions, linked spells and inline activities. Non-action metadata is **not** evidence of no executable mechanics. Route its component rules to the established BUILD/MOD/PATCH/STATE/CLOCK/GRANT/RESOURCE/EVENT/SENSE/EXP roles after reading each source. The detailed class-feature backlog remains 825 passive roots, plus exceptions already interpreted here. No blanket prose-discard rule.

### EFFECT — 1,326 spell/equipment-effect parents

These are state profiles applied by a parent spell, item activation, affliction, feat, or other effect. Neither item activation nor Cast a Spell should be synthesized merely from the child effect's prose. Preserve source duration, expiry boundary, sustained flag, start context, level, recipient, origin, parent activation identity and selected variants. Any immediate damage, healing, application-time resource loss or grant must execute exactly once; do not re-run it on save load or recalculation. Ongoing rules must remain owned and reversible. Embedded Sustain/Dismiss/escape/reactions are child activities, not the effect becoming a new parent action.

The structured inventory actually includes BattleForm, Aura, Strike, RollTwice, SubstituteRoll, AdjustDegreeOfSuccess, DamageDice, GrantItem, LoseHitPoints, TempHP, BaseSpeed, Sense, TokenMark, Resistance, Weakness, Immunity, FlatModifier, ItemAlteration, EphemeralEffect, and other rule families. Retain the full source objects, not just key names. Notes, RollOptions and ItemAlteration descriptions are evidence and may require mechanical interpretation; never assert that a Note is executable. When source duration/prose conflict, flag for reconciliation, not automatic precedence.

### ACQUISITION — 987 character construction records

- Backgrounds (547): attribute boosts, skill/Lore training, prerequisites/access, item/feat grants, contextual relationships and unusual abilities. Store choices and selected values; do not treat roleplaying text as combat actions. Background items are grants with stable IDs; don't apply grant both from structured item and repeated prose.
- Heritages (357): ancestry compatibility or versatile eligibility, selection/replacement, granted attacks/senses/traits/Speed, level evolution, innate spellcasting and conditional modifiers. A chosen heritage can grant a separate cast or activity; parent acquisition not callable. Retain Beginner Box and other source variants.
- Ancestries (54): HP, ability boosts/flaws or alternate boosts, languages/additional language selection, reach, hands, size, movement, vision, traits, and granted ancestry features. Distinguish fixed base stats from source-owned changes, and do not double count imported creature/character stats. Journal lore is narrative unless a specific mechanical clause remains.
- Classes (29): HP per level, initial proficiencies, key attribute choices, trained skills, advancement schedule, feat/skill increases, spellcasting data and exact level-granted features. Class item maps are grant/progression schedules, not action lists. Progression must be deterministic on build, level up and reload; preserve retraining and source versions.

### PATRON_PROFILE — 483 deity records

Structured attributes, category, font, domains/alternate domains, skills, sanctification modal and allowed values, granted spell rank map, favored weapons and traits are character-building data consumed by applicable class features. Edicts/anathema are contextual/GM rules unless a specific consequence is actually defined. Narrative descriptions of a deity's powers are not player actions or automatic combat effects. Deity spell lists establish access/grants according to class rules, not free casting. Resolve source references, category-specific eligibility and missing values rather than assuming all profiles behave identically.

## Individually inspected cross-pack examples

These examples show why the parent-level decision must not be mistaken for complete translation.

| ID | Source | Mechanical interpretation |
|---|---|---|
| backgrounds:0FgYkkKv9u8zxWiO | Child of the Twin Village | Con/Cha choice plus free boost; Diplomacy and Dreamlands Lore; twin-specific nightly natural dream message, not spell-slot cast. Link relationship and overnight event; remaining source details retain dependency. |
| backgrounds:0WHhhWcbI0N7wFJx | Self-Made | Str/Wis choice plus free boost; Athletics, choose relevant Lore; grant Hefty Hauler once. |
| backgrounds:0c9Np7Yq5JSxZ6Tb | Alkenstar Tinker | Region prerequisite; Dex/Int choice plus free boost, Crafting/Engineering Lore, grant Alchemical Crafting. |
| backgrounds:0dv9Qun0pFdgroOs | Acupuncturist | Tian Xia access; Dex/Wis choice plus free boost, Medicine/Acupuncture Lore, grant Battle Medicine. |
| heritages:0Anj61DzUimJ1uMS | Elytron Surki | No fall damage; evolution options; glowing wings grant self-only daily innate Fly and light20/20 while active. Other evolution remains source-dependent. |
| heritages:0B0M6CUnVDkeznRv | Dog Kholo | Both hands free permit all-fours movement Speed30; conditional mode, not permanent base speed replacement. |
| heritages:0Iv6LfT3UEt8taj5 | Warden Human (BB) | One of +4 max HP, expert Fort, medium armor trained; Beginner Box variant, not three simultaneous grants. |
| heritages:0TFf82gcfxXG9A54 | Spellkeeper Shisk | Choose occult/primal and one cantrip; innate at will, auto-heighten ceil(level/2). No structured rules present; not flavor. |
| heritages:0vaeOoECfVD5EGbq | Warrenbred Hobgoblin | Underground targeting flat DC3 concealed/DC9 hidden; Squeeze success upgrades crit. Structured degree upgrade only; detection patch remains. |
| ancestries:0Ifanej7hXhwNDEg | Nymph | HP8, Medium, Speed25, Dex/Cha/free boosts, Str flaw, low-light, fey/humanoid/nymph, grant Bonded Item at level1; preserve other source fields. |
| ancestries:0oPpqBNToAOSSjK1 | Gremlin | HP6, Tiny, Speed20, Dex/Int/free boosts, Wis flaw, darkvision, fey/gremlin; flavor on entropy not combat damage. |
| ancestries:18xDKYPDBLEv2myX | Tengu | HP6, Medium, Speed25, low-light, source boost slots including empty choice; grant Sharp Beak; preserve alternate/empty slot interpretation, not invent fixed attribute. |
| classes:15Yc1r6s9CEhSTMe | Sorcerer | Cha, HP6, two additional trained skills; source feature schedule includes Bloodline/Bloodline Spells/Sorcerous Potency/Repertoire at1, Signature Spells3, spell rank proficiency progression. Grant once at specified level. |
| classes:1L7geK3aoosye3Xj | Guardian | Str, HP12, Athletics plus3 skills; initial Taunt/Shield Block/Guardian Armor/Techniques grants; reaction and defensive progression from source levels. |
| classes:30qVs46dVNflgQNx | Inventor | Int, HP8, Crafting plus3; Innovation/Overdrive/Explode at1, Reconfigure3, Overdrive and modification progression; class notes for unstable checks need actual execution binding. |
| equipment-effects:02LNcIl70TTy9XS1 | Ghostbane Fulu | Selected weapon ghost touch only vs marked triggering incorporeal creature; one minute. |
| equipment-effects:05mIW5FMX2socBY9 | Whisker's Sense | Vashu's Ninth Life gains parry trait and linked raised parry +1 circumstance AC. |
| equipment-effects:0KAuznEIg2shAfgE | Hydrating Pinwheel – Weapon | Chosen weapon persistent cold damage dice selected by item tier. Prose end-next-turn vs structured turn-start boundary needs reconciliation. |
| equipment-effects:0TZLR0PO5TJm9F4l | Forgefather's Seal | Fire resistance40, ignore armor check/Speed penalties, light/medium armor item AC +1; owned unlimited effect. |
| equipment-effects:0YbNzbW0HSKtgStQ | Dragon's Blood Pudding (Major) | Quickened extra action only Step/Stride/Strike/Demoralize; +4 item Demoralize,2 rounds turn-end. |
| equipment-effects:0YkzZEywOgVdcMHc | Caustic Jabs | Ankhrav Duster Strikes extra1d6 persistent acid, one round turn-end. |
| spell-effects:06zdFoxzuTpPPGyJ | Rejuvenating Flames | +1 status Fort for one minute; no extra spell cast. |
| spell-effects:09rtx50laDw68FGT | Earthquake (Shaking Ground) | -2 circumstance attack/AC/skills while on shaking ground; terrain membership. |
| spell-effects:0Cyf07wboRp4CmcQ | Dinosaur Form (Ankylosaurus) | Large battle form, animal/dinosaur, AC18+level, ignore armor penalties, temp HP15, low-light/scent30, only profile attacks; exact profile and rank data remain source-owned. |
| spell-effects:0L9LAkGW2FtmZOgb | Veil of Spirits | Dazzled; failure weakness spirit half origin level, crit failure origin level. Preserve parent outcome and duration. |
| spell-effects:0OC945wcZ4H4akLz | Summoner's Visage | +4 status Deception Impersonate origin; add level if untrained,10min. |
| spell-effects:0P4JYUQO20mX4rCS | Spirit Ward | Choice-dependent status saves vs spirit/haunt-origin effects, structured living-mode adjustment; sustained effect, not free repeat cast. |

## Backlog and metric contract

1. Count root role separately from component resolution. Do not place the 3,622 non-action roots into a direct-combat-action implementation backlog simply because their descriptions contain action words.
2. Preserve all mechanics requiring acquisition, ongoing effect, event subscription, separate activity, prerequisite, interaction, GM choice, and unresolved source references. No source is globally marked resolved by this parent-route decision.
3. Build parent and dependency graphs using stable source IDs and source-version namespaces. Deduplicate grants and parent/child application, not different variants.
4. Maintain separate progress counters: parent routing complete, source mechanics individually interpreted, structured compiled, runtime bound, executable and verified. Prior manual interpretation set remains 1,393; two class exceptions above have additional individual interpretations, but this whole-pack census is not counted as equivalent to detailed individual review.
5. Keep the next manual detailed review work grouped by whole pack, not arbitrary conversational checkpoints. Within the pack, use smaller retrieval chunks solely to fit tool limits; do not equate source enumeration with reading all descriptions.

## Known blockers / caveats

The census verified types/action metadata for all listed source rows; it did not read and interpret every prose clause. No runtime edits, tests, compiler integration or changed global unresolved metrics. Some examples were inspected from excerpts and are marked with outstanding source details. Exact scope is 3,623 new parent routing decisions including the two class exceptions. At parent-role level this extends coverage to 5,016 unique records including the prior 1,393 detailed reviews.
