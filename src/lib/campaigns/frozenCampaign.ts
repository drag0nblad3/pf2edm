import {hazardPartyEffectClock,routineCompiledEffects} from './hazardEffectProjection';
import {advanceCombatOwnedEffects} from '../rules/integration/liveCompiledEffects';
import {projectHazardCampaignActors,canUseHazardToolkit,hazardDispelChoices} from './hazardCampaignActors';
import type {CharacterSheet,Combatant,CombatEncounterData,ExplorationScene,SessionModule} from '../../types/pf2e';
import archive from '../../data/compendium/source-databases/hazards-001.json';
import {STARSTONE_LATER_HAZARD_BINDINGS} from '../../data/campaigns/starstone/hazardPlacements';
import {bindFrozenHazard} from '../rules/exploration/frozenHazard';
import {executeHazardRoutine,type RoutineEncounterState,type RoutineEncounterAuthority} from '../rules/exploration/hazardRoutineTransactions';
import type {RuleSnapshot} from '../rules/core/transactions';
import type {ActionRequest,RandomSource} from '../rules/core/contracts';
import {ordinaryHazardActor} from './sideOfficeHazard';
import {preparePaidHazardDispel} from '../rules/exploration/paidHazardDispel';
import {buildCastOptions} from '../spellcasting';
import {ownedToolkit} from '../equipmentToolkits';
import {ensureCharacterInventory} from '../inventorySynthesis';
import {advanceElapsedConditions} from '../rules/integration/elapsedConditions';
import {defaultAncestrySize,creatureDistanceFt,buildTileMap} from '../rules/combat/gridGeometry';
import {checkCreatureLine} from '../rules/combat/visibility';
import {advanceMinutes,gameTimeTicks} from '../restTracking';
import {hazardPartyLevel,hazardResolutionXp} from './hazardRewards';
import {loadSessionProgress,saveSessionProgress,type SavedSessionProgress} from './sessionProgress';
import {replaceCampaignStorage} from './indexedSaveStorage';
import {equalJson} from '../rules/core/predicates';
import type {Json} from '../rules/core/contracts';

export const frozenSceneId='node-s18-frozen-stacks-explore';
const placementId='hazard-s18-frozen-moment',doneFlag='hazard-overcome:'+placementId;
const origin={x:10,y:4,zFt:0};
const board={id:'archive-alcove',gridWidth:14,gridHeight:10,terrainTiles:[]} as unknown as CombatEncounterData;
export interface FrozenEncounter{
 scoutId:string;
 snapshot:RuleSnapshot<RoutineEncounterState>;
 effectNowSeconds?:number;
}
export type FrozenAction={kind:'touch'|'disable';actorId:string}|{kind:'counteract';actorId:string;targetId:string;key:string;rank:number}|{kind:'wait'};
function area(scene:ExplorationScene|undefined){
 if(scene?.id!==frozenSceneId)return;
 const placement=scene.hazardPlacements?.find(p=>p.id===placementId);
 const binding=placement&&STARSTONE_LATER_HAZARD_BINDINGS[placement.id];
 const value=binding&&placement&&bindFrozenHazard(placement,(archive.records as Record<string,unknown>)[placement.sourceId],binding);
 return value&&placement?{placement,definition:{kind:'frozen' as const,value}}:undefined;
}
const clock=(p:SavedSessionProgress)=>gameTimeTicks(p.restClock!.totalMinutes)*6;
const rosterId=(a:Combatant)=>a.sourceCharacterId??'';
const done=(p:SavedSessionProgress)=>p.sessionFlags.includes(doneFlag);
const discovered=(p:SavedSessionProgress)=>p.simpleHazardStates?.[placementId]?.phase==='discovered';
const effectClock=(p:SavedSessionProgress,party:readonly CharacterSheet[])=>hazardPartyEffectClock(party,p.restClock);
const project=(p:SavedSessionProgress,party:readonly CharacterSheet[],scoutId:string)=>{
 const expected=routineCompiledEffects(p.partyCompiledEffects??{},party,effectClock(p,party));
 return projectHazardCampaignActors(p,party,(pc,i)=>pc.id===scoutId?origin:{x:1,y:i+1,zFt:0})?.map(a=>({...a,compiledEffects:expected[rosterId(a)]}));
};
export function frozenChoices(scene:ExplorationScene,p:SavedSessionProgress,party:readonly CharacterSheet[]){
 const bound=area(scene);
 if(!bound||done(p)||p.currentNodeId!==scene.id||!p.restClock||
  Object.values(p.squeezeProgress??{}).some(s=>s.stuck)||Object.values(p.simpleHazardStates??{}).some(s=>s.phase==='trigger-pending'))return [];
 const e=p.frozenEncounter,active=e?.snapshot.state.routine;
 const actors=e?.snapshot.state.combatants??project(p,party,'');
 if(!actors)return [];
 const options:{action:FrozenAction;label:string}[]=[];
 if(active?.kind==='frozen'){
  for(const actor of actors)for(const target of active.value.targets){
   const victim=actors.find(a=>a.id===target.actorId);
   if(!victim||creatureDistanceFt(actor,victim)>120||checkCreatureLine(actor,victim,buildTileMap(board.terrainTiles)).blocked)continue;
   for(const cast of hazardDispelChoices(actor))options.push({action:{kind:'counteract',actorId:rosterId(actor),targetId:victim.id,...cast},label:actor.name+' · Dispel Magic (rank '+cast.rank+') on '+victim.name});
  }
  options.push({action:{kind:'wait'},label:'Advance 6 seconds'});
 }else{
  for(const actor of actors){
   const pc=party.find(pc=>pc.id===rosterId(actor));
   if(!pc)continue;
   options.push({action:{kind:'touch',actorId:pc.id},label:pc.name+' · Touch alcove object'});
   if(!discovered(p))continue;
   if((pc.skills.thievery?.profRank??0)>=8&&canUseHazardToolkit(pc,p))options.push({action:{kind:'disable',actorId:pc.id},label:pc.name+' · Disable a Device (DC 38)'});
   for(const cast of hazardDispelChoices(actor))options.push({action:{kind:'counteract',actorId:pc.id,targetId:placementId,...cast},label:pc.name+' · Dispel Magic (rank '+cast.rank+')'});
  }
 }
 return options;
}
const eq=(a:unknown,b:unknown)=>equalJson(JSON.parse(JSON.stringify(a??null)) as Json,JSON.parse(JSON.stringify(b??null)) as Json);
export function frozenCheckpointIssue(session:SessionModule,p:SavedSessionProgress,partyIds:readonly string[]){
 const e=p.frozenEncounter;
 if(!e)return;
 const scene=session.nodes[p.currentNodeId],bound=scene?.type==='exploration'?area(scene):undefined;
 const snapshot=e.snapshot,r=snapshot?.state?.routine;
 if(!bound||done(p)||!p.restClock||!partyIds.includes(e.scoutId)||!snapshot||snapshot.pending||!Array.isArray(snapshot.receipts)||
  snapshot.revision!==snapshot.receipts.length||r?.kind!=='frozen'||r.value.placementId!==placementId||!r.value.targets.length||
  !Array.isArray(snapshot.state.combatants)||snapshot.state.combatants.length!==partyIds.length||
  new Set(snapshot.state.combatants.map(a=>rosterId(a))).size!==partyIds.length||
  snapshot.state.combatants.some(a=>!partyIds.includes(rosterId(a))||a.id!=='comb-pc-'+rosterId(a)||a.currentHp!==p.partyHp[rosterId(a)]||
   !eq(a.conditions,p.partyConditions?.[rosterId(a)]??[])||a.spellcasters&&!eq(a.spellcasters,p.partyCasters?.[rosterId(a)]))||
  new Set(r.value.targets.map(t=>t.actorId)).size!==r.value.targets.length||
  r.value.targets.some(t=>!Number.isSafeInteger(t.nextSaveSeconds)||t.nextSaveSeconds<0||!Number.isSafeInteger(t.nextSaveSeconds+bound.definition.value.intervalSeconds)||
   !snapshot.state.combatants.some(a=>a.id===t.actorId&&a.conditions.some(c=>c.name==='Action Restriction'&&c.sourceId===bound.placement.sourceId&&c.applicationId===r.value.transactionId))))return 'Invalid Frozen Moment checkpoint';
 try{
  if(e.effectNowSeconds!==undefined&&(!Number.isSafeInteger(e.effectNowSeconds)||e.effectNowSeconds<clock(p)))return 'Invalid Frozen Moment effect clock';
  const expected=routineCompiledEffects(p.partyCompiledEffects??{},partyIds.map(id=>({id})),e.effectNowSeconds);
  if(snapshot.state.combatants.some(a=>!eq(a.compiledEffects,expected[rosterId(a)])))return 'Invalid Frozen Moment effect projection';
 }catch{return 'Invalid Frozen Moment effect inventory';}
}
/** This is an optional standalone scene: the selected scout approaches the
 * object; other agents wait 45 feet away with clear line of effect. Each
 * paid attempt is a six-second exploration activity. No free repeat rolls. */
export function planFrozenAction(session:SessionModule,progress:SavedSessionProgress,party:readonly CharacterSheet[],action:FrozenAction,tx:string,random:RandomSource){
 const scene=session.nodes[progress.currentNodeId],bound=scene?.type==='exploration'?area(scene):undefined;
 if(!bound||scene?.type!=='exploration'||!tx||frozenCheckpointIssue(session,progress,party.map(p=>p.id))||
  !frozenChoices(scene,progress,party).some(c=>eq(c.action,action)))return;
 const p=structuredClone(progress),prior=p.frozenEncounter;
 if(prior&&prior.effectNowSeconds!==undefined&&prior.effectNowSeconds!==effectClock(p,party))return;
 const now=()=>effectClock(p,party)??clock(p);
 const scoutId=prior?.scoutId??(action.kind==='touch'||action.kind==='disable'?action.actorId:'');
 const projected=prior?.snapshot.state.combatants??project(p,party,scoutId);
 if(!projected)return;
 let snapshot:RuleSnapshot<RoutineEncounterState>=prior?.snapshot??{revision:0,receipts:[],state:{combatants:projected,disabled:false}};
 const casterId=action.kind==='wait'?'':('comb-pc-'+action.actorId);
 const authority:RoutineEncounterAuthority={encounter:board,responsesAuthorized:true,turnOwnerId:casterId,round:1,nowSeconds:now(),
  triggerCell:'10,4',triggerArea:['10,4'],touchedBy:scoutId?'comb-pc-'+scoutId:undefined,
  disableAccess:a=>discovered(p)&&rosterId(a)===scoutId,
  counteractAccess:(a,targetId)=>{const target=snapshot.state.combatants.find(c=>c.id===targetId);
   return target?creatureDistanceFt(a,target)<=120&&!checkCreatureLine(a,target,buildTileMap(board.terrainTiles)).blocked:discovered(p)&&targetId===placementId;}};
 const request=(id:string,actionId:string,actorId:string,targetIds:string[],choices:ActionRequest['choices']={}):ActionRequest=>({id,actionId,actorId,targetIds,choices:{placementId,...choices}});
 const execute=(r:ActionRequest)=>{
  const result=executeHazardRoutine(snapshot,bound.definition,r,snapshot.revision,authority,random);
  if(!result)return;
  snapshot=result.snapshot;return result.receipt;
 };
 if(action.kind==='touch'){
  if(!execute(request(tx,'hazard:trigger',placementId,[])))return;
 }else if(action.kind==='disable'){
  const result=execute(request(tx,'hazard:disable',casterId,[placementId],{statistic:'thievery'}));
  if(!result)return;
  if(result.events.some(e=>e.type==='check.degree'&&e.data.degree==='criticalFailure')&&!execute(request(tx+':trigger','hazard:trigger',placementId,[])))return;
 }else if(action.kind==='counteract'){
  if(!execute(request(tx,'hazard:counteract',casterId,[action.targetId],{optionKey:action.key,rank:action.rank})))return;
 }
 p.restClock=advanceMinutes(p.restClock!,.1,'Frozen Moment');
 authority.nowSeconds=now();
 // Only the authoritative game-time boundary can trigger another Will save.
 let active=snapshot.state.routine,elapsedIndex=0;
 while(active?.kind==='frozen'&&active.value.targets.some(t=>t.nextSaveSeconds<=authority.nowSeconds)){
  // Every boundary owns a separate native receipt. Ordinary six-second
  // actions reach at most one minute boundary; older overdue schedules
  // catch up in chronological order without resetting the original clock.
  if(!execute(request(tx+':elapsed:'+elapsedIndex++,'hazard:elapsed',placementId,[])))return;
  active=snapshot.state.routine;
 }
 // Exploration activity window ends after its six-second cost. This restores
 // only ordinary action availability; spell slots and condition state persist.
 const actors=snapshot.state.combatants.map(a=>({...advanceCombatOwnedEffects(a,{kind:'time',nowSeconds:authority.nowSeconds}),actionsRemaining:3,conditions:advanceElapsedConditions(a.conditions,authority.nowSeconds)}));
 snapshot={...snapshot,state:{...snapshot.state,combatants:actors}};
 const r=snapshot.state.routine,overcome=snapshot.state.disabled||r?.kind==='frozen'&&!r.value.targets.length;
 for(const actor of actors){
  const id=rosterId(actor);
  p.partyHp[id]=actor.currentHp;
  p.partyConditions={...p.partyConditions,[id]:actor.conditions};
  if(actor.spellcasters)p.partyCasters={...p.partyCasters,[id]:actor.spellcasters};
 }
 if(overcome){
  p.sessionFlags=[...p.sessionFlags,doneFlag];
  p.simpleHazardStates={...p.simpleHazardStates,[placementId]:{placementId,sourceId:bound.placement.sourceId,phase:'disabled'}};
  const xp=hazardResolutionXp(bound.placement,hazardPartyLevel(p,party)!);
  if(xp&&!p.xpLedger?.some(x=>x.id==='xp-hazard-'+placementId))p.xpLedger=[...(p.xpLedger??[]),{id:'xp-hazard-'+placementId,label:bound.placement.name+' — hazard overcome',xp,category:'combat'}];
  p.frozenEncounter=undefined;
 }else if(r?.kind==='frozen')p.frozenEncounter={scoutId,snapshot,effectNowSeconds:effectClock(p,party)};
 return p;
}
export async function commitFrozenAction(campaignId:string,session:SessionModule,expected:SavedSessionProgress,party:readonly CharacterSheet[],action:FrozenAction,tx:string,random:RandomSource){
 let result:SavedSessionProgress|undefined;
 await replaceCampaignStorage(draft=>{
  const live=loadSessionProgress(campaignId,session,draft);
  if(!live||!eq(live,expected))throw Error('Stale Frozen Moment checkpoint');
  result=planFrozenAction(session,live,party,action,tx,random);
  if(!result)throw Error('Frozen Moment action unavailable');
  saveSessionProgress(campaignId,session,result,draft);
 });
 return result!;
}
