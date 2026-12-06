import type {SessionModule,SessionNode} from '../../types/pf2e';
import type {XpLedgerEntry} from './sessionProgress';

/** Preserve authored accomplishment awards at the successful scene transition. */
export function awardSessionMilestoneXp(session:Pick<SessionModule,'sessionNumber'>,currentNodeId:string,currentNode:SessionNode|undefined,targetId:string,target:SessionNode,awardXp:(entry:XpLedgerEntry)=>void){
    // Award PF2e Remastered Accomplishment XP when completing milestone exploration/conversation scenes
    if (currentNodeId === 'node-valsin-oath' && targetId !== 'node-arrival-absalom') {
      awardXp({
        id: 'xp-milestone-valsin',
        label: 'Confirmation Writ & Briefing (Minor)',
        xp: 10,
        category: 'accomplishment',
      });
    } else if (currentNodeId === 'node-apothecary' && targetId === 'node-lodge-absalom-hub') {
      awardXp({
        id: 'xp-lead-apothecary',
        label: 'Amber Mortar Investigation (Moderate)',
        xp: 30,
        category: 'accomplishment',
      });
    } else if (currentNodeId === 'node-teahouse-conv' && targetId === 'node-lodge-absalom-hub') {
      awardXp({
        id: 'xp-lead-teahouse',
        label: 'Sunken Lantern Parley (Moderate)',
        xp: 30,
        category: 'accomplishment',
      });
    } else if (currentNodeId === 'node-cairnlands-approach' && targetId === 'node-tower-cellar-conv') {
      awardXp({
        id: 'xp-milestone-tower-recon',
        label: 'Siege Tower Seven Perimeter Recon (Moderate)',
        xp: 30,
        category: 'accomplishment',
      });
    } else if (currentNodeId === 'node-inner-sanctum-explore' && targetId === 'node-sanctum-boss-combat') {
      awardXp({
        id: 'xp-milestone-calibration',
        label: 'Azlanti Calibration Gallery (Minor)',
        xp: 10,
        category: 'accomplishment',
      });
    } else if (currentNodeId === 'node-victory-parley' && targetId !== 'node-victory-parley') {
      awardXp({
        id: 'xp-milestone-core-secured',
        label: 'Resonance Core Secured & Factor Captured (Moderate)',
        xp: 30,
        category: 'accomplishment',
      });
    } else if (currentNodeId === 'node-s2-tessa-commission' && targetId === 'node-s2-prec-hub') {
      awardXp({
        id: 'xp-s2-tessa-commission',
        label: 'Grand Archive Commission Accepted (Minor)',
        xp: 10,
        category: 'accomplishment',
      });
    } else if (currentNodeId === 'node-s2-sorrina-reading' && targetId === 'node-s2-prec-hub') {
      awardXp({
        id: 'xp-s2-sorrina-reading',
        label: 'Astral Gallery Harmonic Consultation (Moderate)',
        xp: 30,
        category: 'accomplishment',
      });
    } else if (currentNodeId === 'node-s2-lantern-resolution' && targetId !== 'node-s2-lantern-resolution') {
      awardXp({
        id: 'xp-s2-lantern-resolution',
        label: 'Emerald Lantern & Puddles Debt-Bonds Resolved (Moderate)',
        xp: 30,
        category: 'accomplishment',
      });
    } else if (currentNodeId === 'node-s2-downtime' && targetId === 'node-s2-debrief') {
      awardXp({
        id: 'xp-s2-commission-closed',
        label: 'Vaelen’s Astrolabe Rubbings Delivered (Moderate)',
        xp: 30,
        category: 'accomplishment',
      });
    } else if (currentNodeId === 'node-s3-evidence-room' && targetId === 'node-s3-briefing') {
      awardXp({
        id: 'xp-s3-evidence-room',
        label: 'Skyreach Pyrite-Seal Evidence Audit (Major)',
        xp: 80,
        category: 'accomplishment',
      });
    } else if (currentNodeId === 'node-s3-briefing' && targetId === 'node-s3-puddles-hub') {
      awardXp({
        id: 'xp-s3-briefing',
        label: 'Valsin’s Puddles Raid Briefing (Moderate)',
        xp: 30,
        category: 'accomplishment',
      });
    } else if (currentNodeId === 'node-s3-archive-cipher' && targetId === 'node-s3-puddles-hub') {
      awardXp({
        id: 'xp-s3-archive-cipher',
        label: 'Alkenstar Pyrite Cipher Decoded (Major)',
        xp: 80,
        category: 'accomplishment',
      });
    } else if (currentNodeId === 'node-s3-puddles-hub' && targetId === 'node-s3-pier-ambush') {
      awardXp({
        id: 'xp-s3-pier-approach',
        label: 'Transfer House Four Pier Approach (Moderate)',
        xp: 30,
        category: 'accomplishment',
      });
    } else if (currentNodeId === 'node-s3-transfer-approach' && targetId === 'node-s3-warehouse-breach') {
      awardXp({
        id: 'xp-s3-transfer-approach',
        label: 'Transfer House Four Perimeter Recon (Major)',
        xp: 80,
        category: 'accomplishment',
      });
    } else if (currentNodeId === 'node-s3-ledger-parley' && targetId !== 'node-s3-ledger-parley') {
      awardXp({
        id: 'xp-s3-ledger-parley',
        label: 'Overseer Vexen & Alkenstar Ledger Secured (Major)',
        xp: 80,
        category: 'accomplishment',
      });
    } else if (currentNodeId === 'node-s3-downtime' && targetId === 'node-s3-debrief') {
      awardXp({
        id: 'xp-s3-chronicle-closed',
        label: 'Alkenstar Ledger Delivered to Grand Archive (Major)',
        xp: 80,
        category: 'accomplishment',
      });
    } else if (currentNodeId === 'node-s4-horizon-prep' && targetId === 'node-s4-dalen-briefing') {
      awardXp({
        id: 'xp-s4-horizon-prep',
        label: 'North Gate Wreckage & Track Inspection (Major)',
        xp: 80,
        category: 'accomplishment',
      });
    } else if (currentNodeId === 'node-s4-dalen-briefing' && (targetId === 'node-s4-cairn-hub' || targetId === 'node-s4-overland-travel')) {
      awardXp({
        id: 'xp-s4-dalen-briefing',
        label: 'Dalen Korr’s Cairnlands Commission (Moderate)',
        xp: 30,
        category: 'accomplishment',
      });
    } else if (currentNodeId === 'node-s4-stake-study' && targetId === 'node-s4-cairn-hub') {
      awardXp({
        id: 'xp-s4-stake-study',
        label: 'First Age Brass Survey Shard Decoded (Major)',
        xp: 80,
        category: 'accomplishment',
      });
    } else if (currentNodeId === 'node-s4-cairn-hub' && (targetId === 'node-s4-caravan-ambush' || targetId === 'node-s4-caravan-rescue')) {
      awardXp({
        id: 'xp-s4-caravan-intercept',
        label: 'Bonekeep Watch-Road Caravan Intercept (Moderate)',
        xp: 30,
        category: 'accomplishment',
      });
    } else if (currentNodeId === 'node-s4-watchfort-approach' && targetId === 'node-s4-watchfort-breach') {
      awardXp({
        id: 'xp-s4-watchfort-approach',
        label: 'Bonekeep Watch-Fort Ridge Recon (Major)',
        xp: 80,
        category: 'accomplishment',
      });
    } else if (currentNodeId === 'node-s4-stake-resolution' && targetId !== 'node-s4-stake-resolution') {
      awardXp({
        id: 'xp-s4-stake-resolution',
        label: 'First Age Brass Survey Stake Neutralized (Major)',
        xp: 80,
        category: 'accomplishment',
      });
    } else if (currentNodeId === 'node-s4-downtime' && targetId === 'node-s4-debrief') {
      awardXp({
        id: 'xp-s4-act1-closed',
        label: 'Act I Complete: Cairnlands Watch-Road Secured (Major)',
        xp: 80,
        category: 'accomplishment',
      });
    } else if (currentNodeId === 'node-s5-sea-arrival' && targetId === 'node-s5-calisro-briefing') {
      awardXp({
        id: 'xp-s5-sea-arrival',
        label: 'Diobel Harbor Undercover Landfall (Moderate)',
        xp: 30,
        category: 'accomplishment',
      });
    } else if (currentNodeId === 'node-s5-calisro-briefing' && targetId === 'node-s5-wharf-hub') {
      awardXp({
        id: 'xp-s5-calisro-briefing',
        label: 'Wave-Chaser Harbor Briefing (Moderate)',
        xp: 30,
        category: 'accomplishment',
      });
    } else if (currentNodeId === 'node-s5-shanty-tavern' && targetId === 'node-s5-wharf-hub') {
      awardXp({
        id: 'xp-s5-shanty-tavern',
        label: 'Barnacle & Bell Cantina Heist-Prep (Major)',
        xp: 80,
        category: 'accomplishment',
      });
    } else if (currentNodeId === 'node-s5-wharf-hub' && targetId === 'node-s5-skiff-chase') {
      awardXp({
        id: 'xp-s5-wharf-launch',
        label: 'Midnight Skiff Launch Across the Oyster Flats (Moderate)',
        xp: 30,
        category: 'accomplishment',
      });
    } else if (currentNodeId === 'node-s5-cove-approach' && (targetId === 'node-s5-cove-picket' || targetId === 'node-s5-cove-slipped-past')) {
      awardXp({
        id: 'xp-s5-cove-approach',
        label: 'Smuggler Cove Anchorage Infiltration (Major)',
        xp: 80,
        category: 'accomplishment',
      });
    } else if (currentNodeId === 'node-s5-prism-stabilize' && targetId === 'node-s5-harbor-reckoning') {
      awardXp({
        id: 'xp-s5-prism-stabilize',
        label: 'Quarterdeck Parley & Azlanti Prism Secured (Major)',
        xp: 80,
        category: 'accomplishment',
      });
    } else if (currentNodeId === 'node-s5-harbor-reckoning' && targetId === 'node-s5-downtime') {
      awardXp({
        id: 'xp-s5-harbor-reckoning',
        label: 'Gilded Barnacle Brought Safely to Port (Major)',
        xp: 80,
        category: 'accomplishment',
      });
    } else if (currentNodeId === 'node-s5-downtime' && targetId === 'node-s5-debrief') {
      awardXp({
        id: 'xp-s5-chronicle-closed',
        label: 'Shadows Over Diobel Chronicle Closed (Major)',
        xp: 80,
        category: 'accomplishment',
      });
    } else if (currentNodeId === 'node-s6-distress-buoy' && targetId === 'node-s6-fogfen-crossing') {
      awardXp({
        id: 'xp-s6-distress-buoy',
        label: 'Otari Distress Buoy Briefing (Minor)',
        xp: 10,
        category: 'accomplishment',
      });
    } else if (currentNodeId === 'node-s6-fogfen-crossing' && (targetId === 'node-s6-marsh-ambush' || targetId === 'node-s6-marsh-slipped-past')) {
      awardXp({
        id: 'xp-s6-fogfen-crossing',
        label: 'Fogfen Salt-Marsh Boardwalk Crossing (Moderate)',
        xp: 30,
        category: 'accomplishment',
      });
    } else if (currentNodeId === 'node-s6-reef-cave-entry' && targetId === 'node-s6-cartographer-parley') {
      awardXp({
        id: 'xp-s6-reef-cave-entry',
        label: 'Tide-Locked Sea Cave & Wreck Rigging (Moderate)',
        xp: 30,
        category: 'accomplishment',
      });
    } else if (currentNodeId === 'node-s6-chart-extraction' && targetId === 'node-s6-downtime') {
      awardXp({
        id: 'xp-s6-chart-extraction',
        label: 'Corin Vance & Inner Sea Soundings Rescued (Major)',
        xp: 80,
        category: 'accomplishment',
      });
    } else if (currentNodeId === 'node-s6-downtime' && targetId === 'node-s6-debrief') {
      awardXp({
        id: 'xp-s6-chronicle-closed',
        label: 'The Cartographer’s Reef Side Story Closed (Major)',
        xp: 80,
        category: 'accomplishment',
      });
    } else if (currentNodeId === 'node-s7-slack-tide-deck' && targetId === 'node-s7-outer-ring-approach') {
      awardXp({
        id: 'xp-s7-slack-tide-deck',
        label: 'Slack-Tide Dive Briefing Above Aroden’s Arch (Minor)',
        xp: 10,
        category: 'accomplishment',
      });
    } else if (currentNodeId === 'node-s7-outer-ring-approach' && (targetId === 'node-s7-beacon-patrol' || targetId === 'node-s7-beacon-slipped-past')) {
      awardXp({
        id: 'xp-s7-outer-ring-approach',
        label: 'Aroden’s Arch Outer Signal Ring Approach (Moderate)',
        xp: 30,
        category: 'accomplishment',
      });
    } else if (currentNodeId === 'node-s7-clockwork-sluice-chamber' && targetId === 'node-s7-guardian-solo-boss') {
      awardXp({
        id: 'xp-s7-gearworks-airlock',
        label: 'Pressurized Gearworks Airlock Breached (Moderate)',
        xp: 30,
        category: 'accomplishment',
      });
    } else if (currentNodeId === 'node-s7-arch-resolution' && targetId === 'node-s7-downtime') {
      awardXp({
        id: 'xp-s7-arch-resolution',
        label: 'Aroden’s Arch Stabilized & Escadar Trail Secured (Major)',
        xp: 80,
        category: 'accomplishment',
      });
    } else if (currentNodeId === 'node-s7-downtime' && targetId === 'node-s7-debrief') {
      awardXp({
        id: 'xp-s7-chronicle-closed',
        label: 'The Sunken Beacon of Aroden’s Arch Closed (Major)',
        xp: 80,
        category: 'accomplishment',
      });
    } else if (currentNodeId === 'node-s8-accusation-council' && targetId === 'node-s8-sea-cistern-fight') {
      awardXp({
        id: 'xp-s8-fortress-deduction',
        label: 'Escadar Citadel Signal Inquiry Concluded (Moderate)',
        xp: 30,
        category: 'accomplishment',
      });
    } else if (currentNodeId === 'node-s8-corin-cliff-run' && targetId === 'node-s8-cliff-seacave-fight') {
      awardXp({
        id: 'xp-s8-corin-cliff-run',
        label: 'Dark-Water Approach Beneath Erran Cliffs (Moderate)',
        xp: 30,
        category: 'accomplishment',
      });
    } else if (currentNodeId === 'node-s8-act2-resolution' && targetId === 'node-s8-downtime') {
      awardXp({
        id: 'xp-s8-act2-resolution',
        label: 'Act II Kortos Conspiracy Broken & Alkenstar Trail Locked (Major)',
        xp: 80,
        category: 'accomplishment',
      });
    } else if (currentNodeId === 'node-s8-downtime' && targetId === 'node-s8-debrief') {
      awardXp({
        id: 'xp-s8-chronicle-closed',
        label: 'Act II Finale · The Escadar Signal Closed (Major)',
        xp: 80,
        category: 'accomplishment',
      });
    } else if (currentNodeId === 'node-s9-foundry-sabotage' && targetId === 'node-s9-foundry-climax') {
      awardXp({
        id: 'xp-s9-foundry-sabotage',
        label: 'Furnace Hall Seven Battlefield Customized (Moderate)',
        xp: 30,
        category: 'accomplishment',
      });
    } else if (currentNodeId === 'node-s9-gunworks-resolution' && targetId === 'node-s9-downtime') {
      awardXp({
        id: 'xp-s9-gunworks-resolution',
        label: 'Alkenstar Grand Gunworks Receiver Dismantled (Major)',
        xp: 80,
        category: 'accomplishment',
      });
    } else if (currentNodeId === 'node-s9-downtime' && targetId === 'node-s9-debrief') {
      awardXp({
        id: 'xp-s9-chronicle-closed',
        label: 'Act III Opener · Gears of the Gunworks Closed (Major)',
        xp: 80,
        category: 'accomplishment',
      });
    } else if (
      currentNodeId === 'node-s5-customs-walkin' ||
      currentNodeId === 'node-s5-cove-slipped-past' ||
      currentNodeId === 'node-s6-marsh-slipped-past' ||
      currentNodeId === 'node-s7-beacon-slipped-past'
    ) {
      // Bypass exploration rooms already awarded 80 XP on alternateRoutes entry
    } else if (session.sessionNumber > 1 && currentNode) {
      if (currentNode.type === 'exploration' && targetId === currentNode.nextNodeId) {
        awardXp({
          id: `xp-explore-${currentNode.id}`,
          label: `${currentNode.title} (Moderate)`,
          xp: 30,
          category: 'accomplishment',
        });
      } else if (target.type === 'debrief' && currentNode.type !== 'combat' && currentNode.type !== 'downtime') {
        awardXp({
          id: `xp-climax-resolve-${currentNode.id}`,
          label: `${currentNode.title} (Moderate)`,
          xp: 30,
          category: 'accomplishment',
        });
      }
    }

}
