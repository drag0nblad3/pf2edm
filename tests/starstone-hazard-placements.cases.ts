import assert from 'node:assert/strict';
import {createCampaignState} from '../src/data/campaigns/factory';
import archive from '../src/data/compendium/source-databases/hazards-001.json';
import {withStarstoneHazards} from '../src/data/campaigns/starstone/hazardPlacements';

const campaign=createCampaignState();
const sessions=campaign.sessions;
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

import {readHazardCheckEvidence,resolveHazardCheck} from '../src/lib/rules/exploration/hazardChecks';
const spearId='hazards:vlMuFskctUvjJe8X',pitId='hazards:OekigjNLNp9XENjx';
const spear=readHazardCheckEvidence(sourceRecords[spearId],spearId)!;
const pit=readHazardCheckEvidence(sourceRecords[pitId],pitId)!;
assert.equal(readHazardCheckEvidence(sourceRecords[spearId],pitId),undefined);
assert.deepEqual([spear.initialDetection?.statistic,spear.initialDetection?.dc,spear.initialDetection?.minimumRank],['perception',20,2]);
assert.deepEqual(spear.disable.map(c=>[c.statistic,c.dc,c.minimumRank]),[['thievery',18,2]]);
assert.equal(spear.additionalDetection.length,0);
assert.deepEqual([pit.initialDetection?.dc,pit.initialDetection?.minimumRank],[20,2]);
assert.deepEqual(pit.additionalDetection.map(c=>[c.statistic,c.dc,c.minimumRank]),[['perception',22,4]]);
assert.deepEqual(pit.disable.map(c=>[c.statistic,c.dc,c.minimumRank]),[['thievery',18,2],['thievery',22,2],['athletics',22,0]]);
assert.match(pit.disable[0].clause,/each water spout/);
assert.match(pit.disable[1].clause,/open the trapdoor/);
assert.match(pit.disable[2].clause,/Force Open/);
const scout={id:'scout',currentHp:10,statistic:'perception' as const,modifier:8,rank:2 as const};
const never=()=>{throw Error('Ineligible hazard check consumed a die');};
assert.equal(resolveHazardCheck(spear.initialDetection!,scout,true,()=>12)?.degree,'success');
assert.equal(resolveHazardCheck(spear.initialDetection!,scout,true,()=>1)?.degree,'criticalFailure');
assert.equal(resolveHazardCheck(spear.initialDetection!,{...scout,rank:0},true,never),undefined);
assert.equal(resolveHazardCheck(pit.additionalDetection[0],scout,true,never),undefined);
assert.equal(resolveHazardCheck(pit.additionalDetection[0],{...scout,rank:4},true,()=>14)?.degree,'success');
assert.equal(resolveHazardCheck(spear.initialDetection!,scout,false,never),undefined);
assert.equal(resolveHazardCheck(spear.initialDetection!,{...scout,currentHp:0},true,never),undefined);
assert.equal(resolveHazardCheck(spear.disable[0],scout,true,never),undefined);
const thief={...scout,statistic:'thievery' as const,modifier:9};
assert.equal(resolveHazardCheck(spear.disable[0],thief,true,()=>9)?.degree,'success');
assert.equal(resolveHazardCheck(pit.disable[1],thief,true,()=>9)?.degree,'failure');
assert.equal(resolveHazardCheck(pit.disable[0],thief,true,()=>1)?.degree,'criticalFailure');
assert.ok(spear.unresolved.length&&pit.unresolved.length);
console.log('Published hazard check evidence: exact identities, detection ranks, distinct disable clauses and native check outcomes; no execution promotion');
