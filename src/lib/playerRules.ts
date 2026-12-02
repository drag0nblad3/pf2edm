import type {Combatant, ConditionInstance, WeaponAttack, DamagePacket} from '../types/pf2e';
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

export type PlayerActionKind='ordinary'|'stride'|'strike';
export function playerTurnActions(stunned:number,slowed:number,quickened:boolean,helpless=false){
 const total=helpless?0:Math.max(0,3+Number(quickened)-Math.max(stunned,slowed));
 return {regular:Math.min(3,total),quickened:total>3};
}
export function playerActionPayment(regular:number,quickened:boolean,tandem:boolean,cost:number,kind:PlayerActionKind='ordinary'){
 if(cost===0)return {regularCost:0,useQuickened:false,useTandem:false};
 const useQuickened=cost===1&&quickened&&(kind==='stride'||kind==='strike');
 const useTandem=!useQuickened&&cost===1&&tandem;
 const regularCost=useQuickened||useTandem?0:cost;
 return regularCost<=regular?{regularCost,useQuickened,useTandem}:null;
}
export function baneAffected(previous:readonly string[],results:readonly {id:string;failed:boolean}[]):string[]{
 return Array.from(new Set([...previous,...results.filter(r=>r.failed).map(r=>r.id)]));
}
export function withinSpellAura(radius:number,distance:number,blocked:boolean):boolean{return distance<=radius&&!blocked;}
export function medicineChoices(rank:number){return [{dc:15,bonus:0,rank:2},{dc:20,bonus:10,rank:4},{dc:30,bonus:30,rank:6},{dc:40,bonus:50,rank:8}].filter(t=>rank>=t.rank);}
export const magicShieldHardness=(level:number)=>5*Math.max(1,Math.ceil(Math.ceil(level/2)/2));
/** Double Slice allows precision on one Strike only. Keep the larger eligible contribution. */
export function combineStrikePackets(hits:readonly DamagePacket[][],precisionOnce=false):DamagePacket[]{
 const precision=hits.map(ps=>ps.reduce((sum,p)=>sum+(p.precision??0),0));
 const chosen=precision.indexOf(Math.max(...precision));
 return hits.flatMap((ps,i)=>ps.map(p=>precisionOnce&&i!==chosen?{...p,amount:p.amount-(p.precision??0),precision:0}:p)).filter(p=>p.amount>0);
}
