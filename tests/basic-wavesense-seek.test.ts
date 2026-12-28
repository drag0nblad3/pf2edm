import assert from 'node:assert/strict';
import type {Combatant,CombatEncounterData,GridTile} from '../src/types/pf2e';
import {hasReviewedWavesense,publishedWavesenseRange,isPublishedWaterSenseRoot,waterSenseReaches} from '../src/lib/rules/integration/impreciseWaterSense';
import {packSeekRequest} from '../src/lib/rules/integration/packAnimalSeek';
import {moveRequest,initialCombatantSnapshot,dispatchCombatAction} from '../src/lib/rules/integration/basicCombatActions';
import {unseenStateFor} from '../src/lib/rules/combat/conditionState';
const a={id:'scout',sourceEnemyId:'placed',side:'enemy',name:'Scout',x:0,y:0,zFt:0,size:'Medium',level:2,currentHp:30,maxHp:30,tempHp:0,actionsRemaining:3,attacksThisTurn:0,reactionAvailable:true,defeated:false,perception:12,vision:'darkvision',ac:16,skills:{},saves:{fortitude:8,reflex:8,will:6},weapons:[],conditions:[{name:'Blinded'}],monsterSaveRoot:{parentId:'pathfinder-monster-core:qRUezfNovWdrZtdt',revision:'7d3884d3ef447afbb4434ec4d0802cceaa615ac7',actorId:'scout',placementId:'placed'},abilities:[{name:'Wavesense (Imprecise) 30 feet',ruleSlug:'wavesense',type:'passive',actions:'free',traits:[],description:'Published rule (manual unless separately automated): [Reference: Wavesense]'}]} as unknown as Combatant;
const t={...a,id:'pc',sourceEnemyId:undefined,monsterSaveRoot:undefined,abilities:[],side:'pc',x:2,conditions:[{name:'Undetected',vsId:a.id}],skills:{stealth:0}} as Combatant;
const tiles=new Map<string,GridTile>([0,1,2].map(x=>[x+',0',{x,y:0,terrain:'water'} as GridTile]));
assert.equal(hasReviewedWavesense(a),true);
assert.equal(hasReviewedWavesense({...a,abilities:[]}),false);
assert.equal(waterSenseReaches(a,t,tiles),true);
const encounter={id:'water-seek',gridWidth:6,gridHeight:6,ambientLight:'bright',enemies:[]} as unknown as CombatEncounterData;
const run=(map:Map<string,GridTile>,observer=a,target=t)=>{
 const start=initialCombatantSnapshot([observer,target]);
 return dispatchCombatAction(start,packSeekRequest('water-seek',observer.id),0,{encounter,tileMap:map,strike:{encounter,tileMap:map,lightSources:[],darknessZones:[],round:1,turnOwnerId:observer.id,defensiveWindows:true,outcomeWindows:true}},{next:()=>0.999999});
};
const done=run(tiles);
assert.equal(done.route.route,'resolver');
assert.equal(done.snapshot.state[0].actionsRemaining,2);
assert.equal(unseenStateFor(done.snapshot.state[1],a),'hidden','even critical success is imprecise');
const gap=new Map(tiles);gap.delete('1,0');
assert.equal(waterSenseReaches(a,t,gap),false);
assert.equal(unseenStateFor(run(gap).snapshot.state[1],a),'undetected');
console.log('Ordinary native Wavesense Seek passed');
// Senses use their source radius.
import {searchCreatures,instantiateCreature} from '../src/lib/bestiary';
import {expectedMonsterSaveRoots} from '../src/lib/rules/imports/monsterSaveModifiers';
const candidates=searchCreatures().filter(c=>isPublishedWaterSenseRoot(c.id)&&c.strikes.length);
assert.ok(candidates.some(c=>c.id===a.monsterSaveRoot!.parentId));
let boundCount=0;
for(const creature of candidates){
 const placed=instantiateCreature({compendiumId:creature.id,id:'sense-source',spawnX:0,spawnY:0});
 const id='comb-en-sense-source-0';
 const root=expectedMonsterSaveRoots([placed]).get(id);
 assert.ok(root,creature.name+' source root');
 const owner={...a,id,sourceEnemyId:placed.id,monsterSaveRoot:root,abilities:placed.abilities};
 const range=publishedWavesenseRange(owner);
 if(range===undefined)continue; // custom glossary rules not admitted
 boundCount++;
 assert.equal(range,creature.senses.find(s=>s.type==='wavesense')?.range,creature.name);
 assert.equal(publishedWavesenseRange({...owner,monsterSaveRoot:{...root,placementId:'foreign'}}),undefined);
}
assert.ok(boundCount>=2,'Scout and Speaker must retain their native sense');
assert.equal(publishedWavesenseRange(a),30);
const longWater=new Map<string,GridTile>(Array.from({length:9},(_,x)=>[x+',0',{x,y:0,terrain:'water'} as GridTile]));
assert.equal(waterSenseReaches(a,{...t,x:7},longWater,35),true);
assert.equal(waterSenseReaches(a,{...t,x:7},longWater,30),false);
console.log('Published wavesense primitive reads acquired source range, with ordinary connected-water detection and no creature allowlist. Bound roots:',boundCount);
import {publishedScentRange,isReviewedScentRoot,wolfRootId,guardDogRootId,direWolfRootId,giantRatRootId,giantMorayRootId} from '../src/lib/rules/integration/packAnimals';
const oldScentRoots=[wolfRootId,guardDogRootId,direWolfRootId,giantRatRootId,giantMorayRootId];
for(const id of oldScentRoots)assert.ok(isReviewedScentRoot(id),'Previously supported scent must remain source-bound: '+id);
const additional=searchCreatures().find(c=>!oldScentRoots.includes(c.id)&&isReviewedScentRoot(c.id)&&c.strikes.length&&c.senses.some(s=>s.type==='scent'&&(s.range??0)>=10));
assert.ok(additional,'Published scent must admit more than the historical five roots');
const scentPlaced=instantiateCreature({compendiumId:additional.id,id:'scent-source',spawnX:0,spawnY:0});
const scentId='comb-en-scent-source-0',scentRoot=expectedMonsterSaveRoots([scentPlaced]).get(scentId);
assert.ok(scentRoot);
const scentOwner={...a,id:scentId,sourceEnemyId:scentPlaced.id,monsterSaveRoot:scentRoot,abilities:scentPlaced.abilities};
assert.equal(publishedScentRange(scentOwner),additional.senses.find(s=>s.type==='scent')?.range);
const scentPrey={...t,conditions:[{name:'Undetected' as const,vsId:scentId}]};
const scented=run(new Map(),scentOwner,scentPrey);
assert.equal(scented.route.route,'resolver');
assert.equal(scented.snapshot.state[0].actionsRemaining,2);
assert.equal(unseenStateFor(scented.snapshot.state[1],scentOwner),'hidden');
assert.equal(publishedScentRange({...scentOwner,monsterSaveRoot:undefined}),undefined);
console.log('Ordinary source-bound scent enables native Seek for an additional published creature: '+additional.name);
import {packTargetKnown,packSeekCandidates,hasReviewedEnemySeek} from '../src/lib/rules/integration/packAnimalSeek';
import {decideEnemyAction} from '../src/lib/rules/combat/enemyAI';
const ordinary={...a,id:'ordinary-guard',sourceEnemyId:undefined,monsterSaveRoot:undefined,abilities:[],conditions:[],vision:'normal' as const};
const concealedPrey={...t,conditions:[{name:'Undetected' as const,vsId:ordinary.id}]};
const sightGeometry={encounter,tileMap:new Map<string,GridTile>(),strike:{encounter,tileMap:new Map<string,GridTile>(),lightSources:[],darknessZones:[],round:1,turnOwnerId:ordinary.id,defensiveWindows:true,outcomeWindows:true}};
assert.equal(hasReviewedEnemySeek(ordinary),true);
assert.equal(hasReviewedEnemySeek({...ordinary,side:'pc'}),false);
assert.equal(packTargetKnown(ordinary,concealedPrey),false);
assert.equal(packSeekCandidates(ordinary,[ordinary,concealedPrey],sightGeometry.strike)[0]?.precise,true);
assert.equal(decideEnemyAction(ordinary,[ordinary,concealedPrey],encounter,sightGeometry.tileMap,1,[],[],sightGeometry).type,'pack-seek');
const sight=run(new Map(),ordinary,concealedPrey);
assert.equal(sight.route.route,'resolver');
assert.equal(sight.snapshot.state[0].actionsRemaining,2);
assert.equal(unseenStateFor(sight.snapshot.state[1],ordinary),null);
const blinded={...ordinary,conditions:[{name:'Blinded' as const}]};
assert.equal(packSeekCandidates(blinded,[blinded,concealedPrey],sightGeometry.strike).length,0);
assert.equal(unseenStateFor(run(new Map(),blinded,concealedPrey).snapshot.state[1],blinded),'undetected');
console.log('Ordinary enemy sight-based Seek uses the same action and detection settlement as published senses.');
import {publishedTremorsenseRange,groundSenseReaches} from '../src/lib/rules/integration/impreciseGroundSense';
// Actual campaign roots: Session 7 Snapping Flytrap, Session 8 Shriezyx,
// Session 9 Young Adamantine Dragon. No hard-coded runtime creature list.
for(const [root,range] of [['pathfinder-monster-core:vRAdYovWcy2euwuL',30],['pathfinder-monster-core-2:RGxxXsAMHngLOsCk',30],['pathfinder-monster-core:CXoAvRxBt3bJ5IZQ',60]] as const){
 const placed=instantiateCreature({compendiumId:root,id:'tremor-source',spawnX:0,spawnY:0});
 const id='comb-en-tremor-source-0',grant=expectedMonsterSaveRoots([placed]).get(id);
 assert.ok(grant);
 const owner={...a,id,sourceEnemyId:placed.id,monsterSaveRoot:grant,abilities:placed.abilities};
 assert.equal(publishedTremorsenseRange(owner),range,root);
 assert.equal(publishedTremorsenseRange({...owner,monsterSaveRoot:undefined}),undefined);
 const prey={...t,conditions:[{name:'Undetected' as const,vsId:id}]};
 assert.equal(groundSenseReaches(owner,prey,new Map(),range),true);
 const result=run(new Map(),owner,prey);
 assert.equal(result.route.route,'resolver');
 assert.equal(result.snapshot.state[0].actionsRemaining,2);
 assert.equal(unseenStateFor(result.snapshot.state[1],owner),'hidden');
 assert.equal(groundSenseReaches(owner,{...prey,conditions:[{name:'Flying'}]},new Map(),range),false);
 assert.equal(groundSenseReaches(owner,prey,tiles,range),false);
}
console.log('Three published campaign tremorsense roots share native imprecise Seek.');
import {createRecommendedDraft,buildCharacterSheetFromDraft} from '../src/lib/pf2eBuilderData';
import {constructChoiceOptions,constructCombatFacts,createPrototypeConstruct,BREAKTHROUGH_INNOVATION,REVOLUTIONARY_INNOVATION} from '../src/lib/rules/integration/constructCompanion';
import {constructTremorsenseRange} from '../src/lib/rules/integration/impreciseGroundSense';
import {directClassFeatureRecords} from '../src/lib/compendium/directClassFeatureGrants';
import {OFFENSIVE_BOOST} from '../src/lib/rules/integration/inventorOffensiveBoost';
for(const level of [1,7,15] as const){
 const draft=createRecommendedDraft('Inventor',1);
 const choice=constructChoiceOptions.find(c=>c.extra==='Medium:slashing:'+(level===1?'sensory-array':'accelerated-mobility'))!;
 assert.ok(choice);
 const picks=draft.taggedClassChoices!.map(c=>c.flag==='innovation'?{...c,value:choice.label}:c);
 const base=buildCharacterSheetFromDraft({...draft,taggedClassChoices:picks});
 const original=base.companions?.find(c=>c.constructPrototype);assert.ok(original);
 const selected=level===1?picks:[...picks,{sourceId:BREAKTHROUGH_INNOVATION,flag:'breakthroughModification',value:level===7?'Sensory Array':'Durable Construction'},...(level===15?[{sourceId:OFFENSIVE_BOOST,flag:'offensiveBoostDamage',value:'Ignition (fire)'},{sourceId:REVOLUTIONARY_INNOVATION,flag:'revolutionaryModification',value:'Sensory Array'}]:[])];
 const feats=directClassFeatureRecords('Inventor',level,selected).records;
 const prototype=createPrototypeConstruct(original.id,original.name,level,choice.choice,0,level===7?'sensory-array':level===15?'durable-construction':undefined,level===15,level===15?'sensory-array':undefined);
 const sheet={...base,level,feats,companions:[prototype]};
 assert.equal(prototype.vision,'darkvision');
 const owner:Combatant={...a,id:'comb-pc-'+sheet.id,side:'pc',className:'Inventor',level,feats:sheet.feats,monsterSaveRoot:undefined,sourceEnemyId:undefined,abilities:[],conditions:[],x:0,y:1};
 const comp:Combatant={...a,...constructCombatFacts(sheet,prototype),id:'comb-comp-'+prototype.id,side:'pc',masterCombatantId:owner.id,companionKind:'minion',level,commandedThisTurn:true,actionsRemaining:2,monsterSaveRoot:undefined,sourceEnemyId:undefined,abilities:[],perception:prototype.perception,currentHp:prototype.maxHp,maxHp:prototype.maxHp};
 const target:Combatant={...t,side:'enemy',conditions:[{name:'Undetected',vsId:comp.id}]};
 const geometry={...sightGeometry,strike:{...sightGeometry.strike,turnOwnerId:owner.id}};
 assert.equal(constructTremorsenseRange(comp,[owner,comp]),30);
 assert.equal(constructTremorsenseRange(comp,[comp]),undefined);
 if(level>1)assert.equal(constructTremorsenseRange({...comp,level:level-1},[owner,comp]),undefined);
 const state=[owner,comp,target];
 assert.equal(packSeekCandidates(comp,state,geometry.strike)[0]?.precise,false);
 const request=packSeekRequest('construct-seek',comp.id);
 const result=dispatchCombatAction(initialCombatantSnapshot(state),request,0,geometry,{next:()=>0.999999});
 assert.ok(result.route.route==='resolver'&&result.route.result.status==='completed',JSON.stringify(result.route));
 assert.equal(result.snapshot.state[0].actionsRemaining,3);
 assert.equal(result.snapshot.state[1].actionsRemaining,1);
 assert.equal(unseenStateFor(result.snapshot.state[2],comp),'hidden');
 assert.equal(unseenStateFor(result.snapshot.state[2],owner),null);
 const uncommanded=initialCombatantSnapshot([owner,{...comp,commandedThisTurn:false},target]);
 assert.equal(dispatchCombatAction(uncommanded,request,0,geometry,{next:()=>0.999999}).snapshot.revision,0);
}
import {createFamiliar} from '../src/lib/pf2eCompanions';
import {initializeCombatants} from '../src/lib/rules/combat/encounterInitialization';
import {resolveTerrainContact} from '../src/lib/rules/integration/terrainContactResolution';
{
 const pc=buildCharacterSheetFromDraft(createRecommendedDraft('Wizard',2));
 const pet=createFamiliar(pc.level,pc.ac);
 for(const ability of ['Scent','Tremorsense','Wavesense','Soul Sight','Echolocation']){
  const party=initializeCombatants([{...pc,companions:[{...pet,dailyAbilities:[ability,'Damage Avoidance (Reflex)']}]}],{...encounter,pcSpawns:[{x:0,y:1}],terrainTiles:[]},[]);
  const owner=party[0];
  const observer:Combatant={...party.find(c=>c.companionKind==='familiar')!,x:0,y:0,commandedThisTurn:true,actionsRemaining:2,conditions:[{name:'Blinded'}]};
  const target:Combatant={...t,side:'enemy',conditions:[{name:'Undetected',vsId:observer.id}]};
  const tileMap=ability==='Wavesense'?tiles:new Map<string,GridTile>();
  const g={encounter,tileMap,strike:{...sightGeometry.strike,tileMap,turnOwnerId:owner.id}};
  const request=packSeekRequest('fam-seek',observer.id);
  const seek=(actor:Combatant)=>dispatchCombatAction(initialCombatantSnapshot([owner,actor,target]),request,0,g,{next:()=>0.999999}).snapshot;
  const result=seek(observer);
  assert.equal(result.state[1].actionsRemaining,1,ability);
  assert.equal(unseenStateFor(result.state[2],observer),ability==='Echolocation'?null:'hidden',ability);
  assert.equal(seek({...observer,commandedThisTurn:false}).revision,0);
  assert.equal(unseenStateFor(seek({...observer,senseRanges:undefined}).state[2],observer),'undetected');
  if(ability==='Echolocation'){
   const deaf=seek({...observer,conditions:[...observer.conditions,{name:'Deafened'}]});
   assert.equal(unseenStateFor(deaf.state[2],observer),'undetected');
   const contact=(statistic:'reflex'|'will',delta:number)=>resolveTerrainContact([observer],{
     grantId:'zone',originId:target.id,recipientId:observer.id,sourceId:'test',cells:['0,0'],formula:'1d6',damageType:'fire',
     save:{statistic,basic:true,dc:observer.saves[statistic]+delta}
   },sides=>sides===20?10:6);
   assert.equal(contact('reflex',10).check?.degree,'success');
   assert.equal(contact('reflex',10).amount,0);
   assert.equal(contact('will',10).amount,3);
   assert.equal(contact('reflex',12).amount,6);
  }
 }
}
import {independentFamiliarRequest,minionCommandRequest} from '../src/lib/rules/integration/minionCommand';
import {createSessionRecoveryActions} from '../src/lib/campaigns/sessionRecovery';
import {newRestClock} from '../src/lib/restTracking';
import type {DailyResources,SessionNode} from '../src/types/pf2e';
import type {CompanionHpByOwner} from '../src/lib/campaigns/companionVitality';
{
 const sheet=buildCharacterSheetFromDraft(createRecommendedDraft('Wizard',2));
 const pet={...createFamiliar(sheet.level,sheet.ac),dailyAbilities:['Independent','Focused Rejuvenation']};
 const pc={...sheet,companions:[pet],focusPointsMax:1};
 const party=initializeCombatants([pc],{...encounter,pcSpawns:[{x:0,y:1}],terrainTiles:[]},[]);
 const owner=party[0],fam=party.find(c=>c.companionKind==='familiar')!;
 const g={...sightGeometry,strike:{...sightGeometry.strike,turnOwnerId:owner.id}};
 const start=initialCombatantSnapshot(party);
 const request=independentFamiliarRequest('independent',owner.id,fam.id);
 const free=dispatchCombatAction(start,request,0,g,{next:()=>0.5}).snapshot;
 assert.equal(free.state[0].actionsRemaining,owner.actionsRemaining);
 assert.equal(free.state[1].actionsRemaining,1);
 assert.equal(free.state[1].commandedThisTurn,false);
 const used=dispatchCombatAction(free,packSeekRequest('independent-seek',fam.id),free.revision,g,{next:()=>0.5}).snapshot;
 assert.equal(used.state[1].actionsRemaining,0);
 for(const req of [independentFamiliarRequest('again',owner.id,fam.id),minionCommandRequest('command',owner.id,fam.id)]){
  assert.equal(dispatchCombatAction(used,req,used.revision,g,{next:()=>0.5}).snapshot.revision,used.revision);
 }
 assert.equal(dispatchCombatAction(initialCombatantSnapshot([owner,{...fam,independentFamiliar:false}]),request,0,g,{next:()=>0.5}).snapshot.revision,0);
 const noop=()=>{};
 for(const hp of [0,3,pet.maxHp-1]){
  let health:CompanionHpByOwner={[pc.id]:{[pet.id]:hp}};
  let daily:Record<string,DailyResources>={};
  let hpById={[pc.id]:pc.maxHp-1};
  const recovering={...pc,companions:[{...pet,dailyAbilities:['Focused Rejuvenation','Restorative Familiar']}]};
  const recovery=()=>createSessionRecoveryActions({party:[recovering],currentNode:{id:'rest',type:'exploration',restAvailability:'short_only'} as SessionNode,
   restClock:newRestClock(),shortRestsAtNode:{},partyHp:hpById,partyFocus:{[pc.id]:1},partyDaily:daily,partyConditions:{},partyShieldHp:{},partyCasters:{},
   partyCompanionHp:health,setPartyCompanionHp:f=>{health=typeof f==='function'?f(health):f;},
   setRestClock:noop,setPartyHp:f=>{hpById=typeof f==="function"?f(hpById):f;},setPartyFocus:noop,setPartyDaily:f=>{daily=typeof f==="function"?f(daily):f;},setPartyConditions:noop,setPartyShieldHp:noop,setPartyCasters:noop,
   setShortRestsAtNode:noop,setBattleMedicineImmunity:noop,setRecoveryLog:noop,setConfirmDailyRest:noop,setDailyPrep:noop});
  recovery().handleShortRest();
  recovery().handleRestorativeFamiliar(pc.id);
  assert.equal(hpById[pc.id],hp===0?pc.maxHp-1:pc.maxHp);
  assert.equal(!!daily[pc.id]?.restorativeFamiliarUsed,hp>0);
  hpById[pc.id]=pc.maxHp-2;
  recovery().handleRestorativeFamiliar(pc.id);
  assert.equal(hpById[pc.id],pc.maxHp-2);
  assert.equal(health[pc.id][pet.id],hp===0?0:Math.min(pet.maxHp,hp+2));
 }
}
import {toggleFamiliarSpace} from '../src/lib/rules/integration/familiarSpace';
import {applyCombatDamage} from '../src/lib/rules/integration/combatDamage';
import {applyCombatConditionGrants} from '../src/lib/rules/integration/combatConditionGrants';
import {spellAreaTargets} from '../src/lib/rules/integration/spellTargeting';
import {updateLegacyCombatants} from '../src/lib/rules/integration/basicCombatState';
import {footprintCells} from '../src/lib/rules/combat/gridGeometry';
import {familiarFocusRequest,restorativeRequest} from '../src/lib/rules/integration/minionCommand';
import {settleEncounter} from '../src/lib/rules/integration/encounterSettlement';
import {familiarFocusAvailable,refreshDailyResources,restorativeFamiliarDice} from '../src/lib/dailyResources';
{
 const sheet=buildCharacterSheetFromDraft(createRecommendedDraft('Wizard',4));
 const pet={...createFamiliar(4,sheet.ac),dailyAbilities:['Restorative Familiar','Familiar Focus']};
 const pc={...sheet,companions:[pet],focusPointsMax:2,focusPointsCurrent:0,currentHp:sheet.maxHp-12};
 const board={...encounter,pcSpawns:[{x:0,y:1}],terrainTiles:[]};
 const [master,petActor]=initializeCombatants([pc],board,[]);
 const fam={...petActor,x:master.x,y:master.y};
 const g={...sightGeometry,encounter:board,strike:{...sightGeometry.strike,encounter:board,turnOwnerId:master.id}};
 const command=dispatchCombatAction(initialCombatantSnapshot([master,fam]),minionCommandRequest('cmd',master.id,fam.id),0,g,{next:()=>0.5}).snapshot;
 const [owner,ready]=command.state;
 const heal=(actor:Combatant,recipient=owner)=>dispatchCombatAction(initialCombatantSnapshot([recipient,actor]),restorativeRequest('restore',actor.id,recipient.id),0,g,{next:()=>0.5});
 for(const invalid of [fam,{...ready,x:owner.x+1},{...ready,actionsRemaining:1},{...ready,restorativeFamiliarDice:undefined}]){
   assert.equal(heal(invalid).snapshot.revision,0);
 }
 const focus=(actor:Combatant,recipient=owner)=>dispatchCombatAction(initialCombatantSnapshot([recipient,actor]),familiarFocusRequest('focus',actor.id,recipient.id),0,g,{next:()=>0.5}).snapshot;
 const toggle=(actors:Combatant[])=>toggleFamiliarSpace(actors,master.id,fam.id,board,g.tileMap);
 const far=[master,{...fam,x:5}];
 assert.equal(toggle(far),far);
 const tucked=toggle([master,{...fam,x:1}]);
 assert.equal(tucked[1].mergedFamiliar,true);
 assert.deepEqual(footprintCells(tucked[1]),[]);
 const area={shape:'burst' as const,sizeFt:10,origin:master,aim:master,cells:new Set([master.x+','+master.y])};
 assert.deepEqual(spellAreaTargets(area,tucked,'foe').map(a=>a.id),[master.id]);
 const hit=(actors:Combatant[])=>applyCombatDamage(actors,{targetId:fam.id,rawDamage:5,damageType:'fire'},master.id,()=>1);
 assert.equal(hit(tucked).damage,0);
 const legacy=updateLegacyCombatants(initialCombatantSnapshot(tucked),actors=>actors.map(a=>a.id===fam.id?{...a,currentHp:0,defeated:true}:a));
 assert.equal(legacy.state[1].currentHp,fam.currentHp);
 assert.equal(legacy.state[1].defeated,false);
 assert.equal(applyCombatConditionGrants(tucked[1],[{name:'Drained',value:2}]),tucked[1]);
 const ordered=dispatchCombatAction(initialCombatantSnapshot(tucked),minionCommandRequest('merged-command',master.id,fam.id),0,g,{next:()=>0.5}).snapshot;
 const [leader,hidden]=ordered.state;
 assert.equal(hidden.actionsRemaining,2);
 assert.equal(heal(hidden,leader).snapshot.state[0].currentHp,Math.min(leader.maxHp,leader.currentHp+10));
 assert.equal(focus(hidden,leader).state[0].focusPointsCurrent,1);
 for(const request of [packSeekRequest('hidden-seek',fam.id),moveRequest('hidden-move',fam.id,'stride',2,1)]){
  assert.equal(dispatchCombatAction(ordered,request,ordered.revision,g,{next:()=>0.5}).snapshot.revision,ordered.revision);
 }
 const moved=updateLegacyCombatants(ordered,actors=>actors.map(a=>a.id===master.id?{...a,x:3}:a));
 assert.equal(moved.state[1].x,3);
 const separate=toggle(moved.state);
 assert.equal(separate[1].mergedFamiliar,false);
 assert.equal(separate[1].x,3);
 assert.equal(separate[1].actionsRemaining,2);
 assert.equal(hit(separate).damage,5);
 const focused=focus({...ready,x:owner.x+1});
 assert.equal(focused.state[0].focusPointsCurrent,1);
 assert.equal(focused.state[1].actionsRemaining,0);
 assert.equal(focus(ready,focused.state[0]).revision,0);
 assert.equal(focus({...ready,actionsRemaining:1}).revision,0);
 assert.equal(focus(ready,{...owner,focusPointsCurrent:2}).revision,0);
 assert.equal(focus(ready,{...owner,daily:{familiarFocusDay:1}}).revision,0);
 assert.equal(familiarFocusAvailable(pc,focused.state[0].daily,1),false);
 assert.equal(familiarFocusAvailable(pc,refreshDailyResources(pc,focused.state[0].daily),2),true);
 const result=heal(ready);
 assert.equal(result.snapshot.state[0].currentHp,master.currentHp+10,JSON.stringify(result.route).slice(0,400));
 assert.equal(result.snapshot.state[1].actionsRemaining,0);
 assert.equal(result.snapshot.state[0].actionsRemaining,master.actionsRemaining-1);
 assert.equal(heal(ready,result.snapshot.state[0]).snapshot.revision,0);
 const end=settleEncounter({party:[pc],combatants:result.snapshot.state,initialRestrictedAuthority:new Map(),encounter:board,
  completedObjectiveIds:[],battleOutcome:'victory',round:2,consumablesUsedByPc:{},adjudicationNotes:[]});
 assert.ok(end.ok);
 const daily=end.payload.dailyByPc?.[pc.id];
 assert.equal(daily?.restorativeFamiliarUsed,true);
 assert.equal(restorativeFamiliarDice(pc,daily),0);
 assert.equal(restorativeFamiliarDice(pc,refreshDailyResources(pc,daily)),2);
}
import {checkFamiliarUtilities} from './basic-familiar-utility.cases';
checkFamiliarUtilities(encounter,sightGeometry);


import {classifyImportedFeat as fanFeat} from '../src/lib/pf2eCompendium';
{
 const root=fanFeat('Fan Dancer Dedication','Archetype',2),petal=fanFeat('Petal Step','Archetype',4);
 const dancer={...t,level:4,conditions:[],feats:[root,petal]};
 assert.equal(groundSenseReaches(a,dancer,new Map(),30),false);
 assert.equal(groundSenseReaches(a,{...dancer,feats:[petal]},new Map(),30),true);
 assert.equal(groundSenseReaches(a,{...dancer,level:3},new Map(),30),true);
 assert.equal(groundSenseReaches(a,{...dancer,feats:[root,petal,petal]},new Map(),30),true);
}

// Eidolon Seek uses the summoner's shared action pool and does not turn
// an imprecise sense into precise detection.
{
 const owner={...t,id:'summoner',className:'Summoner',conditions:[],actionsRemaining:3};
 const eidolon:Combatant={...a,id:'eidolon',side:'pc',monsterSaveRoot:undefined,sourceEnemyId:undefined,abilities:[],masterCombatantId:owner.id,companionKind:'eidolon',actionsRemaining:0,commandedThisTurn:false,senseRanges:{wavesense:30,tremorsense:30},aquaticBreathing:'amphibious',alternateSpeeds:{swim:25}};
 const foe:Combatant={...t,id:'eidolon-prey',side:'enemy',conditions:[{name:'Undetected',vsId:eidolon.id}]};
 const g={encounter,tileMap:tiles,strike:{encounter,tileMap:tiles,lightSources:[],darknessZones:[],round:1,turnOwnerId:owner.id,defensiveWindows:true,outcomeWindows:true}};
 const result=dispatchCombatAction(initialCombatantSnapshot([owner,eidolon,foe]),packSeekRequest('eidolon-seek',eidolon.id),0,g,{next:()=>.99});
 assert.equal(result.snapshot.state[0].actionsRemaining,2);
 assert.equal(result.snapshot.state[1].actionsRemaining,0);
 assert.equal(unseenStateFor(result.snapshot.state[2],eidolon),'hidden');
}

// Shared Perception owns Seek's exact state/distance bonuses. Neither an
// initiative check nor a passive DC should acquire them, and the older
// player-facing adapter should not add a second copy.
import {resolveCombatPerceptionCheck,resolveCombatPerceptionDC,resolveSeekPerception} from '../src/lib/rules/combat/statistics';
import {streetWatcherRootId,hasReviewedKeenEyes} from '../src/lib/rules/integration/keenEyes';
{
 const placed=instantiateCreature({compendiumId:streetWatcherRootId,id:'keen-eyes-source',spawnX:0,spawnY:0});
 const id='comb-en-keen-eyes-source-0',root=expectedMonsterSaveRoots([placed]).get(id);
 assert.ok(root);
 const owner:Combatant={...ordinary,id,sourceEnemyId:placed.id,monsterSaveRoot:root,abilities:placed.abilities};
 assert.ok(hasReviewedKeenEyes(owner));
 const plain={...owner,abilities:[]};
 const context={action:'seek' as const,seekTarget:{distanceFt:10,state:'undetected',traits:['humanoid']}};
 assert.equal(resolveCombatPerceptionCheck(owner,context).total-resolveCombatPerceptionCheck(plain,context).total,2);
 assert.equal(resolveCombatPerceptionCheck(owner,{...context,seekTarget:{...context.seekTarget,distanceFt:35}}).total,resolveCombatPerceptionCheck(plain,context).total);
 assert.equal(resolveCombatPerceptionCheck(owner,{...context,initiative:true}).total,resolveCombatPerceptionCheck(plain,{...context,initiative:true}).total);
 assert.equal(resolveCombatPerceptionDC(owner).dc,resolveCombatPerceptionDC(plain).dc);
 const seeker:Combatant={...ordinary,side:'pc',sourceCharacterId:'elf',playerAncestry:'Elf',playerHeritage:'Whisper Elf'};
 const comparison={...seeker,playerHeritage:undefined};
 assert.equal(resolveCombatPerceptionCheck(seeker,context).total-resolveCombatPerceptionCheck(comparison,context).total,2);
 assert.equal(resolveSeekPerception(seeker,'target',{distanceFt:10,state:'undetected'}).total-resolveSeekPerception(comparison,'target',{distanceFt:10,state:'undetected'}).total,2);
 assert.equal(resolveCombatPerceptionCheck(seeker,{...context,action:undefined}).total,resolveCombatPerceptionCheck(comparison,{...context,action:undefined}).total);
 assert.equal(resolveCombatPerceptionCheck({...seeker,conditions:[{name:'Deafened'}]},context).total,resolveCombatPerceptionCheck({...comparison,conditions:[{name:'Deafened'}]},context).total);
}

import {classifyImportedFeat} from '../src/lib/pf2eCompendium';
import {impreciseArchetypeSense} from '../src/lib/rules/combat/visibility';
import {encounterHideShelter,hideRequest} from '../src/lib/rules/integration/combatHide';
import {detectionFor} from '../src/lib/rules/combat/stealthDetection';
{
 const bloodsense=classifyImportedFeat('Bloodsense','Skill',7);
 assert.equal(bloodsense.publishedFeatSourceId,'feats:QRL79whClQDHljoi');
 const scout={...a,id:'blood-scout',sourceEnemyId:undefined,monsterSaveRoot:undefined,abilities:[],side:'pc' as const,level:7,feats:[bloodsense]};
 const foe={...t,id:'blood-foe',side:'enemy' as const,traits:['humanoid'],conditions:[{name:'Undetected' as const,vsId:scout.id}]};
 const map=new Map<string,GridTile>();
 assert.equal(impreciseArchetypeSense(scout,foe,map),'bloodsense');
 assert.equal(unseenStateFor(run(map,scout,foe).snapshot.state[1],scout),'hidden');
 for(const bloodless of [{...foe,immunities:['bleed']},{...foe,traits:['construct']},{...foe,x:4}]){
  assert.equal(impreciseArchetypeSense(scout,bloodless,map),undefined);
  assert.equal(unseenStateFor(run(map,scout,bloodless).snapshot.state[1],scout),'undetected');
 }
 assert.equal(impreciseArchetypeSense({...scout,feats:[]},foe,map),undefined);
 assert.equal(impreciseArchetypeSense(scout,foe,new Map([['1,0',{x:1,y:0,terrain:'wall'}]])),undefined);
}
{
 const stalker={...classifyImportedFeat('Terrain Stalker','Skill',1),extra:'underbrush'};
 const vanish=classifyImportedFeat('Vanish Into the Land','Skill',7);
 const scout={...t,side:'pc' as const,id:'terrain-hero',level:7,x:0,conditions:[],vision:'darkvision' as const,skills:{stealth:20,survival:6},skillRanks:{stealth:6 as const,survival:2 as const},feats:[stalker,vanish]};
 const foe={...a,id:'terrain-foe',x:4,conditions:[],perception:0};
 const map=new Map<string,GridTile>([['0,0',{x:0,y:0,terrain:'difficult',movementTerrainCause:'underbrush'}]]);
 const strike={encounter,tileMap:map,lightSources:[],darknessZones:[],round:1,turnOwnerId:scout.id,defensiveWindows:true,outcomeWindows:true};
 assert.equal(encounterHideShelter([scout,foe],scout,strike)(foe).specialShelter,true);
 const hidden=dispatchCombatAction(initialCombatantSnapshot([scout,foe]),hideRequest('terrain-hide',scout.id),0,{encounter,tileMap:map,strike},{next:()=>.99});
 assert.equal(hidden.snapshot.state[0].actionsRemaining,2);
 assert.equal(detectionFor(hidden.snapshot.state[0].conditions,foe.id),'hidden');
 assert.equal(encounterHideShelter([scout,foe],{...scout,feats:[vanish]},strike)(foe).specialShelter,false);
 assert.equal(encounterHideShelter([scout,foe],scout,{...strike,tileMap:new Map()})(foe).specialShelter,false);
 const privateer={...scout,feats:[classifyImportedFeat('Undersea Privateer Dedication','Archetype',2),classifyImportedFeat('Stealthy As An Octopus','Skill',6)]};
 const water=new Map<string,GridTile>([0,1,2,3,4].map(x=>[x+',0',{x,y:0,terrain:'water'}]));
 const seaStrike={...strike,tileMap:water};
 assert.equal(encounterHideShelter([privateer,foe],privateer,seaStrike)(foe).specialShelter,true);
 const seaHidden=dispatchCombatAction(initialCombatantSnapshot([privateer,foe]),hideRequest('water-hide',scout.id),0,{encounter,tileMap:water,strike:seaStrike},{next:()=>.99});
 assert.equal(detectionFor(seaHidden.snapshot.state[0].conditions,foe.id),'hidden');
 assert.equal(encounterHideShelter([privateer,foe],privateer,seaStrike)({...foe,x:3}).specialShelter,false);
 assert.equal(encounterHideShelter([privateer,foe],privateer,seaStrike,'sneak')(foe).specialShelter,false);
 water.delete('2,0');
 assert.equal(encounterHideShelter([privateer,foe],privateer,seaStrike)(foe).specialShelter,false);
}
