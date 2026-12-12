import type {Combatant,CombatEncounterData,WeaponAttack} from '../../../types/pf2e';
import type {CombatantSnapshot} from './basicCombatActions';
import {dispatchCombatAction,initialCombatantSnapshot,resumeCombatAction,shieldRequest,strikeRequest} from './basicCombatActions';
import {collectActionGrants} from '../imports/actionGrants';
import {getEffectiveAC,hasCondition} from '../../combatEngine';
import {effectiveShieldHardness,raisedShieldACBonus} from '../../playerRules';

export interface OwnedReactionProbe {sourceId:string;route:string;issues:string[];verified?:boolean;
 /** Class progression path that granted the action (census matches the granting feature). */
 grantPath?:string[]}
export interface PartyDefenseProbe {
 shield?:{sourceId?:string;issues:string[]};
 reactions:OwnedReactionProbe[];
}
const rng={next:()=>0.5};
const error=(e:unknown)=>e instanceof Error?e.message:String(e);
const geometry=(encounter:CombatEncounterData,turnOwnerId:string)=>{
 const tileMap=new Map();
 return {encounter,tileMap,strike:{encounter,tileMap,lightSources:[],darknessZones:[],round:1,turnOwnerId,defensiveWindows:true,outcomeWindows:true}};
};
const actorAt=(s:CombatantSnapshot,id:string)=>s.state.find(a=>a.id===id)!;

/** The target keeps its real acquired sources and equipment. The controlled
 * attacker is just an ordinary hostile melee Strike fixture, not a replacement
 * for the target's rules. All decisions go through the resumable resolver. */
function attack(target:Combatant,encounter:CombatEncounterData,reaction:string,accept:boolean,attackBonus:number,damageBonus:number){
 const weapon:WeaponAttack={id:'probe-fist',name:'Probe fist',group:'brawling',weaponCategory:'unarmed',attackBonus,
  attackAttribute:'str',damageDice:1,damageDie:6,damageBonus,damageType:'bludgeoning',propertyRunes:[],
  isRanged:false,reachFt:5,reload:0,traits:['unarmed'],handsRequired:0,attackHands:0};
 const foe={id:'defense-probe-foe',name:'Probe foe',side:'enemy',x:1,y:0,zFt:0,level:target.level,
  actionsRemaining:3,currentHp:999,maxHp:999,tempHp:0,conditions:[],weapons:[weapon],attacksThisTurn:0,sneakAttackDice:0,
  reactionAvailable:false,defeated:false,heroPoints:0,ac:10,speedFt:25,vision:'normal',initiative:1} as unknown as Combatant;
 const g=geometry(encounter,foe.id);
 const req=strikeRequest('defense-probe',foe.id,target.id,weapon.id);
 let run=dispatchCombatAction(initialCombatantSnapshot([foe,target]),req,0,g,rng),offered=false;
 for(let i=0;run.snapshot.pending&&i<20;i++){
  const pending=run.snapshot.pending;
  const choice=pending.choices.find(c=>c.reactorId===target.id&&c.actionId===reaction);
  if(choice)offered=true;
  run=resumeCombatAction(run.snapshot,{id:'defense-probe:decision:'+i,transactionId:req.id,windowId:pending.windowId,choiceId:accept&&choice?choice.id:null},run.snapshot.revision,g,rng);
 }
 if(run.route.route!=='resolver'||run.route.result.status!=='completed'||run.snapshot.pending)
  throw Error('Native incoming Strike did not settle');
 const after=actorAt(run.snapshot,target.id);
 return {offered,after,lost:target.currentHp-after.currentHp};
}
function blockIssues(raised:Combatant,encounter:CombatEncounterData):string[]{
 try{
  const shield=raised.shield!;
  const ac=getEffectiveAC(raised,null,[raised],new Map()).ac,hardness=effectiveShieldHardness(raised);
  // Use a normal hit, with damage above hardness. Avoid knockout masking loss.
  const bonus=ac-11,damage=hardness+3;
  const control=attack(raised,encounter,'reaction:shield-block',false,bonus,damage);
  const blocked=attack(raised,encounter,'reaction:shield-block',true,bonus,damage);
  const issues:string[]=[];
  if(!control.offered||!blocked.offered)issues.push('Shield Block not offered on physical attack');
  if(control.lost<=hardness||control.lost-blocked.lost!==hardness)issues.push('Shield Block did not prevent exact hardness');
  if(control.after.shield?.currentHp!==shield.currentHp||blocked.after.shield?.currentHp!==Math.max(0,shield.currentHp-(control.lost-hardness)))issues.push('Shield damage not settled exactly');
  if(blocked.after.reactionAvailable!==false||control.after.reactionAvailable!==true)issues.push('Shield Block reaction debit mismatch');
  if(attack({...raised,conditions:raised.conditions.filter(c=>c.name!=='Shield Raised')},encounter,'reaction:shield-block',true,bonus,damage).offered)issues.push('Shield Block offered without Raise a Shield');
  if(attack({...raised,reactionAvailable:false},encounter,'reaction:shield-block',true,bonus,damage).offered)issues.push('Shield Block offered without reaction');
  return issues;
 }catch(e){return ['Shield Block: '+error(e)];}
}
function nimbleIssues(actor:Combatant,encounter:CombatEncounterData):string[]{
 try{
  const ac=getEffectiveAC(actor,null,[actor],new Map()).ac,bonus=ac-11;
  const control=attack(actor,encounter,'reaction:nimble-dodge',false,bonus,3);
  const dodged=attack(actor,encounter,'reaction:nimble-dodge',true,bonus,3);
  const issues:string[]=[];
  if(!control.offered||!dodged.offered)issues.push('Nimble Dodge not offered on visible attack');
  if(control.lost<=0||dodged.lost!==0)issues.push('Nimble Dodge did not change marginal hit to miss');
  if(dodged.after.reactionAvailable!==false||control.after.reactionAvailable!==true)issues.push('Nimble Dodge reaction debit mismatch');
  if(attack({...actor,reactionAvailable:false},encounter,'reaction:nimble-dodge',true,bonus,3).offered)issues.push('Nimble Dodge offered without reaction');
  return issues;
 }catch(e){return ['Nimble Dodge: '+error(e)];}
}
function reactiveShieldIssues(actor:Combatant,encounter:CombatEncounterData):string[]{
 try{
  if(!actor.shield||!actor.shieldHeld)return ['bind:reactive-shield-not-held'];
  const bonus=getEffectiveAC(actor,null,[actor],new Map()).ac-11;
  const control=attack(actor,encounter,'reaction:reactive-shield',false,bonus,3);
  const raised=attack(actor,encounter,'reaction:reactive-shield',true,bonus,3);
  const issues:string[]=[];
  if(!control.offered||!raised.offered)issues.push('probe:reactive-shield-not-offered');
  if(control.lost<=0||raised.lost!==0||!hasCondition(raised.after,'Shield Raised')||hasCondition(control.after,'Shield Raised'))issues.push('probe:reactive-shield-attack-outcome');
  if(raised.after.reactionAvailable!==false||control.after.reactionAvailable!==true||raised.after.actionsRemaining!==actor.actionsRemaining)issues.push('probe:reactive-shield-debit');
  if(attack({...actor,reactionAvailable:false},encounter,'reaction:reactive-shield',true,bonus,3).offered)issues.push('probe:reactive-shield-spent');
  if(attack({...actor,shieldHeld:false},encounter,'reaction:reactive-shield',true,bonus,3).offered)issues.push('probe:reactive-shield-stowed');
  return issues;
 }catch(e){return ['probe:reactive-shield:'+error(e)];}
}
export function probePartyDefense(actorIn:Combatant,encounter:CombatEncounterData):PartyDefenseProbe{
 const result:PartyDefenseProbe={reactions:[]};
 if(actorIn.side!=='pc'||!actorIn.sourceCharacterId)return result;
 const actor={...actorIn,x:0,y:0,zFt:0,actionsRemaining:3,conditions:[],reactionAvailable:true,heroPoints:0,
  currentHp:999,maxHp:999,tempHp:0,defeated:false} as Combatant;
 const grants=collectActionGrants(actor);
 const reactiveGrant=grants.find(g=>g.actionId==='reaction:reactive-shield');
 if(reactiveGrant){const issues=reactiveShieldIssues(actor,encounter);result.reactions.push({sourceId:reactiveGrant.source.id,route:reactiveGrant.actionId,issues,verified:issues.length===0});}
 const shieldGrant=grants.find(g=>g.actionId==='reaction:shield-block');
 const nimbleGrant=grants.find(g=>g.actionId==='reaction:nimble-dodge');
 if(nimbleGrant)result.reactions.push({sourceId:nimbleGrant.source.id,route:'reaction:nimble-dodge',issues:nimbleIssues(actor,encounter)});
 if(!actor.shield){
  if(shieldGrant)result.reactions.push({sourceId:shieldGrant.source.id,grantPath:shieldGrant.grantPath,route:'reaction:shield-block',issues:['bind:shield-not-projected']});
  return result;
 }
 const issues:string[]=[];
 let block=['bind:raise-shield-not-verified'];
 try{
  const g=geometry(encounter,actor.id);
  const run=dispatchCombatAction(initialCombatantSnapshot([actor]),shieldRequest('defense-probe:raise',actor.id),0,g,rng);
  if(run.route.route!=='resolver'||run.route.result.status!=='completed')throw Error('Raise a Shield did not settle');
  const raised=actorAt(run.snapshot,actor.id);
  if(raised.actionsRemaining!==2||!hasCondition(raised,'Shield Raised'))issues.push('Raise a Shield action or condition missing');
  const before=getEffectiveAC(actor,null,[actor],g.tileMap).ac;
  const after=getEffectiveAC(raised,null,[raised],g.tileMap).ac;
  if(after-before!==raisedShieldACBonus(actor))issues.push('Raised shield AC delta mismatch');
  // Verify rejection, not just the successful path.
  const unavailable={...actor,shieldHeld:false};
  const negative=dispatchCombatAction(initialCombatantSnapshot([unavailable]),shieldRequest('defense-probe:unheld',actor.id),0,g,rng);
  if(negative.route.route==='resolver'&&negative.route.result.status==='completed')issues.push('Unheld shield accepted');
  if(!issues.length&&shieldGrant)block=blockIssues(raised,encounter);
 }catch(e){issues.push('Raise a Shield: '+error(e));}
 if(shieldGrant)result.reactions.push({sourceId:shieldGrant.source.id,grantPath:shieldGrant.grantPath,route:'reaction:shield-block',issues:block});
 result.shield={sourceId:actor.shield.equipmentSourceId,issues:[...issues,...(shieldGrant?block:['bind:shield-block-not-probed'])]};
 return result;
}
