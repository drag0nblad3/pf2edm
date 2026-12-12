import assert from 'node:assert/strict';
import type {Combatant,CombatEncounterData,GridTile} from '../src/types/pf2e';
import {hasReviewedWavesense,publishedWavesenseRange,isPublishedWaterSenseRoot,waterSenseReaches} from '../src/lib/rules/integration/impreciseWaterSense';
import {packSeekRequest} from '../src/lib/rules/integration/packAnimalSeek';
import {initialCombatantSnapshot,dispatchCombatAction} from '../src/lib/rules/integration/basicCombatActions';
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

// Structured senses bind their actual source radius, not a creature whitelist.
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
 for(const ability of ['Scent','Tremorsense','Wavesense','Echolocation']){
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

import {utilityRequest,LUMINOUS,EXTRA_VIAL} from '../src/lib/rules/integration/minionCommand';
import {combatLightsForState} from '../src/lib/rules/integration/wispAbilities';
import {moveRequest} from '../src/lib/rules/integration/basicCombatActions';
import {advancedAlchemyCapacity,defaultAdvancedAlchemy} from '../src/lib/alchemistClass';
{
 const sheet=buildCharacterSheetFromDraft(createRecommendedDraft('Alchemist',2));
 const pet={...createFamiliar(2,sheet.ac),dailyAbilities:['Extra Alchemy','Extra Vial']};
 const pc={...sheet,companions:[pet]};
 const cap=advancedAlchemyCapacity(sheet)+1;
 assert.equal(advancedAlchemyCapacity(pc),cap);
 assert.equal(defaultAdvancedAlchemy(pc).reduce((n,p)=>n+p.count,0),cap);
 const board={...encounter,gridWidth:14,pcSpawns:[{x:0,y:1}],terrainTiles:[]};
 const [master,fam]=initializeCombatants([pc],board,[]);
 const owner={...master,freeHands:1,daily:{...master.daily,vials:{current:1,max:4}}};
 const g={...sightGeometry,encounter:board,strike:{...sightGeometry.strike,encounter:board,turnOwnerId:owner.id}};
 const use=(a:Combatant,b:Combatant,id:string)=>dispatchCombatAction(initialCombatantSnapshot([a,b]),utilityRequest('use',id,a.id,b.id),0,g,{next:()=>0.5}).snapshot;
 const near={...fam,x:0,y:0};
 const vial=use(owner,near,EXTRA_VIAL);
 assert.equal(vial.state[0].daily?.vials?.current,2);
 assert.equal(vial.state[0].actionsRemaining,2);
 assert.equal(use(vial.state[0],near,EXTRA_VIAL).revision,0);
 assert.equal(use(owner,{...near,x:4},EXTRA_VIAL).revision,0);
 assert.equal(refreshDailyResources(pc,vial.state[0].daily).extraVialUsed,undefined);
 const [,glow]=initializeCombatants([{...pc,companions:[{...pet,dailyAbilities:['Luminous','Jet']}]}],board,[]);
 const ready={...glow,x:0,y:0,commandedThisTurn:true,actionsRemaining:2};
 const lights=combatLightsForState([],[owner,ready]);
 assert.equal(lights[0].brightRadiusFt,30);
 assert.equal(lights[0].dimRadiusFt,60);
 const off=use(owner,ready,LUMINOUS);
 assert.equal(off.state[1].actionsRemaining,1);
 assert.equal(combatLightsForState(lights,off.state).length,0);
 const on=use(owner,off.state[1],LUMINOUS);
 assert.equal(combatLightsForState(lights,on.state).length,1);
 assert.equal(on.state[1].actionsRemaining,0);
 const jump=(actor:Combatant)=>dispatchCombatAction(initialCombatantSnapshot([owner,actor]),moveRequest('jet',ready.id,'leap',6,0),0,{...g,movementConsequences:{turnOwnerId:owner.id,encounterLevel:2,hazardsDisabled:false}},{next:()=>0.5});
 assert.equal(jump({...ready,commandedThisTurn:false}).snapshot.revision,0);
 assert.equal(jump({...ready,leapDistanceFt:undefined}).snapshot.revision,0);
 const leap=jump(ready);
 assert.equal(leap.snapshot.state[1].x,6,JSON.stringify(leap.route).slice(-500));
 assert.equal(leap.snapshot.state[1].actionsRemaining,1);
 assert.equal(combatLightsForState(lights,leap.snapshot.state)[0].x,6);
}
