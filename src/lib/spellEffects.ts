import type { Combatant, DegreeOfSuccess, DamagePacket, SpellEntry } from '../types/pf2e';
export function basicDamage(amount:number,degree:DegreeOfSuccess):number {
 return degree==='criticalSuccess'?0:degree==='success'?Math.floor(amount/2):degree==='criticalFailure'?amount*2:amount;
}
export function scaleBasicPackets(packets:readonly DamagePacket[],degree:DegreeOfSuccess):DamagePacket[]{
 return packets.map(p=>({...p,amount:basicDamage(p.amount,degree),...(p.precision===undefined?{}:{precision:basicDamage(p.precision,degree)})})).filter(p=>p.amount>0);
}
export function receivesVoidHealing(c:Pick<Combatant,'traits'|'voidHealing'>):boolean{
 return Boolean(c.voidHealing||c.traits?.includes('undead'));
}
export function isLiving(c:Pick<Combatant,'traits'|'voidHealing'>):boolean {
 return !receivesVoidHealing(c)&&!c.traits?.includes('construct');
}
export function vitalSpellMode(name:string,target:Pick<Combatant,'traits'|'voidHealing'>,friendly:boolean,area=false):'heal'|'damage'|'none' {
 const voidSpell=name.toLowerCase()==='harm',undead=receivesVoidHealing(target),living=isLiving(target);
 if(voidSpell?undead:living)return friendly||area?'heal':'none';
 if(voidSpell?living:undead)return 'damage';
 return 'none';
}

/** Only explicitly defined direct damage is rolled. The caller rolls once per
 * shared spell damage event and applies individual degrees to copies. */
export function rollSpellDamagePackets(spell:Pick<SpellEntry,'damageComponents'|'damageFormula'|'damageType'>,roll:(formula:string)=>number):DamagePacket[]{
 const components=spell.damageComponents?.length?spell.damageComponents:
   spell.damageFormula?[{formula:spell.damageFormula,type:spell.damageType??'force'}]:[];
 return components.filter(c=>!('category' in c)||!c.category||c.category==='normal'||c.category==='precision').map(c=>{
   const amount=Math.max(0,roll(c.formula));
   return {amount,type:c.type,...('category' in c&&c.category==='precision'?{precision:amount}:{})};
 }).filter(p=>p.amount>0);
}
/** Scale ordinary hit damage only; critical-only and persistent riders are
 * supplied separately by the caller, never doubled here. */
export function scaleSpellAttackPackets(packets:readonly DamagePacket[],degree:DegreeOfSuccess):DamagePacket[]{
 const multiplier=degree==='criticalSuccess'?2:degree==='success'?1:0;
 return packets.map(p=>({...p,amount:p.amount*multiplier,...(p.precision===undefined?{}:{precision:p.precision*multiplier})})).filter(p=>p.amount>0);
}
