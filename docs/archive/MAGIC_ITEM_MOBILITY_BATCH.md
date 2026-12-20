# Low-level magic-item mobility and grip batch

Pinned source: 7d3884d3ef447afbb4434ec4d0802cceaa615ac7. Replacement for PR #792 based on current main 8211546591ddb1af392ce332e4331d8616b397b0.

- Potion of Leaping (5, equipment:rzEQvcWfhR3T4FNd): one-action owned consumable grants the published 30-foot Jump spell distance on ordinary horizontal Leap for one minute. Reuses native stock/debit, elapsed conditions and existing movement/landing checks. Partial: vertical leaps, jumps over intervening creatures/water/elevation, falling after the next action, and all long-jump interactions are not fully modeled. No change to general Speed or training.
- Sure-Step Potion (4): main already has scoped Balance and Step into ordinary difficult terrain; retains that implementation and its regression. Uneven-ground off-guard immunity remains partial.
- Sixfingers Elixir (Lesser 5, Moderate 11, Greater 17) and Moderate Potion of Fire Resistance (10): the four proposed IDs are OGL archive records, excluded by the existing ORC-only equipment generator. Do not bind or count them as playable. Rejection coverage protects that gate. Sixfingers' archived mechanics are Climb Speed 20 and +2 item bonus to Reflex DC against Disarm, not a generic Climb check bonus, for 10 minutes / 1 hour / 8 hours. Moderate fire resistance is 10 for one hour; the admitted generic ORC Potion of Resistance still needs stored damage-type selection.
- Reviewed one-action Interact stock syntax retained; exact source and supported effect remain required.
- Session-one Potency Crystal description corrected to match source; affix/trigger/consumption mechanics are not implemented by this PR. Ghost Oil and Western Star's Deception require proper ownership and activation; staff and wand charges remain separate.

Verification: added native stock, action debit, elapsed expiry, range/obstacle and excluded-source checks to the existing suite. CI and updated campaign census pending; no full automation gain claimed.
