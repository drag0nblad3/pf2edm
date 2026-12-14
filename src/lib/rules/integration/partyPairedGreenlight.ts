import type {Combatant,CombatEncounterData} from '../../../types/pf2e';
import {collectActionGrants} from '../imports/actionGrants';
import {heldSlicePair} from './pairedHandOwnership';
import {dispatchCombatAction,initialCombatantSnapshot,pairedActivityRequest} from './basicCombatActions';
import type {OwnedReactionProbe} from './partyDefenseGreenlight';
/** Probe the actual owned two-weapon activity and real held equipment,
 * including a shield attachment. Never invent a second weapon. */
export function probeDoubleSlice(actorIn:Combatant,encounter:CombatEncounterData):OwnedReactionProbe[]{
 if(actorIn.side!=='pc'||!actorIn.sourceCharacterId)return [];
 const grant=collectActionGrants(actorIn).find(g=>g.actionId==='activity:double-slice'&&g.source.id==='feats:onde0SxLoxLBTnvm');
 if(!grant)return [];
 const result:OwnedReactionProbe={sourceId:grant.source.id,route:grant.actionId,issues:[],verified:false};
 const actor={...actorIn,x:0,y:0,zFt:0,actionsRemaining:3,attacksThisTurn:0,conditions:[],heroPoints:0,finisherUsed:false,flourishUsed:false};
 const weapons=heldSlicePair(actor);
 if(weapons.length!==2){result.issues.push('bind:double-slice-two-held-melee-weapons-unavailable');return [result];}
 const target={id:'paired-probe-foe',name:'Probe foe',side:'enemy',x:1,y:0,zFt:0,level:actor.level,actionsRemaining:3,currentHp:999,maxHp:999,tempHp:0,conditions:[],weapons:[],attacksThisTurn:0,sneakAttackDice:0,reactionAvailable:false,defeated:false,heroPoints:0,ac:10,speedFt:25,vision:'normal',initiative:1,size:'Medium',perception:actor.level+3,saves:{fortitude:actor.level+3,reflex:actor.level+3,will:actor.level+3},skills:{}} as unknown as Combatant;
 const tileMap=new Map(),g={encounter,tileMap,strike:{encounter,tileMap,lightSources:[],darknessZones:[],round:1,turnOwnerId:actor.id,defensiveWindows:true,outcomeWindows:true,nowSeconds:0}};
 try{
  const rng={next:()=>0.999999},ids=weapons.map(w=>w.id);
  const snapshot=initialCombatantSnapshot([actor,target]);
  const run=dispatchCombatAction(snapshot,pairedActivityRequest('owned-pair-probe','double-slice',actor.id,target.id,ids),0,g,rng);
  if(run.route.route!=='resolver'||run.route.result.status!=='completed'){
   const detail=run.route.route==='resolver'?run.route.result.status+':'+((run.route.result as {issues?:{message?:string}[]}).issues??[]).map(i=>i.message??'').join('; '):run.route.route;
   result.issues.push('probe:double-slice-not-settled:'+detail.slice(0,300));return [result];
  }
  const after=run.snapshot.state.find(c=>c.id===actor.id),foe=run.snapshot.state.find(c=>c.id===target.id);
  const events=run.snapshot.receipts.at(-1)?.events??[];
  const checks=events.filter(e=>e.type==='check.before'&&e.data.kind==='attack');
  if(!after||!foe||after.actionsRemaining!==1||after.attacksThisTurn!==2||after.flourishUsed||foe.currentHp>=target.currentHp||checks.length!==2||checks.some(e=>e.data.map!==0)||events.filter(e=>e.type==='damage.after').length!==1)result.issues.push('probe:double-slice-debit-map-or-combined-damage');
  const invalid=dispatchCombatAction(snapshot,pairedActivityRequest('owned-pair-probe:duplicate','double-slice',actor.id,target.id,[ids[0],ids[0]]),0,g,rng);
  if(invalid.snapshot.revision!==0)result.issues.push('probe:double-slice-duplicate-weapon-accepted');
  result.verified=result.issues.length===0;
 }catch(e){result.issues.push('probe:double-slice:'+String(e).slice(0,220));}
 // Ordinary activity verified, but do not claim published modifier/precision
 // clauses or other acquired rule elements are all independently exercised.
 if(result.verified)result.issues.push('bind:double-slice-additional-source-clauses');
 return [result];
}
