# Class features through level 4 — pre-implementation audit

Baseline 7dc58158701626ec21408f4b17302005794fab12 (#1092). The 149 progression entries below are an acquisition inventory only. A matching source never proves that an effect executes.

## Findings before gameplay changes

- Fighter, Bravery (3). The shared save degree function accepts fear from the boolean or the trait for other upgrades, but Bravery only reads the boolean. Direct trait-only Will checks miss the upgrade. Normalize once and keep the Will and success requirements.
- Necromancer, Inevitable Return (3). Already implemented in ownedDeathReaction and primitiveDeathResponse. Existing reaction tests cover ordinary Strikes, direct spells and turn damage. The placement planner suppresses every death when any regeneration grant is present, even on another creature. Scope the exclusion to the dead recipient. Keep the Small/Medium and 30-foot restrictions and linked-state safeguards.
- Gunslinger, Stubborn (3). Will proficiency is present. No binding found for a failed noncritical Will save imposing Controlled to a second save on the next turn in the inspected save and boundary paths. Needs original source, degree, DC, live condition and recovery timing. Check other retry owners before extending.
- Monk, Mystic Strikes (3). Ranged eligibility already changed in #1092. Full suite results pending at review.
- Summoner unlimited signatures are assigned in bounded repertoire settlement. Investigator Keen Recollection has a combat Recall Knowledge caller. Shared Vigilance has a companion projection. These are code observations only.

## Remaining audit inventory

Check each acquisition against production effects and behavior tests, including subclass branches. Entries without a finding above remain unverified. Do not promote census status from this list.

- **Alchemist** — Alchemy (1), Research Field (1)
- **Animist** — Apparition Attunement (1), Animist & Apparition Spellcasting (1), Animistic Practice (1), Fortitude Expertise (3)
- **Barbarian** — Instinct (1), Rage (1), Quick-Tempered (1), Furious Footfalls (3)
- **Bard** — Spell Repertoire (1), Composition Spells (1), Muses (1), Bard Spellcasting (1), Signature Spells (3), Reflex Expertise (3)
- **Champion** — Deity (Champion) (1), Cause (1), Devotion Spells (1), Shield Block (1), Blessing of the Devoted (3)
- **Cleric** — Deity (1), Cleric Spellcasting (1), Doctrine (1), First Doctrine (1), Divine Font (1), Second Doctrine (3)
- **Commander** — Commander's Banner (1), Tactics (1), Drilled Reactions (1), Shield Block (1), Warfare Expertise (3)
- **Druid** — Anathema (Druid) (1), Druidic Order (1), Wildsong (1), Shield Block (1), Voice of Nature (1), Druid Spellcasting (1), Perception Expertise (3), Fortitude Expertise (3)
- **Exemplar** — Shield Block (1), Humble Strikes (1), Divine Spark and Ikons (1), Root Epithet (3)
- **Fighter** — Shield Block (1), Reactive Strike (1), Bravery (3)
- **Guardian** — Taunt (1), Shield Block (1), Guardian's Armor (1), Guardian's Techniques (1), Tough To Kill (3)
- **Gunslinger** — Gunslinger's Way (1), Slinger's Precision (1), Stubborn (3)
- **Inventor** — Peerless Inventor (1), Shield Block (1), Explode (1), Overdrive (1), Innovation (1), Reconfigure (3), Expert Overdrive (3)
- **Investigator** — On the Case (1), Methodology (1), Devise a Stratagem (1), Strategic Strike (1), Keen Recollection (3), Skillful Lessons (3)
- **Kineticist** — Impulses (1), Kinetic Aura (1), Kinetic Gate (1), Will Expertise (3), Extract Element (3)
- **Magus** — Arcane Cascade (1), Hybrid Study (1), Spellstrike (1), Conflux Spells (1), Magus Spellcasting (1)
- **Monk** — Flurry of Blows (1), Powerful Fist (1), Mystic Strikes (3), Incredible Movement (3)
- **Necromancer** — Fatal Method (1), Undead Lore (1), Mastery of Life and Death (1), Necromancer Spellcasting (1), Grim Fascination (1), Grave Spells (1), Inevitable Return (3), Mental Wards (3)
- **Oracle** — Oracle Spellcasting (1), Mystery (1), Oracular Curse (1), Revelation Spells (1), Spell Repertoire (1), Signature Spells (3)
- **Psychic** — Psychic Spellcasting (1), Psi Cantrips and Amps (1), Unleash Psyche (1), Subconscious Mind (1), Conscious Mind (1), Spell Repertoire (1), Signature Spells (3)
- **Ranger** — Hunter's Edge (1), Hunt Prey (1), Will Expertise (3)
- **Rogue** — Sneak Attack (1), Rogue's Racket (1), Surprise Attack (1), Deny Advantage (3)
- **Runesmith** — Runes (1), Runic Repertoire (1), Shield Block (1), Runic Crafter (2)
- **Sorcerer** — Spell Repertoire (1), Sorcerous Potency (1), Sorcerer Spellcasting (1), Bloodline (1), Bloodline Spells (1), Signature Spells (3)
- **Summoner** — Eidolon (1), Evolution Feat (1), Summoner Spellcasting (1), Spell Repertoire (1), Link Spells (1), Shared Vigilance (3), Signature Spells (3)
- **Swashbuckler** — Panache (1), Precise Strike (1), Confident Finisher (1), Swashbuckler's Style (1), Stylish Combatant (1), Vivacious Speed (3), Stylish Tricks (3), Opportune Riposte (3), Fortitude Expertise (3)
- **Thaumaturge** — First Implement and Esoterica (1), Esoteric Lore (1), Implement's Empowerment (1), Exploit Vulnerability (1), Reflex Expertise (3)
- **Witch** — Witch Spellcasting (1), Familiar (Witch) (1), Hexes (1), Patron (1)
- **Wizard** — Wizard Spellcasting (1), Arcane School (1), Arcane Bond (1), Arcane Thesis (1)
