import type {Combatant,CombatEncounterData,EnemyStatblock,GridTile,MonsterSaveRoot} from '../../../types/pf2e';
import {SeededRandom} from '../core/transactionSupport';
import {buildTileMap} from '../combat/gridGeometry';
import {decideEnemyAction} from '../combat/enemyAI';
import {initialCombatantSnapshot,dispatchCombatAction,strikeRequest,standRequest,moveRequest} from './basicCombatActions';
import {planGroundMovement} from './groundMovement';
import {saveEncounterCheckpoint,loadEncounterCheckpoint,type EncounterCheckpoint} from './encounterCheckpoint';
import type {CombatantSnapshot} from './basicCombatState';
import type {ActionRequest} from '../core/contracts';
import type {EnemyDecision} from '../combat/enemyAI';
import {equipmentRequest} from './basicCombatActions';
import {enemyReloadRequest} from './equipmentActions';
import {dockhandSwigRequest} from './dockhandSwig';
import {dockhandBottleDrawRequest} from './dockhandBottle';
import {monsterGrabRequest,improvedGrabRequest} from './monsterGrab';
import {mistConstrictRequest,wolfWorryRequest} from './monsterConstrict';
import {morayJawsRequest} from './morayJaws';
import {wispFeedRequest,wispGoDarkRequest} from './wispAbilities';
import {astralPounceRequest} from './astralPounce';
import {astralBlinkRequest} from './astralBlink';
import {clockworkDefenseRequest} from './clockworkSoldier';
import {packSeekRequest} from './packAnimalSeek';
import {heftCrateRequest} from './dockhandHeftCrate';
import {bosunCommandRequest} from './bosunCommand';
import {pairedActivityRequest} from './basicCombatActions';
import {reviewedWolfJaws,wolfKnockdownRequest} from './packAnimals';

/** The native request the board dispatches for a tactical AI decision that
 * needs no further board-side planning, or undefined when the decision still
 * has only a legacy board path. Mirrors executeLegacyEnemyTurn; the board
 * should adopt this mapping when it moves to the engine (plan step 5). */
export function nativeEnemyDecisionRequest(id:string,actor:Combatant,d:EnemyDecision):ActionRequest|undefined{
 const t=d.targetId;
 switch(d.type){
  case 'strike':return t&&d.weapon?strikeRequest(id,actor.id,t,d.weapon.id):undefined;
  case 'stand':return standRequest(id,actor.id);
  case 'stow':case 'draw':return d.weapon||d.shield?equipmentRequest(id,actor.id,d.type==='stow'?'basic:stow':'basic:draw',d.shield?{kind:'shield'}:{kind:'weapon',weaponId:d.weapon!.id}):undefined;
  case 'reload':return d.weapon?enemyReloadRequest(id,actor,d.weapon):undefined;
  case 'clockwork-defense':return clockworkDefenseRequest(id,actor.id,t);
  case 'pack-seek':return packSeekRequest(id,actor.id);
  case 'heft-crate':return d.crateThrow?heftCrateRequest(id,actor.id,d.crateThrow):undefined;
  case 'command':return t&&d.commandMode?bosunCommandRequest(id,actor.id,t,d.commandMode):undefined;
  case 'pike':return t&&d.weapon?pairedActivityRequest(id,'pike-and-strike',actor.id,t,[d.weapon.id,...(d.followupWeaponId?[d.followupWeaponId]:[])]):undefined;
  case 'followup':{
   const w=actor.weapons.find(w=>w.id===actor.lastStrikeHit?.weaponId);
   return t&&d.followup==='knockdown'&&w&&reviewedWolfJaws(actor,w)?wolfKnockdownRequest(id,actor.id,t):undefined;
  }
  case 'swig':return dockhandSwigRequest(id,actor.id);
  case 'draw-bottle':return dockhandBottleDrawRequest(id,actor.id);
  case 'monster-grab':return t?monsterGrabRequest(id,actor.id,t):undefined;
  case 'improved-grab':return t?improvedGrabRequest(id,actor.id,t):undefined;
  case 'mist-constrict':return t?mistConstrictRequest(id,actor.id,t):undefined;
  case 'wolf-worry':return t?wolfWorryRequest(id,actor.id,t):undefined;
  case 'moray-jaws':return t?morayJawsRequest(id,actor.id,t):undefined;
  case 'feed':return wispFeedRequest(id,actor.id);
  case 'go-dark':return wispGoDarkRequest(id,actor.id);
  case 'astral-pounce':return d.pounce?astralPounceRequest(id,d.pounce):undefined;
  case 'astral-blink':return d.destX!==undefined&&d.destY!==undefined?astralBlinkRequest(id,actor.id,d.destX,d.destY):undefined;
  default:return undefined;
 }
}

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
/** Weak/Elite adjustment per GM Core, mirroring applySubtierTemplate. */
function templated(base:ArchiveStatistics,template?:'weak'|'elite'):ArchiveStatistics{
 if(!template)return base;
 const elite=template==='elite',d=elite?2:-2,l=base.level;
 const hp=elite?(l<=1?10:l<=4?15:l<=19?20:30):-(l<=2?10:l<=5?15:l<=20?20:30);
 return {level:elite?l+(l<=0?2:1):l-(l===1?2:1),ac:base.ac+d,maxHp:base.maxHp+hp,perception:base.perception+d,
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
 const ai=new Set<string>(),persistence=new Set<string>();
 const tileMap=tileMapIn??buildTileMap(encounter.terrainTiles??[]);
 const spawns=(encounter.pcSpawns??[]).filter(p=>p.x!==actorIn.x||p.y!==actorIn.y).slice(0,2);
 if(!spawns.length)return {ai:['Encounter has no party spawn'],persistence:[]};
 for(const seed of ENEMY_GREENLIGHT_SEEDS){
  const rng=new SeededRandom(seed);
  let snapshot=initialCombatantSnapshot([{...actorIn,conditions:[...actorIn.conditions]},...spawns.map((p,i)=>probePc('greenlight-pc-'+i,p.x,p.y,actorIn.level))]);
  let sequence=0;
  for(let round=1;round<=ENEMY_GREENLIGHT_TURNS;round++){
   // Start of the enemy's turn: plain action refresh (turn-boundary effects are
   // exercised by their own owners; probe PCs never act or react).
   snapshot={...snapshot,state:snapshot.state.map(c=>c.id===actorIn.id?{...c,actionsRemaining:actorIn.actionsRemaining,attacksThisTurn:0,escapeLockedThisTurn:false}:c)};
   for(let step=0;step<MAX_DECISIONS_PER_TURN;step++){
    const actor=snapshot.state.find(c=>c.id===actorIn.id)!;
    if(actor.defeated)break;
    const strike={encounter,tileMap,lightSources:encounter.lightSources??[],darknessZones:encounter.darknessZones??[],round,turnOwnerId:actor.id,defensiveWindows:true,outcomeWindows:true};
    const geometry={encounter,tileMap,strike};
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
     if(status!=='completed'){ai.add(decision.type+' '+status+((route.result as {issues?:{message?:string}[]}).issues?.[0]?.message?': '+(route.result as {issues?:{message?:string}[]}).issues![0].message!.slice(0,80):''));break;}
     snapshot=next;
    }catch(e){ai.add(decision.type+' threw: '+(e instanceof Error?e.message:String(e)).slice(0,100));break;}
    const after=snapshot.state.find(c=>c.id===actorIn.id)!;
    if(snapshot.revision<=before){ai.add('AI decision '+decision.type+' made no progress');break;}
    if(step===MAX_DECISIONS_PER_TURN-1&&after.actionsRemaining>0&&!after.defeated)ai.add('AI did not end its turn');
    const issue=checkpointIssue(snapshot,encounter,actorIn.id,round,sequence);
    if(issue)persistence.add(issue);
   }
  }
 }
 return {ai:[...ai],persistence:[...persistence]};
}
