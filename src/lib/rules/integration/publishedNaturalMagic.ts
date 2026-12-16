import {verifiedTemplateModifier,creatureTemplateAdjustment} from '../core/creatureTemplate';
import type {Combatant,WeaponAttack} from '../../../types/pf2e';
import raw from '../../../data/compendium/creatures.json';
import revision from '../../../data/compendium/runtime-monster-save-rules.json';

/** Exact natural magical ranged Strike reviewed against the pinned archive.
 * The Draxie has no carried weapon: its ranged item's range is
 * {increment:null,max:20}. The compact projection lost that distinction.
 * Preserve the fixed-range fact through the shared Range trait, without
 * changing generated files or giving all magical ranged weapons authority. */
const profiles=[{root:'pathfinder-monster-core:UuQHd4v6gG8ONdCt',weaponId:'hfMabMzyolY9p2Gw',name:'Euphoric Spark',level:3,attack:7,dice:2,die:4,bonus:3,type:'mental',max:20,formula:'2d4+3'}] as const;
type Profile=typeof profiles[number];
type CompactStrike=Pick<WeaponAttack,'id'|'name'|'isRanged'|'attackBonus'|'damageDice'|'damageDie'|'damageBonus'|'damageType'|'rangeIncrementFt'|'reachFt'|'reload'|'traits'|'attackEffects'|'damageComponents'>;
const same=(a:unknown,b:unknown)=>JSON.stringify(a)===JSON.stringify(b);
function matches(p:Profile,w:CompactStrike,delta:number,projected:boolean){
 return w.id===p.weaponId&&w.name===p.name&&w.isRanged===true&&w.attackBonus===p.attack+delta&&
  w.damageDice===p.dice&&w.damageDie===p.die&&w.damageBonus===p.bonus+delta&&w.damageType===p.type&&
  w.rangeIncrementFt===p.max&&w.reachFt===5&&w.reload===0&&same(w.traits,projected?['magical','range-'+p.max]:['magical'])&&
  same(w.attackEffects,[])&&same(w.damageComponents,[{formula:p.formula,type:p.type}]);
}
const active=profiles.filter(p=>{
 const root=raw.find(c=>c.id===p.root);
 return root?.level===p.level&&root.strikes.filter((w:unknown)=>matches(p,w as CompactStrike,0,false)).length===1;
});
export const isPublishedNaturalMagicRoot=(id:string)=>active.some(p=>p.root===id);
export function publishedNaturalMagicTraits(root:string,w:CompactStrike):string[]{
 const p=active.find(p=>p.root===root&&matches(p,w,0,false));
 return p?[...w.traits,'range-'+p.max]:w.traits;
}
type Owner=Partial<Pick<Combatant,'side'|'id'|'level'|'sourceEnemyId'|'monsterSaveRoot'|'weapons'|'effectiveCreatureTemplate'>>;
export function ownedNaturalMagicStrike(a:Owner,w:WeaponAttack):boolean{
 const root=a.monsterSaveRoot,p=active.find(p=>p.root===root?.parentId&&p.weaponId===w.id);
 if(!p||a.side!=='enemy'||!root||root.revision!==revision.revision||root.actorId!==a.id||!root.placementId||root.placementId!==a.sourceEnemyId)return false;
 const delta=w.attackBonus-p.attack,owned=a.weapons?.filter(v=>v.id===w.id)??[];
 return verifiedTemplateModifier(a.effectiveCreatureTemplate,delta)!==undefined&&a.level===creatureTemplateAdjustment(a.effectiveCreatureTemplate??(delta===2?'elite':delta===-2?'weak':'none'),p.level).level&&owned.length===1&&
  [w,owned[0]].every(v=>matches(p,v,delta,true)&&!v.propertyRunes.length&&(v.potency??0)===0&&(v.striking??0)===0);
}
