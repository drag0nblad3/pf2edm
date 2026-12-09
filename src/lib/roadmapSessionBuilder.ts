import {
  CampaignChapterSlot,
  CampaignState,
  CombatEncounterData,
  ForeshadowingSeed,
  SessionModule,
  SessionNode,
} from '../types/pf2e';
import { campaignRoadmap, supportsGeneratedSessions } from '../data/campaigns/definitions';
import { resolveBattlemapAsset } from '../data/tokenAssets';
import { prepareSessionAndPartyTokens } from './sessionPrep';
import { levelDc, buildScaledEnemy, buildFlipMatTerrain } from './campaigns/generatedEncounter';
import { selectChapterTheme, buildChapterRuneOrTreasure } from '../data/campaigns/starstone/generationTheme';
import { polishStarstoneFinale } from '../data/campaigns/starstone/finalePolish';
import { draftFinaleScenes } from '../data/campaigns/starstone/finaleScenes';

export interface NextSessionTargetInfo {
  sessionNumber: number;
  title: string;
  levelRange: { min: number; max: number };
  region: string;
  ventureCaptain: string;
  premise: string;
  existingSession?: SessionModule;
  roadmapChapter?: CampaignChapterSlot;
}

/** Find the next chapter after the supplied or highest completed session. */
export function findNextRoadmapSessionInfo(
  campaign: CampaignState,
  afterSessionNumber?: number
): NextSessionTargetInfo | null {
  const baseline =
    typeof afterSessionNumber === 'number'
      ? afterSessionNumber
      : campaign.completedSessions.length > 0
      ? Math.max(...campaign.completedSessions.map((c) => c.sessionNumber))
      : campaign.sessions.some(s => s.sessionNumber === 0) ? -1 : 0;
  const targetNum = baseline + 1;

  const existing = campaign.sessions.find((s) => s.sessionNumber === targetNum);
  const roadmap = campaignRoadmap(campaign);
  let chapter: CampaignChapterSlot | undefined;
  for (const act of roadmap) {
    const found = act.chapters.find((ch) => ch.sessionNumber === targetNum);
    if (found) {
      chapter = found;
      break;
    }
  }

  if (existing) {
    return {
      sessionNumber: existing.sessionNumber,
      title: existing.title,
      levelRange: existing.levelRange,
      region: existing.golarionRegion,
      ventureCaptain: existing.ventureCaptain,
      premise: existing.summary,
      existingSession: existing,
      roadmapChapter: chapter,
    };
  }

  if (chapter && supportsGeneratedSessions(campaign)) {
    return {
      sessionNumber: chapter.sessionNumber,
      title: chapter.title,
      levelRange: chapter.levelRange,
      region: chapter.region,
      ventureCaptain: chapter.ventureCaptain,
      premise: chapter.premise,
      roadmapChapter: chapter,
    };
  }

  return null;
}

export function findRoadmapChapterByNumber(
  campaign: CampaignState,
  sessionNumber: number
): CampaignChapterSlot | undefined {
  const roadmap = campaignRoadmap(campaign);
  for (const act of roadmap) {
    const found = act.chapters.find((ch) => ch.sessionNumber === sessionNumber);
    if (found) return found;
  }
  return undefined;
}


/** Build a chapter using the shared roadmap template and authored finale refinements. */
export function buildRoadmapSessionModule(
  chapter: CampaignChapterSlot,
  campaign: CampaignState
): SessionModule {
  if (!supportsGeneratedSessions(campaign)) throw new Error('This campaign requires authored or imported sessions.');
  const num = chapter.sessionNumber;
  const lvl = chapter.levelRange.min;
  const dc = levelDc(lvl);
  const theme = selectChapterTheme(chapter);
  const mapUrl = resolveBattlemapAsset(theme.mapHint, num) ?? resolveBattlemapAsset('puddles_transfer');
  const skirmishMapUrl = theme.skirmishMapHint
    ? resolveBattlemapAsset(theme.skirmishMapHint, num) ?? mapUrl
    : mapUrl;
  const climaxMapUrl = theme.climaxMapHint
    ? resolveBattlemapAsset(theme.climaxMapHint, num) ?? mapUrl
    : mapUrl;
  const nextChapter = findRoadmapChapterByNumber(campaign, num + 1);
  const roadmap = campaignRoadmap(campaign);
  const parentAct = roadmap.find((act) =>
    act.chapters.some((ch) => ch.sessionNumber === num)
  );
  const isActFinale = Boolean(
    parentAct &&
      parentAct.chapters[parentAct.chapters.length - 1]?.sessionNumber === num
  );
  const recentChronicle = campaign.completedSessions[campaign.completedSessions.length - 1];
  const continuitySummary = recentChronicle
    ? `Following Session ${recentChronicle.sessionNumber} (${recentChronicle.title}), ${chapter.ventureCaptain} dispatches the squad to ${chapter.region}.`
    : `${chapter.ventureCaptain} dispatches the squad to ${chapter.region} to advance the Starstone Echoes investigation.`;

  const seedId = `seed-s${num}-harmonic-clue`;
  const seeds: ForeshadowingSeed[] = [
    {
      id: seedId,
      title: `Session ${num} Starstone Harmonic Trace`,
      hintText:
        chapter.continuityHooks[0] ??
        `Uncovered fresh coordinates linking ${chapter.region} to the deeper Starstone harmonic network.`,
      originSession: num,
      status: 'seeded',
      triggerFlag: `s${num}_clue_uncovered`,
    },
  ];

  const debriefGoldPerPc = Math.max(12, Math.round(10 * Math.pow(1.36, Math.max(0, lvl - 2))));
  const skirmishCash = Math.max(10, Math.round(12 * Math.pow(1.32, Math.max(0, lvl - 2))));
  const mainLoot = buildChapterRuneOrTreasure(lvl, chapter.title);

  const nodes: Record<string, SessionNode> = {
    [`node-s${num}-briefing`]: {
      id: `node-s${num}-briefing`,
      type: 'conversation',
      title: `Mission Briefing: ${chapter.title}`,
      location: `${chapter.region} · Pathfinder Staging Point`,
      introNarration: `${continuitySummary}\n\n${chapter.premise}`,
      startTurnId: 'turn-open',
      turns: {
        'turn-open': {
          id: 'turn-open',
          speakerName: chapter.ventureCaptain,
          speakerRole: `${theme.faction} Mission Coordinator`,
          text: `“Agents, glad you’re here. ${chapter.premise} ${chapter.continuityHooks[0] ? `Keep in mind: ${chapter.continuityHooks[0]}` : ''} How do you want to open this operation?”`,
          options: [
            {
              id: `opt-s${num}-tactical`,
              label: 'Scout the perimeter and map enemy rotations first (Stealth / Recon approach)',
              tone: 'Tactical',
              setsFlag: `s${num}_tactical_approach`,
              choice: {
                id: `s${num}_opening_approach`,
                value: 'stealth_recon',
                summary: `Chose a cautious perimeter reconnaissance before striking in ${chapter.title}.`,
                scope: 'party',
                traits: ['cautious', 'tactical'],
              },
              outcomes: {
                success: `${chapter.ventureCaptain} nods approvingly. “Smart. Catching them off-balance will save blood once steel is drawn.”`,
              },
              nextTurnId: 'turn-deploy',
            },
            {
              id: `opt-s${num}-archive`,
              label: 'Cross-reference prior Starstone field notes before departing (Arcana / Archive check)',
              tone: 'Scholarly',
              skill: 'arcana',
              dc,
              setsFlag: `s${num}_archive_briefing`,
              noticesSeedId: seedId,
              choice: {
                id: `s${num}_opening_approach`,
                value: 'archive_prep',
                summary: `Cross-referenced Starstone harmonic notes prior to deploying for ${chapter.title}.`,
                scope: 'party',
                traits: ['curious', 'prepared'],
              },
              outcomes: {
                criticalSuccess: `You pinpoint a precise harmonic frequency in ${chapter.region}—giving your squad crisp initiative timing ahead.`,
                success: `Your archival cross-check highlights the rival faction’s staging markers and confirms a deeper Starstone link.`,
                failure: `The ledgers are fragmented, though ${chapter.ventureCaptain} still marks the primary approach routes on your map.`,
              },
              nextTurnId: 'turn-deploy',
            },
            {
              id: `opt-s${num}-bold`,
              label: 'Move fast before the opposition can burn evidence or relocate',
              tone: 'Bold',
              setsFlag: `s${num}_bold_strike`,
              choice: {
                id: `s${num}_opening_approach`,
                value: 'rapid_strike',
                summary: `Pressed an immediate rapid advance during ${chapter.title} to deny the enemy time to regroup.`,
                scope: 'party',
                traits: ['bold', 'decisive'],
              },
              outcomes: {
                success: `${chapter.ventureCaptain} gestures toward the waiting transport. “Strike hard and fast—leave them no time to scatter.”`,
              },
              nextTurnId: 'turn-deploy',
            },
          ],
        },
        'turn-deploy': {
          id: 'turn-deploy',
          speakerName: chapter.ventureCaptain,
          speakerRole: `${theme.faction} Mission Coordinator`,
          text: `“Supplies are packed and your wayfinders are synchronized. Bring back proof of what’s operating in ${chapter.region}—and watch each other’s backs.”`,
          options: [
            {
              id: `opt-s${num}-depart`,
              label: `Deploy into ${chapter.region}`,
              concludesConversation: true,
              outcomes: {
                success: `The squad checks straps, draws wayfinders, and heads into ${chapter.region}.`,
              },
            },
          ],
        },
      },
      returnNodeId: `node-s${num}-recon`,
      nextNodeId: `node-s${num}-recon`,
      restAvailability: 'full',
      restReason: 'Safe Pathfinder staging point — adjust daily preparations or take a full rest before deploying.',
    },

    [`node-s${num}-recon`]: {
      id: `node-s${num}-recon`,
      type: 'exploration',
      title: `Field Investigation: ${chapter.region}`,
      location: chapter.region,
      narration: `Arriving at the outer perimeter of ${chapter.region}, your squad spots fresh boot tracks, muffled lantern signals, and covert markers tied to the enemy operation. Investigate at least two leads before closing on their forward picket.`,
      allowExplorationActivityPick: true,
      travelMinutes: 30,
      restAvailability: 'short_only',
      maxShortRests: 2,
      restReason: `Enemy pickets patrol the approach into ${chapter.region} — at most 20 minutes (2 short rests) before closing in.`,
      minHotspotsRequired: 2,
      minHotspotsHint: 'Investigate at least 2 field leads before advancing into the picket ambush.',
      hotspots: [
        {
          id: `hs-s${num}-tracks`,
          label: 'Trace Rival Watch Rotations',
          description: 'Study patrol gaps, sightlines, and sentry signals around the perimeter.',
          skill: 'stealth',
          dc,
          setFlagOnSuccess: `s${num}_caught_off_guard`,
          outcomes: {
            criticalSuccess: 'You time the sentry rotation to the second—enemies in the first clash will start Off-Guard!',
            success: 'You map out their blind spots, setting up a decisive opening ambush.',
            failure: 'A loose stone scrapes underfoot; the sentries remain alert, though you still spot their main post.',
          },
        },
        {
          id: `hs-s${num}-glyphs`,
          label: 'Inspect Harmonic Survey Markers',
          description: 'Examine hidden brass pins, pyrite wax seals, or Azlanti rubbings left along the approach.',
          skill: 'society',
          dc,
          setFlagOnSuccess: `s${num}_clue_uncovered`,
          noticesSeedId: seedId,
          outcomes: {
            criticalSuccess: 'You decode the cipher completely, uncovering shipping dates and harmonic triangulation vectors.',
            success: 'You recover partial ledger tallies proving how this operation connects to the wider Starstone conspiracy.',
            failure: 'Most markings are weathered beyond reading, though their orientation clearly points toward the inner sanctum.',
          },
        },
        {
          id: `hs-s${num}-cache`,
          label: 'Salvage Forward Drop-Cache',
          description: 'Search a concealed smuggling compartment tucked behind loose masonry.',
          skill: 'thievery',
          dc,
          lootFound: {
            name: 'Recovered Field Satchel (Lesser Healing Potion)',
            gpValue: 12,
            description: 'Emergency field medicine and cipher notes stashed by enemy couriers.',
          },
          outcomes: {
            criticalSuccess: 'You disarm the needle latch cleanly and pocket an untouched emergency satchel!',
            success: 'You pop the hidden clasp and recover useful field supplies.',
            failure: 'The lock jams and breaks, though you note the compartment’s insignia.',
          },
        },
      ],
      nextNodeId: `node-s${num}-skirmish`,
      nextLabel: 'Advance on the Outer Picket (Moderate Combat)',
    },

    [`node-s${num}-skirmish`]: {
      id: `node-s${num}-skirmish`,
      type: 'combat',
      title: `Outer Picket Clash`,
      location: `${chapter.region} · Outer Approach`,
      encounter: {
        id: `enc-s${num}-skirmish`,
        title: `${chapter.title} · Outer Picket`,
        subtitle: `${chapter.region} · Moderate Encounter`,
        severity: 'Moderate',
        xpReward: 80,
        description: `Hostile lookouts and bruisers move to seal the approach into ${chapter.region}. Break their perimeter line!`,
        gridWidth: 24,
        gridHeight: 30,
        ambientLight: theme.ambientLight,
        backgroundMapUrl: skirmishMapUrl,
        terrainTiles: buildFlipMatTerrain(num),
        pcSpawns: [
          { x: 9, y: 24 },
          { x: 11, y: 24 },
          { x: 13, y: 24 },
          { x: 15, y: 24 },
        ],
        enemies: [
          buildScaledEnemy({
            id: `s${num}-picket-1`,
            name: `${theme.scoutName} A`,
            level: Math.max(0, lvl - 1),
            traits: theme.scoutTraits,
            tactics: 'ranged_skirmisher',
            weaponName: theme.scoutWeapon,
            damageType: 'piercing',
            isRanged: true,
            spawnX: 8,
            spawnY: 11,
            tokenColor: '#B84A39',
          }),
          buildScaledEnemy({
            id: `s${num}-picket-2`,
            name: `${theme.scoutName} B`,
            level: Math.max(0, lvl - 1),
            traits: theme.scoutTraits,
            tactics: 'melee_flanker',
            weaponName: theme.scoutWeapon,
            damageType: 'slashing',
            spawnX: 15,
            spawnY: 12,
            tokenColor: '#9E3D32',
          }),
          buildScaledEnemy({
            id: `s${num}-picket-3`,
            name: theme.bruiserName,
            level: Math.max(0, lvl - 2),
            traits: theme.bruiserTraits,
            tactics: 'brute',
            weaponName: theme.bruiserWeapon,
            damageType: 'bludgeoning',
            spawnX: 12,
            spawnY: 10,
            tokenColor: '#7C4D3A',
          }),
        ],
        lootDrops: [
          {
            name: `${skirmishCash} gp Enemy Field Purse`,
            gpValue: skirmishCash,
            description: 'Stamped trade coin carried by the outer picket.',
          },
        ],
        flagEffects: [
          {
            flag: `s${num}_caught_off_guard`,
            description: 'Your perimeter recon catches the sentries flat-footed (Off-Guard Round 1).',
            effectType: 'enemies_off_guard_round1',
          },
          {
            flag: `s${num}_archive_briefing`,
            description: 'Archival timing grants +2 circumstance bonus to squad Initiative.',
            effectType: 'pc_bonus_initiative',
          },
        ],
      },
      victoryFlag: `s${num}_picket_cleared`,
      victoryNarration: `The outer picket collapses, opening the inner route into the heart of ${chapter.region}. Your squad catches its breath and presses onward.`,
      allowPostCombatRecovery: true,
      restAvailability: 'short_only',
      maxShortRests: 2,
      restReason: 'Inner guards will notice the missing picket soon — up to 20 minutes (2 short rests) to treat wounds and refocus.',
      nextNodeId: `node-s${num}-gauntlet`,
    },

    [`node-s${num}-gauntlet`]: {
      id: `node-s${num}-gauntlet`,
      type: 'combat',
      title: `Inner Guardhouse Breach`,
      location: `${chapter.region} · Inner Vault Perimeter`,
      encounter: {
        id: `enc-s${num}-gauntlet`,
        title: `${chapter.title} · Inner Guardhouse`,
        subtitle: `${chapter.region} · Moderate Encounter`,
        severity: 'Moderate',
        xpReward: 80,
        description: `Elite defenders and an arcane specialist rally inside the inner perimeter to hold the vault doors shut!`,
        gridWidth: 24,
        gridHeight: 30,
        ambientLight: theme.ambientLight,
        backgroundMapUrl: mapUrl,
        terrainTiles: buildFlipMatTerrain(num + 1),
        pcSpawns: [
          { x: 9, y: 24 },
          { x: 11, y: 25 },
          { x: 13, y: 25 },
          { x: 15, y: 24 },
        ],
        enemies: [
          buildScaledEnemy({
            id: `s${num}-guard-1`,
            name: `${theme.bruiserName} Captain`,
            level: lvl,
            traits: theme.bruiserTraits,
            tactics: 'brute',
            weaponName: theme.bruiserWeapon,
            damageType: 'slashing',
            spawnX: 11,
            spawnY: 11,
            tokenColor: '#993B3B',
          }),
          buildScaledEnemy({
            id: `s${num}-guard-2`,
            name: theme.casterName,
            level: lvl,
            traits: theme.casterTraits,
            tactics: 'caster_support',
            weaponName: theme.casterWeapon,
            damageType: 'force',
            isRanged: true,
            spawnX: 14,
            spawnY: 9,
            tokenColor: '#6D4C9E',
            specialName: 'Harmonic Disruption',
            specialDesc: 'Sends a discordant pulse through the room to rattle advancing Pathfinders.',
          }),
        ],
        lootDrops: [mainLoot],
      },
      victoryFlag: `s${num}_guardhouse_cleared`,
      victoryNarration: isActFinale
        ? `With the inner guardhouse silenced, your squad secures a fortified staging chamber ahead of the sanctum core. Take an overnight bivouac before confronting the Act Finale!`
        : `With the inner guardhouse silenced, the sealed chamber doors groan open—revealing the operation’s commander preparing a final harmonic discharge!`,
      allowPostCombatRecovery: true,
      restAvailability: 'short_only',
      maxShortRests: 2,
      restReason: isActFinale
        ? 'You can patch up here briefly before securing the pre-climax camp ahead.'
        : 'The commander is charging their final harmonic array — up to 20 minutes (2 short rests) before breaching.',
      nextNodeId: isActFinale ? `node-s${num}-camp` : `node-s${num}-climax`,
    },

    ...(isActFinale
      ? {
          [`node-s${num}-camp`]: {
            id: `node-s${num}-camp`,
            type: 'exploration' as const,
            title: `Pre-Climax Bivouac: Eve of ${chapter.title}`,
            location: `${chapter.region} · Sheltered Staging Camp`,
            narration: `With the inner guardhouse cleared and the sanctum’s outer wards locked from your side, ${chapter.ventureCaptain}’s field team holds the perimeter through the night. Use the Rest drawer for an 8-hour rest and daily preparations; treat remaining wounds before the Extreme finale.`,
            allowExplorationActivityPick: true,
            travelMinutes: 30,
            restAvailability: 'full' as const,
            recommendLongRest: true,
            restReason: 'Secured forward camp ahead of the Act Finale — take an 8-hour Long Rest (Daily Preparations) to enter the Extreme clash at full strength.',
            minHotspotsRequired: 0,
            hotspots: [
              {
                id: `hs-s${num}-camp-prep`,
                label: 'Study Sanctum Harmonic Patterns Before Dawn',
                description: 'Review your captured cipher notes and calibrate your squad’s wayfinders for the final clash.',
                skill: 'arcana' as const,
                dc,
                setFlagOnSuccess: `s${num}_archive_briefing`,
                outcomes: {
                  success: 'You pinpoint the sanctum’s resonant cycle, granting crisp timing (+2 Initiative) in the Extreme finale!',
                  failure: 'The frequency drifts overnight, though your squad still enters well-rested and ready.',
                },
              },
            ],
            nextNodeId: `node-s${num}-climax`,
            nextLabel: `Assault the Sanctum Core (Extreme Act Finale · 160 XP)`,
          },
        }
      : {}),

    [`node-s${num}-climax`]: {
      id: `node-s${num}-climax`,
      type: 'combat',
      title: isActFinale ? `Act Finale: ${chapter.title}` : `Climax: ${chapter.title}`,
      location: `${chapter.region} · Sanctum Core`,
      encounter: {
        id: `enc-s${num}-climax`,
        title: `${chapter.title} · Final Confrontation`,
        subtitle: isActFinale
          ? `${chapter.region} · Extreme Act Finale (160 XP)`
          : `${chapter.region} · Severe Climax (120 XP)`,
        severity: isActFinale ? 'Extreme' : 'Severe',
        xpReward: isActFinale ? 160 : 120,
        description: `${theme.bossName} stands at the heart of the operation, flanked by loyal bodyguards. Defeat them and secure the evidence!`,
        gridWidth: 24,
        gridHeight: 30,
        ambientLight: theme.ambientLight,
        backgroundMapUrl: climaxMapUrl,
        terrainTiles: buildFlipMatTerrain(num + 2),
        pcSpawns: [
          { x: 9, y: 24 },
          { x: 11, y: 24 },
          { x: 13, y: 24 },
          { x: 15, y: 24 },
        ],
        enemies: [
          buildScaledEnemy({
            id: `s${num}-boss`,
            name: theme.bossName,
            level: Math.min(22, isActFinale ? lvl + 2 : lvl + 1),
            traits: theme.bossTraits,
            tactics: 'brute',
            weaponName: theme.bossWeapon,
            damageType: 'piercing',
            spawnX: 12,
            spawnY: 9,
            tokenColor: '#D4A24C',
            isBoss: true,
            specialName: theme.bossSpecialName,
            specialDesc: theme.bossSpecialDesc,
          }),
          buildScaledEnemy({
            id: `s${num}-boss-guard-1`,
            name: isActFinale ? `${theme.scoutName} Vanguard` : `${theme.scoutName} Guard`,
            level: Math.max(0, isActFinale ? lvl : lvl - 1),
            traits: theme.scoutTraits,
            tactics: 'melee_flanker',
            weaponName: theme.scoutWeapon,
            damageType: 'slashing',
            spawnX: 9,
            spawnY: 11,
            tokenColor: '#B84A39',
          }),
          buildScaledEnemy({
            id: `s${num}-boss-guard-2`,
            name: isActFinale ? `${theme.casterName} Lieutenant` : `${theme.casterName} Attendant`,
            level: Math.max(0, isActFinale ? lvl : lvl - 1),
            traits: theme.casterTraits,
            tactics: 'ranged_skirmisher',
            weaponName: theme.casterWeapon,
            damageType: 'force',
            isRanged: true,
            spawnX: 15,
            spawnY: 11,
            tokenColor: '#6D4C9E',
          }),
        ],
        lootDrops: [
          {
            name: `${Math.round(skirmishCash * 1.5)} gp Sealed Operations Coffer`,
            gpValue: Math.round(skirmishCash * 1.5),
            description: 'Encrypted ledgers and trade bullion secured from the commander’s vault.',
          },
        ],
        flagEffects: [
          {
            flag: `s${num}_archive_briefing`,
            description: 'Dawn harmonic calibration grants +2 circumstance bonus to squad Initiative.',
            effectType: 'pc_bonus_initiative',
          },
        ],
      },
      victoryFlag: `s${num}_climax_victory`,
      victoryNarration: `${theme.bossName} falls, and the harmonic instrumentation powers down in a fading chime. Your squad secures the records, tends its wounds, and prepares the report for ${chapter.ventureCaptain}.`,
      noticesSeedOnVictoryId: seedId,
      allowPostCombatRecovery: false,
      nextNodeId: `node-s${num}-debrief`,
    },

    [`node-s${num}-debrief`]: {
      id: `node-s${num}-debrief`,
      type: 'debrief',
      title: `Chronicle Complete: ${chapter.title}`,
      location: `${chapter.region} · Pathfinder Debrief`,
      baseSummary: `${chapter.ventureCaptain} receives your secured ledgers and field testimony from ${chapter.region}. ${chapter.continuityHooks.join(' ')}`,
      xpAward: 500,
      goldAwardPerPc: debriefGoldPerPc,
      reputationAward: 4,
      factionAffected: theme.faction,
      nextArcTeaser: nextChapter
        ? `Next in the Starstone Echoes Chronicle: Session ${nextChapter.sessionNumber} — ${nextChapter.title} (${nextChapter.region}, Level ${nextChapter.levelRange.min}).`
        : 'Your squad stands among the highest-ranking legends of the Pathfinder Society, having carried the Starstone Echoes chronicle to its triumphant end.',
    },
  };

  const rawSession: SessionModule = {
    id: chapter.linkedSessionId ?? `session-${String(num).padStart(2, '0')}-roadmap`,
    schemaVersion: 1,
    sessionNumber: num,
    title: chapter.title,
    subtitle: chapter.sideStoryTag
      ? `${chapter.sideStoryTag} · ${chapter.region}`
      : `Starstone Echoes · Session ${num}`,
    golarionRegion: chapter.region,
    levelRange: chapter.levelRange,
    ventureCaptain: chapter.ventureCaptain,
    summary: chapter.premise,
    continuityNotes: chapter.continuityHooks.join(' '),
    foreshadowingSeeds: seeds,
    reflectionQuestions: [
      {
        id: `ref-s${num}-default`,
        question: `After what you uncovered during ${chapter.title}, what still lingers in your character’s thoughts as you head toward the next lead?`,
        priority: 1,
      },
    ],
    startNodeId: `node-s${num}-briefing`,
    nodes,
    authoredBy: 'builtin',
    createdAt: new Date().toISOString(),
  };

  polishStarstoneFinale(rawSession);
  draftFinaleScenes(rawSession);
  const activeParty = campaign.roster.filter((c) => campaign.activePartyIds.includes(c.id));
  return prepareSessionAndPartyTokens(activeParty, rawSession).preparedSession;
}

