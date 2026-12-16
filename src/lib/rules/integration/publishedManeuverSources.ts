import {enemyUnlistedSkillBase} from '../combat/actorAttributes';
import {verifiedTemplateModifier} from '../core/creatureTemplate';
import type {Combatant,WeaponAttack} from '../../../types/pf2e';
import catalog from '../../../data/compendium/runtime-monster-maneuvers.json';
import raw from '../../../data/compendium/creatures.json';
import {creatureSourceFacts} from '../../../data/compendium/creature-facts';
import dni from '../../../data/compendium/content-dni.json';
type Effect='grab'|'knockdown'|'improved-grab';
type ManeuverSource={
 parentId:string;weaponId:string;effect:string;name:string;reachFt:number;attackBonus:number;
 damageDice:number;damageDie:number;damageBonus:number;damageType:string;traits:readonly string[];
 packets:readonly {formula:string;type:string}[];attackEffects?:readonly string[];
};
type CompactSource={id:string;level:number;skills:Partial<Record<string,number>>;abilities:readonly {name:string;slug?:string;action:string;actions:number|null;traits:readonly string[];text:string}[];
 strikes:readonly (Pick<WeaponAttack,'id'|'name'|'isRanged'|'reload'|'reachFt'|'attackBonus'|'damageDice'|'damageDie'|'damageBonus'|'damageType'|'traits'|'attackEffects'|'damageComponents'>)[]};
/** Complete ordinary Grab references absent from the older maneuver catalog
 * because the carrying Strike is magical or acid-primary. Compile these
 * directly from the same pinned compact source; no creature-name dispatch.
 * Extra attachments, material-dependent acid, exotic traits and nonstandard
 * damage remain outside this bounded admission. */
function supplementalGrabSources():ManeuverSource[]{
 if(dni.archiveRevision!==catalog.revision)return [];
 const result:ManeuverSource[]=[];
 for(const c of raw as unknown as readonly CompactSource[]){
  if(c.level>9||catalog.records.some(r=>r.parentId===c.id&&['grab','improved-grab'].includes(r.effect))||
   dni.entries.some(e=>e.status==='DNI'&&(e.id===c.id||('root' in e&&e.root===c.id&&'ability' in e&&e.ability==='Grab'))))continue;
  const ability=c.abilities.filter(a=>a.name==='Grab'||a.slug==='grab');
  if(ability.length!==1||ability[0].name!=='Grab'||ability[0].slug!=='grab'||ability[0].action!=='action'||ability[0].actions!==1||ability[0].traits.length||ability[0].text!=='[Reference: Grab]')continue;
  const strikes=c.strikes.filter(w=>w.attackEffects?.includes('grab'));
  if(strikes.length!==1)continue;
  const w=strikes[0],packets=w.damageComponents;
  if(w.isRanged||w.reload!==0||!w.reachFt||w.attackEffects?.length!==1||
   !w.traits.every(t=>/^(unarmed|magical|reach-[1-9]\d*)$/.test(t))||!packets?.length||
   packets.some(p=>p.category||!/^[1-9]\d?d(?:4|6|8|10|12)(?:\+[1-9]\d?)?$/.test(p.formula)||!['acid','bludgeoning','piercing','slashing'].includes(p.type)))continue;
  const primary=packets[0],formula=w.damageDice+'d'+w.damageDie+(w.damageBonus?'+'+w.damageBonus:'');
  if(primary.formula!==formula||primary.type!==w.damageType)continue;
  const magical=w.traits.includes('magical')&&packets.length===1&&['bludgeoning','piercing','slashing'].includes(w.damageType);
  const acid=w.damageType==='acid'&&packets.length===2&&packets[1].type==='bludgeoning'&&!w.traits.includes('magical')&&
   !c.abilities.some(a=>a.name==='Weak Acid');
  if(!magical&&!acid)continue;
  result.push({parentId:c.id,weaponId:w.id,effect:'grab',name:w.name,reachFt:w.reachFt,attackBonus:w.attackBonus,
   damageDice:w.damageDice,damageDie:w.damageDie,damageBonus:w.damageBonus,damageType:w.damageType,traits:w.traits,packets});
 }
 return result;
}
const compactSources=new Map((raw as unknown as readonly CompactSource[]).map(c=>[c.id,c]));
const records:readonly ManeuverSource[]=[...catalog.records,...supplementalGrabSources()];
export const publishedManeuverRecords=(id:string)=>records.filter(r=>r.parentId===id);
const key=(parent:string,weapon:string,effect:Effect)=>JSON.stringify([parent,weapon,effect]);
const byKey=new Map(records.map(r=>[key(r.parentId,r.weaponId,r.effect as Effect),r]));
const parents=new Set(records.map(r=>r.parentId));
export const isPublishedMultiGrabRoot=(id:string)=>records.filter(r=>r.parentId===id&&r.effect==='grab').length>1;
export const isPublishedManeuverRoot=(id:string)=>parents.has(id);
export const isPublishedManeuverWeapon=(id:string,effect:Effect)=>records.some(r=>r.weaponId===id&&r.effect===effect);
/** Exact pinned published source and acquisition root, independently checked
 * by encounter checkpoint ownership. The existing maneuver handler owns
 * all action payment, checks, MAP exception, conditions and expiry. */
export function publishedManeuverWeapon(a:Combatant,w:WeaponAttack,effect:Effect):boolean{
 const root=a.monsterSaveRoot;
 if(a.side!=='enemy'||!root||root.revision!==catalog.revision||root.actorId!==a.id||root.placementId!==a.sourceEnemyId||!root.placementId)return false;
 const p=byKey.get(key(root.parentId,w.id,effect));if(!p)return false;
 const improved=effect==='improved-grab',name=improved?'Improved Grab':effect==='grab'?'Grab':'Knockdown',ability=a.abilities?.filter(v=>v.name===name||v.ruleSlug===effect)??[];
 if(ability.length!==1||ability[0].name!==name||ability[0].type!=='manual'||ability[0].actions!==(improved?'free':1)||ability[0].traits?.length!==0||
    ability[0].description!=='Published rule (manual unless separately automated): [Reference: '+(improved?'ImprovedGrab':name)+']')return false;
 const delta=w.attackBonus-p.attackBonus,packets=w.damageComponents;
 const cohort=records.filter(r=>r.parentId===root.parentId&&r.effect===effect),owned=a.weapons.filter(v=>v.attackEffects?.includes(effect));
 return a.weapons.filter(v=>v.id===w.id).length===1&&owned.length===cohort.length&&cohort.every(r=>owned.filter(v=>v.id===r.weaponId).length===1)&&
  w.name===p.name&&!w.isRanged&&w.reload===0&&w.reachFt===p.reachFt&&verifiedTemplateModifier(a.effectiveCreatureTemplate,delta)!==undefined&&
  w.damageDice===p.damageDice&&w.damageDie===p.damageDie&&w.damageBonus===p.damageBonus+delta&&w.damageType===p.damageType&&
  w.traits.length===p.traits.length&&new Set(w.traits).size===p.traits.length&&p.traits.every(t=>w.traits.includes(t))&&
  JSON.stringify(w.attackEffects)===JSON.stringify(p.attackEffects??[effect])&&!w.propertyRunes.length&&
  packets?.length===p.packets.length&&p.packets.every((part,i)=>packets[i].formula===part.formula&&packets[i].type===part.type&&!packets[i].category);
}

/** A mixed maneuver profile does not itself authorize the remaining hit effects. */
export function publishedMixedManeuver(a:Combatant,w:WeaponAttack):boolean{
 return (w.attackEffects?.length??0)>1&&(['grab','knockdown','improved-grab'] as const).some(effect=>publishedManeuverWeapon(a,w,effect));
}

/** Monster Core: unlisted skills are untrained; use the corresponding
 * attribute modifier, not a guessed trained modifier. The printed source
 * must actually omit Athletics; a missing acquired listed skill is invalid.
 * Preserve the exact carrying Strike's weak/elite adjustment. */
export function maneuverAthleticsBase(a:Combatant):number|undefined{
 if(Number.isFinite(a.skills.athletics))return a.skills.athletics;
 const root=a.monsterSaveRoot;
 if(a.side!=='enemy'||!root||root.revision!==catalog.revision||root.actorId!==a.id||!root.placementId||root.placementId!==a.sourceEnemyId)return;
 const src=compactSources.get(root.parentId),str=creatureSourceFacts[root.parentId]?.attributes.str;
 if(!src||src.skills.athletics!==undefined||!Number.isSafeInteger(str)||a.enemyAttributes?.str!==str)return;
 const matching=publishedManeuverRecords(root.parentId).flatMap(p=>{
  const w=a.weapons.find(v=>v.id===p.weaponId);
  return w&&publishedManeuverWeapon(a,w,p.effect as Effect)?[w.attackBonus-p.attackBonus]:[];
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
