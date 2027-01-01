import type {Combatant,CombatEncounterData,EnemyAbility} from '../../../types/pf2e';
import type {RandomSource,ActionRequest} from '../core/contracts';
import {initialCombatantSnapshot,dispatchCombatAction,strikeRequest,equipmentRequest} from './basicCombatActions';
import {reviewedGrabWeapon,monsterGrabRequest,improvedGrabRequest} from './monsterGrab';
import {reviewedWolfJaws,wolfKnockdownRequest} from './packAnimals';
import {publishedPhysicalWeaponIssue} from './publishedReloadStock';
import {publishedManeuverWeapon,publishedPushDistance} from './publishedManeuverSources';
import {improvedPushRequest,radialFollowupRequest} from './radialStrikeFollowup';
import {freeStrikeFollowupRequest} from './freeStrikeFollowup';
import {footprintWidth} from '../combat/gridGeometry';
import {getEffectiveSkill} from '../combat/statistics';
import type {CombatantSnapshot} from './basicCombatState';
import type {GroundGeometry} from './groundMovement';

const high:RandomSource={next:()=>0.999999};
const middle:RandomSource={next:()=>0.5};
const noDice:RandomSource={next:()=>{throw Error('Renewing a hold rolled dice');}};
const hold=(c:Combatant,id:string)=>c.conditions.find(k=>(k.name==='Grabbed'||k.name==='Restrained')&&k.sourceId===id);

/** Exercise the shared subordinate Grapple/Trip route, including its actual Strike
 * prerequisite. No last-hit or hold state is injected before the initial check.
 * Only the pinned standard references and complete weapon cohorts are claimed. */
export function maneuverGreenlightIssues(actor:Combatant,ability:EnemyAbility,encounter:CombatEncounterData):string[]|undefined{
 const named=/^(Improved )?(Grab|Knockdown|Push)(?: \d+ feet)?$/i.exec(ability.name);
 if(ability.type!=='manual'||!named)return;
 const improved=!!named[1],kind=named[2],knockdown=kind==='Knockdown',push=kind==='Push';
 const expected=(improved?'Improved':'')+kind,effect=((improved?'improved-':'')+kind.toLowerCase()) as Parameters<typeof publishedManeuverWeapon>[2];
 if(ability.description!=='Published rule (manual unless separately automated): [Reference: '+expected+']'||
    ability.actions!==(improved?'free':1)||ability.traits?.length!==0)return ['Nonstandard maneuver source'];
 const weapons=actor.weapons.filter(w=>w.attackEffects?.includes(effect));
 if(!weapons.length||weapons.some(w=>improved||push?!publishedManeuverWeapon(actor,w,effect):knockdown?!reviewedWolfJaws(actor,w):!reviewedGrabWeapon(actor,w)))return ['Maneuver weapon cohort not fully native'];
 const a={...actor,x:1,y:1,zFt:0,actionsRemaining:3,attacksThisTurn:0,lastStrikeHit:undefined,conditions:[]} as Combatant;
 const skill=getEffectiveSkill(a,'athletics');
 if(!Number.isFinite(skill))return ['Maneuver Athletics unavailable'];
 const arena={...encounter,gridWidth:Math.max(12,encounter.gridWidth),gridHeight:Math.max(12,encounter.gridHeight),ambientLight:'bright',terrainTiles:[],terrainModifications:[]} as CombatEncounterData;
 const tileMap=new Map();
 const geometry={encounter:arena,tileMap,strike:{encounter:arena,tileMap,lightSources:[],darknessZones:[],round:1,turnOwnerId:a.id,nowSeconds:600,defensiveWindows:true,outcomeWindows:true}} as GroundGeometry;
 const request=(id:string,target:string)=>push?improved?improvedPushRequest(id,a.id,target):radialFollowupRequest(id,a.id,target,'away'):
  knockdown?improved?freeStrikeFollowupRequest(id,a.id,{type:'improved-knockdown',targetId:target}):wolfKnockdownRequest(id,a.id,target):improved?improvedGrabRequest(id,a.id,target):monsterGrabRequest(id,a.id,target);
 const run=(s:CombatantSnapshot,r:ActionRequest,rng:RandomSource)=>dispatchCombatAction(s,r,s.revision,geometry,rng);
 const completed=(v:ReturnType<typeof run>)=>v.route.route==='resolver'&&v.route.result.status==='completed';
 const issues=new Set<string>();
 // Natural 11 + Athletics: set DC to total minus 10, total, total plus 1,
 // and total plus 10. This isolates all four check outcomes, not just a hit.
 for(const w of weapons)for(const [degree,offset,name] of [
  ['criticalSuccess',-10,'Restrained'],['success',0,'Grabbed'],['failure',1,null],['criticalFailure',10,null],
 ] as const){
  try{
   const t={id:'grab-greenlight-target',name:'Grab probe',side:'pc',x:a.x+footprintWidth(a)+(w.isRanged?2:0),y:a.y,zFt:0,size:'Small',level:a.level,
    actionsRemaining:3,currentHp:999,maxHp:999,tempHp:0,conditions:[],weapons:[],attacksThisTurn:0,sneakAttackDice:0,
    reactionAvailable:false,defeated:false,heroPoints:0,ac:Math.max(1,w.attackBonus+10),speedFt:25,vision:'normal',initiative:1,
    saves:{fortitude:skill+1+offset,reflex:skill+1+offset,will:0},skills:{},immunities:[],resistances:[],weaknesses:[]} as unknown as Combatant;
   let initial=initialCombatantSnapshot([a,t]);
   if(publishedPhysicalWeaponIssue(a,w)){
    const drawn=run(initial,equipmentRequest('maneuver-draw',a.id,'basic:draw',{kind:'weapon',weaponId:w.id}),noDice);
    const ready=drawn.snapshot.state.find(c=>c.id===a.id);
    if(!completed(drawn)||!ready||ready.actionsRemaining!==2||publishedPhysicalWeaponIssue(ready,w)){issues.add('Native maneuver weapon Draw failed');continue;}
    // The next turn renews the action budget but preserves the acquired grip.
    initial=initialCombatantSnapshot(drawn.snapshot.state.map(c=>c.id===a.id?{...c,actionsRemaining:3}:c));
   }
   if(completed(run(initial,request('grab-no-hit',t.id),middle))){issues.add('Maneuver accepted without Strike');continue;}
   const hit=run(initial,strikeRequest('grab-hit',a.id,t.id,w.id),high);
   if(!completed(hit)){issues.add('Carrying Strike not native: '+w.name);continue;}
   const attacker=hit.snapshot.state.find(c=>c.id===a.id)!;
   if(attacker.lastStrikeHit?.targetId!==t.id||attacker.lastStrikeHit.weaponId!==w.id){issues.add('Carrying Strike did not establish exact hit');continue;}
   const result=run(hit.snapshot,request('grab-followup',t.id),middle);
   if(!completed(result)){issues.add('Native maneuver did not complete: '+w.name);continue;}
   const after=result.snapshot.state.find(c=>c.id===a.id)!,victim=result.snapshot.state.find(c=>c.id===t.id)!;
   const receipt=result.snapshot.receipts.at(-1);
   const rolled=receipt?.events.find(e=>e.type==='check.degree'&&e.targetIds[0]===t.id)?.data.degree;
   const actual=hold(victim,a.id);
   if(rolled!==degree)issues.add('Maneuver check degree differs: '+degree);
   if(after.actionsRemaining!==attacker.actionsRemaining-(improved?0:1)||after.attacksThisTurn!==attacker.attacksThisTurn||after.lastStrikeHit)issues.add('Maneuver action cost, MAP or trigger consumption differs');
   if(push){
    const feet=publishedPushDistance(a,w,improved?'improved-push':'push')!,expectedFeet=degree==='criticalSuccess'?Math.max(10,feet):degree==='success'?feet:0;
    if(victim.x-t.x!==Math.min(expectedFeet/5,arena.gridWidth-1-t.x)||victim.y!==t.y)issues.add('Push distance differs: '+degree);
    if(after.conditions.some(c=>c.name==='Prone')!==(degree==='criticalFailure'))issues.add('Push self condition differs: '+degree);
   }else if(knockdown){
    if(completed(run(result.snapshot,request('knockdown-repeat',t.id),middle)))issues.add('Knockdown reused consumed Strike');
    if(victim.conditions.some(c=>c.name==='Prone')!==(name!==null))issues.add('Knockdown target condition differs: '+degree);
    if(after.conditions.some(c=>c.name==='Prone')!==(degree==='criticalFailure'))issues.add('Knockdown self condition differs: '+degree);
    const before=hit.snapshot.state.find(c=>c.id===t.id)!;
    // Constant 0.5 rolls a 4 on the extra d6, independent of the Strike damage.
    if(before.currentHp-victim.currentHp!==(degree==='criticalSuccess'?4:0))issues.add('Knockdown critical damage differs: '+degree);
   }else if(name?actual?.name!==name||actual.durationRounds!==2||actual.expiresOnId!==a.id||actual.expiresAt!=='end':!!actual)issues.add('Grab hold outcome differs: '+degree);
   if(!knockdown&&!push&&name&&actual){
    const renewed=run(result.snapshot,monsterGrabRequest('grab-renew',a.id,t.id),noDice);
    if(!completed(renewed)){issues.add('Native hold renewal failed');continue;}
    const renewedActor=renewed.snapshot.state.find(c=>c.id===a.id)!,renewedHold=hold(renewed.snapshot.state.find(c=>c.id===t.id)!,a.id);
    if(renewedActor.actionsRemaining!==after.actionsRemaining-1||renewedActor.attacksThisTurn!==after.attacksThisTurn||renewedHold?.name!==name||renewedHold.durationRounds!==2||renewedHold.expiresOnId!==a.id)issues.add('Grab renewal settlement differs');
   }
  }catch(e){issues.add('Maneuver probe threw: '+(e instanceof Error?e.message:String(e)).slice(0,120));}
 }
 return [...issues];
}
