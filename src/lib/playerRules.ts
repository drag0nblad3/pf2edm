import type {Combatant, ConditionInstance, WeaponAttack} from '../types/pf2e';
import type {CastOption} from './spellcasting';
export function eligibleSpellstrike(option:CastOption):boolean{
 const s=option.spell;
 return option.usable&&!s.manualOnly&&s.isSpellAttack===true&&s.targetType==='singleEnemy'&&!!s.damageFormula&&(s.actions===1||s.actions===2)&&option.kind!=='innate';
}
export function devisedForTarget(actor:Pick<Combatant,'devisedTargetId'|'devisedRoll'>,id:string):number|undefined{
 return actor.devisedTargetId===id&&typeof actor.devisedRoll==='number'?actor.devisedRoll:undefined;
}
export function canDualWield(w:WeaponAttack):boolean{
 return !w.isRanged&&!w.traits.some(t=>/unarmed|two-hand/i.test(t))&&w.group!=='shield';
}
export function lowerFrightened(conditions:ConditionInstance[]):ConditionInstance[]{
 return conditions.flatMap(c=>c.name!=='Frightened'?[c]:(c.value??1)>1?[{...c,value:(c.value??1)-1}]:[]);
}
export function guidanceBonus(conditions:ConditionInstance[],existingStatusBonus=0):number{
 return conditions.some(c=>c.name==='Guidance')&&conditions.some(c=>c.name==='Guidance Armed')?Math.max(0,1-existingStatusBonus):0;
}
export function consumeGuidance(conditions:ConditionInstance[]):ConditionInstance[]{
 if(!conditions.some(c=>c.name==='Guidance Armed')||!conditions.some(c=>c.name==='Guidance'))return conditions;
 return conditions.filter(c=>c.name!=='Guidance'&&c.name!=='Guidance Armed');
}
export function weaponPotency(w:WeaponAttack):number {
 return w.potency??Number(w.name.match(/^\+(\d+)\b/)?.[1]??0);
}
export function runicWeaponEligible(w:WeaponAttack):boolean{
 return !w.traits.some(t=>t.toLowerCase()==='unarmed')&&!/^(fist|unarmed attack)$/i.test(w.name);
}
export function effectiveRunicWeapon(w:WeaponAttack,rank:number):WeaponAttack{
 if(!runicWeaponEligible(w))return w;
 const potency=rank>=9?3:rank>=6?2:1, dice=potency+1, existing=weaponPotency(w);
 return {...w,potency:Math.max(existing,potency),attackBonus:w.attackBonus+Math.max(0,potency-existing),damageDice:Math.max(w.damageDice,dice)};
}
