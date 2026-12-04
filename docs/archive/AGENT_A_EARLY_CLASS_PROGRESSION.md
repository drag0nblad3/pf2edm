# Agent A — early class save and Perception progression

Scoped M2 correction for issue #127, based on main 3a3135c7f585129ffc8827b77b098f733070d7ff. The pinned archive's class records contain literal progression references; the independently reviewed feature descriptions establish expert rank. The following are the exact reviewed class/edge/feature identities (class and feature IDs are prefixed classes: and class-features: in the archive).

| Class | Class ID | Edge | Level | Feature ID | Rank |
| --- | --- | --- | --- | --- | --- |
| Cleric | EizrWvUPMS67Pahd | BhM5T | 5 | JCqACxgrm5ixX0Jy | Perception |
| Bard | 3gweRQ5gn7szIWAv | UKinY | 3 | TUOeATt52P43r5W0 | Reflex |
| Druid | 7s57JDCaiYYCAdFx | ZdbqS | 3 | F57Na5VxfBp56kke | Fortitude |
| Druid | 7s57JDCaiYYCAdFx | XOa0H | 3 | JCqACxgrm5ixX0Jy | Perception |
| Sorcerer | 15Yc1r6s9CEhSTMe | tr1s2 | 5 | 70jqXP2eS4tRZ0Ok | Fortitude |
| Summoner | YtOm245r8GFSFYeD | 4mev6 | 3 | QiMlJ33kNEoyh1M0 | Perception |
| Magus | HQBA9Yx2s8ycvz3C | yKZAU | 5 | TUOeATt52P43r5W0 | Reflex |
| Swashbuckler | uJ5aCzlw34GGdWjp | t8VSZ | 3 | F57Na5VxfBp56kke | Fortitude |
| Thaumaturge | Y5GsHqzCzJlKka6x | o1UCf | 3 | TUOeATt52P43r5W0 | Reflex |
| Witch | bYDXk9HUMKOuym9h | vkt9a | 5 | 70jqXP2eS4tRZ0Ok | Fortitude |
| Kineticist | RggQN3bX5SEcsffR | lS1AZ | 3 | NhcF2CbXA8R1UCg4 | Will |

Shared Vigilance explicitly increases both summoner and eidolon Perception proficiency; the summoner's own rank is not contingent on a currently attached or manifested combat companion in the archived clause. The companion's own progression is outside this patch. No conditional doctrine grants are introduced. Sorcerer/Witch above-minimum Reflex discrepancies remain review-needed rather than lowered without independent adjudication. Higher-level rank timing other than the moved first increase remains existing behavior, not a new certification. No automatic class feature grants, weapon categories, spell pools, or persisted imported totals are modified.

The native shared progression profile moves the existing first increment, retaining the existing number of increments, rather than adding a duplicate. Both the builder and imported-character downlevel parser consume this profile. Unsliced import values and explicit final-rank caps remain authoritative; no guessed reconstruction of unknown imported bonuses.

Verification: run bun tests/integration-early-class-progression.test.ts (55 builder and reslice boundaries, encounter transfer, JSON-serialized import blueprint, 11 each of cap and unsliced preservation checks). The dedicated workflow also executes Agent D's unchanged independent archive census and fails on any remaining below-minimum rank in its 90 controlled probes. The census is not a legal-build or all-class RAW certification. CI is pending; no local full build or test execution is claimed. Review combined CI and any current main changes before merge.
