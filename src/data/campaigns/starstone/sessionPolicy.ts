import type { XpLedgerEntry } from '../../../lib/campaigns/sessionProgression';

export const STARSTONE_DEFINITION_ID='starstone-echoes';
const OUTFITTER_NODE_IDS = new Set([
  'node-arrival-absalom',
  'node-valsin-oath',
  'node-sparring-conv',
  'node-lodge-absalom-hub',
  'node-masters-influence',
  'node-teahouse-conv',
  'node-teahouse-influence',
  'node-apothecary',
  'node-docks-conv',
  'node-precipice-chase',
]);
export const starstoneOutfitterAvailable=(nodeId:string)=>OUTFITTER_NODE_IDS.has(nodeId);

type Milestone={from:string;to?:readonly string[];except?:readonly string[];award:XpLedgerEntry};
const milestones:readonly Milestone[]=[
 {from:'node-valsin-oath',except:["node-arrival-absalom"],award:{id: 'xp-milestone-valsin', label: 'Confirmation Writ & Briefing (Minor)', xp: 10, category: 'accomplishment',}},
 {from:'node-apothecary',to:["node-lodge-absalom-hub"],award:{id: 'xp-lead-apothecary', label: 'Amber Mortar Investigation (Moderate)', xp: 30, category: 'accomplishment',}},
 {from:'node-teahouse-conv',to:["node-lodge-absalom-hub"],award:{id: 'xp-lead-teahouse', label: 'Sunken Lantern Parley (Moderate)', xp: 30, category: 'accomplishment',}},
 {from:'node-cairnlands-approach',to:["node-tower-cellar-conv"],award:{id: 'xp-milestone-tower-recon', label: 'Siege Tower Seven Perimeter Recon (Moderate)', xp: 30, category: 'accomplishment',}},
 {from:'node-inner-sanctum-explore',to:["node-sanctum-boss-combat"],award:{id: 'xp-milestone-calibration', label: 'Azlanti Calibration Gallery (Minor)', xp: 10, category: 'accomplishment',}},
 {from:'node-victory-parley',except:["node-victory-parley"],award:{id: 'xp-milestone-core-secured', label: 'Resonance Core Secured & Factor Captured (Moderate)', xp: 30, category: 'accomplishment',}},
 {from:'node-s2-tessa-commission',to:["node-s2-prec-hub"],award:{id: 'xp-s2-tessa-commission', label: 'Grand Archive Commission Accepted (Minor)', xp: 10, category: 'accomplishment',}},
 {from:'node-s2-sorrina-reading',to:["node-s2-prec-hub"],award:{id: 'xp-s2-sorrina-reading', label: 'Astral Gallery Harmonic Consultation (Moderate)', xp: 30, category: 'accomplishment',}},
 {from:'node-s2-lantern-resolution',except:["node-s2-lantern-resolution"],award:{id: 'xp-s2-lantern-resolution', label: 'Emerald Lantern & Puddles Debt-Bonds Resolved (Moderate)', xp: 30, category: 'accomplishment',}},
 {from:'node-s2-downtime',to:["node-s2-debrief"],award:{id: 'xp-s2-commission-closed', label: 'Vaelen’s Astrolabe Rubbings Delivered (Moderate)', xp: 30, category: 'accomplishment',}},
 {from:'node-s3-evidence-room',to:["node-s3-briefing"],award:{id: 'xp-s3-evidence-room', label: 'Skyreach Pyrite-Seal Evidence Audit (Major)', xp: 80, category: 'accomplishment',}},
 {from:'node-s3-briefing',to:["node-s3-puddles-hub"],award:{id: 'xp-s3-briefing', label: 'Valsin’s Puddles Raid Briefing (Moderate)', xp: 30, category: 'accomplishment',}},
 {from:'node-s3-archive-cipher',to:["node-s3-puddles-hub"],award:{id: 'xp-s3-archive-cipher', label: 'Alkenstar Pyrite Cipher Decoded (Major)', xp: 80, category: 'accomplishment',}},
 {from:'node-s3-puddles-hub',to:["node-s3-pier-ambush"],award:{id: 'xp-s3-pier-approach', label: 'Transfer House Four Pier Approach (Moderate)', xp: 30, category: 'accomplishment',}},
 {from:'node-s3-transfer-approach',to:["node-s3-warehouse-breach"],award:{id: 'xp-s3-transfer-approach', label: 'Transfer House Four Perimeter Recon (Major)', xp: 80, category: 'accomplishment',}},
 {from:'node-s3-ledger-parley',except:["node-s3-ledger-parley"],award:{id: 'xp-s3-ledger-parley', label: 'Overseer Vexen & Alkenstar Ledger Secured (Major)', xp: 80, category: 'accomplishment',}},
 {from:'node-s3-downtime',to:["node-s3-debrief"],award:{id: 'xp-s3-chronicle-closed', label: 'Alkenstar Ledger Delivered to Grand Archive (Major)', xp: 80, category: 'accomplishment',}},
 {from:'node-s4-horizon-prep',to:["node-s4-dalen-briefing"],award:{id: 'xp-s4-horizon-prep', label: 'North Gate Wreckage & Track Inspection (Major)', xp: 80, category: 'accomplishment',}},
 {from:'node-s4-dalen-briefing',to:["node-s4-cairn-hub","node-s4-overland-travel"],award:{id: 'xp-s4-dalen-briefing', label: 'Dalen Korr’s Cairnlands Commission (Moderate)', xp: 30, category: 'accomplishment',}},
 {from:'node-s4-stake-study',to:["node-s4-cairn-hub"],award:{id: 'xp-s4-stake-study', label: 'First Age Brass Survey Shard Decoded (Major)', xp: 80, category: 'accomplishment',}},
 {from:'node-s4-cairn-hub',to:["node-s4-caravan-ambush","node-s4-caravan-rescue"],award:{id: 'xp-s4-caravan-intercept', label: 'Bonekeep Watch-Road Caravan Intercept (Moderate)', xp: 30, category: 'accomplishment',}},
 {from:'node-s4-watchfort-approach',to:["node-s4-watchfort-breach"],award:{id: 'xp-s4-watchfort-approach', label: 'Bonekeep Watch-Fort Ridge Recon (Major)', xp: 80, category: 'accomplishment',}},
 {from:'node-s4-stake-resolution',except:["node-s4-stake-resolution"],award:{id: 'xp-s4-stake-resolution', label: 'First Age Brass Survey Stake Neutralized (Major)', xp: 80, category: 'accomplishment',}},
 {from:'node-s4-downtime',to:["node-s4-debrief"],award:{id: 'xp-s4-act1-closed', label: 'Act I Complete: Cairnlands Watch-Road Secured (Major)', xp: 80, category: 'accomplishment',}},
 {from:'node-s5-sea-arrival',to:["node-s5-calisro-briefing"],award:{id: 'xp-s5-sea-arrival', label: 'Diobel Harbor Undercover Landfall (Moderate)', xp: 30, category: 'accomplishment',}},
 {from:'node-s5-calisro-briefing',to:["node-s5-wharf-hub"],award:{id: 'xp-s5-calisro-briefing', label: 'Wave-Chaser Harbor Briefing (Moderate)', xp: 30, category: 'accomplishment',}},
 {from:'node-s5-shanty-tavern',to:["node-s5-wharf-hub"],award:{id: 'xp-s5-shanty-tavern', label: 'Barnacle & Bell Cantina Heist-Prep (Major)', xp: 80, category: 'accomplishment',}},
 {from:'node-s5-wharf-hub',to:["node-s5-skiff-chase"],award:{id: 'xp-s5-wharf-launch', label: 'Midnight Skiff Launch Across the Oyster Flats (Moderate)', xp: 30, category: 'accomplishment',}},
 {from:'node-s5-cove-approach',to:["node-s5-cove-picket","node-s5-cove-slipped-past"],award:{id: 'xp-s5-cove-approach', label: 'Smuggler Cove Anchorage Infiltration (Major)', xp: 80, category: 'accomplishment',}},
 {from:'node-s5-prism-stabilize',to:["node-s5-harbor-reckoning"],award:{id: 'xp-s5-prism-stabilize', label: 'Quarterdeck Parley & Azlanti Prism Secured (Major)', xp: 80, category: 'accomplishment',}},
 {from:'node-s5-harbor-reckoning',to:["node-s5-downtime"],award:{id: 'xp-s5-harbor-reckoning', label: 'Gilded Barnacle Brought Safely to Port (Major)', xp: 80, category: 'accomplishment',}},
 {from:'node-s5-downtime',to:["node-s5-debrief"],award:{id: 'xp-s5-chronicle-closed', label: 'Shadows Over Diobel Chronicle Closed (Major)', xp: 80, category: 'accomplishment',}},
 {from:'node-s6-distress-buoy',to:["node-s6-fogfen-crossing"],award:{id: 'xp-s6-distress-buoy', label: 'Otari Distress Buoy Briefing (Minor)', xp: 10, category: 'accomplishment',}},
 {from:'node-s6-fogfen-crossing',to:["node-s6-marsh-ambush","node-s6-marsh-slipped-past"],award:{id: 'xp-s6-fogfen-crossing', label: 'Fogfen Salt-Marsh Boardwalk Crossing (Moderate)', xp: 30, category: 'accomplishment',}},
 {from:'node-s6-reef-cave-entry',to:["node-s6-cartographer-parley"],award:{id: 'xp-s6-reef-cave-entry', label: 'Tide-Locked Sea Cave & Wreck Rigging (Moderate)', xp: 30, category: 'accomplishment',}},
 {from:'node-s6-chart-extraction',to:["node-s6-downtime"],award:{id: 'xp-s6-chart-extraction', label: 'Corin Vance & Inner Sea Soundings Rescued (Major)', xp: 80, category: 'accomplishment',}},
 {from:'node-s6-downtime',to:["node-s6-debrief"],award:{id: 'xp-s6-chronicle-closed', label: 'The Cartographer’s Reef Side Story Closed (Major)', xp: 80, category: 'accomplishment',}},
];
const bypassNodes=new Set(['node-s5-customs-walkin','node-s5-cove-slipped-past','node-s6-marsh-slipped-past']);
export function starstoneMilestone(from:string,target:string):XpLedgerEntry|undefined{
 return milestones.find(m=>m.from===from&&(m.to?m.to.includes(target):!m.except?.includes(target)))?.award;
}
export const starstoneSuppressDefaultMilestone=(nodeId:string)=>bypassNodes.has(nodeId);

export function starstoneNpcTies(sessionFlags:readonly string[],sessionNumber:number):string[]{
      const ties: string[] = [];
      if (
        sessionFlags.includes('valsin_impressed') ||
        sessionFlags.includes('s3_vexen_captured') ||
        sessionFlags.includes('s3_watch_warrant') ||
        sessionNumber === 1
      ) {
        ties.push('Venture-Captain Ambrus Valsin (Friendly)');
      }
      if (sessionFlags.includes('masters_tactics_boon') || sessionFlags.includes('sparring_trial_won')) {
        ties.push('Master Marcos Farabellus (Impressed)');
      }
      if (sessionFlags.includes('kreighton_bypass_rubbing')) {
        ties.push('Master Kreighton Shaine (Friendly)');
      }
      if (
        sessionFlags.includes('tessa_vault_key') ||
        sessionFlags.includes('tessa_scholar_bond') ||
        sessionFlags.includes('s2_cellar_climax_won') ||
        sessionFlags.includes('s3_ledger_intact') ||
        sessionFlags.includes('s3_vault_cipher_known') ||
        sessionFlags.includes('s4_stake_preserved')
      ) {
        ties.push('Archivist Tessa Vane (Friendly)');
      }
      if (
        sessionFlags.includes('secret_stair_discovered') ||
        sessionFlags.includes('s2_bonds_burned') ||
        sessionFlags.includes('s2_bonds_split') ||
        sessionFlags.includes('s2_lantern_key_gained') ||
        sessionFlags.includes('s4_dalen_loyal')
      ) {
        ties.push('Scout Dalen Korr (Helpful)');
      }
      if (sessionFlags.includes('s2_calisro_ally') || sessionFlags.includes('s3_diobel_ship_named') || sessionFlags.includes('s4_act1_complete')) {
        ties.push('Venture-Captain Calisro Benarry (Friendly)');
      }
      if (sessionFlags.includes('s2_lantern_ward_known')) {
        ties.push('Master Sorrina Westyr (Friendly)');
      }
      if (sessionFlags.includes('s2_milo_forgiven') || sessionFlags.includes('s2_milo_tribunal') || sessionFlags.includes('s2_milo_spotter')) {
        ties.push('Courier Milo Fenwick (Grateful)');
      }
      if (sessionFlags.includes('s3_floorplan_secured')) {
        ties.push('Puddles Dockfolk & Barge-Pilots (Friendly)');
      }
      if (sessionFlags.includes('s4_caravan_guild_ally') || sessionFlags.includes('s4_caravan_ambush_cleared')) {
        ties.push('Kortos Pilgrim Caravan Guild (Grateful)');
      }

 return ties;
}
