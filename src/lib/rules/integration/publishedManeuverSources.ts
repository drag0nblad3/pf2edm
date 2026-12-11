import type {Combatant,WeaponAttack} from '../../../types/pf2e';
import catalog from '../../../data/compendium/runtime-monster-maneuvers.json';
type Effect='grab'|'knockdown'|'improved-grab';
const key=(parent:string,weapon:string,effect:Effect)=>JSON.stringify([parent,weapon,effect]);
const byKey=new Map(catalog.records.map(r=>[key(r.parentId,r.weaponId,r.effect as Effect),r]));
const parents=new Set(catalog.records.map(r=>r.parentId));
export const isPublishedMultiGrabRoot=(id:string)=>catalog.records.filter(r=>r.parentId===id&&r.effect==='grab').length>1;
export const isPublishedManeuverRoot=(id:string)=>parents.has(id);
export const isPublishedManeuverWeapon=(id:string,effect:Effect)=>catalog.records.some(r=>r.weaponId===id&&r.effect===effect);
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
 const cohort=catalog.records.filter(r=>r.parentId===root.parentId&&r.effect===effect),owned=a.weapons.filter(v=>v.attackEffects?.includes(effect));
 return a.weapons.filter(v=>v.id===w.id).length===1&&owned.length===cohort.length&&cohort.every(r=>owned.filter(v=>v.id===r.weaponId).length===1)&&
  w.name===p.name&&!w.isRanged&&w.reload===0&&w.reachFt===p.reachFt&&[-2,0,2].includes(delta)&&
  w.damageDice===p.damageDice&&w.damageDie===p.damageDie&&w.damageBonus===p.damageBonus+delta&&w.damageType===p.damageType&&
  w.traits.length===p.traits.length&&new Set(w.traits).size===p.traits.length&&p.traits.every(t=>w.traits.includes(t))&&
  JSON.stringify(w.attackEffects)===JSON.stringify('attackEffects' in p?p.attackEffects:[effect])&&!w.propertyRunes.length&&
  packets?.length===p.packets.length&&p.packets.every((part,i)=>packets[i].formula===part.formula&&packets[i].type===part.type&&!packets[i].category);
}

/** A mixed maneuver profile does not itself authorize the remaining hit effects. */
export function publishedMixedManeuver(a:Combatant,w:WeaponAttack):boolean{
 return (w.attackEffects?.length??0)>1&&(['grab','knockdown','improved-grab'] as const).some(effect=>publishedManeuverWeapon(a,w,effect));
}
