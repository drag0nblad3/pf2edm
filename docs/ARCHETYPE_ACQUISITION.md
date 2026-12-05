# Archetype acquisition: initial implementation
Scope: native class and Free Archetype feat slots, especially level 2. The existing compendium is the content source. This pass does not establish reviewed runtime authority for any dedication by name.

- Normal and free slots share an ordered acquisition audit, level and prerequisite checks, duplicate rejection and the existing dedication lock.
- Unknown prerequisites and rarity access are surfaced for manual review; no new effects are declared automated.
- Archetype skill feats, alternate campaign dedication-lock policies, class-archetype exceptions, repeatable choice payloads, historical imported acquisition and dedication-specific grants (skills, weapon/armor proficiency, spellcasting, companions) require additional implementation. Archetype skill feats are explicitly rejected in native selection rather than silently consuming a class or free slot.
- The draft still infers ordinary class slot allocation rather than recording actual per-level picks. Historical prerequisite checks use the builder's current native baseline; future skill selections and historical prerequisites need exact acquisition records.
- Next: review individual level-2 sources and implement explicit choices/grants with provenance and tests, starting with multiclass dedications and common combat archetypes. Preserve imported statistics and do not double-apply providers.

## Grant wave 1 and 2

39 explicitly reviewed level-2 common remaster dedication profiles now project selected native skill, feat, weapon and armor grants (28 core entries and 11 supplementary entries). The source book, exact feat name, level and remaster/common status must match. Native picks requiring unknown prerequisite or rarity review do not receive these projections. These are not compiler-approved imported providers.

- Fixed skill proficiency floors and explicit replacement choices; multiple grants cannot spend the same skill twice. Mandatory future fixed skills are reserved.
- Dedication-granted feats use the ordinary native feat/action path without consuming a further slot. Existing action bindings remain responsible for executing them.
- Archer/Mauler familiarity derives an appropriate alternative weapon category rank; Fighter/Monk grant trained martial/unarmed proficiency. Critical specialization still needs a per-weapon provider.
- Low-level armor training for Sentinel, Champion, Guardian and Rogue. Higher-level armor advancement is not covered. Existing builder's generic armor baseline remains unchanged for non-archetype builds.
- Later prerequisite checks can see previously verified native skill/feat grants. Skill choices are explicit native draft state and do not consume the ordinary trained-skill budget.

Remaining: per-dedication spellcasting/cantrip pools, focus spells, deity/muse/order/style choices, companion capacity, separate class DCs, combat/skill activity effects, Lore choices, exact historical acquisition, and level-up/save synchronization. Skill projection is native creation only; imported characters keep their imported statistics. A profile is not a claim of full RAW support. The player-facing notes disclose partial mechanics.

Verification: dedicated acquisition workflow runs both acquisition/choice tests and the existing class-feat regression.

## Cantrip pool wave
Nine published dedications now have explicit native cantrip choices: Bard, Cleric, Druid, Wizard, Magus (legacy), Oracle, Necromancer, Animist and Captivator. Dedicated caster profiles carry the correct attribute and tradition, book/repertoire limits, separate preparation limits, and no ranked slots. Captivator is restricted to occult illusion/mental cantrips. Common published cantrips only; special access and subclass features remain manual. Level advancement refreshes the cantrip pool and its statistics without granting full-class slots or spells. Daily preparation and cast option construction respect the pool limits. Unmarked imported caster records remain unchanged. Focus spells, Witch/Sorcerer variable tradition choice, higher archetype casting feats and detailed subclass choices remain follow-up.

## Variable-tradition cantrip wave

Witch and Sorcerer dedications now require an explicit tradition choice in native creation. Witch learns two common cantrips and prepares one; Sorcerer has two common cantrips in a spontaneous repertoire. A change of tradition clears the old choices, incomplete choices cannot produce a caster, and the runtime guard validates the persisted tradition marker. No ranked slots, full-class features, familiar or bloodline-specific skills/spells are inferred. Patron and bloodline identity are still manual. Source: Player Core p. 222 and Player Core 2 Sorcerer Dedication (including errata); common tradition cantrips only.

Witch skill training now follows the chosen tradition, including a replacement training choice when the character already knows that skill. A completed Witch dedication acquires one normal familiar through the existing companion builder without duplicating an existing familiar. Familiar ability selection and exact named patron identity remain manual. This brings the native static/choice grant profiles to 40.

## Companion and legacy grant wave

Added native Familiar Master (Player Core 2) familiar acquisition, or the Enhanced Familiar feat if a familiar already exists. Actual familiar ability selection remains manual. Added exact legacy Magus (Secrets of Magic) Arcana training and replacement skill selection alongside its existing cantrip pool. Grant lookup now recognizes legacy only when an explicit profile pins that printing; uncommon entries remain excluded. Monk unarmed training is also available in the native prerequisite context. At higher levels, exact chronological familiar acquisition and Enhanced Familiar ability capacity still require further work. Total native grant profiles: 42.

## Sorcerer bloodline wave

The generic Sorcerer tradition picker has been replaced by 18 named Player Core 2 bloodline choices (eight fixed bloodlines, four draconic exemplars, six elemental influences). The exact choice derives the tradition, two trained skills with replacement choices, and access to the gifted cantrip even if it is outside the normal tradition. The caster marker persists the bloodline, and validates the resulting tradition and eligible cantrips at runtime. The normal two-cantrip limit remains; blood magic, sorcerous potency, and full-class focus spells are not granted. Legacy and access-gated bloodlines are not in this core picker. Source: Player Core 2 Sorcerer bloodline class features and Sorcerer Dedication. Native grant profiles now total 43.

Prerequisite audit: repaired the overescaped shared-attribute and mixed martial/skill patterns. The mixed Marshal clause is evaluated before the general rank parser. Native Magus eligibility now recognizes either physical attribute at +2 plus Intelligence +2; Marshal requires martial weapon training and at least one of its two social skills. Unarmed-attack rank prerequisites now read the native weapon context.

## Medic encounter and recovery wave

The Medic dedication now augments the existing Medicine DC tiers in both Battle Medicine and Treat Wounds: +5/+10/+15 circumstance healing at DC 20/30/40 on successful checks, no bonus at DC 15 or on failure. The recovery heuristic uses the improved tiers and the encounter picker displays the same totals. A healer can expend one daily immunity exception on an already immune patient, with the existing daily resource persistence and refresh path; ordinary eligible targets do not consume it. Master Medicine's hourly recharge is intentionally not implemented without a consistent encounter/rest-clock bridge. Imported name-only Medic entries continue to work via the existing compatibility path; source mismatches are excluded. Regression tests cover the shared tier logic and daily reset.

## Hunt Prey action acquisition wave

Ranger and Bounty Hunter dedications now provide the existing native encounter Hunt Prey action as a separate feature grant, with slot provenance and deduplication. This does not grant Hunter’s Edge or the full class progression. Bounty Hunter’s broader quarry information and exploration benefits remain manual, as do tracking and the Ranger archetype class DC. Action grants are separated from feat-name lookup because Hunt Prey is a class action, not a standalone selectable feat. The parallel Ranger class branch still needs integration for its expanded Hunt Prey resolution. Total dedication profiles: 44.

## Barbarian archetype Rage

The verified Barbarian Dedication now projects a separate native Rage action occurrence. It spends one action, grants the normal Rage temporary HP through the existing condition lifecycle, deals the base 2 additional melee damage (1 agile), and applies the printed untyped –1 AC penalty. It does not inherit full-class instinct damage, special damage modes or Quick-Tempered. Instinct choice, associated anathema, separate class DC and imported-character grant restoration remain manual. Regression checks cover acquisition provenance and the distinction from full-class damage scaling. Concurrent Medic and Hunt Prey changes are preserved.
