import { mentalBuffer } from './specializedClassFeats';
import type { Combatant, DamageComponent, DamagePacket } from '../types/pf2e';
export const physicalDamage = (type: string) => ['bludgeoning','piercing','slashing','physical'].includes(type.toLowerCase());
export function canonicalDamageType(type:string):string {
 const t=type.trim().toLowerCase();
 return t==='positive'?'vitality':t==='negative'?'void':t;
}
export function groupDamage(packets: readonly DamagePacket[]): DamagePacket[] {
 const grouped=new Map<string,DamagePacket>();
 for(const p of packets){
  const type=canonicalDamageType(p.type),amount=Math.max(0,p.amount);
  if(!amount)continue;
  const old=grouped.get(type)??{type,amount:0,precision:0};
  grouped.set(type,{type,amount:old.amount+amount,precision:(old.precision??0)+Math.min(amount,Math.max(0,p.precision??0))});
 }
 return [...grouped.values()];
}
type Defenses=Pick<Combatant,'weaknesses'|'resistances'|'immunities'|'hasPrecisionImmunity'|'voidHealing'> & Partial<Pick<Combatant,'conditions'|'feats'|'level'>>;
export function resolveDamagePackets(target:Defenses, packets:readonly DamagePacket[],exploit?:{amount:number;type:string;mode:'personal'|'mortal'}){
 const weaknesses:NonNullable<Combatant['weaknesses']>=[],resistances:NonNullable<Combatant['resistances']>=[],immunities:string[]=[];
 let total=0,appliedExploit=false;
 for(const p of groupDamage(packets)){
  let amount=p.amount,precision=p.precision??0;
  const matches=(type:string)=>{const t=canonicalDamageType(type);return t===p.type||t==='all'||t==='all-damage'||(t==='physical'&&physicalDamage(p.type))};
  const immune=(target.immunities??[]).find(matches)??(target.voidHealing&&p.type==='void'?'void':undefined);
  if(immune){immunities.push(immune);continue;}
  if(precision&&(target.hasPrecisionImmunity||target.immunities?.includes('precision'))){amount-=precision;precision=0;immunities.push('precision');}
  if(amount<=0)continue;
  const temporaryWeakness=(target.conditions??[]).filter(c=>c.name==='Frostbite Weakness').map(c=>({type:'bludgeoning',value:c.value??1}));
  const weak=[...(target.weaknesses??[]),...temporaryWeakness].filter(w=>matches(w.type)||(w.type==='precision'&&precision>0)).sort((a,b)=>b.value-a.value)[0];
  const forced=!appliedExploit&&exploit&&exploit.amount>0?{type:exploit.type,value:exploit.amount}:undefined;
  const chosen=forced&&forced.value>(weak?.value??0)?forced:weak;
  if(forced)appliedExploit=true;
  if(chosen){amount+=chosen.value;weaknesses.push(chosen);}
  const temporaryRes=(target.conditions??[]).filter(c=>c.name==='Reinforced'||c.name==='Ocean Balm Resistance').map(c=>({type:c.name==='Ocean Balm Resistance'?'fire':'all',value:c.value??1}));
  const mental=target.level&&mentalBuffer({level:target.level,feats:target.feats,conditions:target.conditions??[]});
  const res=[...(target.resistances??[]),...temporaryRes,...(mental?[{type:'mental',value:mental}]:[])].filter(r=>matches(r.type)||(r.type==='precision'&&precision>0)).sort((a,b)=>b.value-a.value)[0];
  if(res){amount=Math.max(0,amount-(res.type==='precision'?Math.min(precision,res.value):res.value));resistances.push(res);}
  total+=amount;
 }
 return {total,weaknesses,resistances,immunities};
}
/** Reduces one damage event without applying separate HP/dying transitions. */
export function reduceDamagePackets(packets:readonly DamagePacket[], reduction:number, physicalOnly=false):DamagePacket[]{
 let remaining=Math.max(0,reduction);
 return groupDamage(packets).map(p=>{
  if(physicalOnly&&!physicalDamage(p.type))return p;
  const cut=Math.min(p.amount,remaining);remaining-=cut;
  return {...p,amount:p.amount-cut,precision:Math.min(p.precision??0,p.amount-cut)};
 }).filter(p=>p.amount>0);
}
export function supportedAdditionalDamage(components:readonly DamageComponent[]){
 return components.slice(1).filter(d=>!d.category||d.category==='precision'||d.category==='persistent').filter(d=>/^(?:\d*d\d+|\d+)(?:[+-](?:\d*d\d+|\d+))*$/i.test(d.formula.replace(/\s/g,'')));
}
