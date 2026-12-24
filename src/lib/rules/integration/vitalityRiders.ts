import type {Combatant} from '../../../types/pf2e';
import type {RuleEvent,RuleSource,StateChange} from '../core/contracts';
import {acquiredClassFeat} from '../../playerClassFeatOwnership';
import {isLiving,vitalityEffectMode} from '../../spellEffects';
import {applyCombatHealing} from './combatHealing';
import {creatureDistanceFt} from '../combat/gridGeometry';

/** Cleric Heal/Harm riders (Player Core): settled after the spell's own
 * outcome in the same cast transaction.
 * Communal Healing (L2): Heal on a single creature also restores HP equal to
 * the spell rank to another willing living creature within its range.
 * Sap Life (L2): Harm that damages at least one living creature restores HP
 * equal to the spell rank to the (living) cleric. */
export const HEAL_SOURCE='spells:rfZpqmj0AIIdkVIs',HARM_SOURCE='spells:wdA52JJnsuQWeyqz';
export const VITALITY_RIDER='spell.vitality-rider';
export const VITALITY_RIDER_NAMES:Readonly<Record<string,string>>={'communal-healing':'Communal Healing','sap-life':'Sap Life','restorative-strike':'Restorative Strike'};
const owns=(a:Combatant,name:string)=>acquiredClassFeat(a,'cleric',name,2);

export function communalHealingIssue(state:readonly Combatant[],casterId:string,spellSourceId:string|undefined,targetIds:readonly string[],recipientId:unknown,rangeFt:number,single:boolean):string|undefined{
 if(recipientId===undefined)return;
 const caster=state.find(a=>a.id===casterId),recipient=typeof recipientId==='string'?state.find(a=>a.id===recipientId):undefined;
 if(!caster||!owns(caster,'communal healing')||spellSourceId!==HEAL_SOURCE||!single||targetIds.length!==1)return 'Communal Healing unavailable';
 if(!recipient||recipient.id===targetIds[0]||recipient.defeated||!isLiving(recipient)||recipient.side!==caster.side||creatureDistanceFt(caster,recipient)>Math.max(5,rangeFt))return 'Communal Healing needs another willing living creature within range';
}
/** Changes to append when the cast completed; history holds its settled events. */
export function planVitalityRiders(initial:readonly Combatant[],casterId:string,spellSourceId:string|undefined,rank:number,events:readonly RuleEvent[],communalRecipientId:unknown,id:string,source:RuleSource):StateChange[]{
 const caster=initial.find(a=>a.id===casterId);
 if(!caster||!Number.isSafeInteger(rank)||rank<1)return [];
 const out:StateChange[]=[];
 if(spellSourceId===HEAL_SOURCE&&typeof communalRecipientId==='string'&&owns(caster,'communal healing'))
  out.push({id:id+':communal-healing',type:VITALITY_RIDER,entityId:casterId,source,data:{kind:'communal-healing',recipientId:communalRecipientId,amount:rank}});
 if(spellSourceId===HARM_SOURCE&&owns(caster,'sap life')&&isLiving(caster)&&events.some(e=>e.type==='damage.after'&&typeof e.data.amount==='number'&&e.data.amount>0&&e.targetIds.some(t=>{const c=initial.find(a=>a.id===t);return !!c&&isLiving(c);})))
  out.push({id:id+':sap-life',type:VITALITY_RIDER,entityId:casterId,source,data:{kind:'sap-life',recipientId:casterId,amount:rank}});
 return out;
}
export function applyVitalityRider(state:readonly Combatant[],change:StateChange,nowSeconds?:number):Combatant[]{
 const {recipientId,amount}=change.data,polarity=change.data.healingPolarity==='void'?'void':'vitality';
 if(typeof recipientId!=='string'||typeof amount!=='number')throw Error('Invalid vitality rider');
 return applyCombatHealing([...state],recipientId,amount,{magical:true,healingPolarity:polarity,nowSeconds}).state;
}
/** Every creature Communal Healing may heal; the player picks. */
export function communalHealingOptions(state:readonly Combatant[],casterId:string,spellSourceId:string|undefined,targetIds:readonly string[],rangeFt:number):Combatant[]{
 return state.filter(a=>!communalHealingIssue(state,casterId,spellSourceId,targetIds,a.id,rangeFt,true));
}
/** Divine Castigation (cleric L1): Heal/Harm may gain the caster's holy or
 * unholy trait; creatures with the opposing trait then take its damage, as
 * spirit damage. The cleric's sanctification is their holy/unholy trait. */
export function castigationKind(caster:Pick<Combatant,'side'|'className'|'level'|'feats'|'traits'>):'holy'|'unholy'|undefined{
 if(!acquiredClassFeat(caster,'cleric','divine castigation',1))return;
 const t=caster.traits?.map(x=>x.toLowerCase())??[];
 return t.includes('holy')&&!t.includes('unholy')?'holy':t.includes('unholy')&&!t.includes('holy')?'unholy':undefined;
}
const spiritSteps=(x:unknown):unknown=>Array.isArray(x)?x.map(spiritSteps):x&&typeof x==='object'?Object.fromEntries(Object.entries(x).map(([k,v])=>[k,k==='type'&&(v==='vitality'||v==='void')?'spirit':spiritSteps(v)])):x;
export function withCastigation<P extends {vitality?:{energy:'vitality'|'void';castigation?:'holy'|'unholy'};row:{traits:readonly string[]};steps:unknown}>(profile:P,kind:'holy'|'unholy'):P{
 if(!profile.vitality)return profile;
 return {...profile,vitality:{...profile.vitality,castigation:kind},row:{...profile.row,traits:[...new Set([...profile.row.traits,kind])]},steps:spiritSteps(profile.steps)};
}
/** Whether healing of this energy restores the creature. */
export const creatureCanBeHealedBy=(energy:string|undefined,a:Combatant)=>(energy==='vitality'||energy==='void')&&vitalityEffectMode(energy,a,true)==='heal';
