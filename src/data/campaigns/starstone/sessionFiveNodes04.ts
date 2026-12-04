import type { SessionNode } from '../../../types/pf2e';
import {
  FULLBODY_TOKEN_ASSETS,
  FUTURE_SESSION_BATTLEMAPS,
  NPC_GENERATED_PORTRAITS,
} from '../../tokenAssets';

const diobelDocksMap = FUTURE_SESSION_BATTLEMAPS.diobelDocksMap;

export const nodes: Record<string, SessionNode> = {
    'node-s5-downtime': {
      id: 'node-s5-downtime',
      type: 'downtime',
      title: 'Diobel Wharf-Leave: Lanterns on the Western Coast',
      location: 'Diobel · Kortos Lodge Boathouse & Pearl-House Row',
      backdropUrl: diobelDocksMap,
      narration:
        'Seven days of coastal leave stretch ahead while Diobel’s admiralty court processes the captured Gilded Barnacle and your squad prepares for Level 6 upgrades. Spend an evening with your waterfront allies before setting sail for the reefs of Otari.',
      nextNodeId: 'node-s5-debrief',
      nextLabel: 'Conclude Session 5 & Advance to Level 6',
      vignettes: [
        {
          id: 'vig-s5-calisro',
          title: 'Charts & Rum on the Wave-Chaser',
          npcId: 'npc-calisro',
          npcName: 'Venture-Captain Calisro Benarry',
          npcRole: 'Horizon Hunters Faction Leader',
          location: 'Diobel Harbor · Pier Two',
          setup:
            'Calisro Benarry leans against the Wave-Chaser’s taffrail, tossing crusts to wheeling gulls with a weathered hydrographic tube tucked under her arm.',
          prompt:
            '“You took an Aspis salvage brig without sinking a single Diobel pier! Before we dive Aroden’s Arch, though, Hydrographer Corin Vance’s distress buoy from Otari’s Fogfen Reef is still nagging at me. Ready for a coastal salvage run?”',
          responses: [
            {
              id: 'dt-s5-calisro-rescue',
              label: '“No Pathfinder gets left on a reef—we’ll pull Corin Vance and his charts out first.”',
              tone: 'Loyal',
              setsFlag: 's5_committed_otari_rescue',
              reply:
                'Calisro slaps the rail approvingly. “That’s the crew I sailed west for! We weigh anchor for Otari’s Fogfen coast as soon as leave wraps.”',
              choice: {
                id: 's5_dt_calisro',
                value: 'prioritize_otari_rescue',
                scope: 'character',
                summary: '{pc} pledged to Venture-Captain Calisro Benarry to rescue Hydrographer Corin Vance off Otari’s reefs before diving Aroden’s Arch.',
                traits: ['loyal'],
              },
            },
            {
              id: 'dt-s5-calisro-charts',
              label: '“We need Corin’s soundings anyway—diving Aroden’s Arch blind would be suicide.”',
              tone: 'Tactical',
              setsFlag: 's5_committed_otari_rescue',
              reply:
                '“Aye—those hydrographic soundings are worth their weight in platinum. Sharp thinking, Pathfinder.”',
              choice: {
                id: 's5_dt_calisro',
                value: 'tactical_soundings',
                scope: 'character',
                summary: '{pc} advised securing Corin Vance’s Inner Sea soundings off Otari before attempting the Aroden’s Arch dive.',
                traits: ['tactical'],
              },
            },
          ],
        },
        {
          id: 'vig-s5-varn',
          title: 'Black Pearls & Open Berths',
          npcId: 'npc-oyster-baron',
          npcName: 'Oyster-Baroness Lady Marissa Varn',
          npcRole: 'Ruling Factor of Diobel’s West Wharves',
          location: 'Varn Pearl-House Veranda',
          setup:
            'Lady Marissa Varn pours chilled Andoran white wine overlooking the bustling oyster wharves, where her divers are finally hauling full baskets again.',
          prompt:
            '“My divers pulled three dozen flawless black pearls out of the west beds this morning—first quiet harvest since that Aspis brig dropped anchor. Name how you want Diobel to remember the Pathfinder Society.”',
          responses: [
            {
              id: 'dt-s5-varn-berth',
              label: '“Keep a free Society berth open on your west pier whenever our ships sail the Kortos coast.”',
              tone: 'Diplomatic',
              setsFlag: 's5_diobel_safe_berth',
              reply:
                'Marissa clinks her glass against yours. “Done—berth four is yours, toll-free, with fresh water and caulking pitch on my ledger.”',
              choice: {
                id: 's5_dt_varn',
                value: 'diobel_free_berth',
                scope: 'character',
                summary: '{pc} secured a permanent toll-free Pathfinder berth on Lady Marissa Varn’s west wharf in Diobel.',
                traits: ['diplomatic'],
              },
            },
            {
              id: 'dt-s5-varn-divers',
              label: '“Pay the pearl-divers hazard bonuses for warning us about the cove—they earned it.”',
              tone: 'Generous',
              setsFlag: 's5_divers_guild_ally',
              reply:
                'Lady Varn raises a brow, then smiles warmly. “Double shares for the dive-crews this tide. You Pathfinders know how to buy real loyalty.”',
              choice: {
                id: 's5_dt_varn',
                value: 'diver_hazard_bonus',
                scope: 'character',
                summary: '{pc} negotiated double harvest shares for Diobel’s pearl-divers with Lady Marissa Varn.',
                traits: ['generous'],
              },
            },
          ],
        },
        {
          id: 'vig-s5-cantina',
          title: 'One More Chorus at the Barnacle & Bell',
          npcId: 'npc-calisro',
          npcName: 'Kortos Harbor Deckhands',
          npcRole: 'Wave-Chaser & Diobel Wharf Sailors',
          location: 'The Barnacle & Bell Cantina',
          setup:
            'Lanterns swing low over a packed taproom as sailors toast the capture of the Gilded Barnacle and swap ghost-stories about the reefs of Otari.',
          prompt:
            'A grizzled net-mender bangs his pewter mug on the oak bar: “Give us a tale, Pathfinders! What’s waiting for us out in the Fogfen Reefs?”',
          responses: [
            {
              id: 'dt-s5-cantina-song',
              label: 'Lead a thunderous verse about besting kelpies, brine sharks, and Aspis corsairs!',
              tone: 'Spirited',
              reply:
                'The entire cantina roars the refrain—and three volunteer deckhands sign onto Calisro’s roster on the spot!',
              choice: {
                id: 's5_dt_cantina',
                value: 'wharf_legend',
                scope: 'character',
                summary: '{pc} turned the capture of the Gilded Barnacle into a Diobel wharf-shanty, inspiring volunteer sailors.',
                traits: ['spirited'],
              },
            },
            {
              id: 'dt-s5-cantina-warn',
              label: 'Quietly ask the oldest fishermen about the sea-devils and apex predators hunting Otari’s sea caves.',
              tone: 'Cautious',
              setsFlag: 's5_otari_reef_rumors',
              reply:
                'The net-mender lowers his voice: “Watch the Fogfen drift-lights—they ain’t lanterns—and stay off the cave floor when the brine krooth rides the high tide!”',
              choice: {
                id: 's5_dt_cantina',
                value: 'reef_predator_lore',
                scope: 'character',
                summary: '{pc} gathered veteran fishermen’s warnings about Fogfen drift-lights and the reef krooth off Otari.',
                traits: ['perceptive'],
              },
            },
          ],
        },
      ],
    },

    // 12. DEBRIEF & LEVEL 6 MILESTONE
    'node-s5-debrief': {
      id: 'node-s5-debrief',
      type: 'debrief',
      title: 'Session 5 Complete: Shadows Over Diobel',
      location: 'Diobel Waterfront · Kortos Boathouse',
      baseSummary:
        'The Aspis salvage brig "Gilded Barnacle" rides under Pathfinder colors, Captain Merek Varnish is in irons, and the cracked Azlanti tuning prism has been secured before it could leave the Isle of Kortos. Diobel’s oyster wharves stand safe—and the prism’s harmonic pulse points straight toward the sunken Arch of Aroden, while a rescued distress buoy calls urgently from Otari’s Fogfen Reef.',
      xpAward: 1000,
      goldAwardPerPc: 60,
      reputationAward: 4,
      factionAffected: 'Horizon Hunters',
      nextArcTeaser:
        'With 1,000 XP earned, advance your squad to Level 6 during your 7 days of coastal leave—then weigh anchor south for Session 6: The Cartographer’s Reef to rescue Hydrographer Corin Vance and claim his Inner Sea soundings!',
    },
};
