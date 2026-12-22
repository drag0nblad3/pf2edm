import {enemyUnlistedSkillBase} from '../combat/actorAttributes';
import {verifiedTemplateModifier} from '../core/creatureTemplate';
import type {Combatant,WeaponAttack} from '../../../types/pf2e';
import raw from '../../../data/compendium/creatures.json';
import {creatureSourceFacts} from '../../../data/compendium/creature-facts';
import dni from '../../../data/compendium/content-dni.json';
/** The six Monster Core glossary abilities a Strike can carry. Only the
 * reference, action cost and printed ability name differ between them. */
export type ManeuverEffect='grab'|'improved-grab'|'knockdown'|'improved-knockdown'|'push'|'improved-push';
const glossary:Record<ManeuverEffect,{name:RegExp;reference:string;free?:true}>={
 grab:{name:/^Grab$/,reference:'Grab'},'improved-grab':{name:/^Improved Grab$/,reference:'ImprovedGrab',free:true},
 knockdown:{name:/^Knockdown$/,reference:'Knockdown'},'improved-knockdown':{name:/^Improved Knockdown$/,reference:'ImprovedKnockdown',free:true},
 push:{name:/^Push(?: (\d+) feet)?$/i,reference:'Push'},'improved-push':{name:/^Improved Push(?: (\d+) feet)?$/i,reference:'ImprovedPush',free:true},
};
const effects=Object.keys(glossary) as ManeuverEffect[];
type ManeuverSource={
 parentId:string;weaponId:string;effect:ManeuverEffect;abilityName:string;distanceFt?:number;name:string;reachFt:number;attackBonus:number;
 damageDice:number;damageDie:number;damageBonus:number;damageType:string;traits:readonly string[];
 packets:readonly {formula:string;type:string;category?:string}[];attackEffects:readonly string[];
};
type CompactSource={id:string;level:number;skills:Partial<Record<string,number>>;abilities:readonly {name:string;slug?:string;action:string;actions:number|null;traits:readonly string[];text:string}[];
 strikes:readonly (Pick<WeaponAttack,'id'|'name'|'isRanged'|'reload'|'reachFt'|'attackBonus'|'damageDice'|'damageDie'|'damageBonus'|'damageType'|'traits'|'attackEffects'|'damageComponents'>)[]};
/** Every ability here is the pinned glossary text with nothing added, so its
 * rule is the same for any creature. The carrying Strike keeps its own trait
 * and damage admission; this owner only proves which Strikes carry it. */
function deriveManeuverSources():ManeuverSource[]{
 const result:ManeuverSource[]=[];
 for(const c of raw as unknown as readonly CompactSource[])for(const effect of effects){
  const strikes=c.strikes.filter(w=>w.attackEffects?.includes(effect));
  if(!strikes.length)continue;
  const rule=glossary[effect],abilities=c.abilities.filter(a=>rule.name.test(a.name)||a.slug===effect),ability=abilities[0];
  const named=ability&&rule.name.exec(ability.name);
  if(abilities.length!==1||!named||ability.action!==(rule.free?'free':'action')||ability.actions!==(rule.free?null:1)||
     ability.traits.length||ability.text!=='[Reference: '+rule.reference+']'||
     dni.entries.some(e=>e.status==='DNI'&&(e.id===c.id||('root' in e&&e.root===c.id&&'ability' in e&&e.ability===ability.name))))continue;
  // Acid that spares some materials is not its printed damage type alone.
  if(c.abilities.some(a=>a.name==='Weak Acid'))continue;
  // A grabbing Strike may also carry one of the creature's own staged poisons. One
  // without a live delivery still blocks the Strike (publishedMixedManeuver).
  const venoms=c.abilities.filter(a=>a.action==='passive'&&a.traits.length===1&&a.traits[0]==='poison'&&/\bStage 1\b/.test(a.text)).map(a=>a.slug??a.name.toLowerCase().replace(/['’]/g,'').replace(/[^a-z0-9]+/g,'-'));
  const rows=strikes.flatMap(w=>{
   const packets=w.damageComponents??[],primary=packets[0],own=w.attackEffects??[];
   const mixed=effect==='grab'&&own.length===2&&own.every(x=>x===effect||venoms.includes(x));
   if(w.isRanged||w.reload!==0||!Number.isInteger(w.reachFt)||own.length!==1&&!mixed||!primary||primary.category||
      primary.type!==w.damageType||primary.formula.replace(/\s+/g,'')!==w.damageDice+'d'+w.damageDie+(w.damageBonus?(w.damageBonus>0?'+':'')+w.damageBonus:''))return [];
   return [{parentId:c.id,weaponId:w.id,effect,abilityName:ability.name,...(rule.reference.endsWith('Push')?{distanceFt:Number(named[1]??5)}:{}),
    name:w.name,reachFt:w.reachFt!,attackBonus:w.attackBonus,damageDice:w.damageDice,damageDie:w.damageDie,damageBonus:w.damageBonus,damageType:w.damageType,
    traits:w.traits,packets,attackEffects:own}];
  });
  // Do not admit a partial or ambiguous limb census.
  if(rows.length===strikes.length&&new Set(rows.map(r=>r.name)).size===rows.length&&new Set(rows.map(r=>r.weaponId)).size===rows.length)result.push(...rows);
 }
 return result;
}
const revision=dni.archiveRevision;
const compactSources=new Map((raw as unknown as readonly CompactSource[]).map(c=>[c.id,c]));
const records:readonly ManeuverSource[]=deriveManeuverSources();
export const publishedManeuverCatalog=():readonly ManeuverSource[]=>records;
export const publishedManeuverRecords=(id:string)=>records.filter(r=>r.parentId===id);
const key=(parent:string,weapon:string,effect:ManeuverEffect)=>JSON.stringify([parent,weapon,effect]);
const byKey=new Map(records.map(r=>[key(r.parentId,r.weaponId,r.effect),r]));
const parents=new Set(records.map(r=>r.parentId));
export const isPublishedMultiGrabRoot=(id:string)=>records.filter(r=>r.parentId===id&&(r.effect==='grab'||r.effect==='improved-grab')).length>1;
export const isPublishedManeuverRoot=(id:string)=>parents.has(id);
export const isPublishedManeuverWeapon=(id:string,effect:ManeuverEffect)=>records.some(r=>r.weaponId===id&&r.effect===effect);
/** Exact pinned published source and acquisition root, independently checked
 * by encounter checkpoint ownership. The existing maneuver handler owns
 * all action payment, checks, MAP exception, conditions and expiry. */
export function publishedManeuverWeapon(a:Combatant,w:WeaponAttack,effect:ManeuverEffect):boolean{
 const root=a.monsterSaveRoot;
 if(a.side!=='enemy'||!root||root.revision!==revision||root.actorId!==a.id||root.placementId!==a.sourceEnemyId||!root.placementId)return false;
 const p=byKey.get(key(root.parentId,w.id,effect));if(!p)return false;
 const rule=glossary[effect],ability=a.abilities?.filter(v=>rule.name.test(v.name)||v.ruleSlug===effect)??[];
 if(ability.length!==1||ability[0].name!==p.abilityName||ability[0].type!=='manual'||ability[0].actions!==(rule.free?'free':1)||ability[0].traits?.length!==0||
    ability[0].description!=='Published rule (manual unless separately automated): [Reference: '+rule.reference+']')return false;
 const delta=w.attackBonus-p.attackBonus,packets=w.damageComponents;
 const cohort=records.filter(r=>r.parentId===root.parentId&&r.effect===effect),owned=a.weapons.filter(v=>v.attackEffects?.includes(effect));
 return a.weapons.filter(v=>v.id===w.id).length===1&&owned.length===cohort.length&&cohort.every(r=>owned.filter(v=>v.id===r.weaponId).length===1)&&
  w.name===p.name&&!w.isRanged&&w.reload===0&&w.reachFt===p.reachFt&&verifiedTemplateModifier(a.effectiveCreatureTemplate,delta)!==undefined&&
  w.damageDice===p.damageDice&&w.damageDie===p.damageDie&&w.damageBonus===p.damageBonus+delta&&w.damageType===p.damageType&&
  w.traits.length===p.traits.length&&new Set(w.traits).size===p.traits.length&&p.traits.every(t=>w.traits.includes(t))&&
  JSON.stringify(w.attackEffects)===JSON.stringify(p.attackEffects)&&!w.propertyRunes.length&&
  packets?.length===p.packets.length&&p.packets.every((part,i)=>packets[i].formula===part.formula&&packets[i].type===part.type&&packets[i].category===part.category);
}

/** The success distance a published Push prints for this exact Strike. */
export function publishedPushDistance(a:Combatant,w:WeaponAttack,effect:'push'|'improved-push'):number|undefined{
 return publishedManeuverWeapon(a,w,effect)?byKey.get(key(a.monsterSaveRoot!.parentId,w.id,effect))!.distanceFt:undefined;
}

/** A Strike whose only on-hit effect is a published maneuver. Every maneuver
 * is a later action with its own owner, so the hit itself needs nothing more. */
export const publishedManeuverStrike=(a:Combatant,w:WeaponAttack):boolean=>effects.some(effect=>w.attackEffects?.includes(effect)&&publishedManeuverWeapon(a,w,effect));

/** A mixed maneuver profile does not itself authorize the remaining hit effects. */
export function publishedMixedManeuver(a:Combatant,w:WeaponAttack):boolean{
 return (w.attackEffects?.length??0)>1&&effects.some(effect=>publishedManeuverWeapon(a,w,effect));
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
