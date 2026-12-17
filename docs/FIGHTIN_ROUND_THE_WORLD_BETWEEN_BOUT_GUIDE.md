# Fightin' 'Round the World — Outside-of-Bout Mechanics Guide

This document explains how every between-match system in *Fightin' 'Round the World* directly shapes tactical combat, squad progression, economy, rivalries, and the 10-stop season storyline — with exact numbers and worked examples from the live isolated runtime.

---

## 1. The Between-Match Engine: Downtime Slots

Between bouts at any regional stop, your squad operates on a tight **Downtime Slot** budget rather than unlimited free actions:

- **Base Capacity**: **3 Downtime Slots** on arrival at each stop (**4 Slots** if signed with **Wayfarers' Guild**).
- **Refill Rule**: Settling any live bout restores **+1 Downtime Slot** (up to your current cap).
- **Concluding a Stop**: Advancing to the next city refreshes your slots back to full cap and triggers stop-transition contract audits and arrival perks.

### Slot Cost Overview

| Activity | Slot Cost | Impact on Play |
| :--- | :--- | :--- |
| **Gilded Ledger Story Chapter** | **0 Slots** | Shapes League Integrity, Gilded Ledger clues, purse, hype, rival heat, and sponsor eligibility. |
| **Short Recovery** | **1 Slot** | Heals **65% missing HP** (**80%** with Coach Bramwell) + restores **+1 Focus Point**; repairs shields **+5 HP** (Bramwell and/or Ironmark Armories). |
| **Overnight Rest** | **2 Slots** (**1 Slot** w/ Korrin) | Full HP, full Focus Points, and full Shield HP across all 4 PCs. |
| **Focused Training Drill** | **1 Slot** | Applies a temporary PF2e stat buff (Temp HP, `+5 ft` Speed, `+2` Perception, or Focus/HP prep) to your squad for the **next bout only**, then reverts automatically on settlement. |
| **PF2e Skill Scouting Check** | **1 Slot** | Rolls `d20 + PC Skill + Bonuses` vs PF2e Level DC to lift Fog-of-War, unlock Counterplay, or risk a False Lead on Critical Failure. |
| **City Signature Activity** | **1 Slot** | Unique per-city PF2e skill check (potions, 25% shop vouchers, free full recovery, crystal replay intel, ledger clues, or side-purses). |
| **Regional Travel Interlude** | **1 Slot** | Builds Crowd Hype, Sponsor Goodwill, and rival intel leads; fulfills Wayfarers' Guild stop obligation. |
| **Post-Bout Press Conference** | **1 Slot** (**0 Slots** w/ Sola) | Unlocked after fighting >=1 bout at the stop; sets Grudge Matches, shop discounts, auto-scouting, Hero Points, or triggers sponsor breaches. |

**Why this matters:** After a rough opening bout, you cannot blindly do everything. Choosing between an **Overnight Rest** (2 slots) vs. a **Short Recovery + Focused Training Drill** (1 + 1 slots) vs. **Scouting + City Activity** creates meaningful between-bout strategy every single stop.

---

## 2. Sponsors: Active Perks, Binding Restrictions & Auto-Verified Clauses

You may hold up to **2 active sponsors** at once (subject to Crowd Hype minimums, Integrity floors, and mutual exclusivity between *People's Champion Fund* and *Gilded Exchange*).

Every sponsor gives **real ongoing perks**, imposes **enforceable obligations or bans**, and offers **2 bonus payout clauses** that stay **Locked** until the game verifies you actually fulfilled them at the active stop.

### All 6 Sponsors at a Glance

| Sponsor | Gate & Exclusivity | Active Mechanical Perk | Binding Restriction / Breach Risk |
| :--- | :--- | :--- | :--- |
| **Ironmark Armories** | Hype >= 0 | **15% off** weapon, armor, and shield runes · Short Recovery repairs shields **+5 HP**. | **No Tactical Withdrawals**: Withdrawing from a bout breaches the contract for that stop (**-1 Hype**, clauses suspended). |
| **Wayfarers' Guild** | Hype >= 0 | **+1 Max Downtime Slot** (**4 slots** per stop, +1 immediately on signing). | **Interlude Quota**: Must complete the stop's Travel Interlude before advancing or suffer **-1 Crowd Hype** on arrival. |
| **Golden Chalice Alchemicals** | Hype >= 0 | **20% off** all potions & elixirs · Delivers **1 free level-scaled Healing Potion** to your captain on stop arrival. | **No Bold Callout Press**: Using *Call Out a Rival* breaches the contract for that stop (clauses suspended). |
| **Grand Arcane Consortium** | Hype >= 1 · Integrity >= -2 | **+2 circumstance bonus** on all Scouting Checks. | **Scouting Quota & Integrity Floor**: Must run >=1 Scouting check before clauses unlock; dropping below **Integrity -2** terminates the contract (**-1 Hype**). |
| **People's Champion Fund** | Hype >= 0 · Integrity >= 0 · Exclusive vs Gilded Exchange | **+1 extra Crowd Hype** on clean nonlethal wins · Captain starts every stop with **>=2 Hero Points**. | **Clean-Ring Integrity Floor**: Dropping below **Integrity 0** (e.g., taking a syndicate bribe in a story chapter) **immediately terminates the contract** (**-1 Hype**). |
| **Gilded Exchange** | Hype >= 2 · Exclusive vs People's Champion | **+15% appearance purse bonus** on every settled bout · Highest clause payouts. | **No Humble Press & Win Quota**: *Credit the Craft* breaches the stop contract; concluding a stop with **0 wins revokes the contract**. |

### Auto-Verified Bonus Clauses (All 12)

Clauses can no longer be clicked for free gold. Each one checks live career state and draws strictly within the level's bounded PF2e optional reward pool:

- **Ironmark Armories**:
  - *Hold the Iron Line* (+8 gp): Win or draw a Territory or Siege bout at the current stop.
  - *Field-Proven Craftsmanship* (+6 gp): Complete a bout at the stop with all carried shields intact (`currentHp > 0`).
- **Wayfarers' Guild**:
  - *First Across the Chalk* (+7.5 gp): Score points in Capture-the-Flag, Relic Scramble, or Hazard Course at the stop.
  - *Safe Passage Guarantee* (+6.5 gp): Win an Escort or non-elimination objective bout at the stop.
- **Golden Chalice Alchemicals**:
  - *Gilded Goblet Showcase* (+7 gp): Complete a bout while carrying >=2 consumables across the squad.
  - *Tonic-Tested Recovery* (+8.5 gp): Finish a bout at the stop with all 4 PCs conscious (`currentHp >= 1`).
- **Grand Arcane Consortium** *(requires >=1 Scouting check first)*:
  - *Tactical Telemetry Bonus* (+9 gp): Unlock a rival's Counterplay via Scouting and beat them at the stop.
  - *Disciplined Spellwork* (+7 gp): Complete a clean sanctioned bout at the stop.
- **People's Champion Fund**:
  - *Smokeside Underdog Roar* (+9.5 gp): Score a win or gallant close match at the stop.
  - *Kurgess's Fair Ring* (+6.5 gp): Complete a bout while maintaining **League Integrity >= +1**.
- **Gilded Exchange**:
  - *Decisive Knockout Dividend* (+11 gp): Win at least **2 bouts** cleanly at the active stop.
  - *Box-Office Rivalry Main Event* (+9 gp): Fight a rival with **Rivalry Heat >= 5** (synergizes directly with *Call Out a Rival* press).

---

## 3. Post-Bout Press Conferences & Grudge Matches

Once you have settled at least **1 bout** at a regional stop, you can step up to the regional broadsheet's Post-Bout Press Conference (costs **1 Slot**, or **0 Slots** with Coach Sola). Your stance creates immediate mechanical effects and can clash with signed sponsors:

| Press Stance | Immediate Mechanical Effects | Sponsor Conflict |
| :--- | :--- | :--- |
| **Credit the Craft** (`humble-craft`) | **+1 League Integrity** · **10% Outfitter discount** for the rest of this stop. | **Breaches Gilded Exchange** for this stop. |
| **Call Out a Rival** (`bold-callout`) | Pick any rival squad: **+3 Rivalry Heat** immediately and marks a **Grudge Match**. Winning your next bout against that rival pays a **+2.5 gp × Squad Level** box-office bonus! | **Breaches Golden Chalice Alchemicals** for this stop. |
| **Play to the Crowd** (`crowd-showman`) | **+2 Crowd Hype** immediately (+3 with Coach Sola) · Grants **+1 Hero Point** (up to 3) to your squad captain for the next bout. | None. |
| **Break Down the Tape** (`tactical-analyst`) | **Auto-reveals 1 verified tactic** on this stop's featured rival · Grants **+2 circumstance bonus** to your next Scouting Check. | None. |

### Major Example — The Grudge Match Payout
At **Stop 3 (Katapesh, Lv 5)**, after winning your opening match, you choose **Call Out a Rival** targeting *The Long Hunt*. Their Rivalry Heat jumps `+3` (pushing them over Heat 5, which also unlocks Gilded Exchange's *Box-Office Rivalry Main Event* clause). When you subsequently beat *The Long Hunt* on the Katapesh card, the Grudge Match settles automatically for **+12.50 gp** (`2.5 gp × 5`) on top of your normal purse and Gilded Exchange's `+15%` appearance bonus. However, if you were signed with **Golden Chalice**, that same callout would trigger a stop breach and freeze both Golden Chalice clauses until Stop 4.

---

## 4. Switchable Corner Coaches

Your squad starts with **Coach Bramwell Holt** free. You can pay a one-time hiring retainer to recruit 3 additional specialist coaches and then **switch between any hired coaches for free** depending on what a stop demands:

| Coach | Hiring Cost | Passive Corner Bonus | Tradeoff |
| :--- | :--- | :--- | :--- |
| **Coach Bramwell "Iron-Lung" Holt** | **Free** (Starting) | Short Recovery heals **80% missing HP** (vs. 65%) and repairs shields **+5 HP**. | No scouting, press, or outfitter bonuses. |
| **Vex "Quick-Chalk" Talen** | **15 gp** | **+2 circumstance bonus** on all Scouting Checks · Reveals **1 extra tactic** on Scouting Success. | Standard recovery rate. |
| **Maestra Sola Vance** | **15 gp** | Press Conferences cost **0 Downtime Slots** · **10% Outfitter discount** · **+1 extra Hype** on Showman/Callout press. | Standard recovery rate. |
| **Ser Korrin Ashshield** | **20 gp** | **Overnight Rest costs only 1 Slot** (vs. 2) · Focused Training Drills grant **+2 extra Temp HP**. | No scouting or media perks. |

### Major Example — Strategic Coach Rotation
1. Arrive at **Stop 3 (Katapesh)** with **Vex** in your corner to scout *The Long Hunt* at `+2` (stacking with Grand Arcane for `+4` total) and uncover two tactics on a single Success.
2. Before shopping at the Katapesh Outfitter, switch to **Sola** for free: her **10% discount** stacks with Katapesh's **25% Bazaar Voucher** and *Credit the Craft*'s **10% press discount** (reaching the **45% max discount cap**), cutting a `65 gp` Striking Rune down to **35.75 gp**!
3. Before a grueling multi-bout gauntlet, switch to **Korrin** so an Overnight Rest takes only **1 Slot**, freeing your remaining slots for a **Focused Training Drill** with `+2` bonus Temp HP.

---

## 5. Temporary Focused Training Drills

Instead of permanent stat bloat, spending **1 Downtime Slot** on a **Focused Training Drill** applies real, temporary PF2e stats directly onto your 4 PCs' `CharacterSheet` fields (which `TacticalCombatBoard` reads live during combat) for the **next bout only**. The moment that bout settles (or if you advance stops), all temporary deltas cleanly revert to your squad's true baseline:

| Focused Training Drill | Ideal Formats / Matchups | Temporary Next-Bout Effect |
| :--- | :--- | :--- |
| **Shield & Brace Conditioning** | Elimination · Survival · vs. *Red Tide* / *Cataclysm* | All 4 PCs start the next bout with **`3 + Squad Level` Temp HP** (`+2` extra with Coach Korrin). |
| **Footwork & Lane Sprint Drills** | Capture the Flag · Relic Scramble · Hazard Course | All 4 PCs gain **`+5 ft` Speed** on the tactical map for the next bout (`+2` Temp HP if Korrin is active). |
| **Film-Room Initiative Study** | Territory · Relay Duels · vs. *Unseen Hand* / *Long Hunt* | All 4 PCs gain **`+2` Perception (Initiative)** for the next bout (`+2` Temp HP if Korrin is active). |
| **Focus & Kit Calibration** | Gauntlet · Monster Hunt · Back-to-back heats | Immediately restores **+1 Focus Point** & **35% missing HP** + grants **`+2` Temp HP** (`+4` with Korrin). |

**Anti-stacking & Cleanup Guarantee:** Running a second drill before fighting automatically reverts the first drill before applying the new one, and settling the bout resets `speedFt`, `perception`, and `tempHp` cleanly so temporary buffs never leak into permanent character stats.

---

## 6. PF2e Skill-Check Scouting & Fog-of-War Dossiers

Every rival squad starts behind **Fog-of-War**: you don't see their tactical scripts or Coach Counterplay until you either scout them or face them in the ring.

- **Check Mechanics**: Pick any of your 4 PCs and roll **Society, Perception, Stealth, or Deception** against the official **PF2e Table 10-5 Standard DC by Level** (`Lv 1 = DC 15`, `Lv 5 = DC 20`, `Lv 10 = DC 27`, `Lv 15 = DC 34`, `Lv 19 = DC 39`).
- **Stacking Circumstance Bonuses**:
  - **Grand Arcane Consortium** (`+2`)
  - **Coach Vex** (`+2`, plus reveals a bonus tactic on Success)
  - **Break Down the Tape** press conference (`+2` on next scouting check)
  - Up to **`+6`** combined bonus!
- **4 PF2e Degrees of Success**:
  - **Critical Success**: Unlocks **2+ verified tactics**, immediately unlocks the squad's **Corner Counterplay Plan**, and clears any active False Leads.
  - **Success**: Uncovers **1 verified tactic** (**2** with Coach Vex). Uncovering 2 total tactics unlocks Counterplay.
  - **Failure**: No intel gained; slot spent.
  - **Critical Failure**: Plants an **Unverified Paddock Rumor (False Lead)** on that rival's dossier until cleared by a live bout or a subsequent Critical Success.

---

## 7. Overarching Campaign Storyline: *The Gilded Ledger Conspiracy*

Each of the 10 stops features a **0-Slot Story Chapter** (Acts 1–4) anchored by Coach Bramwell Holt investigating **Cassian Verre**, the corrupt Grand Circuit treasurer rigging seeds and travel stipends from Alkenstar to Absalom.

Every chapter offers **3 distinct choices** that trade off **Evidence Clues (0–10)**, **League Integrity (-10 to +10)**, **Crowd Hype**, **Rival Heat**, and **Immediate Gold**:

- **Act 1 Example — Stop 1 (Alkenstar, *Stamped Iron & Loaded Scales*)**:
  - *Log the shaved token quietly*: `+2 Integrity`, `+1 Clue`.
  - *Warn Borin Ironmantle (Iron Wall)*: `+1 Integrity`, `+1 Clue`, `+1 Hype`, `+1 Heat` with *Iron Wall*.
  - *Sell the tip to a syndicate tout*: `-2 Integrity`, `+1 Hype`, `+5 gp` — **immediately terminates People's Champion Fund** if signed!
- **Act 2 Example — Stop 4 (Oppara, *Whispers in the Marble Box*)**:
  - Ally with *Dawn Company* (`+2 Integrity`, `+1 Clue`), bait *Arcane Assembly* for a cipher key (`+1 Clue`, neutral Integrity), or stay out of politics to court Taldan senators (`-1 Integrity`, `+2 Hype`, `+18 gp`).
- **Act 3–4 Payoff — Stops 9–10 (Nerosyan & Absalom)**:
  - Unite with rival champions *The Sovereigns* (`+3 Integrity`, `+2 Clues`), then decide at the Grand Irorium whether to bring Cassian Verre before the Abadaran Grand Council (`+200 gp`, `+3 Integrity`), dedicate your walkout to clean rivals (`+3 Hype`), or force a public syndicate restitution payout (`+400 gp`, `-1 Integrity`).

---

## 8. 10 Distinct City Paddock Hooks & Travel Interludes

Every regional stop offers **both** a unique **City Signature Activity** (1 Slot, PF2e skill check) and a **Regional Travel Interlude** (1 Slot, narrative choice) so no two cities feel interchangeable:

| Stop | City Signature Activity (1 Slot Skill Check) | Reward on Success |
| :--- | :--- | :--- |
| 1. **Alkenstar** | *Smokeside Gadget Bench* (Crafting/Society/Athletics) | Free level-scaled **Healing Potion** |
| 2. **Port Peril** | *Harbor Mast-Climb Exhibition* (Acrobatics/Athletics/Performance) | **Side-Purse Gold** (`2.5 gp × level`, doubled on Crit) |
| 3. **Katapesh** | *Grand Bazaar Seal Auction* (Diplomacy/Society/Deception) | **25% Stop Outfitter Discount Voucher** (`30%` on Crit) |
| 4. **Oppara** | *Oppara Senatorial Salon* (Diplomacy/Performance/Society) | **+1 Crowd Hype** (`+2` on Crit) & Sponsor Goodwill |
| 5. **Tusk Mountains** | *Cairn-Ring Endurance Sweat* (Athletics/Medicine/Survival) | **1-Slot Full Squad Recovery** (HP, Focus & Shields) |
| 6. **Quantium** | *Nexian Crystal Replay Lab* (Arcana/Occultism/Perception) | Auto-reveals **Verified Intel** on a featured rival |
| 7. **Nantambu** | *Magaambyan Canopy Apothecary* (Nature/Medicine/Crafting) | Free level-scaled **Healing Potion** |
| 8. **Goka** | *Jade Pavilion Stance Reading* (Perception/Deception/Stealth) | Auto-reveals **Verified Intel** on a featured rival |
| 9. **Nerosyan** | *Nerosyan Veteran Vault Audit* (Society/Intimidation/Religion) | **+1 Gilded Ledger Evidence Clue** & `+1 Integrity` |
| 10. **Absalom** | *Grand Irorium Champion's Tribunal* (Diplomacy/Society/Intimidation) | **Championship Stipend Gold** & Crowd Hype surge |

Meanwhile, **Regional Travel Interludes** feed your **Tour Chronicle**, **Sponsor Goodwill** counts, and **12 Hall of Fame Accolades** (which dynamically evolve your announcer intro as you advance).

---

## 9. Circuit Outfitter & Stacked Discounts

Purse copper earned from appearances, placement bonuses, verified sponsor clauses, Grudge Matches, and city hooks buys **real PF2e gear** that directly modifies your PCs' `CharacterSheet` for live combat:

- **Consumables** (added to `pc.consumables`, usable via `1◆ Interact` on the tactical board): *Minor/Lesser/Moderate/Greater Healing Potions* (`4 / 12 / 50 / 400 gp`), *Lesser Cheetah's Elixir* (`3 gp`, `+5 ft` Speed), *Lesser Energy Resistance Potion* (`45 gp`).
- **Permanent Equipment Runes** (etched directly onto `weapons[0]`, `ac`, or `shield`): *+1/+2 Weapon Potency*, *Striking / Greater Striking*, *+1 Armor Potency*, and *Minor Reinforcing Shield Rune* (`+3 Hardness`, `+24 Max HP`).
- **Discount Stacking (Capped at 45%)**:
  - City Stop Voucher (Katapesh: `25%–30%`)
  - Coach Sola Vance (`+10%` on everything)
  - *Credit the Craft* Press Stance (`+10%` on everything for the stop)
  - Ironmark Armories (`+15%` on weapon/armor/shield runes)
  - Golden Chalice Alchemicals (`+20%` on potions & elixirs)

---

## 10. Three Worked End-to-End Playthrough Scenarios

### Scenario A — The Clean-Ring Underdog Run (Alkenstar → Port Peril)
1. **Sponsors**: Sign **People's Champion Fund** (captain starts with >=2 Hero Points, +1 extra Hype on clean wins) + **Ironmark Armories** (15% off runes, shield repairs on short recovery).
2. **Story**: Log the shaved token in Chapter 1 (`+2 Integrity`, `+1 Clue`) — keeping Integrity well above People's Champion's `>= 0` floor and qualifying for *Kurgess's Fair Ring*.
3. **Bouts & Clauses**: Win *Hold the Line* (Territory) against *Iron Wall* with shields intact — unlocking **both** Ironmark clauses (`+14 gp`) and **both** People's Champion clauses (`+16 gp`), without ever risking a Tactical Withdrawal that would breach Ironmark.
4. **Press**: Choose **Credit the Craft** (`+1 Integrity`, `10%` Outfitter discount) and stack it with Ironmark's `15%` rune discount (`25%` off total) to etch a **+1 Weapon Potency Rune** onto Valeros for `26.25 gp` instead of `35 gp`.

### Scenario B — The High-Risk Box-Office Gambler (Katapesh)
1. **Sponsors**: Release People's Champion once Hype >= 2 and sign **Gilded Exchange** (`+15%` appearance fee, highest clauses) + **Wayfarers' Guild** (`4 Downtime Slots`).
2. **Coach**: Hire **Maestra Sola Vance** (`15 gp`) so Post-Bout Press costs **0 Slots** and Outfitter purchases get `10%` off.
3. **Loop**: Win Bout 1 -> Hold a **0-Slot** *Call Out a Rival* press conference targeting *The Long Hunt* (`+3 Heat` -> unlocks Gilded Exchange's *Box-Office Rivalry* clause + sets a `+12.50 gp` Grudge Match) -> Spend 1 Slot on **Film-Room Initiative Study** (`+2` Perception) -> Beat *The Long Hunt* in Bout 2 to cash in the appearance fee, `+15%` Gilded bonus, Grudge Match bonus, and *Decisive Knockout Dividend* (`+11 gp`).
4. **Obligation Check**: Spend 1 of your 4 slots on the **Katapesh Travel Interlude** before advancing so Wayfarers' Guild doesn't penalize your Crowd Hype.

### Scenario C — The Tactical Speed-Prep Objective Run (Port Peril / Quantium)
1. **Coach & Sponsor**: Pair **Grand Arcane Consortium** (`+2` Scouting) with **Coach Vex** (`+2` Scouting + extra tactic on Success).
2. **Scouting & Press**: Run **Break Down the Tape** after Bout 1 to auto-reveal 1 tactic and add `+2` to your next Scouting Check (`+6` total bonus!). Roll Scouting to unlock Counterplay cleanly, then claim Grand Arcane's *Tactical Telemetry Bonus* (`+9 gp`) after winning.
3. **Bout Prep**: Before a Capture-the-Flag or Relic Scramble match, run **Footwork & Lane Sprint Drills** (1 Slot) to give all 4 PCs **`+5 ft` Speed** on the tactical board (stacking with a `3 gp` *Lesser Cheetah's Elixir* if needed) — then watch the temporary Speed buff cleanly reset once the whistle blows.
