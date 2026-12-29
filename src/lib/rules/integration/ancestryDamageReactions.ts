import type {Combatant} from '../../../types/pf2e';
import {ownedFixedAncestrySource} from '../../ancestryAcquisition';
import {hasActorHeritage} from '../../ancestryHeritageRules';
import {applyUnexpectedShift,rememberShiftedEffect,spendAncestryDailyUse,unexpectedShiftEligible} from '../../ancestryReactions';
import type {RuleSource,StateChange} from '../core/contracts';
import {combatReactionEligible,spendCombatReaction} from './combatReactionDebit';
import {grantCombatTemporaryHp} from './combatTemporaryHp';

const root={feat:'Resilient Chassis',sourceId:'feats:0JIhsbC919xazONb'};
export const RESILIENT_CHASSIS='reaction:resilient-chassis';
const action={id:RESILIENT_CHASSIS,traits:['concentrate'],reaction:true};
export function resilientChassisAmount(actor:Combatant):number{
 if(actor.side!=='pc'||actor.masterCombatantId||!actor.sourceCharacterId||actor.level<5||actor.level>20||
 !hasActorHeritage(actor,'Automaton','Defensive Automaton')||
 (ownedFixedAncestrySource(actor.feats??[],actor.level,root,'7d3884d3ef447afbb4434ec4d0802cceaa615ac7')?.level??0)<5)return 0;
 return 4*Math.floor(actor.level/4);
}
/** A real positive post-IWR damage event is required. Retain a larger/equal
 * existing pool rather than silently replacing it with a weaker one. */
export function resilientChassisEligible(actor:Combatant,amount:number):boolean{
 const hp=resilientChassisAmount(actor);
 return hp>actor.tempHp&&Number.isSafeInteger(amount)&&amount>0&&!actor.defeated&&actor.currentHp>0&&
 !actor.daily?.ancestryUses?.includes('Resilient Chassis')&&combatReactionEligible(actor,action);
}
export function payResilientChassis(actor:Combatant,amount:number):Combatant{
 if(!resilientChassisEligible(actor,amount))throw Error('Resilient Chassis unavailable');
 const paid=spendCombatReaction(actor,action);
 return grantCombatTemporaryHp({...paid,daily:spendAncestryDailyUse(paid.daily,'Resilient Chassis')},resilientChassisAmount(actor),root.sourceId,true,undefined,actor.id);
}

/** Unexpected Shift: a DC 16 flat check for resistance to all damage of the
 * triggering effect, and Dazzled for 1 round. The reaction is spent either way. */
export const UNEXPECTED_SHIFT='reaction:unexpected-shift';
export const UNEXPECTED_SHIFT_PAYMENT='strike.unexpected-shift';
const shift:RuleSource={id:'feats:AgR1OPBHDvwV5wKD',kind:'feat',name:'Unexpected Shift'};
export {unexpectedShiftEligible};
export function unexpectedShiftPayment(id:string,actor:Combatant,eventId:string,amount:number,natural:number,originId:string):StateChange{
 return {id,type:UNEXPECTED_SHIFT_PAYMENT,entityId:actor.id,source:shift,data:{eventId,amount,natural,originId,resistance:applyUnexpectedShift(actor,amount,natural).resistanceAll}};
}
export function applyUnexpectedShiftPayment(state:readonly Combatant[],change:StateChange):Combatant[]{
 const {eventId,amount,natural,resistance,originId}=change.data,actor=state.find(c=>c.id===change.entityId);
 if(change.type!==UNEXPECTED_SHIFT_PAYMENT||change.source.id!==shift.id||!actor||typeof eventId!=='string'||typeof originId!=='string'||typeof amount!=='number'||typeof natural!=='number'||!Number.isInteger(natural)||natural<1||natural>20)throw Error('Invalid Unexpected Shift payment');
 const result=applyUnexpectedShift(actor,amount,natural);
 if(result.resistanceAll!==resistance)throw Error('Unexpected Shift receipt mismatch');
 const shifted=result.succeeded?rememberShiftedEffect(result.actor,state.find(c=>c.id===originId)):result.actor;
 return state.map(c=>c===actor?shifted:c);
}

const L5_REV='7d3884d3ef447afbb4434ec4d0802cceaa615ac7';
const NOBLE_BLOOM_ROOT={feat:'Noble Bloom',sourceId:'feats:B7VfoCspflTNfmde'};
const VICTORIOUS_VIGOR_ROOT={feat:'Victorious Vigor',sourceId:'feats:YeVDITJplindA27l'};
const DEMONBLOOD_FRENZY_ROOT={feat:'Demonblood Frenzy',sourceId:'feats:ehPnY1PuPK7EXkYc'};
const SHAME_THE_SIN_ROOT={feat:'Shame the Sin',sourceId:'feats:q0SPmS77pNgiQk93'};

function ownsL5AncestryReaction(actor:Combatant,root:{feat:string;sourceId:string}):boolean{
 return actor.side==='pc'&&!actor.masterCombatantId&&!!actor.sourceCharacterId&&actor.level>=5&&
  (ownedFixedAncestrySource(actor.feats??[],actor.level,root,L5_REV)?.level??0)>=5;
}

/** Noble Bloom (Leshy L5 uncommon ORC, feats:B7VfoCspflTNfmde): 1/day reaction when
 * an ally within 30 ft would be reduced to 0 HP (not instant death). Ally stays at
 * 1 HP, and both ally's and your Wounded increase by 1. */
export function nobleBloomEligible(leshy:Combatant,ally:Combatant,distanceFt:number,instantDeath=false):boolean{
 if(instantDeath||leshy.id===ally.id||leshy.side!==ally.side||distanceFt>30||ally.defeated||leshy.defeated)return false;
 if(!ownsL5AncestryReaction(leshy,NOBLE_BLOOM_ROOT)||leshy.daily?.ancestryUses?.includes('Noble Bloom'))return false;
 return combatReactionEligible(leshy,{id:NOBLE_BLOOM_ROOT.sourceId,traits:['emotion','leshy','mental','visual'],reaction:true});
}
export function applyNobleBloom(state:readonly Combatant[],leshyId:string,allyId:string,distanceFt:number):Combatant[]{
 const leshy=state.find(c=>c.id===leshyId),ally=state.find(c=>c.id===allyId);
 if(!leshy||!ally||!nobleBloomEligible(leshy,ally,distanceFt))throw Error('Noble Bloom unavailable');
 const bumpWounded=(c:Combatant):Combatant=>{
  const cur=c.conditions.find(k=>k.name==='Wounded')?.value??0;
  return {...c,conditions:[...c.conditions.filter(k=>k.name!=='Wounded'),{name:'Wounded',value:cur+1,sourceId:leshyId,applicationId:NOBLE_BLOOM_ROOT.sourceId}]};
 };
 const spent=bumpWounded({...spendCombatReaction(leshy,{id:NOBLE_BLOOM_ROOT.sourceId,traits:['emotion','leshy','mental','visual'],reaction:true}),daily:spendAncestryDailyUse(leshy.daily,'Noble Bloom')});
 return state.map(c=>c.id===leshyId?spent:c.id===allyId?bumpWounded({...c,currentHp:Math.max(1,c.currentHp)}):c);
}

/** Victorious Vigor (Orc L5 OGL, feats:YeVDITJplindA27l): reaction when you bring a
 * foe to 0 HP to gain temp HP equal to Constitution modifier until end of next turn. */
export function victoriousVigorEligible(actor:Combatant,foeDroppedToZero:boolean):boolean{
 const con=actor.playerAttributes?.con??0;
 return foeDroppedToZero&&con>0&&!actor.defeated&&ownsL5AncestryReaction(actor,VICTORIOUS_VIGOR_ROOT)&&
  combatReactionEligible(actor,{id:VICTORIOUS_VIGOR_ROOT.sourceId,traits:['orc'],reaction:true});
}
export function applyVictoriousVigor(actor:Combatant):Combatant{
 if(!victoriousVigorEligible(actor,true))throw Error('Victorious Vigor unavailable');
 const paid=spendCombatReaction(actor,{id:VICTORIOUS_VIGOR_ROOT.sourceId,traits:['orc'],reaction:true});
 const amount=Math.max(1,actor.playerAttributes?.con??0);
 return grantCombatTemporaryHp(paid,amount,VICTORIOUS_VIGOR_ROOT.sourceId,undefined,undefined,undefined,{kind:'turns',actorId:actor.id,boundary:'end',remaining:2});
}

/** Demonblood Frenzy (Orc L5 uncommon OGL, feats:ehPnY1PuPK7EXkYc): 1/min reaction
 * when you hit a living fiend with a tusks unarmed attack → Quickened until end of
 * next turn (extra action: tusks Strike, Stride, or Step). */
export function demonbloodFrenzyEligible(actor:Combatant,target:Combatant,weaponName:string,isUnarmed:boolean,nowSeconds?:number):boolean{
 if(!isUnarmed||!/tusk/i.test(weaponName)||actor.defeated)return false;
 const traits=new Set((target.traits??[]).map(t=>t.trim().toLowerCase()));
 if(!traits.has('fiend')||traits.has('undead')||traits.has('construct'))return false;
 if(!ownsL5AncestryReaction(actor,DEMONBLOOD_FRENZY_ROOT))return false;
 const cd=actor.conditions.find(c=>c.name==='Cooldown: Demonblood Frenzy');
 if(cd&&(cd.expiresAtSeconds===undefined||nowSeconds===undefined||nowSeconds<cd.expiresAtSeconds))return false;
 return combatReactionEligible(actor,{id:DEMONBLOOD_FRENZY_ROOT.sourceId,traits:['orc'],reaction:true});
}
export function applyDemonbloodFrenzy(actor:Combatant,nowSeconds?:number):Combatant{
 const paid=spendCombatReaction(actor,{id:DEMONBLOOD_FRENZY_ROOT.sourceId,traits:['orc'],reaction:true});
 return {
  ...paid,
  conditions:[
   ...paid.conditions.filter(c=>c.name!=='Quickened'&&c.name!=='Cooldown: Demonblood Frenzy'),
   {name:'Quickened',extraActions:['basic:stride','basic:step','basic:strike'],durationRounds:2,expiresAt:'end',expiresOnId:actor.id,sourceId:actor.id,applicationId:DEMONBLOOD_FRENZY_ROOT.sourceId},
   {name:'Cooldown: Demonblood Frenzy',sourceId:actor.id,applicationId:DEMONBLOOD_FRENZY_ROOT.sourceId,...(nowSeconds!==undefined?{expiresAtSeconds:nowSeconds+60}:{durationRounds:10})},
  ],
 };
}

/** Shame the Sin (Elf L5 uncommon ORC, feats:q0SPmS77pNgiQk93): 1/hour when you
 * critically hit a demon with a Strike → 1d6 mental damage (2d6 at L13, 3d6 at L17). */
export function shameTheSinDice(level:number):number{
 return level>=17?3:level>=13?2:1;
}
export function shameTheSinEligible(actor:Combatant,target:Combatant,criticalHit:boolean,nowSeconds?:number):boolean{
 if(!criticalHit||actor.defeated||!ownsL5AncestryReaction(actor,SHAME_THE_SIN_ROOT))return false;
 const traits=new Set((target.traits??[]).map(t=>t.trim().toLowerCase()));
 if(!traits.has('demon'))return false;
 const cd=actor.conditions.find(c=>c.name==='Cooldown: Shame the Sin');
 return !(cd&&(cd.expiresAtSeconds===undefined||nowSeconds===undefined||nowSeconds<cd.expiresAtSeconds));
}
export function applyShameTheSin(actor:Combatant,nowSeconds?:number):{actor:Combatant;dice:number;damageType:'mental'}{
 return {
  actor:{
   ...actor,
   conditions:[
    ...actor.conditions.filter(c=>c.name!=='Cooldown: Shame the Sin'),
    {name:'Cooldown: Shame the Sin',sourceId:actor.id,applicationId:SHAME_THE_SIN_ROOT.sourceId,...(nowSeconds!==undefined?{expiresAtSeconds:nowSeconds+3600}:{durationRounds:600})},
   ],
  },
  dice:shameTheSinDice(actor.level),
  damageType:'mental',
 };
}
