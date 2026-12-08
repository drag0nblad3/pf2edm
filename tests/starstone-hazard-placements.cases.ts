import assert from 'node:assert/strict';
import {createCampaignState} from '../src/data/campaigns/factory';
import {buildRoadmapSessionModule,findRoadmapChapterByNumber} from '../src/lib/roadmapSessionBuilder';
import archive from '../src/data/compendium/source-databases/hazards-001.json';
import {withStarstoneHazards} from '../src/data/campaigns/starstone/hazardPlacements';

const campaign=createCampaignState();
const sessions=[...campaign.sessions,buildRoadmapSessionModule(findRoadmapChapterByNumber(campaign,22)!,campaign)];
const seen=new Set<string>();
const expected=[2,6,8,14,18,22];
const actual:number[]=[];
const sourceRecords=archive.records as Record<string,{name:string;system:{details:{level:{value:number};isComplex:boolean}}}>;
for(const session of sessions){
  for(const node of Object.values(session.nodes)){
    if(node.type!=='exploration'||!node.hazardPlacements?.length)continue;
    actual.push(session.sessionNumber);
    assert.ok(session.nodes[node.nextNodeId], 'hazards cannot replace progression');
    for(const h of node.hazardPlacements){
      assert.ok(!seen.has(h.id));seen.add(h.id);
      const source=sourceRecords[h.sourceId];
      assert.ok(source,h.sourceId);
      assert.equal(h.name,source.name);
      assert.equal(h.level,source.system.details.level.value);
      assert.equal(h.complex,source.system.details.isComplex);
      assert.equal(h.resolution,'manual');
      assert.ok(h.location&&h.gmGuidance);
    }
    assert.deepEqual(withStarstoneHazards(node).hazardPlacements,node.hazardPlacements);
    assert.equal(withStarstoneHazards({...node,id:'unrelated-custom-node',hazardPlacements:undefined}).hazardPlacements,undefined);
  }
}
assert.deepEqual(actual.sort((a,b)=>a-b),expected);
assert.equal(seen.size,6);
console.log('Starstone: six source-backed standalone manual hazard placements verified');
