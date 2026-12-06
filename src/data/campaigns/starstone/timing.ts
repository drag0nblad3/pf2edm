import type {SessionNode,ExplorationHotspot,DialogueOption,ExplorationInlineDialogueOption} from '../../../types/pf2e';
import {dialogueMinutes,hotspotMinutes} from '../../../lib/campaigns/explorationTime';

/** Adventure-author estimates from the depicted route, not RAW fixed costs.
 * Values are minutes; 0.1 is one six-second round. Existing authored journeys
 * take precedence. Hub leads retain their explicit segment accounting. */
const routes:Record<string,number>={
 'node-lodge-absalom-hub>node-masters-influence':5,
 'node-masters-influence>node-lodge-absalom-hub':5,
 'node-lodge-absalom-hub>node-teahouse-conv':15,
 'node-teahouse-conv>node-lodge-absalom-hub':15,
 'node-lodge-absalom-hub>node-apothecary':15,
 'node-apothecary>node-lodge-absalom-hub':15,
 'node-lodge-absalom-hub>node-docks-conv':20,
 'node-docks-conv>node-lodge-absalom-hub':20,
 'node-lodge-absalom-hub>node-precipice-chase':20,
 'node-precipice-chase>node-lodge-absalom-hub':20,
 'node-lodge-absalom-hub>node-teahouse-influence':15,
 'node-teahouse-influence>node-lodge-absalom-hub':15,
 'node-lodge-absalom-hub>node-docks-combat':20,
 'node-docks-combat>node-lodge-absalom-hub':20,
 'node-s2-prec-hub>node-s2-lantern-influence':10,
 'node-s2-lantern-influence>node-s2-prec-hub':10,
 'node-s2-prec-hub>node-s2-sorrina-reading':15,
 'node-s2-sorrina-reading>node-s2-prec-hub':15,
 'node-s2-prec-hub>node-s2-alley-chase':10,
 'node-s2-alley-chase>node-s2-prec-hub':10,
 'node-s2-prec-hub>node-s2-fountain-ambush':10,
 'node-s2-fountain-ambush>node-s2-prec-hub':10,
 'node-s2-prec-hub>node-s2-sewer-culvert':10,
 'node-s2-sewer-culvert>node-s2-prec-hub':10,
 'node-s3-heist-staging>node-s3-foundry-combat':20,
 'node-s3-foundry-combat>node-s3-heist-staging':20,
 'node-s3-heist-staging>node-s3-dock-influence':5,
 'node-s3-dock-influence>node-s3-heist-staging':5,
 'node-s3-heist-staging>node-s3-archive-cipher':25,
 'node-s3-archive-cipher>node-s3-heist-staging':25,
 'node-s4-cairn-hub>node-s4-raider-camp':20,
 'node-s4-raider-camp>node-s4-cairn-hub':20,
 'node-s4-cairn-hub>node-s4-caravan-influence':15,
 'node-s4-caravan-influence>node-s4-cairn-hub':15,
 'node-s4-cairn-hub>node-s4-hound-chase':15,
 'node-s4-hound-chase>node-s4-cairn-hub':15,
 'node-s4-cairn-hub>node-s4-stake-study':20,
 'node-s4-stake-study>node-s4-cairn-hub':20,
 'node-s5-wharf-hub>node-s5-baron-salon':10,
 'node-s5-baron-salon>node-s5-wharf-hub':10,
 'node-s5-wharf-hub>node-s5-shanty-tavern':5,
 'node-s5-shanty-tavern>node-s5-wharf-hub':5,
 'node-s5-wharf-hub>node-s5-wharf-shakedown':5,
 'node-s5-wharf-shakedown>node-s5-wharf-hub':5,
 'node-s5-wharf-hub>node-s5-bonded-customs':10,
 'node-s5-bonded-customs>node-s5-wharf-hub':10,
 'node-s5-wharf-hub>node-s5-customs-walkin':10,
 'node-s5-customs-walkin>node-s5-wharf-hub':10,
 'node-s2-prec-hub>node-s2-alley-gauntlet':10,
 'node-s4-cairn-hub>node-s4-caravan-rescue':25,
 'node-s5-wharf-hub>node-s5-skiff-chase':5,
 'node-arrival-absalom>node-valsin-oath':5,
 'node-valsin-oath>node-lodge-absalom-hub':2,
 'node-teahouse-conv>node-teahouse-influence':0.1,
 'node-docks-conv>node-docks-combat':0.1,
 'node-lodge-absalom-hub>node-cairnlands-road-ambush-conv':120,
 'node-cairnlands-road-ambush-conv>node-cairnlands-road-combat':0.1,
 'node-cairnlands-road-combat>node-cairnlands-approach':30,
 'node-cairnlands-road-ambush-conv>node-cairnlands-approach':40,
 'node-cairnlands-approach>node-tower-cellar-conv':2,
 'node-tower-cellar-conv>node-vault-combat':0.1,
 'node-vault-combat>node-inner-sanctum-explore':2,
 'node-inner-sanctum-explore>node-sanctum-boss-combat':0.1,
 'node-sanctum-boss-combat>node-victory-parley':0.1,
 'node-victory-parley>node-confirmation-eve':150,
 'node-s2-archive-briefing>node-s2-tessa-commission':2,
 'node-s2-tessa-commission>node-s2-prec-hub':15,
 'node-s2-alley-gauntlet>node-s2-townhouse-entry':2,
 'node-s2-townhouse-entry>node-s2-upper-house-combat':0.1,
 'node-s2-upper-house-combat>node-s2-cellar-climax':2,
 'node-s2-cellar-climax>node-s2-lantern-resolution':0.1,
 'node-s2-lantern-resolution>node-s2-downtime':30,
 'node-s3-evidence-room>node-s3-briefing':2,
 'node-s3-briefing>node-s3-heist-staging':30,
 'node-s3-heist-staging>node-s3-heist-infiltration':5,
 'node-s3-heist-infiltration>node-s3-pier-ambush':0.1,
 'node-s3-pier-ambush>node-s3-bonded-yard':1,
 'node-s3-bonded-yard>node-s3-transfer-approach':2,
 'node-s3-transfer-approach>node-s3-warehouse-breach':0.1,
 'node-s3-warehouse-breach>node-s3-vault-climax':1,
 'node-s3-vault-climax>node-s3-ledger-parley':0.1,
 'node-s3-ledger-parley>node-s3-evidence-preservation':1,
 'node-s3-evidence-preservation>node-s3-witness-hearing':10,
 'node-s3-witness-hearing>node-s3-downtime':30,
 'node-s4-horizon-prep>node-s4-dalen-briefing':60,
 'node-s4-dalen-briefing>node-s4-overland-travel':240,
 'node-s4-overland-travel>node-s4-wolf-approach':5,
 'node-s4-wolf-approach>node-s4-wolf-gully':0.1,
 'node-s4-wolf-approach>node-s4-cairn-hub':30,
 'node-s4-wolf-gully>node-s4-cairn-hub':30,
 'node-s4-caravan-rescue>node-s4-caravan-ambush':0.1,
 'node-s4-caravan-ambush>node-s4-watchfort-approach':30,
 'node-s4-caravan-rescue>node-s4-watchfort-approach':45,
 'node-s4-watchfort-approach>node-s4-watchfort-breach':1,
 'node-s4-watchfort-breach>node-s4-pre-climax-camp':30,
 'node-s4-watchfort-approach>node-s4-pre-climax-camp':30,
 'node-s4-pre-climax-camp>node-s4-stake-climax':5,
 'node-s4-stake-climax>node-s4-stake-resolution':0.1,
 'node-s4-stake-resolution>node-s4-field-restoration':2,
 'node-s4-field-restoration>node-s4-relief-council':10,
 'node-s4-relief-council>node-s4-downtime':300,
 'node-s5-sea-arrival>node-s5-calisro-briefing':5,
 'node-s5-calisro-briefing>node-s5-wharf-hub':10,
 'node-s5-skiff-chase>node-s5-cove-ambush':0.1,
 'node-s5-cove-ambush>node-s5-cove-approach':20,
 'node-s5-cove-approach>node-s5-cove-picket':0.1,
 'node-s5-cove-approach>node-s5-cove-slipped-past':5,
 'node-s5-cove-picket>node-s5-brig-boarding':5,
 'node-s5-cove-slipped-past>node-s5-brig-boarding':1,
 'node-s5-brig-boarding>node-s5-prism-stabilize':0.1,
 'node-s5-prism-stabilize>node-s5-harbor-reckoning':45,
 'node-s5-harbor-reckoning>node-s5-downtime':10,
 'node-s6-distress-buoy>node-s6-fogfen-crossing':180,
 'node-s6-fogfen-crossing>node-s6-marsh-ambush':0.1,
 'node-s6-fogfen-crossing>node-s6-marsh-slipped-past':5,
 'node-s6-marsh-ambush>node-s6-reef-cave-entry':90,
 'node-s6-marsh-slipped-past>node-s6-reef-cave-entry':90,
 'node-s6-reef-cave-entry>node-s6-cartographer-parley':2,
 'node-s6-cartographer-parley>node-s6-sea-devil-claim':0.1,
 'node-s6-sea-devil-claim>node-s6-apex-predator':0.1,
 'node-s6-apex-predator>node-s6-chart-extraction':10,
 'node-s6-chart-extraction>node-s6-downtime':60,
 'node-s7-slack-tide-deck>node-s7-outer-ring-approach':10,
 'node-s7-outer-ring-approach>node-s7-beacon-patrol':0.1,
 'node-s7-outer-ring-approach>node-s7-beacon-slipped-past':5,
 'node-s7-beacon-patrol>node-s7-clockwork-sluice-chamber':5,
 'node-s7-beacon-slipped-past>node-s7-clockwork-sluice-chamber':5,
 'node-s7-clockwork-sluice-chamber>node-s7-guardian-solo-boss':0.1,
 'node-s7-guardian-solo-boss>node-s7-rival-standoff':2,
 'node-s7-rival-standoff>node-s7-relay-vault-climax':0.1,
 'node-s7-relay-vault-climax>node-s7-rising-tide-escape':0.1,
 'node-s7-rising-tide-escape>node-s7-arch-resolution':5,
 'node-s7-arch-resolution>node-s7-downtime':0.1,
 'node-s8-seawall-chase>node-s8-seawall-lock-fight':0.1,
 'node-s8-seawall-lock-fight>node-s8-harbor-briefing':10,
 'node-s8-harbor-briefing>node-s8-fortress-deduction':15,
 'node-s8-fortress-deduction>node-s8-accusation-council':2,
 'node-s8-accusation-council>node-s8-sea-cistern-fight':5,
 'node-s8-sea-cistern-fight>node-s8-corin-cliff-run':10,
 'node-s8-corin-cliff-run>node-s8-cliff-seacave-fight':0.1,
 'node-s8-cliff-seacave-fight>node-s8-seacave-camp':2,
 'node-s8-seacave-camp>node-s8-bastion-gatehouse-fight':15,
 'node-s8-bastion-gatehouse-fight>node-s8-semaphore-standoff':2,
 'node-s8-semaphore-standoff>node-s8-semaphore-climax':0.1,
 'node-s8-semaphore-climax>node-s8-act2-resolution':20,
 'node-s8-act2-resolution>node-s8-downtime':15,
 'node-s9-stella-briefing>node-s9-slag-flume-fight':10,
 'node-s9-slag-flume-fight>node-s9-gunworks-infiltration':5,
 'node-s9-gunworks-infiltration>node-s9-ledger-vault-fight':0.1,
 'node-s9-ledger-vault-fight>node-s9-stella-safehouse':20,
 'node-s9-stella-safehouse>node-s9-slag-bridge-fight':20,
 'node-s9-slag-bridge-fight>node-s9-crucible-overlook-fight':2,
 'node-s9-crucible-overlook-fight>node-s9-foundry-sabotage':1,
 'node-s9-foundry-sabotage>node-s9-foundry-climax':0.1,
 'node-s9-foundry-climax>node-s9-gunworks-resolution':2,
 'node-s9-gunworks-resolution>node-s9-downtime':20,
 'node-s10-depot-briefing>node-s10-depot-inspection':5,
 'node-s10-depot-inspection>node-s10-depot-sabotage-fight':0.1,
 'node-s10-depot-sabotage-fight>node-s10-train-prep':15,
 'node-s10-train-prep>node-s10-chasm-boarders-fight':0.1,
 'node-s10-train-prep>node-s10-boiler-car-fight':10,
 'node-s10-chasm-boarders-fight>node-s10-boiler-car-fight':10,
 'node-s10-boiler-car-fight>node-s10-highbridge-climax':15,
 'node-s10-highbridge-climax>node-s10-terminus-resolution':5,
 'node-s10-terminus-resolution>node-s10-downtime':20,
 'node-s11-wastes-briefing>node-s11-badlands-hub':10,
 'node-s11-badlands-hub>node-s11-sinkhole-explore':30,
 'node-s11-sinkhole-explore>node-s11-sinkhole-ambush-fight':0.1,
 'node-s11-sinkhole-ambush-fight>node-s11-badlands-hub':30,
 'node-s11-badlands-hub>node-s11-rift-spire-explore':30,
 'node-s11-rift-spire-explore>node-s11-rift-spire-fight':0.1,
 'node-s11-rift-spire-explore>node-s11-badlands-hub':30,
 'node-s11-rift-spire-fight>node-s11-badlands-hub':30,
 'node-s11-badlands-hub>node-s11-shuln-burrow-explore':35,
 'node-s11-shuln-burrow-explore>node-s11-shuln-territory-fight':0.1,
 'node-s11-shuln-territory-fight>node-s11-badlands-hub':35,
 'node-s11-badlands-hub>node-s11-mesa-triangulation':25,
 'node-s11-mesa-triangulation>node-s11-silent-sun-climax':10,
 'node-s11-silent-sun-climax>node-s11-canyon-resolution':2,
 'node-s11-canyon-resolution>node-s11-downtime':180,
 'node-s12-kreighton-briefing>node-s12-brass-auction-influence':5,
 'node-s12-brass-auction-influence>node-s12-vault-gallery-explore':2,
 'node-s12-vault-gallery-explore>node-s12-backstage-ambush-fight':0.1,
 'node-s12-vault-gallery-explore>node-s12-antiquities-vault-fight':2,
 'node-s12-backstage-ambush-fight>node-s12-antiquities-vault-fight':2,
 'node-s12-antiquities-vault-fight>node-s12-envoy-pavilion-climax':2,
 'node-s12-envoy-pavilion-climax>node-s12-act3-resolution':2,
 'node-s12-act3-resolution>node-s12-downtime':15,
};
/** Contextual adjudications for actions whose labels make their activity clear.
 * Rules-defined durations take priority over these estimates. */
function contextualHotspot(h:ExplorationHotspot):ExplorationHotspot{
 if(h.timeMinutes!==undefined||h.animalEmpathy||h.squeeze||h.utilitySpell)return h;
 const label=h.label.toLowerCase();
 const minutes=/gather information|canvas[s]? (the )?district/.test(label)?120:
 /identify (the |a )?(magic|spell|magical|rune|item)|decipher writing/.test(label)?10:
 /repair|forensic|autopsy/.test(label)?10:
 /search|rummage|excavate|survey|inventory|catalog|cross-reference/.test(label)?10:
 /decode|decipher|research|translate|study|calibrat|analy[sz]|extract|stabili[sz]/.test(label)?5:
 /disable|disarm|unlock|pick (the )?lock/.test(label)?0.2:
 /recall|recognize|remember/.test(label)?0.1:
 hotspotMinutes(h);
 return {...h,timeMinutes:minutes};
}
function contextualDialogue<T extends DialogueOption|ExplorationInlineDialogueOption>(o:T):T{
 if(o.timeMinutes!==undefined)return o;
 const label=o.label.toLowerCase();
 const minutes=/gather information|canvas[s]? (the )?district/.test(label)?120:
 /make an impression|negotiate|persuade|bargain/.test(label)?1:
 /recall|recognize|remember|sense motive/.test(label)?0.1:dialogueMinutes(o);
 return {...o,timeMinutes:minutes};
}
export function withStarstoneTiming(nodes:Record<string,SessionNode>):Record<string,SessionNode>{
 return Object.fromEntries(Object.entries(nodes).map(([id,node])=>{
  const travelFromMinutes:Record<string,number>={};
  for(const [edge,minutes] of Object.entries(routes)){
   const [from,to]=edge.split('>');
   if(to===id&&nodes[from])travelFromMinutes[from]=minutes;
  }
  const timed={...node,travelFromMinutes:{...travelFromMinutes,...node.travelFromMinutes}};
  if(timed.type==='exploration'||timed.type==='hub'){
   const mapConfig=timed.mapConfig;
   const map=mapConfig?{...mapConfig,widthFt:mapConfig.widthFt??(timed.type==='hub'?2400:300),markers:mapConfig.markers.map(m=>m.inlineDialogue?{...m,inlineDialogue:{...m.inlineDialogue,options:m.inlineDialogue.options.map(contextualDialogue)}}:m)}:undefined;
   return [id,timed.type==='exploration'?{...timed,mapConfig:map,hotspots:timed.hotspots.map(contextualHotspot)}:{...timed,mapConfig:map}];
  }
  if(timed.type==='conversation')return [id,{...timed,turns:Object.fromEntries(Object.entries(timed.turns).map(([key,t])=>[key,{...t,options:t.options.map(contextualDialogue)}]))}];
  return [id,timed];
 }));
}
