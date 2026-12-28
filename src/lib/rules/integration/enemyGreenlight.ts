import {looseItemGeometry} from './basicCombatActions';
import {nativeSaveAbilityIndices} from './publishedMonsterSaveAbilities';
import {creatureTemplateAdjustment,templateMaximumHp} from '../core/creatureTemplate';
import type {Combatant,CombatEncounterData,EnemyStatblock,GridTile,MonsterSaveRoot} from '../../../types/pf2e';
import {SeededRandom} from '../core/transactionSupport';
import {defaultHeadlessDecision} from '../core/actionDecision';
import {buildTileMap,nearestLegalAnchor,getTileElevationFt} from '../combat/gridGeometry';
import {finalizeEncounterInitiative} from '../combat/encounterEnemies';
import {compelledApproachAction} from './approachCompulsionLifecycle';
import {executeEndTurn,endTurnRequest} from './nativeTurnBoundary';
import {decideEnemyAction} from '../combat/enemyAI';
import {initialCombatantSnapshot,dispatchCombatAction,resumeCombatAction,moveRequest,immediateNativeFollowupHit} from './basicCombatActions';
import {planGroundMovement} from './groundMovement';
import {saveEncounterCheckpoint,loadEncounterCheckpoint,type EncounterCheckpoint} from './encounterCheckpoint';
import type {CombatantSnapshot} from './basicCombatState';
import type {ActionRequest} from '../core/contracts';
import {nativeEnemyDecisionRequest} from './enemyDecisionRequest';
import {chooseNativeEnemyActivity,routeNativeDamageRequest} from './nativeDamageRequest';
import {chooseFreeStrikeFollowup} from './freeStrikeFollowup';
import {canNativeEnemyRetch} from './enemyRetch';
import {enemyPickupGeometry} from './enemyPhysicalPickup';
export {nativeEnemyDecisionRequest} from './enemyDecisionRequest';

/** Whole-enemy greenlight by execution (AGENTS.md, most direct path step 1).
 * Replaces the unconditional statblock / tactical-AI / checkpoint review flags
 * with three executed checks on the production-spawned actor:
 * - statblock: the spawned actor carries the authored statistics, and (when
 *   the authored statblock names a pinned Foundry source) those match the
 *   archive after any baked Weak/Elite template;
 * - ai: on the real encounter map, every decision the tactical AI makes over
 *   several turns and seeds settles through the native resolver;
 * - persistence: after every settled action the encounter checkpoint saves,
 *   validates and loads back to the identical rules snapshot.
 * No per-enemy human review. A failure is a named blocker, never a pass. */
export const ENEMY_GREENLIGHT_SEEDS=[1,7,42] as const;
export const ENEMY_GREENLIGHT_TURNS=3;
const MAX_DECISIONS_PER_TURN=8;

export interface EnemyGreenlightResult {statblock:string[];ai:string[];persistence:string[]}

/** Archive statistics the authored statblock must agree with. */
export interface ArchiveStatistics {level:number;ac:number;maxHp:number;perception:number;saves:{fortitude:number;reflex:number;will:number}}
export function archiveStatistics(npc:{system?:Record<string,any>}):ArchiveStatistics|null{
 const s=npc.system,a=s?.attributes;
 const n=(x:unknown)=>typeof x==='number'&&Number.isFinite(x)?x:NaN;
 const out={level:n(s?.details?.level?.value),ac:n(a?.ac?.value),maxHp:n(a?.hp?.max),perception:n(s?.perception?.mod),
  saves:{fortitude:n(s?.saves?.fortitude?.value),reflex:n(s?.saves?.reflex?.value),will:n(s?.saves?.will?.value)}};
 return [out.level,out.ac,out.maxHp,out.perception,...Object.values(out.saves)].some(Number.isNaN)?null:out;
}
/** Apply the one template policy to independently acquired archive numbers. */
function templated(base:ArchiveStatistics,template?:'weak'|'elite'):ArchiveStatistics{
 if(!template)return base;
 const {delta:d,level}=creatureTemplateAdjustment(template,base.level);
 return {level,ac:base.ac+d,maxHp:templateMaximumHp(template,base.level,base.maxHp),perception:base.perception+d,
  saves:{fortitude:base.saves.fortitude+d,reflex:base.saves.reflex+d,will:base.saves.will+d}};
}
export function statblockIssues(authored:EnemyStatblock,actor:Combatant|undefined,archive?:ArchiveStatistics|null):string[]{
 const issues:string[]=[];
 if(!actor)return ['Enemy not spawned'];
 // Production projection must carry the authored numbers (no template applied in the probe).
 for(const k of ['level','ac','maxHp','perception','speedFt'] as const)if(actor[k]!==authored[k])issues.push('Spawned '+k+' differs from statblock');
 for(const k of ['fortitude','reflex','will'] as const)if(actor.saves?.[k]!==authored.saves[k])issues.push('Spawned '+k+' differs from statblock');
 if(authored.compendiumId){
  if(archive===undefined)issues.push('Archive source missing');
  else if(archive===null)issues.push('Archive statistics unreadable');
  else{
   const want=templated(archive,authored.appliedTemplate);
   for(const k of ['level','ac','maxHp','perception'] as const)if(authored[k]!==want[k])issues.push('Statblock '+k+' differs from archive');
   for(const k of ['fortitude','reflex','will'] as const)if(authored.saves[k]!==want.saves[k])issues.push('Statblock '+k+' differs from archive');
  }
 }
 return issues;
}

const probePc=(id:string,x:number,y:number,level:number):Combatant=>({
 id,name:'Greenlight probe '+id.slice(-1),side:'pc',x,y,zFt:0,level,size:'Medium',
 actionsRemaining:3,currentHp:999,maxHp:999,tempHp:0,conditions:[],weapons:[],attacksThisTurn:0,sneakAttackDice:0,
 reactionAvailable:false,defeated:false,heroPoints:0,ac:10+level*2,speedFt:25,vision:'normal',initiative:1,
 perception:level+3,saves:{fortitude:level+3,reflex:level+3,will:level+3},skills:{},
} as unknown as Combatant);

class MemoryStorage{private m=new Map<string,string>();getItem(k:string){return this.m.get(k)??null;}setItem(k:string,v:string){this.m.set(k,v);}removeItem(k:string){this.m.delete(k);}}

function checkpointIssue(snapshot:CombatantSnapshot,encounter:CombatEncounterData,ownerId:string,round:number,sequence:number):string|undefined{
 const roots=new Map<string,MonsterSaveRoot>();
 for(const c of snapshot.state)if(c.monsterSaveRoot)roots.set(c.id,c.monsterSaveRoot);
 const value:EncounterCheckpoint={version:1,identity:'enemy-greenlight',snapshot:snapshot as EncounterCheckpoint['snapshot'],ownerId,round,sequence,presentedReceipts:snapshot.receipts.length,
  lightSources:encounter.lightSources??[],darknessZones:encounter.darknessZones??[],logs:[],consumablesUsedByPc:{},adjudicationNotes:[],outcome:'active'};
 const storage=new MemoryStorage();
 try{saveEncounterCheckpoint(storage,'k',value,roots,undefined,undefined,undefined,undefined,undefined,encounter);}
 catch(e){return 'Checkpoint save rejected: '+(e instanceof Error?e.message:String(e)).slice(0,100);}
 const loaded=loadEncounterCheckpoint(storage,'k','enemy-greenlight',roots,undefined,undefined,undefined,undefined,undefined,encounter);
 if(loaded.status!=='loaded')return 'Checkpoint load '+loaded.status+(loaded.status==='invalid'?': '+loaded.reason.slice(0,100):'');
 if(JSON.stringify(loaded.value.snapshot)!==JSON.stringify(snapshot))return 'Checkpoint restore differs';
 return undefined;
}

/** Run the production tactical AI for the spawned enemy against plain probe
 * PCs on the real map. Every decision must settle natively. */
export function enemyTurnIssues(actorIn:Combatant,encounter:CombatEncounterData,tileMapIn?:Map<string,GridTile>):Pick<EnemyGreenlightResult,'ai'|'persistence'>{
 // Isolate the actor, not the turn clock. Stationary opponents still have
 // real turns, so poison, auras, reactions, and other scheduled effects must
 // advance through the same initiative boundary as an allied encounter.
 return enemyEncounterTurnIssues([actorIn],encounter,tileMapIn??buildTileMap(encounter.terrainTiles??[])).get(actorIn.id)
  ??{ai:['Isolated probe did not reach placement'],persistence:[]};
}

/** Shared turn probe for isolated and real allied encounter contexts. */
function probeEnemyTurn(snapshot:CombatantSnapshot,ownerId:string,encounter:CombatEncounterData,tileMap:Map<string,GridTile>,round:number,seed:number,sequence:number,rng:SeededRandom,ai:Set<string>,persistence:Set<string>){
   for(let step=0;step<MAX_DECISIONS_PER_TURN;step++){
    const actor=snapshot.state.find(c=>c.id===ownerId)!;
    if(actor.defeated)break;
    const strike={encounter,tileMap,lightSources:encounter.lightSources??[],darknessZones:encounter.darknessZones??[],round,turnOwnerId:actor.id,defensiveWindows:true,outcomeWindows:true,nowSeconds:(round-1)*6,immediateFollowupHit:immediateNativeFollowupHit(snapshot)};
    const baseGeometry=enemyPickupGeometry(snapshot,actor,{encounter,tileMap,strike,nativeSaveAbilityIndices:nativeSaveAbilityIndices(actor,strike),movementConsequences:{encounterLevel:Math.max(1,Math.round(snapshot.state.filter(c=>c.side==='pc').reduce((sum,c)=>sum+c.level,0)/Math.max(1,snapshot.state.filter(c=>c.side==='pc').length))),hazardsDisabled:false,turnOwnerId:actor.id}});
    const geometry=encounter.unattendedItems?.length?looseItemGeometry(snapshot,baseGeometry):baseGeometry;
    // Match the board's pre-tactical selection, including free Grab and
    // Retch priority. No unsupported or unexecuted native route earns credit.
    const authored=chooseFreeStrikeFollowup(actor,snapshot.state,strike)||canNativeEnemyRetch(actor,strike,snapshot.state)?undefined:
      chooseNativeEnemyActivity(snapshot,actor.id,'greenlight:'+seed+':'+(sequence+1),strike);
    if(authored){
     sequence++;
     try{
      const route=routeNativeDamageRequest(snapshot,authored,strike,rng)?.route;
      if(!route||route.kind!=='native'||route.result.status!=='completed'){ai.add('Native activity '+authored.actionId+': '+(!route?'unbound':route.kind==='native'?route.result.status:route.reason));break;}
      const before=snapshot.revision;
      snapshot=route.result.snapshot;
      if(snapshot.revision<=before){ai.add('Native activity '+authored.actionId+' made no progress');break;}
      if(step===MAX_DECISIONS_PER_TURN-1&&snapshot.state.find(c=>c.id===actor.id)!.actionsRemaining>0)ai.add('AI did not end its turn');
      const issue=checkpointIssue(snapshot,encounter,ownerId,round,sequence);
      if(issue)persistence.add(issue);
      continue;
     }catch(e){ai.add('Native activity '+authored.actionId+' threw: '+String(e).slice(0,100));break;}
    }
    let decision;
    try{decision=decideEnemyAction(actor,snapshot.state,encounter,tileMap,round,strike.lightSources,strike.darknessZones,geometry as never,()=>rng.next());}
    catch(e){ai.add('AI threw: '+(e instanceof Error?e.message:String(e)).slice(0,100));break;}
    if(decision.type==='end')break;
    const id='greenlight:'+seed+':'+(++sequence);
    let request:ActionRequest|undefined;
    if((decision.type==='move'||decision.type==='fly')&&decision.destX!==undefined&&decision.destY!==undefined){
     const mode=decision.type==='fly'?'fly':decision.moveMode??'stride';
     const plan=planGroundMovement(snapshot.state,actor.id,mode,decision.destX,decision.destY,geometry as never);
     if(plan.route!=='resolver'){ai.add('Movement '+plan.route+': '+plan.reason.slice(0,80));break;}
     request=moveRequest(id,actor.id,mode,decision.destX,decision.destY);
    }else request=nativeEnemyDecisionRequest(id,actor,decision);
    if(!request){ai.add('AI decision '+decision.type+' has no native route');break;}
    const before=snapshot.revision;
    try{
     const {route,snapshot:next}=dispatchCombatAction(snapshot,request,snapshot.revision,geometry as never,rng);
     if(route.route!=='resolver'){ai.add(decision.type+' routed to '+route.route);break;}
     const status=(route.result as {status:string}).status;
     // Match the live board: a paid, committed movement interrupted by an
     // actual failed check is a resolved game outcome, not an unavailable
     // native route. Preserve its partial path, changed conditions and
     // resource payment, then decide again from that state. Empty or unpaid
     // disruptions must still fail the probe.
     const receipt=next.receipts.at(-1),movedActor=next.state.find(c=>c.id===ownerId);
     const paidInterruption=status==='disrupted'&&['move','fly'].includes(decision.type)&&!next.pending&&
       next.revision===before+1&&receipt?.status==='disrupted'&&receipt.revision===next.revision&&
       receipt.request.id===request.id&&receipt.request.actorId===ownerId&&
       !!movedActor&&movedActor.actionsRemaining<actor.actionsRemaining&&
       receipt.changes.some(c=>c.type==='action.spent'&&c.entityId===ownerId&&c.data.paid===true)&&
       receipt.events.some(e=>e.type==='action.disrupted'&&e.actorId===ownerId)&&
       receipt.events.some(e=>e.type==='check.degree'&&['failure','criticalFailure'].includes(String(e.data.degree)));
     if(status!=='completed'&&!paidInterruption){ai.add(decision.type+' '+status+((route.result as {issues?:{message?:string}[]}).issues?.[0]?.message?': '+(route.result as {issues?:{message?:string}[]}).issues![0].message!.slice(0,80):''));break;}
     snapshot=next;
    }catch(e){ai.add(decision.type+' threw: '+(e instanceof Error?e.message:String(e)).slice(0,100));break;}
    const after=snapshot.state.find(c=>c.id===ownerId)!;
    if(snapshot.revision<=before){ai.add('AI decision '+decision.type+' made no progress');break;}
    if(step===MAX_DECISIONS_PER_TURN-1&&after.actionsRemaining>0&&!after.defeated)ai.add('AI did not end its turn');
    const issue=checkpointIssue(snapshot,encounter,ownerId,round,sequence);
    if(issue)persistence.add(issue);
   }
 return {snapshot,sequence};
}


/** Real placement groups, with independent flags supplied by the campaign
 * owner. PCs are stationary probes, not simulated player decisions. One
 * seed deliberately starts a real ally injured to exercise healing routes. */
export function enemyEncounterTurnIssues(placed:readonly Combatant[],encounter:CombatEncounterData,tileMap=buildTileMap(encounter.terrainTiles??[]),seeds:readonly number[]=ENEMY_GREENLIGHT_SEEDS):Map<string,Pick<EnemyGreenlightResult,'ai'|'persistence'>>{
 const issues=new Map(placed.map(a=>[a.id,{ai:new Set<string>(),persistence:new Set<string>()}]));
 const finish=()=>new Map([...issues].map(([id,x])=>[id,{ai:[...x.ai],persistence:[...x.persistence]}]));
 if(new Set(placed.map(a=>a.id)).size!==placed.length){for(const x of issues.values())x.ai.add('Group spawn contains duplicate placement IDs');return finish();}
 if(!placed.length)return finish();
 if(!seeds.length){for(const x of issues.values())x.ai.add('Group probe requires at least one seed');return finish();}
 for(const seed of seeds){
  const rng=new SeededRandom(seed),enemies=structuredClone([...placed]);
  if(seed===7&&enemies.length>1){const wounded=enemies[1];wounded.currentHp=Math.max(1,Math.floor(wounded.maxHp/2));}
  const state=[...enemies],level=Math.max(...enemies.map(a=>a.level));
  for(const [i,p] of (encounter.pcSpawns??[]).slice(0,2).entries()){
   const pc=probePc('group-probe-pc-'+i,p.x,p.y,level),pos=nearestLegalAnchor(pc,encounter,tileMap,state);
   if(pos)state.push({...pc,...pos,zFt:getTileElevationFt(pos.x,pos.y,tileMap)});
  }
  if(state.length===enemies.length){for(const x of issues.values())x.ai.add('Group probe has no legal PC spawn');continue;}
  let snapshot=initialCombatantSnapshot(finalizeEncounterInitiative(state)),ownerId=snapshot.state.find(c=>!c.defeated&&!c.masterCombatantId)?.id,round=1,sequence=0;
  const visited=new Set<string>();
  // Bound by actual initiative slots; a stalled or unbound boundary is not
  // equivalent to a completed turn. Do not synthesize a state after failure.
  for(let turnIndex=0;ownerId&&round<=ENEMY_GREENLIGHT_TURNS&&turnIndex<state.length*ENEMY_GREENLIGHT_TURNS;turnIndex++){
   const owner=snapshot.state.find(c=>c.id===ownerId);
   if(!owner)break;
   const own=issues.get(owner.id);
   if(own){
    visited.add(owner.id);
    const turn=probeEnemyTurn(snapshot,owner.id,encounter,tileMap,round,seed,sequence,rng,own.ai,own.persistence);
    snapshot=turn.snapshot;sequence=turn.sequence;
   }
   const fail=(why:string)=>{for(const x of issues.values())x.ai.add('Group turn boundary: '+why);};
   try{
    const lights=encounter.lightSources??[],darkness=encounter.darknessZones??[];
    const approachGeometry={encounter,tileMap,strike:{encounter,tileMap,lightSources:lights,darknessZones:darkness,round,turnOwnerId:owner.id,defensiveWindows:true,outcomeWindows:true,nowSeconds:(round-1)*6},movementConsequences:{encounterLevel:level,hazardsDisabled:false,turnOwnerId:owner.id}};
    // Passive probe PCs still must obey a real source-directed compulsion.
    // No synthetic movement or action depletion is allowed.
    let approachFailed=false;
    for(let i=0;i<MAX_DECISIONS_PER_TURN;i++){
     const action=compelledApproachAction(snapshot.state,owner.id,approachGeometry,'greenlight:'+seed+':'+(sequence+1));
     if(!action)break;
     sequence++;
     let moved=dispatchCombatAction(snapshot,action,snapshot.revision,approachGeometry,rng);
     // Passive test PCs still traverse real reaction/choice windows. Use
     // the common headless response policy rather than treating a pending
     // transaction as failed or advancing its unpublished working state.
     for(let response=0;response<128&&moved.route.route==='resolver'&&moved.route.result.status==='pending'&&moved.snapshot.pending;response++){
      const pending=moved.snapshot.pending;
      moved=resumeCombatAction(moved.snapshot,defaultHeadlessDecision(pending,response),moved.snapshot.revision,approachGeometry,rng);
     }
     if(moved.route.route!=='resolver'||moved.route.result.status!=='completed'){fail('compulsory approach not completed');approachFailed=true;break;}
     snapshot=moved.snapshot;
    }
    if(approachFailed)break;
    const request=endTurnRequest('greenlight:'+seed+':'+(++sequence),owner.id);
    const result=executeEndTurn(snapshot,request,{turnOwnerId:owner.id,round,encounterId:encounter.id,encounterStartSeconds:0,sizeGeometry:{encounter,tileMap},auraGeometry:{encounter,lightSources:lights,darknessZones:darkness},approachGeometry},snapshot.revision,rng);
    if(result.status!=='completed'){fail(owner.name+' '+result.status);break;}
    const next=result.snapshot.receipts.at(-1)?.events.find(event=>event.type==='turn.start');
    const nextRound=next?.data.round;
    if(!next||typeof nextRound!=='number'||nextRound<round||nextRound>round+1){fail('missing next initiative owner');break;}
    snapshot=result.snapshot;ownerId=next.actorId;round=nextRound;
    const issue=checkpointIssue(snapshot,encounter,ownerId,round,sequence);
    if(issue){if(own)own.persistence.add(issue);else for(const x of issues.values())x.persistence.add(issue);}
   }catch(error){fail(String(error).slice(0,100));break;}
  }
  for(const [id,x] of issues)if(!visited.has(id))x.ai.add('Group probe did not reach placement turn (seed '+seed+')');
 }
 return finish();
}
