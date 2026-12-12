import type {CharacterSheet,CombatEncounterData,Combatant,CampaignState} from '../../src/types/pf2e';
import type {ActionRequest,ReactionDecision} from '../../src/lib/rules/core/contracts';
import {SeededRandom} from '../../src/lib/rules/core/transactionSupport';
import {initializeEncounterWithExploration} from '../../src/lib/rules/combat/encounterInitialization';
import {buildTileMap,getPf2eDistanceFt} from '../../src/lib/rules/combat/gridGeometry';
import {computeReachableCells} from '../../src/lib/rules/combat/reachability';
import {cannotAct,hasCondition} from '../../src/lib/rules/combat/conditionState';
import {decideEnemyAction} from '../../src/lib/rules/combat/enemyAI';
import {initialCombatantSnapshot,dispatchCombatAction,resumeCombatAction,moveRequest,strikeRequest,standRequest,type CombatantSnapshot} from '../../src/lib/rules/integration/basicCombatActions';
import {planGroundMovement,type GroundGeometry} from '../../src/lib/rules/integration/groundMovement';
import {strikePilotIssues} from '../../src/lib/rules/integration/atomicStrike';
import {nativeEnemyDecisionRequest} from '../../src/lib/rules/integration/enemyDecisionRequest';
import {enemyPickupGeometry} from '../../src/lib/rules/integration/enemyPhysicalPickup';
import {executeEndTurn,resumeEndTurn,endTurnRequest} from '../../src/lib/rules/integration/nativeTurnBoundary';
import {restrictedSpellSessionAuthority} from '../../src/lib/rules/integration/restrictedSpellSession';
import {settleEncounter} from '../../src/lib/rules/integration/encounterSettlement';
import {publishedMonsterSaveCandidates,routePublishedMonsterSave,AUTHORED_MONSTER_SAVE_PREFIX} from '../../src/lib/rules/integration/publishedMonsterSaveAbilities';
import {ENEMY_SAVE_CANTRIP_PREFIX} from '../../src/lib/rules/integration/publishedEnemySaveSpells';
import {chooseOffensiveSpell,executeOffensiveSpell} from './spells';

export type EncounterRun={status:'victory'|'defeat'|'blocked'|'limit';seed:number;round:number;actions:number;spellCasts:Record<string,number>;reason?:string;actor?:string;hp:Record<string,number>;enemyHp:Record<string,number>};
const live=(a:Combatant)=>!a.defeated&&a.currentHp>0;
const player=(a:Combatant)=>a.side==='pc'&&!a.masterCombatantId;
const decision=(s:CombatantSnapshot,n:number):ReactionDecision=>({id:s.pending!.request.id+':decline:'+n,transactionId:s.pending!.request.id,windowId:s.pending!.windowId,choiceId:null});
const distance=(a:Pick<Combatant,'x'|'y'>,b:Pick<Combatant,'x'|'y'>)=>getPf2eDistanceFt(a.x,a.y,b.x,b.y);
/** Deliberately modest ordinary PC policy, not an optimized PF2e player.
 * No tactical reaction acceptance, equipment swapping or
 * resource replenishment is invented. Unsupported requests stop the run. */
function pcRequest(s:CombatantSnapshot,a:Combatant,g:GroundGeometry,id:string):ActionRequest|undefined{
 if(!g.strike||cannotAct(a)||a.actionsRemaining<=0)return;
 if(hasCondition(a,'Prone'))return standRequest(id,a.id);
 const enemies=s.state.filter(t=>t.side==='enemy'&&live(t)).sort((x,y)=>distance(a,x)-distance(a,y));
 for(const target of enemies){
  const weapons=[...a.weapons].sort((x,y)=>y.attackBonus-x.attackBonus);
  const weapon=weapons.find(w=>strikePilotIssues(s.state,a.id,target.id,w.id,g.strike!,'ordinary',1).length===0);
  if(weapon)return strikeRequest(id,a.id,target.id,weapon.id);
 }
 const target=enemies[0];if(!target)return;
 const cells=[...computeReachableCells(a,g.encounter,g.tileMap,s.state,'stride')].flatMap(([key,cell])=>{
  const [x,y]=key.split(',').map(Number);
  return cell.cost>0&&distance({x,y},target)<distance(a,target)?[{x,y,cell}]:[];
 }).sort((x,y)=>distance(x,target)-distance(y,target)||x.cell.cost-y.cell.cost);
 for(const {x,y,cell} of cells){
  if(planGroundMovement(s.state,a.id,'stride',x,y,g,cell.path).route==='resolver')return moveRequest(id,a.id,'stride',x,y,cell.path);
 }
 return;
}
export function simulateEncounter(campaign:CampaignState,party:CharacterSheet[],encounter:CombatEncounterData,flags:string[],seed:number,maxRounds=12):EncounterRun{
 const rng=new SeededRandom(seed);
 let snapshot:CombatantSnapshot=initialCombatantSnapshot([]),round=1,actions=0,sequence=0,ownerId='';
 const spellCasts:Record<string,number>={};
 const report=(status:EncounterRun['status'],reason?:string):EncounterRun=>({status,seed,round,actions,spellCasts:{...spellCasts},...(reason?{reason}:{}),...(ownerId?{actor:ownerId}:{}),hp:Object.fromEntries(snapshot.state.filter(player).map(a=>[a.sourceCharacterId??a.id,a.currentHp])),enemyHp:Object.fromEntries(snapshot.state.filter(a=>a.side==='enemy').map(a=>[a.id,a.currentHp]))});
 try{
  const authority=restrictedSpellSessionAuthority(campaign,party);
  if(!authority.ok)return report('blocked','Restricted caster authority: '+authority.reason);
  const initial=initializeEncounterWithExploration(party,encounter,flags,'none',[],rng);
  snapshot=initialCombatantSnapshot(initial.combatants);
  const tileMap=buildTileMap(encounter.terrainTiles??[]),lightSources=[...(encounter.lightSources??[]),...initial.extraLightSources],darknessZones=encounter.darknessZones??[];
  const first=snapshot.state.find(a=>!a.masterCombatantId&&!a.defeated);
  if(!first||!snapshot.state.some(player)||!snapshot.state.some(a=>a.side==='enemy'))return report('blocked','Encounter has no valid opposing actors');
  ownerId=first.id;
  const id=()=>encounter.id+':'+seed+':'+(++sequence);
  const settle=(outcome:'victory'|'defeat')=>{
   const result=settleEncounter({party,combatants:snapshot.state,initialRestrictedAuthority:authority.authority,encounter,completedObjectiveIds:[],battleOutcome:outcome,round,encounterStartSeconds:0,consumablesUsedByPc:{},adjudicationNotes:[]});
   return result.ok?report(outcome):report('blocked','Encounter settlement: '+result.reason);
  };
  while(round<=maxRounds&&sequence<maxRounds* Math.max(1,snapshot.state.length)*12){
   if(!snapshot.state.some(a=>a.side==='enemy'&&!a.defeated))return settle('victory');
   if(!snapshot.state.some(a=>player(a)&&live(a)))return settle('defeat');
   const actor=snapshot.state.find(a=>a.id===ownerId);
   if(!actor)return report('blocked','Turn owner disappeared');
   let geometry:GroundGeometry={encounter,tileMap,strike:{encounter,tileMap,lightSources,darknessZones,round,turnOwnerId:ownerId,nowSeconds:(round-1)*6,defensiveWindows:true,outcomeWindows:true}};
   if(actor.side==='enemy')geometry=enemyPickupGeometry(snapshot,actor,geometry);
   let request:ActionRequest|undefined;
   if(live(actor)&&!cannotAct(actor)&&actor.actionsRemaining>0){
    if(actor.side==='enemy'){
     const candidate=publishedMonsterSaveCandidates(snapshot,actor.id,id(),geometry.strike!).find(r=>r.actionId.startsWith(AUTHORED_MONSTER_SAVE_PREFIX)||r.actionId.startsWith(ENEMY_SAVE_CANTRIP_PREFIX));
     if(candidate){
      const routed=routePublishedMonsterSave(snapshot,candidate,geometry.strike!,rng);
      if(routed.kind!=='native'||routed.result.status!=='completed')return report('blocked','Published monster save '+(routed.kind==='native'?routed.result.status:routed.reason));
      snapshot=routed.result.snapshot;actions++;continue;
     }
     const d=decideEnemyAction(actor,snapshot.state,encounter,tileMap,round,lightSources,darknessZones,geometry,()=>rng.next());
     if(d.type==='move'||d.type==='fly'){
      if(d.destX===undefined||d.destY===undefined)return report('blocked','Enemy movement lacks destination');
      const mode=d.type==='fly'?'fly':d.moveMode??'stride';
      const plan=planGroundMovement(snapshot.state,actor.id,mode,d.destX,d.destY,geometry);
      if(plan.route!=='resolver')return report('blocked','Enemy movement: '+plan.reason);
      request=moveRequest(id(),actor.id,mode,d.destX,d.destY);
     }else if(d.type!=='end'){
      request=nativeEnemyDecisionRequest(id(),actor,d);
      if(!request)return report('blocked','Enemy decision lacks native request: '+d.type);
     }
    }else{
     const cast=chooseOffensiveSpell(snapshot,actor,geometry.strike!,id());
     if(cast){
      const resolved=executeOffensiveSpell(snapshot,cast,geometry.strike!,rng);
      if(resolved.status!=='completed'&&resolved.status!=='disrupted')return report('blocked','Spell '+cast.name+': '+JSON.stringify('issues' in resolved?resolved.issues:resolved.status).slice(0,500));
      if(resolved.snapshot.pending||resolved.snapshot.revision<=snapshot.revision)return report('blocked','Spell failed to settle: '+cast.name);
      snapshot=resolved.snapshot;actions++;
      const key=cast.name+' (rank '+cast.rank+', '+cast.kind+')';spellCasts[key]=(spellCasts[key]??0)+1;
      continue;
     }
     request=pcRequest(snapshot,actor,geometry,id());
    }
   }
   if(request){
    let result=dispatchCombatAction(snapshot,request,snapshot.revision,geometry,rng);
    for(let n=0;result.snapshot.pending&&n<12;n++)result=resumeCombatAction(result.snapshot,decision(result.snapshot,n),result.snapshot.revision,geometry,rng);
    if(result.route.route!=='resolver')return report('blocked',request.actionId+' routed to '+result.route.route);
    if(result.route.result.status!=='completed'&&result.route.result.status!=='disrupted')return report('blocked',request.actionId+': '+JSON.stringify('issues' in result.route.result?result.route.result.issues:result.route.result.status).slice(0,500));
    if(result.snapshot.pending||result.snapshot.revision<=snapshot.revision)return report('blocked','Action failed to settle: '+request.actionId);
    snapshot=result.snapshot;actions++;continue;
   }
   const turnGeometry={turnOwnerId:ownerId,round,encounterId:encounter.id,encounterStartSeconds:0,sizeGeometry:{encounter,tileMap},auraGeometry:{encounter,lightSources,darknessZones}};
   let ended=executeEndTurn(snapshot,endTurnRequest(id(),ownerId,hasCondition(actor,'Dying')?'check':undefined),turnGeometry,snapshot.revision,rng);
   for(let n=0;ended.snapshot.pending&&n<12;n++)ended=resumeEndTurn(ended.snapshot,decision(ended.snapshot,n),turnGeometry,ended.snapshot.revision,rng);
   if(ended.status!=='completed')return report('blocked','End Turn: '+JSON.stringify('issues' in ended?ended.issues:ended.status).slice(0,500));
   const receipt=ended.snapshot.receipts.at(-1)?.changes.find(c=>c.type==='lifecycle.turn-boundary')?.data;
   if(typeof receipt?.nextIndex!=='number'||typeof receipt.nextRound!=='number')return report('blocked','Missing native turn receipt');
   snapshot=ended.snapshot;round=receipt.nextRound;ownerId=snapshot.state[receipt.nextIndex]?.id??'';
  }
  return report('limit','Bounded ordinary policy did not settle within round/action budget');
 }catch(error){return report('blocked',error instanceof Error?error.message:String(error));}
}
