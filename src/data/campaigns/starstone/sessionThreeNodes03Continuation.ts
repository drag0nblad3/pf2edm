import type { SessionNode } from '../../../types/pf2e';
import grandLodgeHero from '../../../assets/images/grand_lodge_hero_1796053625333.webp';

export const nodes: Record<string, SessionNode> = {
    'node-s3-canal-ledger-hijack': {
      id: 'node-s3-canal-ledger-hijack',
      type: 'exploration',
      title: 'Alternate Route: The Midnight Canal-Sluice Trap',
      location: 'The Puddles · Transfer House Four Back-Canal Lock',
      backdropUrl: grandLodgeHero,
      narration:
        'Following the hidden sluice timings won from **Lira Korr** (or Factor Korvyn’s contraband berth tag), your squad skirts the barred warehouse floor altogether and drops silently onto the moss-slick granite lip of the back-canal lock! Below, Overseer Vexen’s flat-bottomed smuggling barge glides out from beneath Transfer House Four with two iron-bound crates of Alkenstar ledgers and Oszkar Venn’s bronze-ringed debt books. Spring the sluice wheel to trap the barge, seize Venn’s courier manifest, and burst up the back hoist straight into Vexen’s inner vault!',
      allowExplorationActivityPick: true,
      restAvailability: 'short_only',
      maxShortRests: 1,
      restReason: 'Once the sluice iron drops, Vexen has only minutes before he hears the canal bells — at most one 10-minute rest.',
      minHotspotsRequired: 1,
      minHotspotsHint: 'Drop the canal sluice gate or inspect the trapped ledger barge before climbing the hoist to Vexen’s vault.',
      derivedFlags: [
        { requiresAll: ['s3_canal_barge_manifest', 's2_lira_bond_voided'], setsFlag: 's3_lira_freed_ally' },
        { requiresAll: ['s3_canal_barge_manifest'], setsFlag: 's3_venn_network_broken' },
      ],
      hotspots: [
        {
          id: 'hs-s3-drop-sluice',
          label: 'Throw the Counterweight Lever to Trap Vexen’s Barge',
          description:
            'Wait for your canal contact’s lantern signal from the opposite bridge and drop the rusted portcullis across the canal lock.',
          skill: 'athletics',
          dc: 18,
          setFlagOnSuccess: 's3_warehouse_bypassed',
          outcomes: {
            criticalSuccess:
              'With a thunderous clang, the sluice gate slams down squarely across the barge’s bow! The Aspis boatmen dive straight into the muddy canal rather than face four confirmed Pathfinders, leaving the hoist shaft straight into Vexen’s vault wide open!',
            success:
              'The iron sluice jams the smuggling barge neatly against the stone quay while your contact flashes two green lantern-blinks from the bridge—clearing your path straight up the vault hoist!',
            failure:
              'The rusted pinion shrieks as it catches halfway, forcing you to haul hard on the chain—noisy, yet still enough to cut off the barge and seize the hoist before warehouse guards can react!',
          },
        },
        {
          id: 'hs-s3-barge-venn-book',
          label: 'Seize Oszkar Venn’s Sealed Alkenstar Broker Correspondence',
          description:
            'Rifle the waterproof oilskin dispatch pouch lashed to the barge’s tiller before ascending the vault hoist.',
          skill: 'thievery',
          dc: 18,
          isSecret: true,
          setFlagOnSuccess: 's3_mole_cipher_ledger',
          outcomes: {
            criticalSuccess:
              'Inside the oilskin pouch you pull two explosive proofs: a signed bill proving Oszkar Venn is moving stolen Scrolls-School folios to **Quantium’s Brass Auction in Alkenstar**, and a blue-iron counter-signed Skyreach dispatch proving **Clerk-Scrivener Veren Maelis** is feeding Lodge patrol timings to Escadar!',
            success:
              'You pocket Venn’s Alkenstar auction invoice and a blue-iron dispatch stub signed by Skyreach clerk **Veren Maelis**—hard proof linking the Grand Lodge mole straight to Escadar!',
            failure:
              'Canal spray has blurred half the wax-seals, though Venn’s Alkenstar shipping crest is unmistakable.',
          },
        },
      ],
      nextNodeId: 'node-s3-vault-climax',
      nextLabel: 'Haul Up the Back Hoist Directly Into Vexen’s Vault!',
    },

    'node-s3-downtime': {
      id: 'node-s3-downtime',
      type: 'downtime',
      title: 'Grand Lodge Evening: Decoding the Pyrite Trail',
      location: 'Absalom · Grand Lodge of the Pathfinder Society',
      backdropUrl: grandLodgeHero,
      narration:
        'With Transfer House Four shuttered and the Alkenstar Ledger drying beside Skyreach’s hearths, your squad has a quiet evening to share a cup of spiced cider and reflect with the allies who helped crack Absalom’s Aspis ring.',
      nextNodeId: 'node-s3-debrief',
      nextLabel: 'Conclude Session 3 Debrief',
      vignettes: [
        {
          id: 'vig-s3-valsin',
          title: 'Iron & Ink in the War Room',
          npcId: 'npc-ambrus-valsin',
          npcName: 'Venture-Captain Ambrus Valsin',
          npcRole: 'Chamberlain of the Grand Lodge',
          location: 'Skyreach War Room',
          setup:
            'Ambrus Valsin pours two fingers of Chelish brandy beside the scorched Alkenstar Ledger, eyeing the bronze Aspis seals stacked in his evidence tray.',
          prompt:
            '“Three operations in Absalom, and you’ve dismantled an Aspis transfer house without losing a single agent. This conspiracy reaches all the way to Diobel and Alkenstar. Tell me plainly—are you ready to step out beyond Absalom’s walls?”',
          responses: [
            {
              id: 'dt-s3-valsin-ready',
              label: '“Point us at the road or the harbor, Captain—we finish what we start.”',
              tone: 'Resolute',
              reply:
                'Valsin raises his glass in quiet salute. “Good. Clear out Dalen’s Cairnlands survey problem first, then I’m signing your travel writs for Diobel.”',
              choice: {
                id: 's3_dt_valsin',
                value: 'ready_for_world',
                scope: 'character',
                summary: '{pc} pledged to follow the Starstone conspiracy beyond Absalom wherever it leads.',
                traits: ['resolute', 'bold'],
              },
            },
            {
              id: 'dt-s3-valsin-cautious',
              label: '“We’ll go—once every local stake in the Cairnlands is pulled up by the root.”',
              tone: 'Measured',
              reply:
                '“Spoken like a veteran,” Valsin nods. “Scout Dalen Korr already sent word from the Northern Watch-Road—he’ll need steady hands.”',
              choice: {
                id: 's3_dt_valsin',
                value: 'secure_home_first',
                scope: 'character',
                summary: '{pc} insisted on uprooting the Cairnlands brass stakes before departing Absalom.',
                traits: ['measured', 'protective'],
              },
            },
          ],
        },
        {
          id: 'vig-s3-dalen',
          title: 'Boots Muddy from the North Road',
          npcId: 'npc-dalen',
          npcName: 'Scout Dalen Korr',
          npcRole: 'Horizon Hunters Pathfinder',
          location: 'Grand Lodge Stables',
          setup:
            'Dalen Korr wipes road-grit off a notched shortbow, a grim expression crossing his face as he reads your copy of the Cairnlands freight bill.',
          prompt:
            '“Six brass survey stakes hauled past the Bonekeep turnoff… that explains why clockwork hounds tore up a pilgrim wagon at dusk yesterday. You’re coming up the Northern Watch-Road with me next, right?”',
          responses: [
            {
              id: 'dt-s3-dalen-in',
              label: '“Check our Adventurer’s Kits, Dalen—we ride north after three days’ preparations.”',
              tone: 'Loyal',
              reply:
                'Dalen’s tense shoulders drop into a grateful grin. “Knew I could count on you. Those hounds won’t know what hit ’em.”',
              choice: {
                id: 's3_dt_dalen',
                value: 'ride_north',
                scope: 'character',
                summary: '{pc} immediately promised Scout Dalen Korr to investigate the Northern Watch-Road.',
                traits: ['loyal'],
              },
            },
            {
              id: 'dt-s3-dalen-gear',
              label: '“Give us time at the Rune Forge to etch Vexen’s Striking rune first—then we hunt.”',
              tone: 'Practical',
              reply:
                'Dalen whistles low. “A fresh Striking rune against iron hounds? Now you’re talking my language!”',
              choice: {
                id: 's3_dt_dalen',
                value: 'forge_then_hunt',
                scope: 'character',
                summary: '{pc} planned to visit the Grand Lodge Rune Forge before heading into the Cairnlands.',
                traits: ['practical'],
              },
            },
          ],
        },
        {
          id: 'vig-s3-tessa',
          title: 'Pyrite Dust & First Age Stars',
          npcId: 'npc-tessa-vane',
          npcName: 'Archivist Tessa Vane',
          npcRole: 'Grand Archive Scholar',
          location: 'Scrolls Wing Reading Alcove',
          setup:
            'Tessa carefully presses charred pages of the Alkenstar Ledger between linen blotters, a silver magnifying glass gleaming in her hand.',
          prompt:
            '“Every single crate paid for in Alkenstar pyrite went either to a Cairnlands survey team or onto the ‘Gilded Barnacle’ in Diobel. Who has the coin—and the patience—to coordinate both?”',
          responses: [
            {
              id: 'dt-s3-tessa-cabal',
              label: '“Someone bigger than the Aspis Consortium. The split astrolabe is their real crest.”',
              tone: 'Perceptive',
              reply:
                'Tessa nods slowly, underlining the cracked astrolabe emblem in red ink. “Agreed. The Aspis are only hired shovels—we’re looking at a hidden cabal.”',
              choice: {
                id: 's3_dt_tessa',
                value: 'identified_cabal',
                scope: 'character',
                summary: '{pc} concluded the Aspis Consortium is merely hired muscle for a deeper split-astrolabe cabal.',
                traits: ['perceptive'],
              },
            },
            {
              id: 'dt-s3-tessa-protect',
              label: '“Keep those pages locked deep in Skyreach—and watch your own back, Tessa.”',
              tone: 'Protective',
              reply:
                'Tessa smiles warmly. “Master Sorrina already warded my study door. You just come back from the Cairnlands in one piece.”',
              choice: {
                id: 's3_dt_tessa',
                value: 'protect_tessa',
                scope: 'character',
                summary: '{pc} urged Archivist Tessa Vane to stay guarded as the cabal grows desperate.',
                traits: ['protective'],
              },
            },
          ],
        },
        {
          id: 'vig-s3-calisro',
          title: 'Tide Charts for Diobel',
          npcId: 'npc-calisro',
          npcName: 'Venture-Captain Calisro Benarry',
          npcRole: 'Horizon Hunters Faction Leader',
          location: 'Grand Lodge Harbor Gate',
          setup:
            'Calisro Benarry studies the name "Gilded Barnacle" scribbled on your harbor dispatch, tapping a thumb against her brass compass.',
          prompt:
            '“I know that salvage brig—ugly black hull, slick oyster-baron papers out of Diobel! Finish your Cairnlands sweep with Dalen, and I’ll have fast passage waiting to run her down!”',
          responses: [
            {
              id: 'dt-s3-calisro-deal',
              label: '“Keep the sails rigged, Captain—Act II starts the day we get back from the Watch-Road.”',
              tone: 'Eager',
              reply:
                'Calisro grins wide. “Fair winds till then, Pathfinders!”',
              choice: {
                id: 's3_dt_calisro',
                value: 'diobel_bound',
                scope: 'character',
                summary: '{pc} arranged with Calisro Benarry to sail for Diobel right after the Cairnlands sweep.',
                traits: ['adventurous'],
              },
            },
          ],
        },
      ],
    },

    'node-s3-debrief': {
      id: 'node-s3-debrief',
      type: 'debrief',
      title: 'Chronicle Complete: The Alkenstar Ledger',
      location: 'Grand Lodge of Absalom · Skyreach War Room',
      baseSummary:
        'Transfer House Four lies shuttered, Split-Astrolabe Overseer Vexen’s Absalom ring is broken, and the charred Alkenstar Ledger rests securely in the Grand Archive. Its columns expose two urgent fronts: corrupted brass survey stakes newly planted along the Northern Cairnlands Watch-Road, and the coastal salvage brig "Gilded Barnacle" hauling an Azlanti tuning prism out of Diobel.',
      xpAward: 1000,
      goldAwardPerPc: 16,
      reputationAward: 4,
      factionAffected: 'Grand Archive',
      nextArcTeaser:
        'With 1,000 XP earned, advance your squad to Level 4 and visit the Grand Lodge Rune Forge to etch your new Striking Rune—then ride north with Scout Dalen Korr in Session 4: Wolves of the Cairnlands!',
    },
};
