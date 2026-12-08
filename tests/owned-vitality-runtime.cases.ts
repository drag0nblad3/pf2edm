import assert from 'node:assert/strict';
import {createRecommendedDraft,buildCharacterSheetFromDraft} from '../src/lib/pf2eBuilderData';
import {parsePathbuilderJson,sliceCharacterFromBlueprint,createStarterRoster} from '../src/lib/pathbuilderParser';
import {applyPf2eLevelUp} from '../src/lib/campaigns/characterAdvancement';
import {initializeCombatants} from '../src/lib/combatEngine';
import {ownedVitality,ownedMaximumHpDelta,ownedRecoveryDcReduction} from '../src/lib/rules/imports/ownedVitalityRuntime';
import {inspectCombatOwnedFeats} from '../src/lib/rules/imports/runtimeModifiers';
import {ownedRecoveryCheckDC} from '../src/lib/rules/integration/dyingState';
import {endTurnRequest,executeEndTurn} from '../src/lib/rules/integration/nativeTurnBoundary';
import type {CharacterSheet,Combatant,CombatEncounterData} from '../src/types/pf2e';

const draft=createRecommendedDraft('Fighter',3);
const base=buildCharacterSheetFromDraft({...draft,selectedFeats:[],freeArchetypeFeats:[],attachCompanion:false});
const tough=buildCharacterSheetFromDraft({...draft,selectedFeats:['Toughness'],freeArchetypeFeats:[],attachCompanion:false});
const feat=tough.feats.find(f=>f.name==='Toughness');
assert.equal(feat?.publishedFeatSourceId,'feats:AmP0qu7c5dlBSath');
assert.equal(inspectCombatOwnedFeats(tough).find(x=>x.sourceId===feat?.publishedFeatSourceId)?.status,'admitted');
assert.equal(ownedVitality(tough).hp,3);
assert.equal(tough.maxHp-base.maxHp,3);
assert.equal(ownedVitality({...tough,feats:[...tough.feats,feat!]}).hp,3);
assert.equal(ownedMaximumHpDelta(base,tough),3);
assert.equal(ownedMaximumHpDelta(tough,{...tough,level:4}),1);
assert.equal(ownedVitality({...tough,feats:[{...feat!,sourceBook:'Wrong source'}]}).hp,0);
assert.equal(ownedVitality({...tough,feats:[{...feat!,name:'Other feat'}]}).recoveryReduction,0);
assert.equal(ownedVitality({...tough,level:0}).hp,0);
const leveled=applyPf2eLevelUp(tough),ordinary=applyPf2eLevelUp(base);
assert.equal(leveled.maxHp-ordinary.maxHp,4);
assert.equal(leveled.currentHp,leveled.maxHp);

const raw={name:'Imported HP',class:'Fighter',level:5,ancestry:'Human',abilities:{str:10,dex:10,con:10,int:10,wis:10,cha:10},
 attributes:{ancestryhp:8,classhp:10,bonushp:0,bonushpPerLevel:1},
 feats:[['Toughness',null,'General Feat',3,'General Feat 3']]};
const imported=parsePathbuilderJson({build:raw});
const rawPlain={...raw,attributes:{...raw.attributes,bonushpPerLevel:0},feats:[]};
const plain=parsePathbuilderJson({build:rawPlain});
assert.equal(imported.maxHp-plain.maxHp,5);
const early=sliceCharacterFromBlueprint(imported,2),earlyPlain=sliceCharacterFromBlueprint(plain,2);
assert.equal(early.maxHp-earlyPlain.maxHp,0);
const acquired=sliceCharacterFromBlueprint(imported,3),acquiredPlain=sliceCharacterFromBlueprint(plain,3);
assert.equal(acquired.maxHp-acquiredPlain.maxHp,3);
assert.equal(ownedVitality(acquired).hp,3);

// The actual authored roster uses automatic acquisition. Prove retroactive
// application on the acquisition level and the +1 delta on later levels.
let found=0;
for(const start of createStarterRoster().filter(pc=>pc.level<3)){
 let pc=start;while(pc.level<3)pc=applyPf2eLevelUp(pc);
 const before=ownedVitality(start).hp,after=ownedVitality(pc).hp;
 if(!before&&after===3){
  found++;
  const next=applyPf2eLevelUp(pc);
  assert.equal(ownedVitality(next).hp,4);
  const removed:CharacterSheet={...pc,feats:pc.feats.filter(f=>f.publishedFeatSourceId!==feat?.publishedFeatSourceId),maxHp:pc.maxHp-3,currentHp:pc.maxHp-3};
  assert.equal(next.maxHp-applyPf2eLevelUp(removed).maxHp,4);
 }
}
assert.ok(found>0,'Actual roster must exercise retroactive acquisition');

const encounter:CombatEncounterData={id:'vitality-census-fixture',title:'Vitality',subtitle:'Fixture',description:'Recovery fixture',
 severity:'Low',xpReward:0,gridWidth:12,gridHeight:12,ambientLight:'bright',terrainTiles:[],pcSpawns:[{x:1,y:1},{x:2,y:1}],enemies:[]};
const actors=initializeCombatants([tough,base],encounter,[]);
const owner=actors.find(a=>a.sourceCharacterId===tough.id)!;
assert.ok(owner);
assert.equal(owner.maxHp,tough.maxHp);
assert.equal(ownedRecoveryCheckDC(owner,2),11);
assert.equal(ownedRecoveryCheckDC({...owner,feats:[]},2),12);
assert.equal(ownedRecoveryDcReduction({...owner,side:'enemy'}),0);
assert.equal(ownedRecoveryCheckDC({...owner,feats:[{...feat!,sourceBook:'Wrong source'}]},2),12);
const dying:Combatant={...owner,currentHp:0,defeated:false,conditions:[{name:'Dying',value:2},{name:'Unconscious'}]};
const snapshot={revision:0,state:actors.map(a=>a.id===dying.id?dying:a),receipts:[]};
const result=executeEndTurn(snapshot,endTurnRequest('vitality-recovery',dying.id,'check'),{turnOwnerId:dying.id,round:1},0,{next:()=>0.5});
const receipt=result.snapshot.receipts.find(r=>r.request.id==='vitality-recovery');
assert.ok(receipt,JSON.stringify(result));
assert.equal(receipt.events.find(e=>e.type==='turn.recover')?.data.dc,11);
console.log('Owned vitality: builder, source acquisition, level deltas, Pathbuilder slicing, authored roster and actual native recovery passed');
