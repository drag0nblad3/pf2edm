import type { Combatant, DegreeOfSuccess, DamagePacket } from '../types/pf2e';
export function basicDamage(amount:number,degree:DegreeOfSuccess):number {
 return degree==='criticalSuccess'?0:degree==='success'?Math.floor(amount/2):degree==='criticalFailure'?amount*2:amount;
}
export function scaleBasicPackets(packets:readonly DamagePacket[],degree:DegreeOfSuccess):DamagePacket[]{
 return packets.map(p=>({...p,amount:basicDamage(p.amount,degree)})).filter(p=>p.amount>0);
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
