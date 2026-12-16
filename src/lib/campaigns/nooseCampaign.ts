import {hazardPartyEffectClock,projectHazardDefenses} from './hazardEffectProjection';
import {projectPortableExplorationEffects,primaryCompiledInventory} from '../rules/integration/portableCompiledEffects';
import {hazardCompanionRosterAllowed} from './hazardCampaignActors';
import type {CharacterSheet,Combatant,CombatEncounterData,ExplorationScene,SessionModule} from '../../types/pf2e';
import type {RandomSource,Json} from '../rules/core/contracts';
import {commitResolution,type RuleSnapshot} from '../rules/core/transactions';
import {bindPublishedRestraintObject,publishedRestraintObjectWeapons,strikePublishedRestraintObject} from '../rules/integration/publishedRestraintObject';
import {dieRollerFromRandom} from '../rules/resolution/checks';
import {equalJson} from '../rules/core/predicates';
import {STARSTONE_NOOSE_PLACEMENT as placement} from '../../data/campaigns/starstone/hazardPlacements';
import {ordinaryHazardActor} from './sideOfficeHazard';
import {defaultAncestrySize,buildTileMap} from '../rules/combat/gridGeometry';
import {dispatchCombatAction,moveRequest} from '../rules/integration/basicCombatActions';
import {executePublishedNooseReaction} from '../rules/integration/publishedNooseReaction';
import {enemyEscapeRequest,nativeEnemyEscapeChoice} from '../rules/integration/enemyEscape';
import {executeEndTurn,endTurnRequest} from '../rules/integration/nativeTurnBoundary';
import {settledEncounterVitality} from '../rules/integration/sessionVitality';
import {advanceMinutes,gameTimeTicks} from '../restTracking';
import {hazardPartyLevel,awardHazardResolutionXp} from './hazardRewards';
import {publishedAreaDisableChecks,type AreaDisableSkill} from '../rules/exploration/publishedAreaDisable';
import {preparePublishedHazardDisable} from './publishedAreaCampaign';
import {restoreSimpleHazardState,disableSimpleHazard} from '../rules/exploration/hazardState';
import {loadSessionProgress,saveSessionProgress,type SavedSessionProgress} from './sessionProgress';
import {replaceCampaignStorage} from './indexedSaveStorage';

export interface NooseEncounter{scoutId:string;round:number;turnOwnerId:string;objectHp:number;snapshot:RuleSnapshot<Combatant[]>;effectNowSeconds?:number}
export type NooseAction={kind:'enter';actorId:string}|{kind:'disable';actorId:string;skill:AreaDisableSkill}|{kind:'escape'|'end'}|{kind:'strike-object';weaponId:string};
const board={id:'culvert-noose-alcove',gridWidth:8,gridHeight:6,terrainTiles:[]} as unknown as CombatEncounterData;
const tiles=buildTileMap(board.terrainTiles);
const mechanism=bindPublishedRestraintObject(placement.sourceId);
const eq=(a:unknown,b:unknown)=>equalJson(JSON.parse(JSON.stringify(a??null)) as Json,JSON.parse(JSON.stringify(b??null)) as Json);
const bound=(scene:ExplorationScene)=>scene.id===placement.sceneId?scene.hazardPlacements?.find(h=>h.id===placement.placementId&&h.sourceId===placement.sourceId):undefined;
const hold=(actor:Combatant)=>actor.conditions.find(c=>c.name==='Grabbed'&&c.sourceId===placement.placementId&&c.environmentalRestraint?.sourceId===placement.sourceId&&c.environmentalRestraint.suspension);
function projectedDefenses(p:SavedSessionProgress,party:readonly Pick<CharacterSheet,'id'>[],nowSeconds:number|undefined){
 const projections=projectPortableExplorationEffects(primaryCompiledInventory(p.partyCompiledEffects??{}),party,nowSeconds);
 return Object.fromEntries(party.map(pc=>[pc.id,projectHazardDefenses({...pc,explorationCompiledEffects:projections[pc.id]},nowSeconds,'routine')]));
}
function project(p:SavedSessionProgress,pc:CharacterSheet){
 const a=ordinaryHazardActor(p,pc),size=defaultAncestrySize(pc.ancestry);
 if(!a||!['Tiny','Small','Medium'].includes(size))return;
 return {...a.actor,size,x:2,y:3,zFt:0,diagonalStepsThisTurn:0,skillRanks:Object.fromEntries(Object.entries(pc.skills).map(([id,s])=>[id,s.profRank]))};
}
export function nooseChoices(scene:ExplorationScene,p:SavedSessionProgress,party:readonly CharacterSheet[]){
 const choices:{action:NooseAction;label:string}[]=[];
 if(!mechanism||!hazardCompanionRosterAllowed(party,'wait-outside')||!bound(scene)||scene.id!==p.currentNodeId||!p.restClock||hazardPartyLevel(p,party)===undefined||p.frozenEncounter||p.complexHazardEncounter||p.pitEncounter&&!p.pitEncounter.resolved||
 Object.values(p.simpleHazardStates??{}).some(s=>s.phase==='trigger-pending')||Object.values(p.squeezeProgress??{}).some(s=>s.stuck))return choices;
 if(p.nooseEncounter){
  const e=p.nooseEncounter,actors=e.snapshot.state,scout=actors.find(a=>a.sourceCharacterId===e.scoutId),actor=actors.find(a=>a.id===e.turnOwnerId);
  if(!actor||!scout||!hold(scout))return choices;
  if(actor.id===scout.id&&actor.actionsRemaining>0&&nativeEnemyEscapeChoice(actors,actor.id,e.effectNowSeconds))choices.push({action:{kind:'escape'},label:'Escape DC 22 (1 action)'});
  if(actor.id!==scout.id)for(const w of publishedRestraintObjectWeapons(actors,actor.id,scout.id,placement.placementId,mechanism,board))
   choices.push({action:{kind:'strike-object',weaponId:w.id},label:actor.name+' · Strike noose with '+w.name+' (1 action)'});
  if(actors.some(a=>!a.defeated&&a.currentHp>0))choices.push({action:{kind:'end'},label:'End '+actor.name+'’s turn'});
  return choices;
 }
 const raw=p.simpleHazardStates?.[placement.placementId],state=raw&&restoreSimpleHazardState(placement,raw);
 if(raw&&(!state||state.phase!=='hidden'&&state.phase!=='discovered')||p.simpleHazardReceipts?.[placement.placementId])return choices;
 const waitingLabel=party.some(pc=>pc.companions?.length)?' (companions wait outside)':'';
 for(const pc of party)if(project(p,pc)){
  choices.push({action:{kind:'enter',actorId:pc.id},label:pc.name+' · Enter culvert alcove'+waitingLabel});
  if(state?.phase==='discovered')for(const evidence of publishedAreaDisableChecks(placement.sourceId)){
   const skill=evidence.statistic as AreaDisableSkill;
   if(preparePublishedHazardDisable(p,pc,placement.sourceId,skill))choices.push({action:{kind:'disable',actorId:pc.id,skill},label:pc.name+' · Disable ('+skill+' DC '+evidence.dc+')'+waitingLabel});
  }
 }
 return choices;
}
export function nooseCheckpointIssue(session:SessionModule,p:SavedSessionProgress,ids:readonly string[]){
 const e=p.nooseEncounter;if(!e)return;
 const scene=session.nodes[p.currentNodeId],s=e.snapshot,actor=s?.state?.find(a=>a.sourceCharacterId===e.scoutId),h=p.simpleHazardStates?.[placement.placementId],r=p.simpleHazardReceipts?.[placement.placementId];
 if(!mechanism||scene?.type!=='exploration'||!bound(scene)||!p.restClock||!ids.includes(e.scoutId)||!Number.isSafeInteger(e.round)||e.round<1||!s||s.pending||
 !Array.isArray(s.receipts)||s.revision!==s.receipts.length||!Array.isArray(s.state)||s.state.length<1||s.state.length>ids.length||!actor||actor.id!=='comb-pc-'+e.scoutId||actor.sourceCharacterId!==e.scoutId||
 !Number.isSafeInteger(e.objectHp)||e.objectHp<=0||e.objectHp>mechanism.maxHp||!s.state.some(a=>a.id===e.turnOwnerId)||new Set(s.state.map(a=>a.id)).size!==s.state.length||
 s.state.some(a=>!a.sourceCharacterId||!ids.includes(a.sourceCharacterId)||a.id!=='comb-pc-'+a.sourceCharacterId||a.currentHp!==p.partyHp[a.sourceCharacterId]||!eq(a.conditions,p.partyConditions?.[a.sourceCharacterId]??[])||(p.partyDaily?.[a.sourceCharacterId]!==undefined&&!eq(a.daily,p.partyDaily[a.sourceCharacterId])))||!hold(actor)||h?.phase!=='spent'||h.targetId!==actor.id||!r||h.transactionId!==r.request.id||
 !s.receipts.some(x=>eq(x,r))||r.request.actionId!==placement.triggerId)return 'Invalid noose checkpoint';
 let hp=mechanism.maxHp;
 for(const receipt of s.receipts)for(const change of receipt.changes??[])if(change.type==='hazard.object-damage'){
  if(change.entityId!==placement.placementId+':mechanism'||change.source.id!==placement.sourceId||change.data.oldHp!==hp||typeof change.data.newHp!=='number'||!Number.isSafeInteger(change.data.newHp)||change.data.newHp<1||change.data.newHp>hp||change.data.destroyed!==false)return 'Invalid noose object durability';
  hp=change.data.newHp;
 }
 if(hp!==e.objectHp)return 'Invalid noose object durability';
 try{
  if(e.effectNowSeconds!==undefined&&(!Number.isSafeInteger(e.effectNowSeconds)||e.effectNowSeconds<gameTimeTicks(p.restClock.totalMinutes)*6))return 'Invalid noose effect clock';
  const expected=projectedDefenses(p,ids.map(id=>({id})),e.effectNowSeconds);
  if(s.state.some(a=>!eq(a.compiledEffects,expected[a.sourceCharacterId!])))return 'Invalid noose effect projection';
 }catch{return 'Invalid noose effect inventory';}
}
export function planNooseAction(session:SessionModule,progress:SavedSessionProgress,party:readonly CharacterSheet[],action:NooseAction,tx:string,random:RandomSource){
 const scene=session.nodes[progress.currentNodeId],definition=scene?.type==='exploration'?bound(scene):undefined;
 if(!mechanism||scene?.type!=='exploration'||!definition||!tx||tx.length>200||nooseCheckpointIssue(session,progress,party.map(p=>p.id))||!nooseChoices(scene,progress,party).some(c=>eq(c.action,action)))return;
 const p=structuredClone(progress);
 let e=p.nooseEncounter;
 const now=()=>hazardPartyEffectClock(party,p.restClock);
 if(e?.effectNowSeconds!==undefined&&e.effectNowSeconds!==now())return;
 if(action.kind==='enter'||action.kind==='disable'){
  const pc=party.find(c=>c.id===action.actorId)!,actor=project(p,pc);if(!actor)return;
  // Allies wait on the adjacent dry ledge, never on the tripwire.
  // Every rescuer has an actual actor, turn, action pool and MAP.
  const cells=[[3,2],[4,3],[3,4],[2,4],[4,2],[4,4],[2,2]];
  const allies=party.filter(a=>a.id!==pc.id).flatMap(a=>{const ready=project(p,a);return ready?[ready]:[];}).slice(0,cells.length).map((a,i)=>({...a,x:cells[i][0],y:cells[i][1]}));
  const initial:RuleSnapshot<Combatant[]>={revision:0,receipts:[],state:[actor,...allies]};
  let triggerSnapshot:RuleSnapshot<Combatant[]>;
  if(action.kind==='disable'){
   const state=restoreSimpleHazardState(placement,p.simpleHazardStates?.[placement.placementId]),prepared=preparePublishedHazardDisable(p,pc,placement.sourceId,action.skill);
   const flag='hazard-attempt:'+encodeURIComponent(tx);
   if(!state||!prepared||p.sessionFlags.includes(flag))return;
   const draws:number[]=[];
   const transition=disableSimpleHazard({...placement,disable:prepared.evidence},state,prepared.actor,true,tx+':hazard',dieRollerFromRandom({next:()=>{const n=random.next();draws.push(n);return n;}}));
   if(!transition?.check)return;
   p.sessionFlags=[...p.sessionFlags,flag];p.restClock=advanceMinutes(p.restClock!,.1,'Disable a Device');
   p.simpleHazardStates={...p.simpleHazardStates,[placement.placementId]:transition.state};
   if(transition.state.phase!=='trigger-pending')return transition.state.phase==='disabled'?awardHazardResolutionXp(p,definition,party):p;
   const req={id:tx,actorId:actor.id,actionId:'hazard:disable',targetIds:[placement.placementId],choices:{statistic:action.skill,sourceId:placement.sourceId}};
   const event={id:tx+':check',transactionId:tx,actorId:actor.id,actionId:req.actionId,targetIds:req.targetIds,type:'check.degree' as const,data:{degree:transition.check.degree,dc:prepared.evidence.dc,statistic:action.skill}};
   // Critical failure occurs at the reachable tripwire, not a fabricated Step.
   triggerSnapshot=commitResolution(initial,[{...actor,x:3,y:3,actionsRemaining:1},...allies],req,{events:[event],changes:[],trace:[]},'completed',[],draws).snapshot;
  }else{
   const native=dispatchCombatAction(initial,moveRequest(tx,actor.id,'step',3,3,['2,3','3,3']),0,{encounter:board,tileMap:tiles},random);
   if(native.route.route!=='resolver'||native.route.result.status!=='completed'||native.snapshot.pending)return;
   triggerSnapshot=native.snapshot;
  }
  const expected=projectedDefenses(p,party,now());
  triggerSnapshot={...triggerSnapshot,state:triggerSnapshot.state.map(a=>({...a,compiledEffects:expected[a.sourceCharacterId!]}))};
  const hit=executePublishedNooseReaction(triggerSnapshot,placement.placementId,actor.id,board,tx+':hazard',random,now());if(!hit)return;
  e={scoutId:pc.id,round:1,turnOwnerId:actor.id,objectHp:mechanism.maxHp,snapshot:hit.snapshot,effectNowSeconds:now()};
  p.simpleHazardStates={...p.simpleHazardStates,[placement.placementId]:{placementId:placement.placementId,sourceId:placement.sourceId,phase:'spent',targetId:actor.id,transactionId:hit.receipt.request.id}};
  p.simpleHazardReceipts={...p.simpleHazardReceipts,[placement.placementId]:hit.receipt};
 }else{
  if(!e||e.snapshot.receipts.some(r=>r.request.id===tx))return;
  const actor=e.snapshot.state.find(a=>a.id===e!.turnOwnerId)!,geometry={encounter:board,tileMap:tiles,strike:{encounter:board,tileMap:tiles,lightSources:[],darknessZones:[],round:e.round,turnOwnerId:actor.id,nowSeconds:now()}};
  if(action.kind==='escape'){
   const escape=dispatchCombatAction(e.snapshot,enemyEscapeRequest(tx,actor.id),e.snapshot.revision,geometry,random);
   if(escape.route.route!=='resolver'||escape.route.result.status!=='completed'||escape.snapshot.pending)return;
   e.snapshot=escape.snapshot;
  }else if(action.kind==='strike-object'){
   const draws:number[]=[];
   const victimId='comb-pc-'+e.scoutId;
   const hit=strikePublishedRestraintObject(e.snapshot.state,actor.id,victimId,placement.placementId,mechanism,board,e.objectHp,action.weaponId,dieRollerFromRandom({next:()=>{const n=random.next();draws.push(n);return n;}}));
   if(!hit)return;
   const req={id:tx,actorId:actor.id,actionId:'hazard:strike-object',targetIds:[placement.placementId+':mechanism'],choices:{weaponId:action.weaponId,sourceId:placement.sourceId}};
   const scope={transactionId:tx,actorId:actor.id,actionId:req.actionId,targetIds:req.targetIds};
   const next=commitResolution(e.snapshot,hit.state,req,{events:[{...scope,id:tx+':check',type:'check.degree',data:{degree:hit.check.degree,natural:hit.check.natural,total:hit.check.total,dc:mechanism.ac}},{...scope,id:tx+':damage',type:'damage.after',data:{amount:hit.amount,hpLost:hit.damage.hpLost,remainingHp:hit.damage.object.hp,destroyed:hit.damage.destroyed}}],changes:[{id:tx+':object',type:'hazard.object-damage',entityId:req.targetIds[0],source:{id:placement.sourceId,kind:'hazard',name:'Web Lurker Noose'},data:{oldHp:e.objectHp,newHp:hit.damage.object.hp,weaponId:action.weaponId,destroyed:hit.damage.destroyed}}],trace:[]},'completed',[],draws);
   e.snapshot=next.snapshot;e.objectHp=hit.damage.object.hp;
  }else{
   const end=executeEndTurn(e.snapshot,endTurnRequest(tx,actor.id,actor.conditions.some(c=>c.name==='Dying')?'check':undefined),{turnOwnerId:actor.id,round:e.round,encounterId:board.id,encounterStartSeconds:now()===undefined?undefined:now()!-(e.round-1)*6,sizeGeometry:{encounter:board,tileMap:tiles},auraGeometry:{encounter:board,lightSources:[],darknessZones:[]}},e.snapshot.revision,random);
   if(end.status!=='completed')return;
   const turn=end.snapshot.receipts.at(-1)?.changes.find(c=>c.type==='lifecycle.turn-boundary')?.data;
   if(typeof turn?.nextIndex!=='number'||typeof turn.nextRound!=='number'||!end.snapshot.state[turn.nextIndex])return;
   if(turn.nextRound>e.round)p.restClock=advanceMinutes(p.restClock!,.1,'Caught in the noose');
   e.snapshot=end.snapshot;e.round=turn.nextRound;e.turnOwnerId=e.snapshot.state[turn.nextIndex].id;e.effectNowSeconds=now();
  }
 }
 if(!e)return;
 const scout=e.snapshot.state.find(a=>a.sourceCharacterId===e!.scoutId);
 if(!scout)return;
 const active=!!hold(scout);
 p.partyHp={...p.partyHp};p.partyConditions={...p.partyConditions};p.partyHeroPoints={...p.partyHeroPoints};
 for(const actor of e.snapshot.state){
  const id=actor.sourceCharacterId;if(!id)return;
  const v=settledEncounterVitality(actor);
  p.partyHp[id]=v.hp;
  p.partyConditions[id]=active||actor.currentHp>0&&!actor.defeated?actor.conditions:v.conditions;
  p.partyHeroPoints[id]=actor.heroPoints??p.partyHeroPoints[id]??0;
  if(actor.daily)p.partyDaily={...p.partyDaily,[id]:structuredClone(actor.daily)};
 }
 if(active){p.nooseEncounter=e;return p;}
 p.nooseEncounter=undefined;
 return awardHazardResolutionXp(p,definition,party);
}
export async function commitNooseAction(campaignId:string,session:SessionModule,expected:SavedSessionProgress,party:readonly CharacterSheet[],action:NooseAction,tx:string,random:RandomSource){
 let result:ReturnType<typeof planNooseAction>;
 await replaceCampaignStorage(draft=>{
  const live=loadSessionProgress(campaignId,session,draft);
  if(!live||!eq(live,expected))throw Error('Stale noose checkpoint');
  result=planNooseAction(session,live,party,action,tx,random);
  if(!result)throw Error('Noose action unavailable');
  saveSessionProgress(campaignId,session,result,draft);
 });
 return result!;
}
