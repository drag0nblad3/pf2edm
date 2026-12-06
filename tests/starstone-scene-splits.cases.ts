import assert from 'node:assert/strict';
import type {SessionNode} from '../src/types/pf2e';
import {createTerrainTileBuilder} from '../src/data/campaigns/starstone/terrainTileBuilder';
import {nodes as group0} from '../src/data/campaigns/starstone/sessionOneNodes04';
import {nodes as group1} from '../src/data/campaigns/starstone/sessionTwoNodes04';
import {nodes as group2} from '../src/data/campaigns/starstone/sessionThreeNodes02';
import {nodes as group3} from '../src/data/campaigns/starstone/sessionThreeNodes03';
import {nodes as group4} from '../src/data/campaigns/starstone/sessionFourNodes01';
import {nodes as group5} from '../src/data/campaigns/starstone/sessionFourNodes02';
import {nodes as group6} from '../src/data/campaigns/starstone/sessionFiveNodes03';
import {nodes as group7} from '../src/data/campaigns/starstone/sessionSixNodes01';
import {nodes as group8} from '../src/data/campaigns/starstone/sessionSevenNodes01';
import {nodes as group9} from '../src/data/campaigns/starstone/sessionEightNodes01';
import {nodes as group10} from '../src/data/campaigns/starstone/sessionNineNodes02';

const groups:[Record<string,SessionNode>,string[]][]=[
 [group0,["node-apothecary","node-docks-conv","node-docks-combat","node-precipice-chase","node-cairnlands-road-ambush-conv","node-cairnlands-road-combat"]],
 [group1,["node-s2-townhouse-entry","node-s2-upper-house-combat","node-s2-cellar-climax","node-s2-lantern-resolution"]],
 [group2,["node-s3-heist-infiltration","node-s3-foundry-combat","node-s3-dock-influence","node-s3-archive-cipher","node-s3-pier-ambush","node-s3-bonded-yard","node-s3-transfer-approach"]],
 [group3,["node-s3-warehouse-breach","node-s3-vault-climax","node-s3-ledger-parley","node-s3-evidence-preservation","node-s3-witness-hearing","node-s3-downtime","node-s3-debrief"]],
 [group4,["node-s4-horizon-prep","node-s4-dalen-briefing","node-s4-overland-travel","node-s4-wolf-approach","node-s4-wolf-gully","node-s4-cairn-hub","node-s4-raider-camp","node-s4-caravan-influence"]],
 [group5,["node-s4-hound-chase","node-s4-stake-study","node-s4-caravan-rescue","node-s4-caravan-ambush","node-s4-watchfort-approach","node-s4-watchfort-breach","node-s4-pre-climax-camp","node-s4-stake-climax"]],
 [group6,["node-s5-cove-approach","node-s5-cove-picket","node-s5-cove-slipped-past","node-s5-brig-boarding","node-s5-prism-stabilize","node-s5-harbor-reckoning"]],
 [group7,["node-s6-distress-buoy","node-s6-fogfen-crossing","node-s6-marsh-ambush","node-s6-marsh-slipped-past","node-s6-reef-cave-entry"]],
 [group8,["node-s7-slack-tide-deck","node-s7-outer-ring-approach","node-s7-beacon-patrol","node-s7-beacon-slipped-past","node-s7-clockwork-sluice-chamber","node-s7-guardian-solo-boss"]],
 [group9,["node-s8-seawall-chase","node-s8-seawall-lock-fight","node-s8-harbor-briefing","node-s8-fortress-deduction","node-s8-accusation-council","node-s8-sea-cistern-fight","node-s8-corin-cliff-run","node-s8-cliff-seacave-fight"]],
 [group10,["node-s9-stella-safehouse","node-s9-slag-bridge-fight","node-s9-crucible-overlook-fight","node-s9-foundry-sabotage","node-s9-foundry-climax","node-s9-gunworks-resolution","node-s9-downtime","node-s9-debrief"]],
];
for(const [nodes,ids] of groups){
 assert.deepEqual(Object.keys(nodes),ids);
 for(const id of ids)assert.equal(nodes[id].id,id);
}
const a=createTerrainTileBuilder(),b=createTerrainTileBuilder();
a.add({x:1,y:2,terrain:'cover',label:'specific'});
a.add({x:1,y:2,terrain:'open',label:'background'});
a.add({x:2,y:1,terrain:'wall',blocksLight:true});
b.add({x:1,y:2,terrain:'open'});
assert.deepEqual(a.tiles,[{x:1,y:2,terrain:'cover',label:'specific'},{x:2,y:1,terrain:'wall',blocksLight:true}]);
assert.deepEqual(b.tiles,[{x:1,y:2,terrain:'open'}]);
console.log('Starstone scene order and isolated terrain priority passed');
