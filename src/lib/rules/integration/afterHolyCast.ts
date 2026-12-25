import type {Combatant,SpellEntry,WeaponAttack} from '../../../types/pf2e';
import {compiledAfterHolyCast} from '../imports/compiledCreatureStrikes';

/** "After the golem casts a holy spell, their Strikes deal an additional 1d8
 * spirit damage … until the end of the golem's next turn." */
const ruleOf=(a:Combatant)=>a.side==='enemy'?compiledAfterHolyCast.get(a.monsterSaveRoot?.parentId??''):undefined;
const slug=(name:string)=>name.toLowerCase().replace(/['’]/g,'').replace(/[^a-z0-9]+/g,'-');
const has=(traits:readonly string[]|undefined,trait:string)=>!!traits?.some(t=>t.trim().toLowerCase()===trait);
/** A sanctified spell is holy when its caster is. */
const holySpell=(a:Combatant,spell:Pick<SpellEntry,'traits'>)=>has(spell.traits,'holy')||has(spell.traits,'sanctified')&&has(a.traits,'holy');
export function empowerAfterHolyCast(a:Combatant,spell:Pick<SpellEntry,'traits'>):Combatant{
 const rule=ruleOf(a);
 if(!rule||!holySpell(a,spell))return a;
 return {...a,conditions:[...a.conditions.filter(c=>c.name!=='Empowered Strikes'),{name:'Empowered Strikes',sourceId:rule.sourceId,durationRounds:2,expiresOnId:a.id,expiresAt:'end'}]};
}
const empowered=(a:Combatant)=>{const rule=ruleOf(a);return rule&&a.conditions.some(c=>c.name==='Empowered Strikes'&&c.sourceId===rule.sourceId)?rule:undefined;};
/** The traits its Strikes have while empowered. */
export const empoweredStrikeTraits=(a:Combatant):readonly string[]=>empowered(a)?.traits??[];
export function empoweredStrikeDamage(a:Combatant){
 const rule=empowered(a);
 return rule?[{category:'ordinary' as const,damageType:rule.type,formula:rule.formula}]:[];
}
/** The Strike lists the ability only as a reminder; it adds nothing on its own. */
export function empoweredStrikeAttachment(a:Combatant,w:WeaponAttack):boolean{
 const rule=ruleOf(a);
 return !!rule&&w.attackEffects?.length===1&&w.attackEffects[0]===slug(rule.name);
}
