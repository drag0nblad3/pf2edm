import type {Combatant,CombatEncounterData,GridTile,SpellEntry,DamagePacket} from '../../../types/pf2e';
import {effectiveSpellRank} from './spellChecks';
import {validateSpellPoint} from './spellTargeting';

export interface ProjectileRule {count:number;formula:string;type:string}
type Actor=Pick<Combatant,'id'|'side'|'x'|'y'|'zFt'|'defeated'>;
export interface ProjectileAllocation<T> {target:T;count:number}
const positive=(n:number)=>Number.isSafeInteger(n)&&n>0;
/** Compatibility binding for the existing reviewed spell handlers. Each
 * projectile has its own roll; heightened (+2) increases count, not die size. */
export function forceBarrageProjectiles(spell:SpellEntry,casterLevel:number,actions:number):ProjectileRule|undefined{
 if(!['force barrage','magic missile'].includes(spell.name.toLowerCase())||spell.manualOnly||spell.ruleStatus!=='automated'||spell.actions!=='variable')return;
 const rank=effectiveSpellRank(spell,casterLevel);
 if(!positive(rank)||rank>10||!positive(actions)||actions>3)return;
 return {count:actions*(1+Math.floor((rank-1)/2)),formula:'1d4+1',type:'force'};
}
/** Repeat target IDs allocate multiple projectiles, not repeated damage
 * events. Confirm the complete allocation before any rolls or expenditure. */
export function planProjectileAllocation<T extends Actor>(rule:ProjectileRule,caster:Actor,ids:readonly string[],actors:readonly T[],rangeFt:number,encounter:CombatEncounterData,tileMap:Map<string,GridTile>,partial=false):
 {ok:true;allocations:ProjectileAllocation<T>[]}|{ok:false;reason:string}{
 if(!positive(rule.count)||rule.count>100||ids.length>rule.count||(!partial&&ids.length!==rule.count))return {ok:false,reason:'invalid-projectile-count'};
 const counts=new Map<string,ProjectileAllocation<T>>();
 for(const id of ids){
   const matches=actors.filter(a=>a.id===id),target=matches[0];
   if(matches.length!==1||!target||target.defeated||target.id===caster.id||(caster.side==='enemy'?target.side==='enemy':target.side!=='enemy'))return {ok:false,reason:'invalid-target'};
   const point=validateSpellPoint(caster,target,rangeFt,encounter,tileMap);
   if(!point.ok)return {ok:false,reason:point.reason};
   const previous=counts.get(id);
   counts.set(id,{target,count:(previous?.count??0)+1});
 }
 return {ok:true,allocations:[...counts.values()]};
}
/** One packet per target, so callers apply defenses once to the sum.
 * Validate the entire input before drawing dice. */
export function rollAllocatedProjectiles<T extends {id:string}>(rule:ProjectileRule,allocations:readonly ProjectileAllocation<T>[],roll:(formula:string)=>number):{target:T;count:number;packet:DamagePacket}[]{
 if(!positive(rule.count)||rule.count>100||!rule.formula||!rule.type||
   new Set(allocations.map(a=>a.target.id)).size!==allocations.length||
   allocations.some(a=>!positive(a.count))||allocations.reduce((s,a)=>s+a.count,0)!==rule.count)throw Error('Invalid projectile allocation');
 return allocations.map(({target,count})=>{
   let amount=0;
   for(let i=0;i<count;i++){
     const value=roll(rule.formula);
     if(!Number.isSafeInteger(value)||value<0)throw Error('Invalid projectile damage');
     amount+=value;
   }
   return {target,count,packet:{amount,type:rule.type}};
 });
}
