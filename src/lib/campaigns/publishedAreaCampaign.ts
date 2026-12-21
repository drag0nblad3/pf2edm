import type {HazardArea} from '../rules/exploration/hazardSaveEffects';
import {hazardEffectClock} from './hazardEffectProjection';
import {effectiveExplorationSkillRank} from '../rules/integration/temporaryMutagenSkills';
import {classFeatTrapDisableRank} from '../rules/combat/classFeatPassives';
import {sessionSkillModifiers} from './challengeChecks';
import {explorationSkillModifier} from '../rules/exploration/untrainedImprovisation';
import archive from '../../data/compendium/source-databases/hazards-001.json';
import type {CharacterSheet,Combatant,CombatEncounterData,ExplorationScene,SessionModule} from '../../types/pf2e';
import {STARSTONE_AREA_HAZARD_BINDINGS} from '../../data/campaigns/starstone/hazardPlacements';
import {projectHazardCampaignActors} from './hazardCampaignActors';
import {initialSimpleHazardState,restoreSimpleHazardState,disableSimpleHazard} from '../rules/exploration/hazardState';
import {bindPublishedAreaHazard,publishedAreaRecipients} from '../rules/exploration/publishedAreaHazard';
import {moveThroughPublishedAreaHazard} from '../rules/integration/publishedAreaMovement';
import {dispatchCombatAction,standRequest} from '../rules/integration/basicCombatActions';
import {buildTileMap} from '../rules/combat/gridGeometry';
import {commitResolution,type RuleSnapshot} from '../rules/core/transactions';
import {publishedAreaDisableChecks,type AreaDisableSkill} from '../rules/exploration/publishedAreaDisable';
import {settlePublishedAreaEntry} from '../rules/exploration/publishedAreaHazardTransactions';
import {dieRollerFromRandom} from '../rules/resolution/checks';
import {canUseHazardToolkit} from './hazardCampaignActors';
import {ownedToolkit,toolkitCheckModifier} from '../equipmentToolkits';
import {ordinaryHazardActor} from './sideOfficeHazard';
import {combatActionRestrictions} from '../rules/integration/combatConditionProjection';
import type {HazardSettlementState} from '../rules/exploration/hazardSettlement';
import type {Json,RandomSource} from '../rules/core/contracts';
import {equalJson} from '../rules/core/predicates';
import {settledEncounterVitality} from '../rules/integration/sessionVitality';
import {advanceMinutes,isFatiguedFromAwakeTime} from '../restTracking';
import {awardHazardResolutionXp} from './hazardRewards';
import {loadSessionProgress,saveSessionProgress,type SavedSessionProgress} from './sessionProgress';
import {replaceCampaignStorage} from './indexedSaveStorage';

export type AreaApproach={actorId:string;formation:'scout'|'close';disable?:AreaDisableSkill};
const equal=(a:unknown,b:unknown)=>equalJson(JSON.parse(JSON.stringify(a??null)) as Json,JSON.parse(JSON.stringify(b??null)) as Json);
function area(scene:ExplorationScene){
 const placements=(scene.hazardPlacements??[]).filter(p=>STARSTONE_AREA_HAZARD_BINDINGS[p.id]?.sceneId===scene.id);
 if(placements.length!==1)return;
 const placement=placements[0],binding=STARSTONE_AREA_HAZARD_BINDINGS[placement.id];
 if(placement.sourceId!==binding.sourceId||placement.complex)return;
 const board={encounter:{id:binding.boardId,gridWidth:12,gridHeight:12,terrainTiles:[]} as unknown as CombatEncounterData,responsesAuthorized:true as const,nowSeconds:undefined as number|undefined};
 const compiled=bindPublishedAreaHazard(binding,board);
 if(!compiled||compiled.triggerId!==binding.triggerId)return;
 return {placement,binding,board};
}
type Bound=NonNullable<ReturnType<typeof area>>;
function available(scene:ExplorationScene,p:SavedSessionProgress,party:readonly CharacterSheet[]){
 const bound=area(scene);
 if(!bound||scene.id!==p.currentNodeId||!p.restClock||p.frozenEncounter||p.complexHazardEncounter||p.pitEncounter&&!p.pitEncounter.resolved||
 Object.values(p.simpleHazardStates??{}).some(s=>s.phase==='trigger-pending')||Object.values(p.squeezeProgress??{}).some(s=>s.stuck)||p.simpleHazardReceipts?.[bound.placement.id])return;
 const raw=p.simpleHazardStates?.[bound.placement.id],state=raw===undefined?initialSimpleHazardState(bound.binding):restoreSimpleHazardState(bound.binding,raw);
 if(!state||state.phase!=='hidden'&&state.phase!=='discovered')return;
 if(!projectHazardCampaignActors(p,party,(_pc,i)=>({x:8,y:i+1,zFt:0}),'wait-outside'))return;
 const clocks=party.map(pc=>hazardEffectClock(pc,p.restClock));
 const nowSeconds=clocks.length&&clocks.every(t=>t===clocks[0])?clocks[0]:undefined;
 return {bound:{...bound,board:{...bound.board,nowSeconds}},state};
}
export function preparePublishedHazardDisable(p:SavedSessionProgress,pc:CharacterSheet,sourceId:string,skill:AreaDisableSkill){
 const evidence=publishedAreaDisableChecks(sourceId).find(e=>e.statistic===skill),projection=ordinaryHazardActor(p,pc),stat=pc.skills?.[skill];
 if(!evidence||!projection||!stat||![0,2,4,6,8].includes(stat.profRank)||
  combatActionRestrictions(projection.actor,{id:'disable-a-device',traits:['manipulate']}).length)return;
 if(skill==='thievery'&&!canUseHazardToolkit(pc,p)||skill!=='thievery'&&projection.held.freeHands<1)return;
 const live={...pc,currentHp:p.partyHp[pc.id],persistentConditions:p.partyConditions?.[pc.id]??[]};
 const traits=archive.records[sourceId as keyof typeof archive.records]?.system.traits.value as readonly string[]|undefined;
 const effective=effectiveExplorationSkillRank(live,skill)??stat.profRank;
 const rank=skill==='thievery'||traits?.some(t=>t.trim().toLowerCase()==='haunt')?classFeatTrapDisableRank({...live,side:'pc'},traits,effective):effective;
 if(rank<evidence.minimumRank)return;
 const modifier=skill==='thievery'?toolkitCheckModifier(live,skill,ownedToolkit([pc],'thievery'),[],'disable-a-device'):explorationSkillModifier(live,skill,'disable-a-device',{extra:sessionSkillModifiers(live,skill)});
 if(!Number.isSafeInteger(modifier))return;
 return {evidence,actor:{id:projection.actor.id,currentHp:live.currentHp,statistic:skill,modifier,rank}};
}
export function areaApproachChoices(scene:ExplorationScene,p:SavedSessionProgress,party:readonly CharacterSheet[]):{action:AreaApproach;label:string}[]{
 const ready=available(scene,p,party);
 if(!ready)return [];
 const companionsWaiting=party.some(pc=>pc.companions?.length);
 const waitingLabel=companionsWaiting?' (companions wait outside)':'';
 return party.flatMap(pc=>[{action:{actorId:pc.id,formation:'scout' as const},label:pc.name+' · Approach alone'+waitingLabel},
  ...(party.length>1&&!companionsWaiting?[{action:{actorId:pc.id,formation:'close' as const},label:pc.name+' · Lead close formation'}]:[]),
  ...(ready.state.phase==='discovered'?publishedAreaDisableChecks(ready.bound.binding.sourceId).flatMap(e=>{
   const skill=e.statistic as AreaDisableSkill;
   return preparePublishedHazardDisable(p,pc,ready.bound.binding.sourceId,skill)?[{action:{actorId:pc.id,formation:'scout' as const,disable:skill},label:pc.name+' · Disable ('+skill+' DC '+e.dc+')'+waitingLabel}]:[];
  }):[])]);
}
/** The outer ledge is always outside the widest published area. Close
 * formation is fixed map geometry, never a player-selected recipient list.
 * Only the lead creature takes the ordinary paid Step across the tripwire. */
function approachActors(p:SavedSessionProgress,party:readonly CharacterSheet[],choice:AreaApproach,bound:Bound){
 const other=party.filter(pc=>pc.id!==choice.actorId).map(pc=>pc.id);
 const near=[[4,3],[3,4],[4,4],[5,3],[5,4],[3,5],[4,5]];
 return projectHazardCampaignActors(p,party,pc=>{
  if(pc.id===choice.actorId)return {x:choice.disable?4:2,y:3,zFt:0};
  const i=other.indexOf(pc.id),position=choice.formation==='close'?near[i]:[8,i+1];
  return {x:position[0],y:position[1],zFt:0};
 },choice.formation==='scout'?'wait-outside':undefined,bound.board.nowSeconds);
}
export function planAreaApproach(session:SessionModule,progress:SavedSessionProgress,party:readonly CharacterSheet[],choice:AreaApproach,tx:string,random:RandomSource,chooseReaction?:HazardArea['chooseReaction']){
 const scene=session.nodes[progress.currentNodeId];
 if(scene?.type!=='exploration'||typeof tx!=='string'||!tx||tx.length>200||!areaApproachChoices(scene,progress,party).some(c=>equal(c.action,choice)))return;
 const ready=available(scene,progress,party);
 if(!ready)return;
 const {bound,state}=ready,actors=approachActors(progress,party,choice,bound);
 if(!actors)return;
 const targetId='comb-pc-'+choice.actorId;
 const snapshot:RuleSnapshot<HazardSettlementState>={revision:0,receipts:[],state:{hazard:state,combatants:actors}};
 const attemptFlag='hazard-attempt:'+encodeURIComponent(tx);
 if(progress.sessionFlags.includes(attemptFlag))return;
 let result:ReturnType<typeof settlePublishedAreaEntry>;
 if(choice.disable){
  const pc=party.find(p=>p.id===choice.actorId)!,prepared=preparePublishedHazardDisable(progress,pc,bound.binding.sourceId,choice.disable);
  const targets=publishedAreaRecipients(bound.board,actors,bound.binding);
  if(!prepared||!targets||targets.recipients.length!==1||targets.recipients[0].actorId!==targetId)return;
  const draws:number[]=[];
  const transition=disableSimpleHazard({...bound.binding,disable:prepared.evidence},state,prepared.actor,true,tx+':hazard',dieRollerFromRandom({next:()=>{const n=random.next();draws.push(n);return n;}}));
  if(!transition?.check)return;
  const req={id:tx,actorId:targetId,actionId:'hazard:disable',targetIds:[bound.placement.id],choices:{statistic:choice.disable,sourceId:bound.binding.sourceId}};
  const check=transition.check;
  const event={id:tx+':check',transactionId:tx,actorId:targetId,actionId:req.actionId,targetIds:req.targetIds,type:'check.degree' as const,data:{degree:check.degree,dc:prepared.evidence.dc,statistic:choice.disable}};
  const checked=commitResolution(snapshot,{hazard:transition.state,combatants:actors},req,{events:[event],changes:[],trace:[]},'completed',[],draws);
  if(transition.state.phase!=='trigger-pending'){
   const next={...progress,sessionFlags:[...progress.sessionFlags,attemptFlag],restClock:advanceMinutes(progress.restClock!,.1,'Disable a Device'),simpleHazardStates:{...progress.simpleHazardStates,[bound.placement.id]:transition.state}};
   const rewarded=transition.state.phase==='disabled'?awardHazardResolutionXp(next,bound.placement,party):next;
   if(!rewarded)return;
   return {progress:rewarded,receipt:checked.receipt,receipts:checked.snapshot.receipts};
  }
  result=settlePublishedAreaEntry(checked.snapshot,bound.binding,bound.board,checked.snapshot.revision,random,chooseReaction);
 }else{
  const moved=moveThroughPublishedAreaHazard(snapshot,bound.binding,bound.board,0,targetId,{transactionId:tx,actorId:targetId,x:3,y:3,mode:'step'},random,chooseReaction);
  if(!moved?.triggered)return;
  result=moved;
 }
 if(!result||result.snapshot.state.hazard.phase!=='spent'||result.receipt.request.id!==tx+':hazard')return;
 // End the isolated one-shot chamber, not an ongoing combat. If Steam Vents
 // left a conscious PC Prone, use the ordinary Stand action before leaving
 // the chamber. Downed actors retain the native vitality consequences.
 let native={revision:result.snapshot.revision,receipts:result.snapshot.receipts,state:result.snapshot.state.combatants};
 const geometry={encounter:bound.board.encounter,tileMap:buildTileMap(bound.board.encounter.terrainTiles),nowSeconds:bound.board.nowSeconds};
 for(const a of native.state){
  if(a.defeated||a.currentHp<=0||!a.conditions.some(c=>c.name==='Prone'))continue;
  const stand=dispatchCombatAction(native,standRequest(tx+':stand:'+a.id,a.id),native.revision,geometry,random);
  if(stand.route.route!=='resolver'||stand.route.result.status!=='completed'||stand.snapshot.pending||stand.snapshot.state.find(c=>c.id===a.id)?.conditions.some(c=>c.name==='Prone'))return;
  native=stand.snapshot;
 }
 const hp={...progress.partyHp},conditions={...progress.partyConditions};
 const clock=advanceMinutes(progress.restClock!,.1,'Optional hazard approach');
 for(const actor of native.state){
  const id=actor.sourceCharacterId,original=actors.find(a=>a.id===actor.id);
  if(!id||!original||!Object.hasOwn(hp,id)||actor.tempHp!==0)return;
  const v=settledEncounterVitality(actor);
  hp[id]=v.hp;
  // Preserve the existing exploration conditions, including unrelated
  // penalties that normal encounter-exit filtering would otherwise drop.
  conditions[id]=actor.currentHp>0&&!actor.defeated?structuredClone(actor.conditions):
   [...original.conditions.filter(c=>!v.conditions.some(k=>k.name===c.name)),...v.conditions];
  if(!isFatiguedFromAwakeTime(progress.restClock!,id)&&isFatiguedFromAwakeTime(clock,id)&&!conditions[id].some(c=>c.name==='Fatigued'))conditions[id].push({name:'Fatigued'});
 }
 const next:SavedSessionProgress={...progress,sessionFlags:[...progress.sessionFlags,attemptFlag],partyHp:hp,partyConditions:conditions,restClock:clock,
  simpleHazardStates:{...progress.simpleHazardStates,[bound.placement.id]:result.snapshot.state.hazard},
  simpleHazardReceipts:{...progress.simpleHazardReceipts,[bound.placement.id]:result.receipt}};
 const rewarded=awardHazardResolutionXp(next,bound.placement,party);
 if(!rewarded)return;
 return {progress:rewarded,receipt:result.receipt,receipts:native.receipts};
}
export async function commitAreaApproach(campaignId:string,session:SessionModule,expected:SavedSessionProgress,party:readonly CharacterSheet[],choice:AreaApproach,tx:string,random:RandomSource,chooseReaction?:HazardArea['chooseReaction']){
 let result:ReturnType<typeof planAreaApproach>;
 await replaceCampaignStorage(draft=>{
  const live=loadSessionProgress(campaignId,session,draft);
  if(!live||!equal(live,expected))throw Error('Stale area hazard checkpoint');
  result=planAreaApproach(session,live,party,choice,tx,random,chooseReaction);
  if(!result)throw Error('Area approach unavailable');
  saveSessionProgress(campaignId,session,result.progress,draft);
 });
 return result!;
}
