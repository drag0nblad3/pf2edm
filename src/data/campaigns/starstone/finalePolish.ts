import type { SessionModule, SkillKey } from '../../../types/pf2e';
import { buildScaledEnemy } from '../../../lib/campaigns/generatedEncounter';

// Authored accents on the shared roadmap graph. Keep node/encounter IDs,
// levels, maps, combat XP and treasure stable; the party's actual chapter completion
// advances them by the same milestones as the preceding authored acts.
interface FinaleChapter {
  xp: number;
  recon: string;
  skill: SkillKey;
  lead: string;
  evidence: string;
  victory: string;
  reflection: string;
}
const FINALE: Record<number, FinaleChapter> = {
  21: {
    xp: 1000, recon: 'Relief Through the Besieged Lodge', skill: 'society',
    lead: 'Interview the wounded relief crews and compare their reports of breaches in the Lodge.',
    evidence: 'The surviving crews identify the breached reliquary approach and the enemy reserve.',
    victory: 'The attackers lose their hold on the Vault of Keys. Lodge medics move into the secured passages while the Three Deans recover a map of the spreading planar fractures.',
    reflection: 'Which person or place in the Grand Lodge were you most afraid of losing, and why?',
  },
  22: {
    xp: 500, recon: 'Testimony in the Maze of the Open Road', skill: 'religion',
    lead: 'Read the memorial inscriptions and distinguish the honored dead from the Maze’s hostile echoes.',
    evidence: 'The memorials disclose the wardens’ trials and the resonance key’s purpose.',
    victory: 'The last warden lowers its weapon. The echoes acknowledge your own deeds, and the Maze yields the resonance key needed to confront the planar breach.',
    reflection: 'What would you want a future Pathfinder to learn from your own Chronicle?',
  },
  23: {
    xp: 500, recon: 'The Fractured Laws of Axis', skill: 'arcana',
    lead: 'Compare the repeating geometric patterns to locate a stable approach through the fracture.',
    evidence: 'The corrected geometry identifies the stabilizing anchors and a route back to Absalom.',
    victory: 'The fractured geometry settles into a stable lattice. You recover the planar anchors and return with a way to contain the next breach.',
    reflection: 'Where should order give way to freedom when the fate of an entire city is at stake?',
  },
  24: {
    xp: 1000, recon: 'Evacuation Under the Ascendant Court', skill: 'diplomacy',
    lead: 'Coordinate scattered defenders and evacuation crews to locate the safest approach to the bridge.',
    evidence: 'The defenders report which crossings remain open and where the rift forces are massing.',
    victory: 'The last rift assault breaks. With the bridge secured and the outer wards breached, the way into the Starstone Chasm lies open.',
    reflection: 'As the city survives the siege, which of your earlier alliances mattered most to you?',
  },
  25: {
    xp: 0, recon: 'Survey the Impossible Chasm', skill: 'occultism',
    lead: 'Distinguish real resonance anchors from their reflections in the impossible architecture.',
    evidence: 'The survey reveals which anchors feed the inner harmonic nexus.',
    victory: 'The outer resonance anchors fall silent. The path to the First Age Nexus opens, and the surviving vanguard holds it for your descent.',
    reflection: 'What are you unwilling to sacrifice, even to reach the Starstone?',
  },
  26: {
    xp: 0, recon: 'Read the First Age Harmonic Nexus', skill: 'crafting',
    lead: 'Examine the nexus conduits and determine how the First Age network can be safely isolated.',
    evidence: 'You identify the isolation points that will allow the network to be secured after the battle.',
    victory: 'The final guardian and the Split-Astrolabe Grand Master fall. The Prime Harmonic Cipher and Failsafe Codex allow the Pathfinder team to isolate the unstable network. Across Absalom, the planar fractures close and the bells ring out.',
    reflection: 'What should your character do with their renown now that the Starstone crisis is over?',
  },
};

export function polishStarstoneFinale(session: SessionModule): void {
  const n = session.sessionNumber;
  const chapter = FINALE[n];
  if (!chapter) return;
  const nodes = session.nodes;
  const recon = nodes[`node-s${n}-recon`];
  const climax = nodes[`node-s${n}-climax`];
  const debrief = nodes[`node-s${n}-debrief`];
  const skirmish = nodes[`node-s${n}-skirmish`];
  if (recon?.type !== 'exploration' || climax?.type !== 'combat' || debrief?.type !== 'debrief' || skirmish?.type !== 'combat') return;
  session.advancementXp = chapter.xp;
  debrief.xpAward = chapter.xp;
  recon.title = chapter.recon;
  recon.narration = chapter.lead + ' Investigate at least two leads before advancing.';
  const lead = recon.hotspots.find(h => h.id === `hs-s${n}-glyphs`);
  if (lead) {
    lead.label = chapter.recon;
    lead.description = chapter.lead;
    lead.skill = chapter.skill;
    lead.outcomes = {
      criticalSuccess: chapter.evidence + ' You preserve a complete record for the Chronicle.',
      success: chapter.evidence,
      failure: 'You cannot establish the full answer, but the route forward remains open.',
    };
  }
  climax.victoryNarration = chapter.victory;
  debrief.baseSummary = chapter.victory;
  session.reflectionQuestions = [{ id: `ref-s${n}-default`, question: chapter.reflection, priority: 1 }];
  // The roadmap promises both the cabal mastermind and awakened Echo.
  // Replace only the final lieutenant; retain the dragon and its monitor guard.
  if (n === 26) {
    climax.encounter.enemies = climax.encounter.enemies.map(enemy =>
      enemy.id !== 's26-boss-guard-2' ? enemy : buildScaledEnemy({
        id: enemy.id, name: 'Split-Astrolabe Grand Master', level: enemy.level,
        traits: ['Human', 'Humanoid'], tactics: 'ranged_skirmisher',
        weaponName: 'First Age Harmonic Scepter', damageType: 'force',
        isRanged: true, spawnX: enemy.spawnX, spawnY: enemy.spawnY,
        tokenColor: '#6D4C9E',
      }),
    );
    climax.encounter.description = 'The awakened Starstone Echo guards the harmonic dais while the Split-Astrolabe Grand Master channels its power through the stolen relays. Defeat them and secure the network!';
  }
  // Session 20 explicitly commits one of two reinforcements. Honor that
  // decision using the existing encounter flag effects, not a new executor.
  if (n === 21) {
    (skirmish.encounter.flagEffects ??= []).push({
      flag: 's20_fleet_recall_ordered', description: 'Calisro’s relief cutters expose the siege advance (Off-Guard Round 1).',
      effectType: 'enemies_off_guard_round1',
    });
    (climax.encounter.flagEffects ??= []).push({
      flag: 's20_absalom_vault_reinforced', description: 'The reinforced Vault wards give the squad time to deploy (+2 Initiative).',
      effectType: 'pc_bonus_initiative',
    });
  }
}
