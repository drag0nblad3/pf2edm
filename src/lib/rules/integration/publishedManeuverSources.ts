import {enemyUnlistedSkillBase} from '../combat/actorAttributes';
import {verifiedTemplateModifier} from '../core/creatureTemplate';
import type {Combatant,WeaponAttack} from '../../../types/pf2e';
import raw from '../../../data/compendium/creatures.json';
import {creatureSourceFacts} from '../../../data/compendium/creature-facts';
import dni from '../../../data/compendium/content-dni.json';
import {ownedConstantStrikeEffect,publishedConstantStrikeEffect} from '../imports/creatureConstants';
import {embeddedEntries} from '../imports/compiledEntries';
import {maneuverAbility,type ManeuverEffect} from '../imports/maneuverAbility';
import {sourceStrikeSaveRider} from './strikeSaveRiderSources';
import {rangedStrikeLimitFt} from '../combat/weaponRange';
type ManeuverSource={
 parentId:string;weaponId:string;effect:ManeuverEffect;abilityName:string;free:boolean;distanceFt?:number;name:string;reachFt:number;isRanged:boolean;rangeIncrementFt?:number;attackBonus:number;
 damageDice:number;damageDie:number;damageBonus:number;damageType:string;traits:readonly string[];
 packets:readonly {formula:string;type:string;category?:string}[];attackEffects:readonly string[];
};
type CompactSource={id:string;level:number;skills:Partial<Record<string,number>>;abilities:readonly {name:string;slug?:string;action:string;actions:number|null;traits:readonly string[];text:string}[];
 strikes:readonly (Pick<WeaponAttack,'id'|'name'|'isRanged'|'rangeIncrementFt'|'reload'|'reachFt'|'attackBonus'|'damageDice'|'damageDie'|'damageBonus'|'damageType'|'traits'|'attackEffects'|'damageComponents'>)[]};
/** An effect that matters only to objects: a Strike with it ignores half of their Hardness. */
export const HALVES_HARDNESS='boat-breaker';
/** The compiled entries say what each ability does and costs. This owner proves
 * which Strikes carry it; the Strike keeps its own trait and damage admission. */
function deriveManeuverSources():ManeuverSource[]{
 const result:ManeuverSource[]=[];
 for(const c of raw as unknown as readonly CompactSource[]){
  const abilities=(embeddedEntries.get(c.id)??[]).flatMap(e=>maneuverAbility(e)??[]);
  const effects=abilities.map(a=>a.effect);
  for(const ability of abilities){
  const {effect}=ability,strikes=c.strikes.filter(w=>w.attackEffects?.includes(effect));
  if(!strikes.length||effects.filter(e=>e===effect).length!==1)continue;
  // Acid that spares some materials is not its printed damage type alone.
  if(c.abilities.some(a=>a.name==='Weak Acid'))continue;
  // A Strike may list several maneuvers; using one spends the hit. A grabbing
  // Strike may also carry one of the creature's own staged poisons. One
  // without a live delivery still blocks the Strike (publishedMixedManeuver).
  const venoms=c.abilities.filter(a=>a.action==='passive'&&a.traits.length===1&&a.traits[0]==='poison'&&/\bStage 1\b/.test(a.text)).map(a=>a.slug??a.name.toLowerCase().replace(/['’]/g,'').replace(/[^a-z0-9]+/g,'-'));
  const rows=strikes.flatMap(w=>{
   const packets=w.damageComponents??[],primary=packets[0],own=w.attackEffects??[];
   const mixed=own.every(x=>(effects as string[]).includes(x)||x===HALVES_HARDNESS||publishedConstantStrikeEffect(c.id,w,x)||sourceStrikeSaveRider(c.id,w.id,x))||effect==='grab'&&own.length===2&&own.every(x=>x===effect||venoms.includes(x));
   // A ranged Push is explicitly attached to the projectile. Grab and
   // Knockdown retain their existing melee admission.
   if(w.isRanged&&(!['push','improved-push'].includes(effect)||!Number.isSafeInteger(w.rangeIncrementFt)||w.rangeIncrementFt!<=0||!rangedStrikeLimitFt(w,w.rangeIncrementFt))||
      w.reload!==0||!Number.isInteger(w.reachFt)||!mixed||!primary||primary.category||
      primary.type!==w.damageType||primary.formula.replace(/\s+/g,'')!==w.damageDice+'d'+w.damageDie+(w.damageBonus?(w.damageBonus>0?'+':'')+w.damageBonus:''))return [];
   return [{parentId:c.id,weaponId:w.id,effect,abilityName:ability.name,free:ability.free,...(ability.distanceFt===undefined?{}:{distanceFt:ability.distanceFt}),
    name:w.name,reachFt:w.reachFt!,isRanged:w.isRanged,rangeIncrementFt:w.rangeIncrementFt,attackBonus:w.attackBonus,damageDice:w.damageDice,damageDie:w.damageDie,damageBonus:w.damageBonus,damageType:w.damageType,
    traits:w.traits,packets,attackEffects:own}];
  });
  // Do not admit a partial or ambiguous limb census.
  if(rows.length===strikes.length&&new Set(rows.map(r=>r.name)).size===rows.length&&new Set(rows.map(r=>r.weaponId)).size===rows.length)result.push(...rows);
  }
 }
 return result;
}
const revision=dni.archiveRevision;
const compactSources=new Map((raw as unknown as readonly CompactSource[]).map(c=>[c.id,c]));
/** Read on first use: the constants this needs import their way back here. */
let derived:{readonly records:readonly ManeuverSource[];readonly byKey:ReadonlyMap<string,ManeuverSource>;readonly parents:ReadonlySet<string>}|undefined;
const catalog=()=>{
 if(!derived){
  const records=deriveManeuverSources();
  derived={records,byKey:new Map(records.map(r=>[key(r.parentId,r.weaponId,r.effect),r])),parents:new Set(records.map(r=>r.parentId))};
 }
 return derived;
};
export const publishedManeuverCatalog=():readonly ManeuverSource[]=>catalog().records;
export const publishedManeuverRecords=(id:string)=>catalog().records.filter(r=>r.parentId===id);
const key=(parent:string,weapon:string,effect:ManeuverEffect)=>JSON.stringify([parent,weapon,effect]);
export const isPublishedMultiGrabRoot=(id:string)=>catalog().records.filter(r=>r.parentId===id&&(r.effect==='grab'||r.effect==='improved-grab')).length>1;
export const isPublishedManeuverRoot=(id:string)=>catalog().parents.has(id);
export const isPublishedManeuverWeapon=(id:string,effect:ManeuverEffect)=>catalog().records.some(r=>r.weaponId===id&&r.effect===effect);
/** Exact pinned published source and acquisition root, independently checked
 * by encounter checkpoint ownership. The existing maneuver handler owns
 * all action payment, checks, MAP exception, conditions and expiry. */
export function publishedManeuverWeapon(a:Combatant,w:WeaponAttack,effect:ManeuverEffect):boolean{
 const root=a.monsterSaveRoot;
 if(a.side!=='enemy'||!root||root.revision!==revision||root.actorId!==a.id||root.placementId!==a.sourceEnemyId||!root.placementId)return false;
 const p=catalog().byKey.get(key(root.parentId,w.id,effect));if(!p)return false;
 // The stat block must still list the ability as published.
 const ability=a.abilities?.filter(v=>v.name===p.abilityName)??[];
 if(ability.length!==1||ability[0].type!=='manual'||ability[0].actions!==(p.free?'free':1)||ability[0].traits?.length!==0)return false;
 const delta=w.attackBonus-p.attackBonus,packets=w.damageComponents;
 const cohort=catalog().records.filter(r=>r.parentId===root.parentId&&r.effect===effect),owned=a.weapons.filter(v=>v.attackEffects?.includes(effect));
 return a.weapons.filter(v=>v.id===w.id).length===1&&owned.length===cohort.length&&cohort.every(r=>owned.filter(v=>v.id===r.weaponId).length===1)&&
  w.name===p.name&&w.isRanged===p.isRanged&&w.rangeIncrementFt===p.rangeIncrementFt&&w.reload===0&&w.reachFt===p.reachFt&&verifiedTemplateModifier(a.effectiveCreatureTemplate,delta)!==undefined&&
  w.damageDice===p.damageDice&&w.damageDie===p.damageDie&&w.damageBonus===p.damageBonus+delta&&w.damageType===p.damageType&&
  w.traits.length===p.traits.length&&new Set(w.traits).size===p.traits.length&&p.traits.every(t=>w.traits.includes(t))&&
  JSON.stringify(w.attackEffects)===JSON.stringify(p.attackEffects)&&!w.propertyRunes.length&&
  packets?.length===p.packets.length&&p.packets.every((part,i)=>packets[i].formula===part.formula&&packets[i].type===part.type&&packets[i].category===part.category);
}

/** The success distance a published Push prints for this exact Strike. */
export function publishedPushDistance(a:Combatant,w:WeaponAttack,effect:'push'|'improved-push'):number|undefined{
 return publishedManeuverWeapon(a,w,effect)?catalog().byKey.get(key(a.monsterSaveRoot!.parentId,w.id,effect))!.distanceFt:undefined;
}

/** A Strike whose only on-hit effect is a published maneuver. Every maneuver
 * is a later action with its own owner, so the hit itself needs nothing more. */
export const publishedManeuverStrike=(a:Combatant,w:WeaponAttack):boolean=>publishedManeuverRecords(a.monsterSaveRoot?.parentId??'').some(r=>r.weaponId===w.id&&publishedManeuverWeapon(a,w,r.effect));

/** A hit effect that is not one of this Strike's maneuvers needs its own owner. */
export function publishedMixedManeuver(a:Combatant,w:WeaponAttack,coveredEffect?:string):boolean{
 return publishedManeuverStrike(a,w)&&!w.attackEffects!.every(x=>x===coveredEffect||x===HALVES_HARDNESS||ownedConstantStrikeEffect(a,w,x)||publishedManeuverRecords(a.monsterSaveRoot!.parentId).some(r=>r.weaponId===w.id&&r.effect===x&&publishedManeuverWeapon(a,w,r.effect)));
}

/** Monster Core: unlisted skills are untrained; use the corresponding
 * attribute modifier, not a guessed trained modifier. The printed source
 * must actually omit Athletics; a missing acquired listed skill is invalid.
 * Preserve the exact carrying Strike's weak/elite adjustment. */
export function maneuverAthleticsBase(a:Combatant):number|undefined{
 if(Number.isFinite(a.skills.athletics))return a.skills.athletics;
 const root=a.monsterSaveRoot;
 if(a.side!=='enemy'||!root||root.revision!==revision||root.actorId!==a.id||!root.placementId||root.placementId!==a.sourceEnemyId)return;
 const src=compactSources.get(root.parentId),str=creatureSourceFacts[root.parentId]?.attributes.str;
 if(!src||src.skills.athletics!==undefined||!Number.isSafeInteger(str)||a.enemyAttributes?.str!==str)return;
 const matching=publishedManeuverRecords(root.parentId).flatMap(p=>{
  const w=a.weapons.find(v=>v.id===p.weaponId);
  return w&&publishedManeuverWeapon(a,w,p.effect)?[w.attackBonus-p.attackBonus]:[];
 });
 const delta=matching[0];
 if(delta===undefined||matching.some(v=>v!==delta))return;
 // Modern actors use the same untrained statistic projection as every
 // other skill check; keep the verified weapon fallback for legacy saves.
 return a.effectiveCreatureTemplate===undefined?str!+delta:enemyUnlistedSkillBase(a,'athletics');
}
export function maneuverAthleticsActor(a:Combatant):Combatant{
 const base=maneuverAthleticsBase(a);
 return a.skills.athletics===undefined&&base!==undefined?{...a,skills:{...a.skills,athletics:base}}:a;
}
