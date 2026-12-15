import {hazardPartyEffectClock,routineCompiledEffects} from './hazardEffectProjection';
import {ancestryHauntBenefit} from '../ancestryCombatPassives';
import {resolveCombatSkillCheck,resolveCombatPerceptionCheck} from '../rules/combat/statistics';
import {liveCompiledModifiers} from '../rules/integration/liveCompiledEffects';
import {ownedToolkit,toolkitCheckModifier} from '../equipmentToolkits';
import {executeBasicAction,standRequest,moveRequest} from '../rules/integration/basicCombatActions';
import {buildTileMap} from '../rules/combat/gridGeometry';
import type {CharacterSheet,Combatant,ExplorationScene,SessionModule} from '../../types/pf2e';
import archive from '../../data/compendium/source-databases/hazards-001.json';
import {STARSTONE_LATER_HAZARD_BINDINGS} from '../../data/campaigns/starstone/hazardPlacements';
import {bindRoutineDefinition,executeHazardRoutine,type RoutineEncounterState,type RoutineEncounterAuthority} from '../rules/exploration/hazardRoutineTransactions';
import {commitResolution,type RuleSnapshot} from '../rules/core/transactions';
import type {ActionRequest,RandomSource,RuleEvent,Json} from '../rules/core/contracts';
import {checkedDie,dieRollerFromRandom} from '../rules/resolution/checks';
import {combatActionRestrictions} from '../rules/integration/combatConditionProjection';
import {livingHazardTarget,flatHazardBoardValid,actorsOnHazardArea,mapHazardEmanation} from '../rules/exploration/hazardBoardGeometry';
import {observeSpatialOccupancy,spatialDwell} from '../rules/combat/spatialOccupancy';
import {orderInitiativeSlots} from '../rules/combat/initiativeOrder';
import {beginRearmCooldown,rearmReady} from '../rules/effects/rearmLifecycle';
import {creatureDistanceFt} from '../rules/combat/gridGeometry';
import {projectHazardCampaignActors,canUseHazardToolkit,hazardDispelChoices} from './hazardCampaignActors';
import {chamberBoard,galleryBoard,hazardCenter,hazardCell,initialChamberPosition,chamberTriggerCells,cardinalDirections,ordinaryHazardStride,chooseHauntPath,type Cardinal} from './complexHazardGeometry';
import {startHazardPcTurn,endHazardPcTurn,advanceHazardPcClock} from './complexHazardTurns';
import {settledEncounterVitality} from '../rules/integration/sessionVitality';
import {advanceMinutes,gameTimeTicks} from '../restTracking';
import {creatureXp} from '../pf2eRules';
import {hazardPartyLevel} from './hazardRewards';
import {loadSessionProgress,saveSessionProgress,type SavedSessionProgress} from './sessionProgress';
import {replaceCampaignStorage} from './indexedSaveStorage';
import {equalJson} from '../rules/core/predicates';

export interface ComplexHazardEncounter{
 placementId:string;sceneId:string;
 snapshot:RuleSnapshot<RoutineEncounterState>;
 order:string[];cursor:number;round:number;message:string;
 /** Absolute campaign time of the persisted effect projection, if known. */
 effectNowSeconds?:number;
}
export type ComplexHazardAction={kind:'enter'}|{kind:'pre-disable';actorId:string}|{kind:'pre-counteract';actorId:string;key:string;rank:number}|
 {kind:'disable';stat:'thievery'|'religion'}|{kind:'stride';direction:Cardinal}|{kind:'end'}|{kind:'stand'};
function area(scene:ExplorationScene|undefined){
 const p=scene?.hazardPlacements?.find(p=>p.id==='hazard-s14-royal-flensing-blades'||p.id==='hazard-s22-memorial-symphony');
 const binding=p&&STARSTONE_LATER_HAZARD_BINDINGS[p.id],d=p&&binding&&bindRoutineDefinition(p,(archive.records as Record<string,unknown>)[p.sourceId],binding);
 if(!p||!d||d.kind==='frozen')return;
 return {placement:p,definition:d,board:d.kind==='moving'?chamberBoard:galleryBoard};
}
type Bound=NonNullable<ReturnType<typeof area>>;
const rosterId=(a:Combatant)=>a.sourceCharacterId??'';
const flag=(id:string)=>'hazard-overcome:'+id;
const clock=(p:SavedSessionProgress)=>gameTimeTicks(p.restClock!.totalMinutes)*6;
const effectClock=(p:SavedSessionProgress,party:readonly Pick<CharacterSheet,'sessionEffectClock'>[])=>hazardPartyEffectClock(party,p.restClock);
const eq=(a:unknown,b:unknown)=>equalJson(JSON.parse(JSON.stringify(a??null)) as Json,JSON.parse(JSON.stringify(b??null)) as Json);
function rearmed(bound:Bound,p:SavedSessionProgress){
 const state=p.simpleHazardStates?.[bound.placement.id];
 return bound.definition.kind==='echo'&&state?.phase==='cooldown'&&state.sourceId===bound.placement.sourceId&&state.placementId===bound.placement.id&&!!p.restClock&&rearmReady(state,clock(p),bound.definition.value.resetSeconds);
}
const finished=(s:RoutineEncounterState)=>s.disabled||s.routine?.kind==='echo'&&s.routine.value.ended;
const current=(e:ComplexHazardEncounter)=>e.order[e.cursor];
const able=(a:Combatant)=>!a.defeated&&a.currentHp>0&&!a.conditions.some(c=>['Unconscious','Dying','Confused','Fleeing','Controlled','Paralyzed','Petrified'].includes(c.name));
const permitted=(a:Combatant,id:string,traits:string[])=>able(a)&&!combatActionRestrictions(a,{id,traits}).length;
function readyDisable(bound:Bound,p:SavedSessionProgress,party:readonly CharacterSheet[],a:Combatant,stat:'thievery'|'religion',active:boolean){
 const d=bound.definition;
 const evidence=d.kind==='moving'?d.value.evidence.disable.find(e=>e.statistic===stat):stat==='thievery'?d.value.evidence.disable[active?1:0]:undefined;
 const pc=party.find(pc=>pc.id===rosterId(a));
 if(!pc||!evidence||a.actionsRemaining<2||(a.skillRanks?.[stat]??-1)<evidence.minimumRank||
  !permitted(a,stat==='thievery'?'disable-a-device':'weaken-haunt',stat==='thievery'?['manipulate']:['concentrate']))return false;
 if(stat==='thievery'&&!canUseHazardToolkit(pc,p))return false;
 // Adjust blades / pierce larynx requires reach. Religion can weaken the
 // haunt within the authored preparation chamber, not from the next scene.
 const r=p.complexHazardEncounter?.snapshot.state.routine;
 const [x,y]=r?.kind==='moving'?r.value.positionId.split(',').map(Number):[hazardCenter.x,hazardCenter.y];
 return stat==='religion'?creatureDistanceFt(a,hazardCenter)<=30:creatureDistanceFt(a,{x,y,zFt:0})<=5;
}
export function complexHazardChoices(scene:ExplorationScene,p:SavedSessionProgress,party:readonly CharacterSheet[]){
 const bound=area(scene);
 if(!bound||p.currentNodeId!==scene.id||!p.restClock||(p.sessionFlags.includes(flag(bound.placement.id))||p.simpleHazardStates?.[bound.placement.id]?.phase==='cooldown')&&!rearmed(bound,p)||p.frozenEncounter||p.pitEncounter&&!p.pitEncounter.resolved||
  Object.values(p.squeezeProgress??{}).some(s=>s.stuck)||Object.values(p.simpleHazardStates??{}).some(s=>s.phase==='trigger-pending'))return [];
 const e=p.complexHazardEncounter,options:{action:ComplexHazardAction;label:string}[]=[];
 if(e){
  const actors=e.snapshot.state.combatants,a=actors.find(a=>a.id===current(e));
  if(!a||!actors.some(able))return [];
  options.push({action:{kind:'end'},label:'End '+a.name+"'s turn"});
  if(!able(a)||a.actionsRemaining<1)return options;
  if(a.conditions.some(c=>c.name==='Prone')){
   if(permitted(a,'stand',['move']))options.unshift({action:{kind:'stand'},label:'Stand'});
   return options;
  }
  for(const stat of ['thievery','religion'] as const)if(!finished(e.snapshot.state)&&readyDisable(bound,p,party,a,stat,true))options.unshift({action:{kind:'disable',stat},label:stat==='religion'?'Weaken the Haunt (Religion, 2 actions)':'Disable a Device (2 actions)'});
  if(permitted(a,'stride',['move']))for(const dir of cardinalDirections)if(ordinaryHazardStride(bound.board,actors,a,dir.name))options.unshift({action:{kind:'stride',direction:dir.name},label:'Stride '+dir.name});
  return options;
 }
 const now=effectClock(p,party);
 const actors=projectHazardCampaignActors(p,party,initialChamberPosition,undefined,now,'routine');
 if(!actors)return [];
 if(actors.filter(a=>bound.definition.kind==='moving'||livingHazardTarget(a)).length>=3)options.push({action:{kind:'enter'},label:bound.definition.kind==='moving'?'Enter preparation chamber together':'Enter gallery together and remain for 6 seconds'});
 if(bound.definition.kind==='echo'&&(p.simpleHazardStates?.[bound.placement.id]?.phase==='discovered'||rearmed(bound,p))){
  for(const a of actors){
   const pc=party.find(pc=>pc.id===rosterId(a))!;
   if(livingHazardTarget(a)&&(a.skillRanks?.thievery??0)>=6&&canUseHazardToolkit(pc,p))options.push({action:{kind:'pre-disable',actorId:pc.id},label:pc.name+' · Pierce larynx (DC 42)'});
   for(const cast of hazardDispelChoices(a))options.push({action:{kind:'pre-counteract',actorId:pc.id,...cast},label:pc.name+' · Dispel Magic (rank '+cast.rank+')'});
  }
 }
 return options;
}
export function complexHazardCheckpointIssue(session:SessionModule,p:SavedSessionProgress,ids:readonly string[]){
 const e=p.complexHazardEncounter;
 if(!e)return;
 const node=session.nodes[e.sceneId],bound=node?.type==='exploration'?area(node):undefined,s=e.snapshot,r=s?.state?.routine;
 if(!bound||p.currentNodeId!==e.sceneId||e.placementId!==bound.placement.id||p.sessionFlags.includes(flag(e.placementId))||!p.restClock||
  !s||s.pending||!Array.isArray(s.receipts)||s.revision!==s.receipts.length||!r||r.kind!==bound.definition.kind||r.value.placementId!==e.placementId||finished(s.state)&&s.state.combatants.some(able)&&!s.state.combatants.some(a=>!a.defeated&&a.conditions.some(c=>c.name==='Persistent Damage'))||
  !Array.isArray(s.state.combatants)||s.state.combatants.length!==ids.length||new Set(s.state.combatants.map(rosterId)).size!==ids.length||
  s.state.combatants.some(a=>!ids.includes(rosterId(a))||a.id!=='comb-pc-'+rosterId(a)||(a.defeated?0:a.currentHp)!==p.partyHp[rosterId(a)]||!eq(a.conditions,p.partyConditions?.[rosterId(a)]??[])||a.spellcasters&&!eq(a.spellcasters,p.partyCasters?.[rosterId(a)]))||
  !Array.isArray(e.order)||e.order.length!==ids.length+1||new Set(e.order).size!==e.order.length||!e.order.includes(e.placementId)||
  e.order.some(id=>id!==e.placementId&&!s.state.combatants.some(a=>a.id===id))||!Number.isSafeInteger(e.cursor)||e.cursor<0||e.cursor>=e.order.length||
  !Number.isSafeInteger(e.round)||e.round<1||!flatHazardBoardValid({encounter:bound.board,responsesAuthorized:true},s.state.combatants))return 'Invalid complex hazard checkpoint';
 try{
  if(e.effectNowSeconds!==undefined&&(!Number.isSafeInteger(e.effectNowSeconds)||e.effectNowSeconds<clock(p)))return 'Invalid complex hazard effect clock';
  const expected=routineCompiledEffects(p.partyCompiledEffects??{},ids.map(id=>({id})),e.effectNowSeconds);
  if(s.state.combatants.some(a=>!eq(a.compiledEffects,expected[rosterId(a)])))return 'Invalid complex hazard effect projection';
 }catch{return 'Invalid complex hazard effect inventory';}
}
export function planComplexHazardAction(session:SessionModule,progress:SavedSessionProgress,party:readonly CharacterSheet[],action:ComplexHazardAction,tx:string,random:RandomSource){
 const node=session.nodes[progress.currentNodeId],bound=node?.type==='exploration'?area(node):undefined;
 if(!bound||node?.type!=='exploration'||!tx||complexHazardCheckpointIssue(session,progress,party.map(p=>p.id))||!complexHazardChoices(node,progress,party).some(c=>eq(c.action,action)))return;
 const p=structuredClone(progress),d=bound.definition,id=bound.placement.id,roll=dieRollerFromRandom(random);
 const old=p.complexHazardEncounter;
 if(old?.effectNowSeconds!==undefined&&old.effectNowSeconds!==effectClock(p,party))return;
 if(!old&&rearmed(bound,p)){
  p.sessionFlags=p.sessionFlags.filter(f=>f!==flag(id));
  p.simpleHazardStates={...p.simpleHazardStates,[id]:{placementId:id,sourceId:bound.placement.sourceId,phase:'discovered'}};
 }
 const now=()=>effectClock(p,party);
 const projected=old?undefined:projectHazardCampaignActors(p,party,(pc,i)=>action.kind==='enter'?initialChamberPosition(pc,i):'actorId' in action&&pc.id===action.actorId?hazardCenter:{x:29,y:i+1,zFt:0});
 const expected=routineCompiledEffects(p.partyCompiledEffects??{},party,now());
 const projection=old?.snapshot.state.combatants??projected?.map(a=>({...a,compiledEffects:expected[rosterId(a)]}));
 if(!projection)return;
 let snapshot:RuleSnapshot<RoutineEncounterState>=old?.snapshot??{revision:0,receipts:[],state:{combatants:projection,disabled:false}};
 let e:ComplexHazardEncounter=old??{placementId:id,sceneId:node.id,snapshot,order:[],cursor:0,round:1,message:''};
 let serial=0;
 let entryEvidence:Pick<RoutineEncounterAuthority,'enteredActorId'|'dwell'>={};
 const authority=():RoutineEncounterAuthority=>({encounter:bound.board,responsesAuthorized:true,turnOwnerId:current(e)??'',round:e.round,nowSeconds:now()??clock(p),
  triggerCell:hazardCell,triggerArea:chamberTriggerCells,...entryEvidence,
  disableAccess:(actor,stat)=>readyDisable(bound,{...p,complexHazardEncounter:snapshot.state.routine?{...e,snapshot}:undefined},party,actor,stat,!!snapshot.state.routine),
  disableModifier:(actor,stat,base)=>{
   const pc=party.find(pc=>pc.id===rosterId(actor)),kit=pc&&stat==='thievery'?ownedToolkit([pc],'thievery'):undefined;
   const traits=archive.records[bound.placement.sourceId as keyof typeof archive.records]?.system.traits.value as readonly string[]|undefined;
   const support=pc?ancestryHauntBenefit(pc,traits).disableModifiers:[];
   return pc&&kit?toolkitCheckModifier({...pc,currentHp:actor.currentHp,persistentConditions:actor.conditions,explorationCompiledEffects:undefined},'thievery',kit,[...support,...liveCompiledModifiers(actor,stat,undefined,{nowSeconds:now()})],'disable-a-device'):support.length?resolveCombatSkillCheck(actor,stat,support,'rolled-skill',stat==='thievery'?'disable-a-device':'weaken-haunt',undefined,{nowSeconds:now()}).total:base;
  },
  counteractAccess:(actor,target)=>target===id&&creatureDistanceFt(actor,hazardCenter)<=120});
 const request=(actionId:string,actorId:string,targets:string[]=[],choices:ActionRequest['choices']={}):ActionRequest=>({id:tx+':'+(++serial),actionId,actorId,targetIds:targets,choices:{placementId:id,...choices}});
 const publish=(actors:Combatant[],actionId:string,actorId:string,eventType:RuleEvent['type'])=>{
  const req=request(actionId,actorId);
  const event:RuleEvent={id:req.id+':event',type:eventType,transactionId:req.id,actorId,actionId,targetIds:[],data:{round:e.round}};
  const source={id:bound.placement.sourceId,kind:'hazard' as const,name:bound.placement.name};
  const changes=actors.filter(a=>!eq(a,snapshot.state.combatants.find(c=>c.id===a.id))).map(a=>({id:req.id+':'+a.id,type:'hazard.actor-settlement',entityId:a.id,source,data:{actor:JSON.parse(JSON.stringify(a)) as Json}}));
  const result=commitResolution(snapshot,{...snapshot.state,combatants:actors},req,{events:[event],changes,trace:[]},'completed');
  snapshot=result.snapshot;e.snapshot=snapshot;
 };
 const execute=(actionId:string,actorId:string,targets:string[]=[],choices:ActionRequest['choices']={})=>{
  const r=executeHazardRoutine(snapshot,d,request(actionId,actorId,targets,choices),snapshot.revision,authority(),random);
  if(!r)return;
  snapshot=r.snapshot;e.snapshot=snapshot;
  return r.receipt;
 };
 const advanceEntryClock=()=>{
  const seconds=now();
  if(seconds===undefined||!snapshot.state.combatants.some(a=>a.compiledEffects))return;
  const next=advanceHazardPcClock(snapshot.state.combatants,seconds);
  if(!eq(next,snapshot.state.combatants))publish(next,'hazard:clock',id,'exploration.elapsed');
 };
 const roundAdvance=()=>{
  e.cursor++;if(e.cursor>=e.order.length){e.cursor=0;e.round++;p.restClock=advanceMinutes(p.restClock!,.1,bound.placement.name+' round');
   publish(advanceHazardPcClock(snapshot.state.combatants,now()??clock(p)),'hazard:clock',id,'exploration.elapsed');}
 };
 // Each initiative slot is processed once. Hazard moves are automatically
 // settled through the same receipt-backed engine, not manually rolled.
 const nextPc=()=>{
  for(let n=0;n<=e.order.length;n++){
   const owner=current(e);
   if(owner===id){
    if(finished(snapshot.state)){roundAdvance();continue;}
    if(!execute('hazard:turn',id))return false;
    if(d.kind==='moving'){
     let r=snapshot.state.routine;
     while(r?.kind==='moving'&&r.value.actionsRemaining>0&&snapshot.state.combatants.some(a=>!a.defeated)){
      const path=chooseHauntPath(authority(),snapshot.state.combatants,d.value,r.value);
      if(!path||!execute('hazard:move',id,[],{path}))return false;
      r=snapshot.state.routine;
     }
    }
    if(!snapshot.state.combatants.some(able))return true;
    if(finished(snapshot.state)&&!snapshot.state.combatants.some(a=>!a.defeated&&a.conditions.some(c=>c.name==='Persistent Damage')))return true;
    roundAdvance();
   }else{
    const a=snapshot.state.combatants.find(a=>a.id===owner);
    if(!a)return false;
    if(a.defeated){roundAdvance();continue;}
    publish(startHazardPcTurn(snapshot.state.combatants,owner,roll),'hazard:pc-start',owner,'turn.start');
    return true;
   }
  }
  return true;
 };
 if(!old){
  if(action.kind==='enter'){
   // The authored entry action moves the party from outside this optional
   // chamber into the projected legal positions. Observe that boundary,
   // then the uninterrupted wait (no intervening movement in this action).
   const members=()=>d.kind==='moving'?actorsOnHazardArea(authority(),snapshot.state.combatants,chamberTriggerCells):
    mapHazardEmanation(authority(),snapshot.state.combatants,hazardCenter,d.value.radiusFt,true)?.recipients.map(r=>r.actorId);
   const before=observeSpatialOccupancy(id,undefined,[],clock(p)),entered=members();
   const entry=before&&entered&&observeSpatialOccupancy(id,before.state,entered,clock(p));
   if(!entry)return;
   p.restClock=advanceMinutes(p.restClock!,.1,'Enter '+bound.placement.name);
   advanceEntryClock();
   const remaining=members(),elapsed=remaining&&observeSpatialOccupancy(id,entry.state,remaining,clock(p));
   if(!elapsed)return;
   if(d.kind==='moving'){
    const entrant=entry.entered.at(d.value.triggerCount-1);
    if(!entrant)return;
    entryEvidence={enteredActorId:entrant};
   }else{
    const dwell=spatialDwell(elapsed.state,d.value.triggerSeconds);
    if(!dwell||dwell.actorIds.length<d.value.triggerCount)return;
    entryEvidence={dwell};
   }
   if(!execute('hazard:trigger',id))return;
  }else if(action.kind==='pre-disable'||action.kind==='pre-counteract'){
   const actorId='comb-pc-'+action.actorId;e.order=[actorId];
   const receipt=action.kind==='pre-disable'?execute('hazard:disable',actorId,[id],{statistic:'thievery'}):
    execute('hazard:counteract',actorId,[id],{optionKey:action.key,rank:action.rank});
   if(!receipt)return;
   p.restClock=advanceMinutes(p.restClock!,.1,'Approach '+bound.placement.name);
   advanceEntryClock();
   // Pre-trigger critical failure releases the actual wail even with a
   // solo scout. The ordinary three-creature dwell trigger remains strict;
   // use the explicit forced trigger port for this response.
   if(receipt.events.some(e=>e.type==='check.degree'&&e.data.degree==='criticalFailure')){
    const a=authority();a.dwell={actorIds:[actorId],seconds:0};a.forcedTrigger=true;
    const triggered=executeHazardRoutine(snapshot,d,request('hazard:trigger',id),snapshot.revision,a,random);
    if(!triggered)return;snapshot=triggered.snapshot;e.snapshot=snapshot;
   }
  }else return;
  const r=snapshot.state.routine;
  if(r&&!finished(snapshot.state)){
   if(r.kind==='frozen')return;
   const entries=[{id,initiative:r.value.initiative},...snapshot.state.combatants.map(a=>({id:a.id,initiative:checkedDie(roll,20)+resolveCombatPerceptionCheck(a,{initiative:true,effectClock:{nowSeconds:now()}}).total}))];
   const ordered=orderInitiativeSlots(entries.sort((a,b)=>a.id===id?-1:b.id===id?1:a.id.localeCompare(b.id)));
   if(!ordered)return;
   e.order=ordered.map(x=>x.id);
   e.cursor=0;if(!nextPc())return;
  }
 }else{
  const actor=snapshot.state.combatants.find(a=>a.id===current(e));if(!actor)return;
  if(action.kind==='end'){
   publish(endHazardPcTurn(snapshot.state.combatants,actor.id,roll,now()),'hazard:pc-end',actor.id,'turn.end');
   roundAdvance();if(!nextPc())return;
  }else if(action.kind==='disable'){
   const receipt=execute('hazard:disable',actor.id,[id],{statistic:action.stat});
   if(!receipt)return;
   e.message=receipt.events.find(e=>e.type==='check.degree')?.data.degree?.toString()??'Disable attempt settled';
  }else if(action.kind==='stride'||action.kind==='stand'){
   const plan=action.kind==='stride'?ordinaryHazardStride(bound.board,snapshot.state.combatants,actor,action.direction):undefined;
   if(action.kind==='stride'&&!plan)return;
   const actionId=tx+':'+(++serial);
   const req=plan?moveRequest(actionId,actor.id,'stride',plan.x,plan.y,plan.path):standRequest(actionId,actor.id);
   const native=executeBasicAction({revision:snapshot.revision,receipts:snapshot.receipts,state:snapshot.state.combatants},req,snapshot.revision,
    {encounter:bound.board,tileMap:buildTileMap(bound.board.terrainTiles),nowSeconds:now()});
   if(native.revision!==snapshot.revision+1||native.pending)return;
   snapshot={revision:native.revision,receipts:native.receipts,state:{...snapshot.state,combatants:native.state}};
   e.snapshot=snapshot;
  }else return;
 }
 // Complete only when the native routine ends or is disabled; settle any
 // outstanding bleed in subsequent ordinary turns rather than discarding it.
 const over=finished(snapshot.state),hasBleed=snapshot.state.combatants.some(a=>!a.defeated&&a.conditions.some(c=>c.name==='Persistent Damage'));
 for(const actor of snapshot.state.combatants){
  const pid=rosterId(actor),v=settledEncounterVitality(actor);
  p.partyHp[pid]=v.hp;
  p.partyConditions={...p.partyConditions,[pid]:over&&!hasBleed?v.conditions:actor.conditions};
  if(actor.spellcasters)p.partyCasters={...p.partyCasters,[pid]:actor.spellcasters};
  if(actor.heroPoints!==undefined)p.partyHeroPoints={...p.partyHeroPoints,[pid]:actor.heroPoints};
 }
 if(over&&!hasBleed&&snapshot.state.combatants.some(able)){
  p.sessionFlags=[...p.sessionFlags,flag(id)];
  // Natural exhaustion recharges; a successful disable/counteract does not.
  const cooldown=d.kind==='echo'&&!snapshot.state.disabled?beginRearmCooldown(clock(p),d.value.resetSeconds):undefined;
  if(d.kind==='echo'&&!snapshot.state.disabled&&!cooldown)return;
  p.simpleHazardStates={...p.simpleHazardStates,[id]:cooldown?{placementId:id,sourceId:bound.placement.sourceId,phase:'cooldown',...cooldown}:{placementId:id,sourceId:bound.placement.sourceId,phase:'disabled'}};
  const xp=creatureXp(bound.placement.level,hazardPartyLevel(p,party)!);
  if(xp&&snapshot.state.combatants.some(able)&&!p.xpLedger?.some(x=>x.id==='xp-hazard-'+id))p.xpLedger=[...(p.xpLedger??[]),{id:'xp-hazard-'+id,label:bound.placement.name+' — hazard overcome',xp,category:'combat'}];
  p.complexHazardEncounter=undefined;
 }else if(snapshot.state.routine){
  // Keep the exact native condition applications in the active checkpoint.
  e.snapshot=snapshot;e.effectNowSeconds=now();e.message=e.message||bound.placement.name+' is active.';p.complexHazardEncounter=e;
 }
 return p;
}
export async function commitComplexHazardAction(campaignId:string,session:SessionModule,expected:SavedSessionProgress,party:readonly CharacterSheet[],action:ComplexHazardAction,tx:string,random:RandomSource){
 let result:SavedSessionProgress|undefined;
 await replaceCampaignStorage(draft=>{
  const live=loadSessionProgress(campaignId,session,draft);
  if(!live||!eq(live,expected))throw Error('Stale complex hazard checkpoint');
  result=planComplexHazardAction(session,live,party,action,tx,random);
  if(!result)throw Error('Complex hazard action unavailable');
  saveSessionProgress(campaignId,session,result,draft);
 });
 return result!;
}
