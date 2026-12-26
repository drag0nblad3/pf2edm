import assert from 'node:assert/strict';
import {createRecommendedDraft,buildCharacterSheetFromDraft} from '../src/lib/pf2eBuilderData';
import {classifyImportedFeat} from '../src/lib/pf2eCompendium';
import {initializeCombatants} from '../src/lib/combatEngine';
import {instantiateCreature} from '../src/lib/bestiary';
import {initialCombatantSnapshot} from '../src/lib/rules/integration/basicCombatActions';
import {publishedMonsterSaveCandidates,routePublishedMonsterSave} from '../src/lib/rules/integration/publishedMonsterSaveAbilities';
import {settleTurnBoundary} from '../src/lib/rules/integration/turnBoundary';
import {compiledSaveActivities} from '../src/lib/rules/imports/compiledSaveActivities';
import {PUT_OFF_CHOICE} from '../src/lib/rules/combat/suppressedEffects';
import {PUT_OFF_SAVE} from '../src/lib/rules/integration/nativeSaveResponses';
import type {CombatEncounterData,Combatant,GridTile} from '../src/types/pf2e';

// Double Take: a trickster bard looks away from a visual effect it failed against, and meets it at the start of its next turn.
const double=classifyImportedFeat('Double Take','Class',2);
assert.equal(double.publishedFeatSourceId,PUT_OFF_SAVE.id);
function board(creature:string,ability:string,level:number){
 const draft=createRecommendedDraft('Bard',level),sheet=buildCharacterSheetFromDraft({...draft,attachCompanion:false,playerSubclass:'Trickster Muse'} as typeof draft);
 const encounter:CombatEncounterData={id:'put-off',title:'',subtitle:'',description:'',severity:'Low',xpReward:0,gridWidth:14,gridHeight:14,terrainTiles:[],pcSpawns:[{x:1,y:1}],ambientLight:'bright',
  enemies:[instantiateCreature({compendiumId:creature,id:'foe',spawnX:3,spawnY:1})]};
 const actors=initializeCombatants([sheet],encounter,[]);
 const bard:Combatant={...actors.find(a=>a.side==='pc')!,heroPoints:0,reactionAvailable:true,saves:{fortitude:5,reflex:5,will:5},currentHp:60,maxHp:60,feats:[double]};
 const foe:Combatant={...actors.find(a=>a.side==='enemy')!,actionsRemaining:3};
 const row=[...compiledSaveActivities].find(r=>r.parentId===creature&&r.name===ability)!;
 const strike={encounter,tileMap:new Map<string,GridTile>(),lightSources:[],darknessZones:[],round:1,turnOwnerId:foe.id,nowSeconds:36000,defensiveWindows:true,outcomeWindows:true};
 return {bard,foe,row,strike};
}
/** The creature uses the ability; `answer` settles the offer when it comes. */
function use(b:ReturnType<typeof board>,natural:number,answer:boolean,bard=b.bard){
 const start=initialCombatantSnapshot([bard,b.foe]);
 const id='creature:'+b.row.parentId;void id;
 const actionId=b.row.id;
 const request=[...publishedMonsterSaveCandidates(start,b.foe.id,actionId,b.strike)][0];
 assert.ok(request,'the creature can use it');
 const rng={next:()=>(natural-.5)/20};
 let routed=routePublishedMonsterSave(start,request,b.strike,rng);
 assert.ok(routed.kind==='native',JSON.stringify(routed).slice(0,300));
 let offered=false;
 while(routed.kind==='native'&&routed.result.status==='pending'){
  const choice=routed.result.pending.choices.find(c=>c.actionId===PUT_OFF_CHOICE);
  offered||=!!choice;
  routed=routePublishedMonsterSave(routed.result.snapshot,request,b.strike,rng,{id:'answer',transactionId:request.id,windowId:routed.result.snapshot.pending!.windowId,choiceId:answer&&choice?choice.id:null} as never);
 }
 assert.ok(routed.kind==='native'&&routed.result.status==='completed',JSON.stringify({...routed,result:{...(routed as {result:object}).result,snapshot:0}}).slice(0,500));
 return {state:(routed.result as {snapshot:{state:Combatant[]}}).snapshot.state,offered};
}
const who=(state:readonly Combatant[],id:string)=>state.find(c=>c.id===id)!;
const names=(c:Combatant)=>c.conditions.map(k=>k.name+(k.value??''));
const nextTurn=(b:ReturnType<typeof board>,state:Combatant[])=>settleTurnBoundary(state,b.foe.id,1,new Set([b.foe.id]),{sizeGeometry:{encounter:b.strike.encounter,tileMap:b.strike.tileMap}}).state;
{ // Conditions only.
 const b=board('pathfinder-monster-core-2:RcUtyItT8AAKVpXM','Strobe',7),id=b.bard.id,failing=b.row.mechanics!.dc-8;
 const plain=use(b,failing,false);assert.ok(plain.offered);
 assert.ok(names(who(plain.state,id)).includes('Dazzled'));
 const later=use(b,failing,true),held=who(later.state,id);
 assert.deepEqual(names(held).filter(n=>n!=='Suppressed Effect'),[],'nothing touches it yet');
 assert.equal(held.reactionAvailable,false);assert.ok(held.daily?.classFeatureDailyUses?.includes(PUT_OFF_SAVE.id));
 const turn=nextTurn(b,later.state),struck=who(turn,id);
 assert.ok(struck.conditions.some(c=>c.name==='Dazzled'));assert.ok(!names(struck).includes('Suppressed Effect'));
 assert.equal(struck.actionsRemaining,1,'Stunned 2, as on a critical failure, costs two actions');
 const away=who(nextTurn(b,later.state.map(c=>c.id===id?{...c,x:12}:c)),id);
 assert.deepEqual([away.actionsRemaining,names(away)],[3,[]],'out of its range by then');
 const blind=who(nextTurn(b,later.state.map(c=>c.id===id?{...c,conditions:[...c.conditions,{name:'Blinded' as const}]}:c)),id);
 assert.deepEqual([blind.actionsRemaining,names(blind)],[3,['Blinded']],'it cannot see it');
 for(const [change,why] of [[{daily:held.daily},'once a day'],[{reactionAvailable:false},'it is a reaction'],[{feats:[]},'needs the feat']] as const)assert.equal(use(b,failing,true,{...b.bard,...change} as Combatant).offered,false,why);
 assert.equal(use(b,1,true).offered,false,'not on a critical failure');assert.equal(use(b,15,true,{...b.bard,saves:{fortitude:15,reflex:15,will:15}}).offered,false,'nor on a success');
}
{ // Damage waits as well, and is doubled when it lands.
 const b=board('pathfinder-monster-core-2:ZTH7qmzEVshknw41','Celestial Flare',2),id=b.bard.id,failing=b.row.mechanics!.dc-8;
 const plain=use(b,failing,false),later=use(b,failing,true),hurt=(s:readonly Combatant[])=>60-who(s,id).currentHp;
 assert.ok(hurt(plain.state)>0);assert.equal(hurt(later.state),0);
 const turn=nextTurn(b,later.state);
 assert.equal(hurt(turn),2*hurt(plain.state));
 assert.ok(names(who(turn,id)).includes('Blinded'));
 assert.equal(hurt(nextTurn(b,later.state.map(c=>c.id===id?{...c,x:12}:c))),0);
}
console.log('put-off saves passed');
