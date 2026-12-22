import {verifiedTemplateModifier} from '../core/creatureTemplate';
import {clingingCheckpointIssue,validClingingHold} from './clingingAttachment';
import {publishedManeuverWeapon,isPublishedManeuverWeapon,isPublishedMultiGrabRoot,maneuverAthleticsBase} from './publishedManeuverSources';
import {equalJson,isJson} from '../core/predicates';
import {stackModifiers,type NumericModifier} from '../resolution/modifiers';
import {MORAY_HOLD_SOURCE,morayHoldModifiers,type HoldModifierGrant,type HoldModifierSelector} from './heldDamageDefinitions';
import type {Combatant,WeaponAttack,ConditionInstance} from '../../../types/pf2e';
import type {ActionDefinition,ActionRequest} from '../core/contracts';
import {strikeFollowupEffect,holdPolicy,IMPROVED_GRAB} from './strikeFollowupDefinitions';
import type {StrikeGeometry} from './atomicStrike';
import {combatActionRestrictions} from './combatConditionProjection';
import {explicitConditionImmunity} from './creatureImmunity';
import {cannotAct} from '../combat/conditionState';
import {withinCreatureReach,creatureSizeRank} from '../combat/gridGeometry';
import {meleeReachFt} from '../combat/sizeEffects';
import {checkCreatureLine} from '../combat/visibility';

export const MONSTER_GRAB='creature:reviewed-grab';
const source={id:MONSTER_GRAB,kind:'creature' as const,name:'Grab'};
const revision='7d3884d3ef447afbb4434ec4d0802cceaa615ac7';
// Pinned ORC actor and exact melee occurrences, not arbitrary "grab" labels.
const profiles={
 dwi92HM5kiYhFz8W:{parent:'pathfinder-monster-core-2:7xZDgCCOkbDAv4Sm',name:'Fist',reach:5,attack:16,dice:1,die:8,bonus:10,type:'bludgeoning',traits:['agile','unarmed']},
 '16mvgME2H3Zp8aMW':{parent:'pathfinder-monster-core:AFWmiIBJ7ypgydQD',name:'Jaws',reach:10,attack:12,dice:1,die:10,bonus:5,type:'piercing',traits:['reach-10','unarmed']},
 YLkCTcdR9HdGTGIc:{parent:'pathfinder-monster-core-2:QAa0xdLT9cBxw2zh',name:'Jaws',reach:5,attack:13,dice:2,die:6,bonus:7,type:'bludgeoning',traits:['unarmed']},
 B9C716BDIWeqDrLI:{parent:'pathfinder-monster-core:H7z7VHzlHlEFev1r',name:'Jaws',reach:5,attack:11,dice:1,die:12,bonus:7,type:'piercing',traits:['unarmed']},
 QUcIjJglRfQBcSRB:{parent:'pathfinder-monster-core:WamGnH8v0QHz8NFr',name:'Jaws',reach:10,attack:15,dice:2,die:6,bonus:8,type:'piercing',traits:['reach-10','unarmed']},
 XUM2GwLpvy7pxzQZ:{parent:'pathfinder-monster-core-2:vYpuSMLX0yQSDyFn',name:'Tentacle',reach:10,attack:14,dice:2,die:8,bonus:4,type:'bludgeoning',traits:['finesse','reach-10','sweep']},
} as const;
export const isReviewedGrabRoot=(id:string)=>Object.values(profiles).some(p=>p.parent===id);
export const isReviewedGrabWeapon=(id:string)=>Object.prototype.hasOwnProperty.call(profiles,id)||isPublishedManeuverWeapon(id,'grab')||isPublishedManeuverWeapon(id,'improved-grab');
export function reviewedGrabWeapon(a:Combatant,w:WeaponAttack):boolean{
 if(publishedManeuverWeapon(a,w,'grab')||publishedManeuverWeapon(a,w,'improved-grab'))return true;
 if(!Object.prototype.hasOwnProperty.call(profiles,w.id))return false;
 const p=profiles[w.id as keyof typeof profiles],r=a.monsterSaveRoot,delta=w.attackBonus-p.attack;
 return a.side==='enemy'&&r?.parentId===p.parent&&r.revision===revision&&r.actorId===a.id&&r.placementId===a.sourceEnemyId&&!!r.placementId&&
 a.abilities?.filter(v=>v.name==='Grab').length===1&&a.abilities.some(v=>v.name==='Grab'&&v.type==='manual'&&v.actions===1&&v.traits?.length===0&&v.description==='Published rule (manual unless separately automated): [Reference: Grab]')&&
 a.weapons.filter(v=>v.id===w.id).length===1&&w.name===p.name&&!w.isRanged&&w.reachFt===p.reach&&w.reload===0&&verifiedTemplateModifier(a.effectiveCreatureTemplate,delta)!==undefined&&w.damageBonus===p.bonus+delta&&w.damageDice===p.dice&&w.damageDie===p.die&&w.damageType===p.type&&w.traits.length===p.traits.length&&p.traits.every(t=>w.traits.includes(t))&&(w.id==='16mvgME2H3Zp8aMW'?w.attackEffects?.length===2&&w.attackEffects.includes('grab')&&w.attackEffects.includes('knockdown'):w.attackEffects?.length===1&&w.attackEffects[0]==='grab')&&!w.propertyRunes.length&&w.damageComponents?.length===1&&w.damageComponents[0].formula===p.dice+'d'+p.die+'+'+p.bonus&&w.damageComponents[0].type===p.type&&!w.damageComponents[0].category;
}
export const MORAY_JAWS='QUcIjJglRfQBcSRB';
const pharyngealText="Published rule (manual unless separately automated): Requirements The giant moray eel has a creature @UUID[Compendium.pf2e.conditionitems.Item.Grabbed] in its jaws Effect The giant moray eel uses its second set of jaws to pull the prey into its gullet. The eel deals @Damage[(1d6+4)[piercing]] damage to the grabbed creature and gains a +2 circumstance bonus to its Swallow Whole attempts and to the DC for the creature to [[/act escape]]. This effect ends if the target Escapes or the giant moray eel Swallows it Whole.";
/** Pinned Monster Core occurrence sIfVG6GaZyAaZ3xW. */
export function reviewedMorayPharyngealJaws(a:Combatant):WeaponAttack|undefined{
 const w=a.weapons?.find(v=>v.id===MORAY_JAWS);
 return w&&reviewedGrabWeapon(a,w)&&a.abilities?.filter(v=>v.name==='Pharyngeal Jaws').length===1&&a.abilities.some(v=>v.name==='Pharyngeal Jaws'&&v.type==='manual'&&v.actions===2&&v.traits?.length===0&&v.description.replace(/\s+/g,' ')===pharyngealText)?w:undefined;
}
/** Only reviewed source-owned contributions are valid, and only on the
 * holder's exact live condition. Unknown selectors, altered values and
 * duplicate grants never become statistic inputs. */
const holdGrantPolicies=new Map<string,{owns:(actor:Combatant)=>boolean;grants:readonly HoldModifierGrant[]}>([
 [MORAY_HOLD_SOURCE,{owns:actor=>!!reviewedMorayPharyngealJaws(actor),grants:morayHoldModifiers}],
]);
export function validatedHoldModifiers(a:Combatant|undefined,t:Combatant,c:ConditionInstance):readonly HoldModifierGrant[]|undefined{
 const rows=c.holdModifiers;
 if(rows===undefined)return [];
 if(!a||a.defeated||a.currentHp<=0||t.side==='enemy'||t.defeated||
    (c.name!=='Grabbed'&&c.name!=='Restrained')||c.sourceId!==a.id||c.expiresOnId!==a.id||c.expiresAt!=='end'||![1,2].includes(c.durationRounds??0)||
    t.conditions.filter(k=>(k.name==='Grabbed'||k.name==='Restrained')&&k.sourceId===a.id).length!==1||
    !Array.isArray(rows)||!rows.length||rows.length>16)return;
 const ids=new Set<string>(),sources=new Set<string>();
 for(const row of rows){
  if(!row||typeof row!=='object'||typeof row.sourceId!=='string'||typeof row.selector!=='string')return;
  const key=JSON.stringify([row.sourceId,row.selector]);
  if(ids.has(key))return;
  ids.add(key);
  const policy=holdGrantPolicies.get(row.sourceId);
  const expected=policy?.owns(a)?policy.grants.find(m=>m.selector===row.selector):undefined;
  sources.add(row.sourceId);
  if(!expected||!isJson(row)||!isJson(expected)||!equalJson(row,expected))return;
 }
 // Each reviewed grant must carry its full declared selector set.
 for(const sourceId of sources)if(holdGrantPolicies.get(sourceId)!.grants.some(grant=>!ids.has(JSON.stringify([sourceId,grant.selector]))))return;
 return rows;
}
export function heldStatisticCandidates(a:Combatant|undefined,t:Combatant,selector:HoldModifierSelector):NumericModifier[]{
 if(!a)return [];
 const rows=t.conditions.filter(c=>(c.name==='Grabbed'||c.name==='Restrained')&&c.sourceId===a.id);
 if(rows.length!==1)return [];
 const grants=validatedHoldModifiers(a,t,rows[0]);
 return (grants??[]).filter(m=>m.selector===selector).map(m=>({source:m.sourceId,type:m.type,value:m.value}));
}
export function heldStatisticModifier(a:Combatant|undefined,t:Combatant,selector:HoldModifierSelector):number{
 return stackModifiers(heldStatisticCandidates(a,t,selector)).total;
}
export function pharyngealJawsBonus(a:Combatant|undefined,t:Combatant):number{
 return heldStatisticModifier(a,t,'escape-dc');
}
export function holdModifiersCheckpointIssue(state:readonly Combatant[]):string|undefined{
 if(!reviewedLimbInventoryValid(state))return 'Invalid reviewed hold limb inventory';
 const attachmentIssue=clingingCheckpointIssue(state);if(attachmentIssue)return attachmentIssue;
 for(const t of state)for(const c of t.conditions??[]){
  if(c.holdModifiers===undefined)continue;
  const a=state.find(v=>v.id===c.sourceId);
  if(!validatedHoldModifiers(a,t,c))return 'Invalid source-owned hold modifiers';
 }
}
const held=(c:Combatant)=>c.conditions.filter(v=>v.name==='Grabbed'||v.name==='Restrained');
const ownHold=(a:Combatant,t:Combatant)=>held(t).find(v=>v.sourceId===a.id);
export const hasReviewedMultipleGrabLimbs=(a:Combatant)=>isPublishedMultiGrabRoot(a.monsterSaveRoot?.parentId??'');
export function reviewedHoldWeapon(a:Combatant,c:ConditionInstance):WeaponAttack|undefined{
 if(hasReviewedMultipleGrabLimbs(a))return a.weapons.find(w=>w.id===c.holdingWeaponId&&reviewedGrabWeapon(a,w));
 if(c.holdingWeaponId!==undefined)return;
 return a.weapons.find(w=>reviewedGrabWeapon(a,w));
}
/** The condition a published Grab leaves: it lapses at the end of the holder's
 * next turn unless renewed, and names the limb when the creature has several. */
export const monsterHold=(a:Combatant,w:WeaponAttack,name:'Grabbed'|'Restrained',rounds=2):ConditionInstance=>({name,sourceId:a.id,holdingReachFt:meleeReachFt(a,w),
 ...(hasReviewedMultipleGrabLimbs(a)?{holdingWeaponId:w.id}:{}),durationRounds:rounds,expiresOnId:a.id,expiresAt:'end'});
function reviewedLimbInventoryValid(state:readonly Combatant[]){
 const occupied=new Set<string>();
 for(const t of state)for(const c of held(t)){
  const a=state.find(v=>v.id===c.sourceId);
  if(c.holdingWeaponId===undefined&&(!a||!hasReviewedMultipleGrabLimbs(a)))continue;
  const w=a&&reviewedHoldWeapon(a,c);
  if(!a||!w||t.side==='enemy'||c.expiresOnId!==a.id||c.expiresAt!=='end'||![1,2].includes(c.durationRounds??0)||
   c.holdingReachFt!==meleeReachFt(a,w)||held(t).length!==1)return false;
  const key=JSON.stringify([a.id,w.id]);if(occupied.has(key))return false;occupied.add(key);
 }
 return true;
}
export function canAllocateReviewedHold(state:readonly Combatant[],a:Combatant,t:Combatant,w:WeaponAttack){
 const others=state.filter(c=>c.id!==t.id).flatMap(c=>held(c).filter(k=>k.sourceId===a.id));
 if(!others.length)return true;
 return hasReviewedMultipleGrabLimbs(a)&&reviewedGrabWeapon(a,w)&&reviewedLimbInventoryValid(state)&&
  others.every(c=>{const used=reviewedHoldWeapon(a,c);return !!used&&used.id!==w.id;});
}
/** Do not invent a second capacity for a singular published attack entry. */
export function occupiedReviewedGrabLimb(state:readonly Combatant[],a:Combatant,w:WeaponAttack){
 return hasReviewedMultipleGrabLimbs(a)&&state.some(t=>held(t).some(c=>c.sourceId===a.id&&c.holdingWeaponId===w.id));
}
/** Incapacitated/dead reviewed holders cannot maintain their grip. Only
 * remove conditions with the exact acquired holder's ID and hold clock. */
export function releaseDefeatedMonsterHolds(state:Combatant[]):Combatant[]{
 const sources=new Set(state.filter(a=>a.side==='enemy'&&(a.defeated||a.currentHp<=0)&&a.weapons?.some(w=>reviewedGrabWeapon(a,w))).map(a=>a.id));
 if(!sources.size)return state;
 return state.map(t=>{const conditions=t.conditions.filter(c=>!((c.name==='Grabbed'||c.name==='Restrained')&&c.sourceId&&sources.has(c.sourceId)&&c.expiresOnId===c.sourceId&&c.expiresAt==='end'&&[1,2].includes(c.durationRounds??0)));return conditions.length===t.conditions.length?t:{...t,conditions};});
}
/** Reconcile only previously acquired, exact reviewed hold records after a
 * committed placement or condition change. This does not authorize forced
 * movement or roll its Immobilized defense check. */
export function reconcileReviewedMonsterHolds(before:readonly Combatant[],after:Combatant[]):Combatant[]{
 const sources=new Map<string,{old:Combatant;now:Combatant;weapon:WeaponAttack}>();
 for(const now of after){
  if(now.side!=='enemy')continue;
  const old=before.find(c=>c.id===now.id),weapon=now.weapons?.find(w=>reviewedGrabWeapon(now,w));
  if(old&&weapon)sources.set(now.id,{old,now,weapon});
 }
 if(!sources.size)return after;
 const moved=(a:Combatant,b:Combatant)=>a.x!==b.x||a.y!==b.y||a.zFt!==b.zFt;
 let changed=false;
 const next=after.map(t=>{
  const oldTarget=before.find(c=>c.id===t.id);
  if(!oldTarget)return t;
  const conditions=t.conditions?.filter(c=>{
   if((c.name!=='Grabbed'&&c.name!=='Restrained')||!c.sourceId||c.expiresOnId!==c.sourceId||c.expiresAt!=='end'||![1,2].includes(c.durationRounds??0))return true;
   const holder=sources.get(c.sourceId);
   if(!holder||!oldTarget.conditions?.some(k=>(k.name==='Grabbed'||k.name==='Restrained')&&k.sourceId===c.sourceId&&k.expiresOnId===c.sourceId&&k.expiresAt==='end'&&[1,2].includes(k.durationRounds??0)))return true;
   const {old,now}=holder,weapon=reviewedHoldWeapon(now,c);
   if(c.attachment==='clinging-suckers'&&validClingingHold(now,t,c)&&now.x-old.x===t.x-oldTarget.x&&now.y-old.y===t.y-oldTarget.y&&now.zFt-old.zFt===t.zFt-oldTarget.zFt)return true;
   if(!weapon||now.defeated||now.currentHp<=0||now.conditions.some(k=>k.name==='Unconscious'||k.name==='Dying')||moved(old,now))return false;
   return !moved(oldTarget,t)||withinCreatureReach(now,t,meleeReachFt(now,weapon));
  });
  if(!conditions||conditions.length===t.conditions.length)return t;
  changed=true;return {...t,conditions};
 });
 return changed?next:after;
}
export function readGrab(state:readonly Combatant[],actorId:string,targetId:string,g:StrikeGeometry,freeInitial=false){
 const a=state.find(c=>c.id===actorId),t=state.find(c=>c.id===targetId);
 if(!a||!t||a.id!==g.turnOwnerId||a.side!=='enemy'||t.side==='enemy'||cannotAct(a)||t.defeated||t.currentHp<=0||a.conditions.some(c=>['Confused','Fleeing','Controlled'].includes(c.name)))return;
 if(a.zFt!==t.zFt||a.mountedOnId||a.mountedRiderId||t.mountedOnId||t.mountedRiderId||t.companionKind==='eidolon'||state.some(c=>c.masterCombatantId===t.id&&c.companionKind==='eidolon')||creatureSizeRank(t.size)>creatureSizeRank(a.size)+1)return;
 const existing=ownHold(a,t);
 if(freeInitial&&existing)return;
 // Initial Grab attempts a subordinate Grapple; renewal and subsequent held-target
 // effects do not. Do not inherit the Attack restriction for an existing grip.
 if(combatActionRestrictions(a,existing?{id:MONSTER_GRAB,traits:[]}:{id:'grapple',traits:['attack']}).length||(!existing&&maneuverAthleticsBase(a)===undefined))return;
 if(held(t).length>(existing?1:0))return;
 const w=existing?reviewedHoldWeapon(a,existing):a.weapons?.find(v=>v.id===a.lastStrikeHit?.weaponId&&a.lastStrikeHit?.targetId===t.id&&reviewedGrabWeapon(a,v));
 if(!w||!canAllocateReviewedHold(state,a,t,w)||!existing&&publishedManeuverWeapon(a,w,'improved-grab')!==freeInitial||!withinCreatureReach(a,t,meleeReachFt(a,w))||checkCreatureLine(a,t,g.tileMap,meleeReachFt(a,w),true).blocked||explicitConditionImmunity(t,{name:'Grabbed'})||explicitConditionImmunity(t,{name:'Restrained'}))return;
 // A renewal is valid only for our own unexpired, exact duration record.
 if(existing&&(![1,2].includes(existing.durationRounds??0)||existing.expiresOnId!==a.id||existing.expiresAt!=='end'))return;
 return {a,t,w,existing};
}
/** Reuse the reviewed Grab geometry and ownership for subsequent abilities.
 * A valid hold is independent of a preceding Strike once established. */
export function reviewedHeldTarget(state:readonly Combatant[],actorId:string,targetId:string,g:StrikeGeometry){
 const p=readGrab(state,actorId,targetId,g);return p?.existing?p:undefined;
}
export function monsterGrabIssue(state:readonly Combatant[],actorId:string,targetId:string,g:StrikeGeometry):string|undefined{
 return readGrab(state,actorId,targetId,g)?undefined:'Requires exact Grab source, preceding hit or existing hold, and legal same-plane target';
}
/** The free trigger must be considered before the ordinary action budget or another action. */
export function chooseImprovedGrab(a:Combatant,state:readonly Combatant[],g:StrikeGeometry):string|undefined{
 const target=a.lastStrikeHit?.targetId;
 return target&&readGrab(state,a.id,target,g,true)?target:undefined;
}
export function chooseGrabRenewal(a:Combatant,state:readonly Combatant[],g:StrikeGeometry):string|undefined{
 if(a.actionsRemaining<1)return;
 return state.find(t=>ownHold(a,t)?.durationRounds===1&&!monsterGrabIssue(state,a.id,t.id,g))?.id;
}
export const monsterGrabDefinition:ActionDefinition={id:MONSTER_GRAB,source,automation:'automated',traits:{action:[]},costs:[{id:MONSTER_GRAB+':cost',resource:'actions',amount:1}],target:{min:1,max:1,kind:'creature'},effects:[strikeFollowupEffect(MONSTER_GRAB+':effect',holdPolicy)]};
export function monsterGrabRequest(id:string,actorId:string,targetId:string):ActionRequest{return {id,actorId,actionId:MONSTER_GRAB,targetIds:[targetId]};}

/** Improved Grab uses the same check and hold kernel; only the initial hit is free. */
export const improvedGrabDefinition:ActionDefinition={...monsterGrabDefinition,id:IMPROVED_GRAB,source:{id:IMPROVED_GRAB,kind:'creature',name:'Improved Grab'},costs:[],effects:[strikeFollowupEffect(IMPROVED_GRAB+':effect',holdPolicy)]};
export function improvedGrabRequest(id:string,actorId:string,targetId:string):ActionRequest{return {id,actorId,actionId:IMPROVED_GRAB,targetIds:[targetId]};}
