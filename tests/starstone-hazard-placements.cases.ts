import assert from 'node:assert/strict';
import {createCampaignState} from '../src/data/campaigns/factory';
import archive from '../src/data/compendium/source-databases/hazards-001.json';
import {withStarstoneHazards,STARSTONE_SIMPLE_HAZARD_BINDINGS} from '../src/data/campaigns/starstone/hazardPlacements';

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

import {bindSimpleStrikeHazard,initialSimpleHazardState,detectSimpleHazard,disableSimpleHazard,reserveSimpleHazardTrigger,restoreSimpleHazardState} from '../src/lib/rules/exploration/hazardState';
const spearPlacement=sessions.flatMap(s=>Object.values(s.nodes)).flatMap(n=>n.type==='exploration'?n.hazardPlacements??[]:[]).find(h=>h.sourceId===spearId)!;
const pitPlacement=sessions.flatMap(s=>Object.values(s.nodes)).flatMap(n=>n.type==='exploration'?n.hazardPlacements??[]:[]).find(h=>h.sourceId===pitId)!;
const binding=STARSTONE_SIMPLE_HAZARD_BINDINGS[spearPlacement.id];
assert.ok(binding);
const bound=bindSimpleStrikeHazard(spearPlacement,sourceRecords[spearId],binding)!;
assert.deepEqual(bound.strike,{sourceId:binding.strikeItemId,triggerId:binding.triggerItemId,bonus:14,formula:'2d6+6',damageType:'piercing'});
assert.equal(bindSimpleStrikeHazard(pitPlacement,sourceRecords[pitId],binding),undefined);
assert.equal(bindSimpleStrikeHazard(spearPlacement,sourceRecords[spearId],{...binding,triggerDescription:'Changed'}),undefined);
const hidden=initialSimpleHazardState(bound);
assert.equal(disableSimpleHazard(bound,hidden,thief,true,'disable-1',never),undefined);
assert.equal(detectSimpleHazard(bound,hidden,scout,true,()=>2)?.state.phase,'hidden');
const discovered=detectSimpleHazard(bound,hidden,scout,true,()=>12)!.state;
assert.equal(discovered.phase,'discovered');
assert.equal(detectSimpleHazard(bound,discovered,scout,true,never),undefined);
const disabled=disableSimpleHazard(bound,discovered,thief,true,'disable-1',()=>9)!.state;
assert.equal(disabled.phase,'disabled');
assert.equal(reserveSimpleHazardTrigger(bound,disabled,scout.id,'entry-1',true),undefined);
assert.equal(disableSimpleHazard(bound,discovered,thief,true,'disable-2',()=>2)?.state.phase,'discovered');
const pending=disableSimpleHazard(bound,discovered,thief,true,'disable-3',()=>1)!.state;
assert.equal(pending.phase,'trigger-pending');
assert.deepEqual(pending,{...hidden,phase:'trigger-pending',targetId:thief.id,transactionId:'disable-3'});
const restored=restoreSimpleHazardState(bound,JSON.parse(JSON.stringify(pending)))!;
assert.deepEqual(restored,pending);
assert.equal(reserveSimpleHazardTrigger(bound,restored,scout.id,'entry-2',true),undefined);
assert.equal(disableSimpleHazard(bound,restored,thief,true,'disable-4',never),undefined);
assert.equal(restoreSimpleHazardState(bound,{...pending,sourceId:pitId}),undefined);
assert.equal(restoreSimpleHazardState(bound,{...pending,transactionId:''}),undefined);
assert.equal(reserveSimpleHazardTrigger(bound,hidden,scout.id,'entry-1',false),undefined);
assert.equal(reserveSimpleHazardTrigger(bound,hidden,scout.id,'entry-1',true)?.phase,'trigger-pending');
console.log('Simple published hazard: exact Strike binding, detection/disable transitions and serializable one-use trigger reservation');

import {saveSessionProgress,loadSessionProgress,type SavedSessionProgress} from '../src/lib/campaigns/sessionProgress';
const hazardSession=sessions.find(s=>Object.values(s.nodes).some(n=>n.type==='exploration'&&n.hazardPlacements?.some(h=>h.id===spearPlacement.id)))!;
const hazardNode=Object.values(hazardSession.nodes).find(n=>n.type==='exploration'&&n.hazardPlacements?.some(h=>h.id===spearPlacement.id))!;
const storageMap=new Map<string,string>();
const storage={get length(){return storageMap.size;},key:(i:number)=>[...storageMap.keys()][i]??null,getItem:(k:string)=>storageMap.get(k)??null,setItem:(k:string,v:string)=>{storageMap.set(k,v);},removeItem:(k:string)=>{storageMap.delete(k);}};
const progress={schemaVersion:hazardSession.schemaVersion,currentNodeId:hazardNode.id,simpleHazardStates:{[spearPlacement.id]:pending}} as SavedSessionProgress;
saveSessionProgress('hazard-save-a',hazardSession,progress,storage);
const loaded=loadSessionProgress('hazard-save-a',hazardSession,storage)!;
assert.deepEqual(restoreSimpleHazardState(bound,loaded.simpleHazardStates?.[spearPlacement.id]),pending);
assert.equal(loadSessionProgress('hazard-save-b',hazardSession,storage),null);
assert.equal(reserveSimpleHazardTrigger(bound,restoreSimpleHazardState(bound,loaded.simpleHazardStates?.[spearPlacement.id])!,scout.id,'duplicate',true),undefined);
console.log('Simple hazard pending transaction survives session save/load and stays isolated by campaign');
