# Equipment content wave 02 — passive skill projections

Base main: 68a17ece2b936c97a78565cbe03dcc0e3b3038a6 (PR #81). Archive revision: 7d3884d3ef447afbb4434ec4d0802cceaa615ac7. Separate from wave 01 and class content work. No resolver, schema, UI or engine primitive changes.

The existing worn skill generator accepted only scalar selectors and no slug metadata. Source inspection found additional independently valid passive bonuses, encoded as arrays or exact reviewed identity slugs. Project each selector separately while retaining the exact original source ID and rule index. Explicit per-source shape guards reject archive changes; normal generator hash verification and offline --check are unchanged. The existing ownership, investment, slot, base provenance and encounter typed stack remain authoritative.

| Source | Level | Source ID | Skill | Item bonus |
| --- | ---: | --- | --- | ---: |
| Cultist Cowl | 3 | equipment:bqUAjBYBI3Avb1hf | religion | +1 |
| Secretmonger's Mask | 4 | equipment:Ysc1veyg9sluzVfe | deception | +1 |
| Shacklebreaker | 4 | equipment:DdxmBp8ULtLESATE | thievery | +1 |
| Cloak of Social Graces | 7 | equipment:RgftC5CQWI57S2RD | diplomacy | +1 |
| Cultist Cowl (Greater) | 9 | equipment:GWaTch1J0tPjoi8s | religion | +2 |
| Fire-Jump Ring | 10 | equipment:64mxKuxc9k98FkUi | athletics | +2 |
| Sash of Prowess | 10 | equipment:Rr7dAVnfpnnQPAWh | athletics, acrobatics | +2 |
| Shacklebreaker (Greater) | 10 | equipment:0BpLj6rmLsC8LMbd | thievery | +2 |
| Cloak of Social Graces (Greater) | 13 | equipment:7TnsMvO8tbvKjzzg | diplomacy | +2 |
| Dragon Pearl (Draconic Codex) | 16 | equipment:38O6OrDAFq8K6buR | intimidation | +2 |
| Cultist Cowl (Major) | 17 | equipment:uKB9FBAoAsj46UgA | religion | +3 |
| Sash of Prowess (Greater) | 17 | equipment:uj09q6x8wPAZcMs9 | athletics, acrobatics | +3 |
| Cloak of Social Graces (Major) | 19 | equipment:W4BRklZIp5c3Nv77 | diplomacy | +3 |

Coverage: 13 new source records, 13 archived occurrences, 15 selector projections; catalog grows from 164 to 177 sources and 179 projections. All 13 are partial: activations, rituals, degrees or resource effects remain manual, even when the catalog's unhandled rule-element count is zero (prose mechanics are not counted by that field). Existing bonuses are independent of the remaining activation effects. Two selector projections from one source rule are not two distinct rule occurrences.

## Deferred
- Aeon Stone (Western Star / Eastern Star): resonant activation, not ordinary worn ownership.
- Crown of the Kobold King: additional critical-only field semantics and intelligent item restrictions.
- Gaze of the Mantis: archive's broad Perception selector contradicts visual-only prose; avoid general bonus.
- Necklace of Allure, Artificer Spectacles, Mercurial Mantle, Troubadour's Cap, Mask of Allure and Purloining Cloak: ability-boost/choice provenance and other effects; do not activate in this wave.
- Conditional skill items: #80 adds typed stat provenance but not action/sensory item catalog bindings. Do not add competing engine implementation.
- Spell effects: #81 adds scoped option projection but not a live generic spell effect caster-to-target ownership/expiry binding. Do not treat saved options as generic spell activation.

Regression suite covers both selectors, typed potency competition, source removal, unknown legacy bases, slot conflicts and blocked candidate exclusion. Existing generator --check validates archive hashes and reproducibility. CI required before merging. 
