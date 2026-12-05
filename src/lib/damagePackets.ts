import {druidFireResistance} from './rules/imports/inheritedResistance';
import {hasReviewedMonsterDamageDefense,resolveReviewedMonsterDamage,type DamageSourceContext} from './rules/imports/monsterDamageDefenses';
import type { Combatant, DamageComponent, DamagePacket } from '../types/pf2e';
import {druidPoisonResistance} from './playerRules';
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
import {temporaryPsychicDefenses} from './rules/integration/psychicDefenses';
type Defenses=Pick<Combatant,'weaknesses'|'resistances'|'immunities'|'hasPrecisionImmunity'|'voidHealing'> & {conditions?:Combatant['conditions']} & Partial<Pick<Combatant,'id'|'side'|'sourceEnemyId'|'monsterSaveRoot'|'className'|'level'|'feats'|'psychicPsyche'>>;
/** Shared damage-type matching for direct and persistent damage. */
export function damageTypeMatches(defense:string,type:string):boolean{
 const d=canonicalDamageType(defense),t=canonicalDamageType(type);
 return d===t||d==='all'||d==='all-damage'||d==='physical'&&physicalDamage(t);
}
export function damageTypeImmunity(target:Pick<Defenses,'immunities'|'voidHealing'>,type:string):string|undefined{
 return (target.immunities??[]).find(i=>damageTypeMatches(i,type))??(target.voidHealing&&canonicalDamageType(type)==='void'?'void':undefined);
}
export function resolveDamagePackets(target:Defenses, packets:readonly DamagePacket[],exploit?:{amount:number;type:string;mode:'personal'|'mortal'},context?:DamageSourceContext){
 // Exact-source cohort uses the generalized IWR core, never a second pass.
 const reviewed=resolveReviewedMonsterDamage(target,packets,context,exploit);
 if(reviewed)return reviewed;
 const psychic=temporaryPsychicDefenses(target.conditions,target);
 const weaknesses:NonNullable<Combatant['weaknesses']>=[],resistances:NonNullable<Combatant['resistances']>=[],immunities:string[]=[];
 const mitigatedPackets:DamagePacket[]=[];
 const grouped=groupDamage(packets);
 // Do not force a mortal weakness that already triggers naturally elsewhere in the hit.
 const naturallyTriggered=exploit?.mode==='mortal'&&grouped.some(p=>!damageTypeImmunity(target,p.type)&&damageTypeMatches(exploit.type,p.type));
 let total=0,appliedExploit=false;
 for(const p of grouped){
  let amount=p.amount,precision=p.precision??0;
  const matches=(type:string)=>damageTypeMatches(type,p.type);
  const immune=damageTypeImmunity(target,p.type);
  if(immune){immunities.push(immune);continue;}
  if(precision&&(target.hasPrecisionImmunity||target.immunities?.includes('precision'))){amount-=precision;precision=0;immunities.push('precision');}
  if(amount<=0)continue;
  const temporaryWeakness=(target.conditions??[]).filter(c=>c.name==='Frostbite Weakness').map(c=>({type:'bludgeoning',value:c.value??1}));
  const weak=[...(target.weaknesses??[]),...temporaryWeakness,...psychic.weaknesses].filter(w=>matches(w.type)||(w.type==='precision'&&precision>0)).sort((a,b)=>b.value-a.value)[0];
  const forced=!appliedExploit&&!naturallyTriggered&&exploit&&exploit.amount>0?{type:exploit.type,value:exploit.amount}:undefined;
  if(forced){appliedExploit=true;amount+=forced.value;weaknesses.push(forced);}
  if(weak){amount+=weak.value;weaknesses.push(weak);}
  const temporaryRes=(target.conditions??[]).filter(c=>c.name==='Reinforced').map(c=>({type:'all',value:c.value??1}));
  const druidResistance=druidPoisonResistance(target),fireResistance=druidFireResistance(target);
  const res=[...(target.resistances??[]),...temporaryRes,...psychic.resistances,...(fireResistance?[{type:'fire',value:fireResistance}]:[]),...(druidResistance?[{type:'poison',value:druidResistance}]:[])].filter(r=>matches(r.type)||(r.type==='precision'&&precision>0)).sort((a,b)=>b.value-a.value)[0];
  if(res){amount=Math.max(0,amount-(res.type==='precision'?Math.min(precision,res.value):res.value));resistances.push(res);}
  total+=amount;
  if(amount>0)mitigatedPackets.push({type:p.type,amount});
 }
 const conditionalReview=target.monsterSaveRoot&&hasReviewedMonsterDamageDefense(target.monsterSaveRoot.parentId)?'Conditional defense context or compatibility route unresolved':undefined;
 return {total,weaknesses,resistances,immunities,mitigatedPackets,...(conditionalReview?{conditionalReview}:{})};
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
