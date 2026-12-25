import {ownsReviewedClassFeat} from '../imports/reviewedClassFeatOwnership';
import type {Combatant,DamagePacket} from '../../../types/pf2e';
import type {CombatDamageInput} from './combatDamage';
import {physicalDamage} from '../../damagePackets';

/** A redirect changes the recipient of an unmitigated packet batch, never
 * the original attack target/check or an already-settled damage result.
 * Current contract is an entire ordinary physical hit. Mixed packet
 * splitting, persistent riders, shared pools and recipient-specific
 * mitigation require distinct reviewed native authority. */
const energyTypes=new Set(['acid','cold','electricity','fire','sonic']);
export function rawGuardianRedirectPackets(packets:readonly DamagePacket[],energy=false):boolean{
 return Array.isArray(packets)&&packets.length>0&&packets.every(p=>!!p&&typeof p.type==='string'&&(physicalDamage(p.type)||energy&&energyTypes.has(p.type.toLowerCase()))&&Number.isSafeInteger(p.amount)&&p.amount>=0&&(p.precision===undefined||Number.isSafeInteger(p.precision)&&p.precision>=0&&p.precision<=p.amount))&&packets.some(p=>p.amount>0);
}
export function rawPhysicalRedirectPackets(packets:readonly DamagePacket[]):boolean{return rawGuardianRedirectPackets(packets);}
export function ownsEnergyInterceptor(actor:Combatant):boolean{
 return ownsReviewedClassFeat(actor,{source:'feats:YezCCZgVOmgQPHhW',name:'Energy Interceptor',className:'guardian',level:4},true);
}
export function redirectDamageRecipient<T extends {targetId:string;packets:readonly DamagePacket[]}>(state:readonly Combatant[],plan:T,recipientId:string,allowEnergy=false):T|undefined{
 if(!rawGuardianRedirectPackets(plan.packets,allowEnergy&&state.some(c=>c.id===recipientId&&ownsEnergyInterceptor(c)))||plan.targetId===recipientId||new Set(state.map(c=>c.id)).size!==state.length)return;
 const from=state.find(c=>c.id===plan.targetId),to=state.find(c=>c.id===recipientId);
 if(!from||!to||from.defeated||to.defeated||from.side!==to.side||from.masterCombatantId||to.masterCombatantId||from.companionKind||to.companionKind||state.some(c=>c.masterCombatantId===from.id||c.masterCombatantId===to.id))return;
 return {...plan,targetId:recipientId};
}
/** Same pre-IWR contract for future save, hazard and other damage owners. */
export function redirectPhysicalDamageInput(state:readonly Combatant[],input:CombatDamageInput,recipientId:string):CombatDamageInput|undefined{
 const e=input.extra;
 if(e?.persistent?.length||e?.persistentOrigin||e?.persistentRecovery||e?.blockHardness!==undefined||e?.magicShieldHardness!==undefined||e?.boneArmor||e?.reactionResistance!==undefined||e?.reactionResistances?.length||e?.reactionDamageIncrease!==undefined||e?.phaseFamiliarResistance!==undefined||e?.orcFerocity||e?.damageSource?.physicalDefenseAlternative)return;
 const packets=e?.packets??[{amount:input.rawDamage,type:input.damageType,precision:e?.precision}];
 if(!redirectDamageRecipient(state,{targetId:input.targetId,packets},recipientId))return;
 return {...input,targetId:recipientId,extra:{...e,packets}};
}
