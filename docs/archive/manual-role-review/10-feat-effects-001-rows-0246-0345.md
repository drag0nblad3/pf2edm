# Manual mechanical-role census — batch 10: feat effects rows 246–345

Pinned source revision 7d3884d3ef447afbb4434ec4d0802cceaa615ac7; data/pf2e-source/feat-effects-001.jsonl lines 246–345. All 100 individually reviewed effect definitions, none independent parent actions. IDs suffix feat-effects:<id>. Preserve source fields for exact choice, formulas, duration, predicates, and origin bindings; summary does not replace source. Parent activation and ongoing effect must not execute twice. No classifier or runtime changes.

| ID | Effect | Route | Interpretation |
|---|---|---|---|
| FkouUFpwUrPjhMNw | Extravagant Parry | MOD | +1 circumstance AC, +2 free hand or parry weapon, through next start. |
| Fky50BHCHmRTnHas | A Challenge for Heroes (Ally) | STATE | Temp HP origin level. |
| FlwmvnPH3Fu62hTE | High Alert | MOD, GM | +1 circumstance AC/Reflex against devils and Chelaxian allies; GM relationship predicate. |
| FlyWq9znOHvpISNW | Taunt | MOD, EVENT | -1 circumstance attacks/DCs not targeting origin; hostile action not targeting origin applies off-guard through next start; bind hostile action targets, not just attack rolls. |
| FyaekbWsazkJhJda | Decry Thief | MOD | Outcome-selected status Speed/Stealth penalties; source values. |
| G4L49aMxHqO2yqxi | Curse of Creeping Ashes | STATE, MOD, EVENT | Legacy minor -1 Con checks and -10 Speed; moderate dazzled,10-ft ash concealment self/others, stationary1 round difficult terrain until move; major11 aura fire weakness half level, fire-killed others collapse to ash, objects half Hardness and collapse at0 HP. Not remaster cursebound feature. |
| G6ytTRTwu9kBi59S | Wild Mimic Dedication | MOD, EVENT | +1 circumstance saves vs next ability/attack targeting bearer from marked RK subject. |
| G7tYqJYFX8YBnF3r | Big Debut | MOD | +1 circumstance Cha skills until end turn. |
| GAKXSLDwFpE5VLyx | Instructive Strike | MOD | +2 circumstance RK. |
| GAtTLwi0JIOg3Htq | Helt's Spelldance | MOD | -1 circumstance saves vs origin spells. |
| GFLiTESBmoyQ3sLx | Exalted Reaction (Redemption) | PATCH | Expand triggering resistance to champion and all aura allies, reduce by2 for each; damage-packet context. |
| GGebXpRPyONZB3eS | Everstand Stance | PATCH | Two-hand wielded shield boss/spikes damage die up one, shield Hardness+2 for Block only. |
| GboCEoWR636VR9Z6 | Geobukseon Retaliation | MOD | +4 circumstance AC, B/P/S resistance2. |
| GnEzDtPBQ1lDwmZI | Lava Leap | MOD | +2 circumstance AC. |
| GoSls6SKCFmSoDxT | Bon Mot | MOD | Outcome-selected status Perception/Will penalties; parent retort/expiry. |
| GvqB4M8LrHpzYEvl | Fane's Fourberie | PATCH, STATE | Cards treated as chosen dagger/dart while stance active; equipment proxy, not permanent inventory mutation. |
| H35En2lHCVzOOUMf | Glimpse Vulnerability | MOD | Weakness2 vs origin weapon/unarmed Strikes. |
| HBec3M2J94NSG2u5 | Bounce Boost | MOD | Chosen circumstance Athletics High/Long Jump. |
| HKPmrxkZwHRND5Um | Favored Terrain (Swim) | MOD | Unimpeded Journey, aquatic terrain and existing swim: +10 status swim. |
| HKk3oUYJNN82heeH | Soul Well (Damage) | MOD | Spectral dagger extra weapon damage die through end next turn. |
| HcNa7gv7a357CnFi | Inertial Barrier | MOD | Physical resistance2+spell rank. |
| HfXGhXc9D120gvl5 | Divine Wings | BUILD | Fly=Speed. |
| HoNojV4S2Yb6CoZR | Steel Yourself! | STATE, MOD | Source-calculated temp HP,+2 circumstance Fort. |
| HohNWN5sdJW3naYe | Howling Aspect | GRANT | Tusks1d6 P finesse/unarmed; flame hair1d4 fire agile/finesse/unarmed; brawling. |
| I0g5oaSwaqZ8fFAV | Curse of the Perpetual Storm | STATE, MOD, EVENT | Legacy minor aura5 extinguish small nonmagic fires after1 round, electricity weakness2, treated as metal wearer vs electric effects; moderate aura10 physical ammo ranged attacks to/from -2 circumstance, electricity weakness=max(5,half level), equal fire resistance; major11 aura15 difficult terrain grounded Large or smaller/flying Huge or smaller except bearer, incoming touch/unarmed/nonreach melee retaliation1d6 electricity. |
| IAwtIy6VVel7NexY | Ghost Strike | PATCH | Selected weapon ghost touch rune effects, two weapons at10. |
| ICUcmwY504WHCs3N | Wither Away | STATE, MOD | Selected affected body: arms enfeebled1, head stupefied1, legs -10 status Speeds, torso slashing weakness10; outcome selection. |
| IIjE6NOYpOfRuCBR | Mirrored Wall | MOD | Outcome-selected circumstance Fort penalty. |
| IPznWmsoaoT2zhgU | Mountaineering Training | BUILD | Climb20. |
| ITvyvbB234bxceRK | Mutate Weapon | PATCH | Living Weapon selected attack die up one; choose reach10 or +1 status attack. |
| IfRkgjyh0JzGalIy | Armor Tampered With (Success) | STATE, MOD | Off-guard, -10 Speeds; origin and duration from parent. |
| IfsglZ7fdegwem0E | Hydraulic Deflection | MOD | +1 circumstance AC. |
| IgLMAwovQ9roTsRN | Familiar of Bolstering Aid | MOD, EVENT | +2 status next nonattack skill check. |
| IhwcqxPt1SkgXQB0 | Stretching Reach | PATCH | Two-hand melee weapon without reach gains10 reach; shared Jotun stance operation. |
| Im5JBInybWFbHEYS | Rain of Embers Stance | STATE, GRANT, MOD | Only fire talon1d4 fire brawling agile/finesse/fire/nonlethal/unarmed; +1 status AC, fire resistance half level min1. |
| ImkjllInxmrdDCOq | Sanctify Armament | PATCH, MOD | Selected weapon origin holy/unholy trait, +2d6 spirit vs opposite. |
| IpRfT9lL3YR6MH6w | Favored Terrain (Climb) | MOD | Unimpeded Journey, forest/mountain/underground, existing climb +10 status climb. |
| IzmXq1LycaKNqGIt | Trance of Celerity | MOD, EVENT | Status Speed scaling cursebound2/3/4 to10/15/20; preserve parent base and at-any-point escalation semantics. |
| J8WkLtuY0RpcjI8q | Hasty Celebration | MOD, STATE | Allies within60 +2 circumstance attacks/damage; origin off-guard to enemies. |
| JF2xCqL6t4UJZtUi | Blizzard Evasion | MOD, BUILD | Physical resistance10, force weakness10, fly40. |
| JMkGtyRU4bTSL2sB | Shield the Faithful | MOD, STATE | Aura child +1 item AC and source-calculated spirit resistance. |
| JQUoBlZKT5N5zO5k | Avenge in Glory | STATE, MOD | Temp HP level; +1 circumstance attack/damage while these particular temp HP remain. |
| JRaFM5Ic4xR8WGgs | Coven Spell | MOD | Status spell damage=rank. |
| JUgx48XHMz4QM4Ir | Tactical Debilitations (No Flanking) | STATE | Cannot flank/contribute to ally flanking; distinct from immunity to being flanked. |
| JW93FDTAOUNuCgIu | Ravel of Thorns | STATE, EVENT | Start in thorns -10 circumstance Speeds until exit; square entry piercing hazard 2+floor((level-4)/4), double all if any water/soil square; disappear on emitter move, regrow at end turn. No structured rules; terrain lifecycle. |
| JZWi6512m9RlMrNO | Commander's Banner | MOD | +1 status Will saves/DCs vs fear; Glorious Banner raises to2 and grants +1 status AC/Fort/Reflex; linked aura. |
| JefXqvhzUeBArkAP | Whirling Blade Stance | PATCH, STATE | Finesse melee monk weapons thrown10 minimum; subsequent thrown Strikes trace range/cover from previous target; return directly end turn, drop at blocking barrier. Track projectile location, not repeated normal throws. |
| JmAYeBSVvr5QMNis | Starlit Transformation | PATCH, MOD | Weapon +1 status damage; starlight bolt Strike uses melee modifier,1d4 force arcane/force; bind alternate Strike source fields. |
| Jt7NnE7WeR7e9V6Q | Lost in the Crowd | MOD, EXP | Stealth circumstance +2 crowd>=10, +4>=100. |
| JwDCoBIwyhOFnDGZ | Augment Senses | STATE | Cannot be flanked. |
| JysvElDwGZ5ABQ6x | Emotional Fervor | STATE | Active fervor marker; resolve parent emotional choice mechanics rather than infer from empty rules. |
| JzVfTeHDopKAA5P0 | Alloy Flesh and Steel | STATE, MOD, PATCH | Physical resistance10 except adamantine; immunity death/disease/drained/fatigued/healing/nonlethal/paralyzed/poison/sickened/vitality/void; fist d10, extra matching die metal spells and metal blasts. |
| K0Sv9AHgq245hSLC | Inspired Stratagem | PATCH | Triggering check twice keep better. |
| K0VkhTXXmyGPilVN | Memory of Skill | BUILD | Temporarily increase selected skill rank one step, owned/revertible. |
| K1IgNCf3Hh2EJwQ9 | Divine Aegis | MOD | +1 circumstance nondivine magical saves, -1 circumstance divine saves. |
| K2hqRFjGMX0GCIUi | Roaring Heart | STATE | Choice-bound source-calculated temp HP. |
| KBEJVRrie2JTHWIK | Dread Marshal Stance | MOD, EVENT | Aura status damage +1 or marshal weapon dice; ally/marshal crit Strike inflicts frightened1. Note-only crit trigger requires binding. |
| KHxkVwXSFsN3eATu | Vellumis Excision | MOD | +2 status curse/disease/poison saves. |
| KOVUFiN6nkttuiRb | Shielded Recovery | MOD | +1 circumstance AC/Reflex. |
| KR391Ltqp0d3EWg1 | Survive the Wilds | STATE, MOD | Self/allies15 ft +2 circumstance AC/saves vs pelt-attuned effect trait. |
| KSXdpnGIaxe08v2G | Terrain Attunement (Plains) | STATE | Temp HP spell rank. |
| KanP6trNwPOggb7P | Spirit Guide Form | STATE, GRANT, PATCH | 1min or free end; block other archetype actions; incorporeal/darkvision; all resistance10 except force/ghost touch/spirit, double nonmagic; only trained chosen claws or jaws Strike, attack max(29,own); claws3d6+5 S agile/backstabber/finesse or jaws3d10+5 P forceful, both +1d6 force. |
| Kcmpt2nqrUKiCQte | Strix Vengeance | MOD | Marked target Strike precision1d6,2d6 striking,3d6 major striking; preserve actual rune predicates. |
| KiuBRoMFxL2Npt51 | Dueling Dance | STATE, PATCH | Continuous Dueling Parry or Extravagant Parry benefits, matching variant/requirements. |
| KoHUnnrrcCHRkmJQ | Cenotaph Stance | STATE, CLOCK | Start each turn temp HP10; continuously raised shield. |
| KpEtIFwjj0ZrSVbD | Precious Ammunition | PATCH, EVENT | One arrow/bolt shot before end turn counts as selected cold iron/silver, adamantine unlocked14; consume ammo effect. |
| KqyxpiGpEuju3d4z | God's Palm (HP) | STATE | Temp HP half level. |
| KsUQjLQO62BY0lk4 | Plant Banner | STATE | Temp HP4+4*floor(origin level/4). |
| L0hDj8vFk1IWh01L | Aura of Righteousness | MOD | Resistance5 vs unholy effects, not universal damage type. |
| L8m3L4MCGDZJISp0 | Aesir Blood Magic | MOD | +2 status Reflex. |
| L9g3EMCT3imX650b | Heaven's Thunder | MOD, PATCH | Unarmed/monk weapons extra electricity AND sonic each=weapon dice; qi blast may replace force damage/trait with one of those types. |
| LB0PTV5yqMlBmRFj | Legendary Monster Hunter | MOD, EVENT | +2 circumstance next attack vs prey. |
| LCU3Lv6ojuTl4DSY | Naval Training | BUILD | Swim20. |
| LF8xzzFsFJKxejqv | Enforce Oath | MOD, STATE | Marked foe +1 status AC/saves vs its effects and attacks vs it; -1 status same vs all others until oath ends. |
| LOql7Rc5anCse9Nx | Sea Glass Guardians | MOD | +1 status AC/saves. |
| LVPodfYEWKtK3fUW | Formation Training | MOD | +1 circumstance AC/saves, +2 instead area Reflex. |
| Lb4q2bBAgxamtix5 | Treat Wounds Immunity | STATE, CLOCK | Target temporary immunity to Treat Wounds, use lifetime/feat overrides; unlike healer-specific Battle Medicine. |
| LbICHKe5jLMxhaOw | Turn Back The Clock | PATCH | Triggering check reroll +1 circumstance. |
| LbcYBHlxcaaSBSLH | Free the Bound | MOD | +1 circumstance Escape. |
| LhHJkfS5VhfJss6p | Fly on Shadowed Wings | BUILD, MOD | Fly=land Speed, precision resistance=level. |
| Ljrx4N5XACKSk1Ks | Core Cannon | GRANT | Selected potency item bonus Strike range120,3d8 fire+3d6 force, level20 4d8+4d6; crit persistent fire10. |
| LpudOmKE8bHZgYeL | Share Hunter's Edge (Vindication) | MOD | Marked prey spell attacks +1 status, its saves vs recipient divine spells -1 status. |
| Lt5iSfx8fxHSdYXz | Share Hunter's Edge (Masterful Precision) | MOD, EVENT | First hit marked prey/round +2d8 precision, second+1d8; level19 first3d8 second2d8 third1d8; track hits per round and recipient. |
| LxSev4GNKv26DbZw | Disarming Stance | MOD | +1 circumstance Athletics Disarm, +2 Reflex DC defending Disarm. |
| MFCcEWCC9PR46qPy | Aura Junction (Metal) | MOD | Metal creature -1 status AC; emitter/target predicate. |
| MNkIxAishE22TqL3 | Aura of Despair | MOD | Enemy within15 ft -1 circumstance fear saves. |
| MRPaYmohQ5FZkrZj | Fling Magic (Adept Cold) | MOD | -10 status all Speeds. |
| MSkspeBsbXm6LQ19 | Harrow the Fiend | MOD | +1 status Strike/spell attack vs fiends. |
| MaepXeSHiMoWDm7u | Rage Temporary HP Immunity | STATE | Block temp HP specifically from Rage, not all sources. |
| MbLXxoDfRUQJbIhr | Such a Disgrace! | PATCH | Will reroll +1 circumstance. |
| MbtWd4PvUHmwPtFO | Helpful Tinkering | MOD | Selected weapon inherits inventor ally's innovation offensive boost. |
| MeXyXqWY9qN42bSQ | Hunt Prey | STATE | Prey marker owned by hunter; no action body in child. |
| MiucWR2AbIhr34qD | Resilient Touch | MOD | +1 status saves. |
| Mnvd3jV4EW6nAJKI | Aura Junction (Air) | MOD | +10 status land/fly. |
| MqUZKmLRL3ntnCZS | Predictable! (Save) | MOD, EVENT | Next save vs marked target outcome circumstance bonus/crit fail -1; linked earlier AC effect. |
| MrdT7LiOZMN8J4GK | Fiendish Wings | BUILD, CLOCK | Fly=land Speed while manifested10min. |
| Ms6WPXRWfXb2KpG2 | Tenacious Stance | STATE, MOD, PATCH | Temp HP half level min1, +2 circumstance DCs resisting Shove/Trip; lose high-Str armor check/Speed penalty exemption. |
| N27voDwKbzs7EZVt | Expel Maelstrom (Misfortune) | PATCH, EVENT | Next save/skill twice lower. |
| N2CSGvtPXloOEPrK | Giant's Lunge | PATCH | Melee weapons/unarmed gain reach10; preserve greater existing reach per source. |
| N7XvZ8A5Cj3PW1X3 | Bloom Cabaret Entrance | MOD, EVENT | +2 circumstance first Deception/Diplomacy/Intimidation check. |

## Consolidation

100 more non-action parents. Distinguish no-flanking contribution versus immunity to flanking, global versus healer-keyed immunity, conditional benefits tied to specific temp HP, origin-vs-recipient scaling, and multiple hits per round. Terrain lifecycle and projectile return geometry are genuine gaps rather than missing generic action bodies. Legacy curse stages remain separate from remaster. Some source-selected values and parent conditions remain explicit dependency checks. ID coverage is not proof of runtime execution.
