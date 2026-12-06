# Manual mechanical-role census — batch 05: campaign effects

Pinned source revision 7d3884d3ef447afbb4434ec4d0802cceaa615ac7; data/pf2e-source/campaign-effects-001.jsonl. Manually interpreted all 76 entries: 68 effect definitions, 7 feat/acquisition records and 1 condition. None requires a standalone parent combat action. Five Resonant Reflections grant a shared activation with variant parameters; other grants retain their own callable children. Campaign-specific mechanics are conditional on campaign scope, not baseline character automation obligations. IDs are suffixes of campaign-effects:<id>. Source fields including durations, predicates and choice options remain authoritative. These decisions do not certify runtime execution.

| ID | Entry | Route | Manual interpretation |
|---|---|---|---|
| 0PDng7D5Aj0szeSU | Combat Mentor | PATCH, MOD | Change existing Level Bump attack/spell attack modifier to2; not an additional +2. AdjustModifier. |
| 1iIObOrXUGA3RwQ9 | Bickering Family | MOD | +1 status all saves. |
| 2Co7H8w20nOwCCoN | Xenia Spirit Grand Feast | MOD | Xenia Spirit -2 attacks, AC, DCs, Perception, skills; preserve source type and actor scope. |
| 3BZisQv0wVLGEvzp | Righteous Call aura | STATE, PATCH | Allies within30 ft gain holy Strikes; Aura/AdjustStrike; child effect bound to membership. |
| 4vnF6BFM4Xg4Eg0k | Improved reflexes | MOD, CLOCK | +1 item Reflex8h. |
| 53nP5ljwRhD9BlUk | Heroic Inspiration | MOD | +1 circumstance on selected check type matching origin's success; bind original check type. |
| 6ReMiLTAc70nbzAC | Call Upon the Ancients | MOD | Resistance5 all damage caused by Treerazer; origin predicate not global resistance. |
| 7Rpu9g6GBxg3jmoG | Reflection of Water | BUILD, GRANT | Swim10, underwater breathing; shared Activate Resonant Reflection 2-action envision daily casts divine innate Control Water rank5; dimensions +10 ft per2 levels above10. |
| 7pTfh1NwnXhEX7Lq | Azata's Grace | STATE, GRANT | Max and current HP +50; grant Righteous Call relic gift; current-HP acquisition/expiry semantics verify separately from FlatModifier. |
| 84OsM8ml9VUAlNze | Rugged Mentor | PATCH, MOD | Existing Level Bump save modifier becomes2. |
| 8KtjzHHR7n7ALvQc | Seasonal Boon (Outskirt Dweller) | MOD, CLOCK | Status initiative bonus season index1–4; campaign progress, not combat-round counter. |
| A0w4C7GsqgFmkR8u | Recruit the Recent Dead | PATCH | Treerazer AC51, Blackaxe attack44, jaws42; source variant/baseline override rather than global penalties. |
| A1VCJqeusccB7OOH | Blessed Coins | MOD, BUILD | +1 item skill checks for selected deities' divine skills; choices bind skill selectors. |
| ALYd08DB00ZeoHAp | Pompous Rage | MOD, PATCH | Foroxicks jaws -2 circumstance attacks, extra piercing damage on hits; structured modifier covers attack only; exact damage amount requires originating source. |
| CS1XbH7GYfP6Ve61 | Burned Mouth and Throat (No Singing or Yelling) | STATE, CLOCK | Block singing/yelling8h; don't prohibit all auditory actions or speech. |
| DOxl0FDd21VMDOMP | Reflection of Life (Fast Healing) | STATE, CLOCK | Fast healing3 +1 per2 levels above5, duration1min; FastHealing. |
| ECCyLvt5uRw8Qv8V | Spirit Power (Passion) | STATE, MOD, SENSE, GRANT | Chosen-color bright40/dim40 light, melee Strike extra1d6 fire, fire resistance10, grant Reactive Scorch reaction. |
| EdYvHSzJC5pGLdoV | Resist Corruption | MOD | Unholy resistance equal Vigilant Seal reputation tier; bind campaign reputation. |
| G8YANJEFkHebehZh | Favor of a Past Benefactor | MOD | -5 spell DC and attack modifier; source type preserved. |
| GBaN8XZrzFp7C7fL | Little Ripple's Blessing | MOD | +1 status Will saves. |
| HTPJ0ciyeaIgrPzQ | Favor of a Present Foe | MOD | -4 skills, saves, Perception. |
| ICT4vGhOmPbriy16 | Worldly Mentor | PATCH, MOD | Increase Level Bump Perception modifier by2 (source wording distinct from becomes2; verify structured operation before runtime). |
| IRmIB2435SCvoSTS | Stoop | MOD, STATE | Medium creatures constrained by space take -1 circumstance attacks and clumsy1; environment-driven effect. |
| IlSPZvli2IcLVPyi | Protective Mentor | MOD | Extra max HP =3 times origin RO reputation tier: thresholds20/60/120 yield3/6/9, below20 zero; FlatModifier formula. |
| JnQi8whNqY7sPW7x | Mixed Drink: Dancing Lights | GRANT, RESOURCE, CLOCK | One primal Light cantrip use within next day; actual spell reference authoritative despite drink name. |
| L2gnvfJ5y2cTNryW | Grand Finale | MOD, STATE | +2 circumstance Performance, 20 temp HP, +1 circumstance Fortitude. |
| LJOZk2O6KS3iulXy | Boar Form | STATE, GRANT, BUILD | Large battle form AC36, temp HP30, low-light/imprecise scent30, Athletics max(26,own), unarmed-only attacks use better own attack if applicable; Speed40 tusk+25 3d10+16 pierce. Grant Rallying Display, Reposition Chains, Chained Charge; chain displacement and Reflex DC35 prone on hit belong to child action. |
| Luti1qjFOKYwZio0 | Extreme stomach cramps | STATE, CLOCK | No voluntary ingestion8h including drinks; not blanket action denial. |
| MH3VWOysJ8XboONX | Wind Barrier | MOD | Ranged attack AC +2 circumstance, +3 at level13. |
| MXATTT52FQc8MTZv | Reflection of Light | SENSE, GRANT | Darkvision with color; shared daily 2-action envision activation casts divine innate Holy Light at ceil(level/2) rank. |
| NRWqw3wosKAnoWPl | Meditate Among the Stones (Success) | MOD, EVENT | +1 circumstance next Intelligence-based skill check; consume qualifying check only. |
| OJibRFm4JCVGQZnx | Practiced Medic | PATCH | Optional degree improvement by1 for Medicine Administer First Aid, Treat Disease, Treat Poison, Treat Wounds; retain trigger/consumption from source. |
| OwrgpWYQTCLM6Ye7 | Exotic Edge | MOD | Choose +1 circumstance either all attack rolls or all skill checks. |
| PnAzso0F6XUvbYKb | Tiger Form | STATE, BUILD, GRANT | Same shared battle form defaults as boar; Speed30, jaws+25 3d6+16 pierce plus Grab, claw+25 agile 2d8+16 slash; grant Rallying Display, Reposition Chains, Grab, Wrestle (1-action claw vs own grabbed/restrained target, hit knocks prone). |
| Px7sSipQxHdOMSjk | Hope or Despair (Failure/Critical Failure) | MOD, CLOCK | Curse -1 mental saves, -2 instead emotion mental; failure1h, crit failure while Tulvak controls shrine; bind campaign state for indefinite expiry. |
| QWW4hNCtLkOK1k71 | Immediate and Intense Headache | MOD, CLOCK | Mental weakness5 for8h. |
| Rz35d02dUtAjKtMB | Heightened Awareness | MOD, CLOCK | +1 item Perception to Seek8h. |
| Rzlo3kvFUavFQJ3S | Spirit Powers | STATE, BUILD, CLOCK, GRANT | Transmigrated living PCs retain normal vitality/void polarity; low-light or upgrade darkvision; no wounded, instead soul-degradation save on recovery from dying; death returns alive to Willowshore mindscape doomed1; +2 circumstance defenses vs disease/poison/sleep/paralysis. Select2 minor+1 major power, reselect daily; powers use max(class DC,spell DC), attack modifier DC-10, own counteract level. Grant selected actions; do not execute all listed powers. |
| SvR7Ez1lfnN4You5 | Geb's Blessing | BUILD, MOD, STATE, GRANT | Choose2 listed damage types for resistance20; temp HP40 for24h; grant Mental Ward and Soul Ward each once; verify temp HP absent from listed structured rules. |
| UQmizjvdBfSVYoZe | Spirit Power (Flight) | STATE, BUILD | Fly Speed max(land Speed,30). |
| Up4O78PvSYAlXxDA | Consecrated Altar to Ydersius | MOD, PATCH | Worshipper predicate: +1 status attacks/skills/saves/Perception; holy/unholy distinction: Strikes unholy. |
| WWevYlEmHFDBiOLe | Favor of the Oliphaunt | MOD, STATE | Max HP -110; not damage packet. |
| XOE1gp3phFyxL4Dq | Burned Tongue (No Singing or Yelling) | STATE, CLOCK | Block singing/yelling1h. |
| XmNIl5QrNXy88Fk8 | Technological Defence | MOD | +1 circumstance save against technological weapon/effect. |
| a8LGc1NEXXBTvvy3 | Heroic Aegis | MOD | +2 status AC and saves. |
| axtAzam8kiKbTD2c | Malevolence | STATE, MOD, CLOCK | Valued campaign condition -value status saves vs haunts/curse/possession; restoration reduces; cap4, overflow instead stupefied1 24h; at4 won't willingly leave grounds; full night's rest outside influence reduces1. FlatModifier only part. |
| b1sZC0knPcr7B6Gz | Magical Mentor | PATCH, MOD | Set Level Bump spell DC modifier2 for mentor's selected tradition. |
| cESIlNrgjo1uW71D | Mixed Drink: Guidance | GRANT, RESOURCE, CLOCK | One primal Guidance cantrip use within next day. |
| cpeMnTLFpi106fjg | Chthonic Mucus (1-2) | MOD, CLOCK | -5 ft status Speed1 round. |
| dZT1w2EciqaR2NRz | Crownhold Consecration | MOD | Gorum worshippers +1 status attacks/skills/saves/Perception; PCs -1 status same selectors; separate predicates. |
| e8K0YTKxzf0bhayh | Mixed Drink: Luck | PATCH, RESOURCE, CLOCK | One optional fortune roll-twice keep higher on save or skill check within8h; consume use once. |
| eckkKdNGlaPlAgOW | Reflection of Life | PATCH, GRANT | Double normal and long-term rest healing; daily shared 2-action envision activation grants fast healing3+1 per2 levels above5 for1min; child effect already reviewed. |
| fOz4CDZmc6CSKAUm | Reflection of Storm | MOD, PATCH, GRANT | Electricity resistance=level; wind terrain penalties ignored while flying, wind displacement optional; +1 status primal-magic saves; daily shared 2-action envision casts self-only rank8 divine innate Moment of Renewal and restores1 Focus Point. |
| fhcpgC3RX1CEGTC9 | Utter Treerazer's Name | MOD | Treerazer saves/Perception/skills -3. |
| i5PHb9yR33Cr6XMK | Heroic Hustle | MOD | +10 ft status Speed. |
| j2xuFnWfTov0VQoG | Light in the Dark | MOD, EXP | +1 circumstance Diplomacy Request/Make an Impression while adventuring in Razmiran. |
| j8hA7CsmSY90tBqw | Mixed Drink: Prestidigitation | GRANT, RESOURCE, CLOCK | One primal Prestidigitation cantrip use within next day. |
| jS1J008XoEo50adu | Memories of Failure | MOD | -1 saves vs emotion effects originating from marked creature; TokenMark binding. |
| kTnRp6zfI32iqjHc | Attitude | STATE, EXP | Badge-driven NPC social attitude; five condition grants are alternative values, not simultaneous effects; use existing attitude state. |
| l2fxGJVR9ffNI8uC | Call Upon the Sovyrian Stone | PATCH | Treerazer primal innate spell and Defoliation DC46, aura corruption DC43, spell attack38; target-specific overrides. |
| lZ4DA81o4kbL8nve | Burned Tongue (Linguistic) | MOD, CLOCK | -1 item linguistic-based checks/DCs1min. |
| mHsp4jGurcemml59 | Persona Trait | BUILD, EXP, GM | Choose1 of8 public persona traits. Positive/negative personality text explicitly narrative only; campaign encounter scripts can grant specific one-time benefits by trait. Do not derive generic skill bonuses from role descriptions. |
| mL13OZS2t1eMRlly | Reflection of Stone | STATE, GRANT | Protection severe cold/heat; daily shared 2-action envision divine innate Mountain Resilience rank ceil(level/2). |
| meTIFa2VsIzRVywE | Hope or Despair (Critical Success) | MOD, GM | +1 status all checks within shrine area while pursuing defeat of evil or restoration; voluntary goals and GM eligibility, no compelled action. |
| n6PAwAqignNXd75G | Skillful Mentor | PATCH, MOD | Level Bump skill modifier becomes2. |
| nTTqHZGSub9kmpOr | Spore Feedback | STATE, PATCH | Treerazer max HP500, regeneration30; source -50 HP relative adjustment and FastHealing key; verify regeneration semantics vs ordinary fast healing and original baseline. |
| nwFhhgZRggDoDgdk | Burned Mouth and Throat (Linguistic) | MOD, CLOCK | -1 item linguistic-based checks/DCs1h. |
| rEQP3SwRF9Zb1ppV | Nexian Researcher | MOD, EXP | Untrained Pathfinder Society Lore adds level to Int modifier; trained+ gets +2 circumstance instead. |
| rjQyiAqxvVzYUpqV | Favor of a Future Ally | MOD | -3 AC and -5 Strike attacks. |
| tWFcPYueuOdSgSgg | Forgive Foe | MOD, CLOCK | -2 status attacks/effect DCs, Will DC vs further Forgive Foe only; through end origin's next turn. |
| uZ2mAwpVz1bkw5GK | Chthonic Mucus | MOD, EVENT | -5 ft status Speed until linked persistent spirit damage ends; instance-bound expiry, not generic fixed timer. |
| xmyDVehI5PmteRUX | Meditate Among the Stones (Critical Success) | MOD, EVENT | +2 circumstance next Intelligence-based skill check. |
| yJWWTfZkAF4raa4R | Keen insight | MOD, CLOCK | +1 item Perception to Sense Motive8h. |
| yZGqaYXpuZ3NfbNB | Invoke the Witchbole's Spirit | MOD | PCs +4 circumstance saves vs Witchbole Collapse; Treerazer -4 circumstance same effects; actor-origin predicate. |
| ywrtR63bJqpN0FsK | Righteous Call | PATCH | Child effect adds holy trait to Strikes, not new attack. |
| zcGenQGOjZgFuqzs | Tarnbreaker Champions | MOD, EXP | +1 circumstance Diplomacy Request in adventures primarily Lands of Linnorm Kings. |

## Reuse and remaining mechanical work

- Campaign provenance and activation gating are mandatory for this pack. Separate campaign-specific readiness from general-purpose combat readiness.
- Persona Trait is an explicit example of source-confirmed narrative prose: retain trait choice and encounter hook, exclude personality descriptions from automation obligations.
- Five Resonant Reflections share one activation grant and one daily frequency pattern, with variant-specific benefits. Do not create five separate copies of the casting engine.
- Mentor effects modify an existing bonus; avoid adding full duplicate bonuses. Treerazer effects alter named baseline statistics or regeneration and need actor-specific binding.
- Many effect records duplicate a granting action's description: one activation, one source-owned effect instance, no duplicated execution.
- Environmental timers, one-use modifiers, persistent-damage-linked removal, and campaign condition state require shared lifecycle/predicate mechanisms.
- Unspecified Pompous Rage damage, Spore Feedback regeneration semantics, and Worldly Mentor increase wording are retained as focused review gaps, not guessed.
- No parser/runtime edits, no claimed closure of the global unresolved census.
