import type {Combatant,SpellEntry,WeaponAttack} from '../../../types/pf2e';
import type {ActionRequest,StateChange} from '../core/contracts';
import type {NumericModifier} from '../resolution/modifiers';
import {isDniFeat} from '../../compendium/contentDni';
import {acquiredClassFeat} from '../../playerClassFeatOwnership';
import {planCastResources,type CastSelection} from './spellCastResources';
import {hasActionGrant} from '../imports/actionGrants';
import type {StrikeDamageContributions} from './strikeContributions';

/** Inner Upheaval (PC2 monk qi spell, 1 action): make an unarmed Strike or a
 * Flurry of Blows (the flourish limit still applies). The Strikes gain a +1
 * status bonus to attack rolls and deal 1d6 extra damage (+1d6 per 4 ranks)
 * of a chosen type: force, spirit, vitality or void. Elemental Fist (PC2 monk
 * L2) adds the element choices. The element trait the Strike gains is not
 * modeled; only its damage type is. */
export const INNER_UPHEAVAL='spells:ZL8NTvB22NeEWhVG';
export const INNER_UPHEAVAL_DEBIT='strike.inner-upheaval-focus';
export const innerUpheavalSource={id:INNER_UPHEAVAL,kind:'spell' as const,name:'Inner Upheaval'};
const ELEMENTAL_FIST='elemental fist';
const baseTypes=['force','spirit','vitality','void'] as const;
/** Element choice -> damage type (Elemental Fist). */
const elements:Readonly<Record<string,string>>={air:'electricity',earth:'bludgeoning',fire:'fire',metal:'slashing',water:'cold',wood:'bludgeoning'};
export type InnerUpheavalChoice={optionKey:string;rank:number;damage:string};
export const isInnerUpheaval=(s:SpellEntry)=>s.publishedSpellSourceId===INNER_UPHEAVAL&&s.isFocus===true&&!s.isCantrip;
export function innerUpheavalDamageChoices(actor:Combatant):string[]{
 return [...baseTypes,...(acquiredClassFeat(actor,'monk',ELEMENTAL_FIST,2)?Object.keys(elements):[])];
}
export const innerUpheavalDamageType=(damage:string)=>elements[damage]??damage;
export function innerUpheavalChoice(value:unknown):InnerUpheavalChoice|undefined{
 if(!value||typeof value!=='object'||Array.isArray(value))return;
 const v=value as Record<string,unknown>;
 return Object.keys(v).length===3&&typeof v.optionKey==='string'&&typeof v.rank==='number'&&Number.isSafeInteger(v.rank)&&typeof v.damage==='string'?{optionKey:v.optionKey,rank:v.rank,damage:v.damage}:undefined;
}
export function innerUpheavalCast(actor:Combatant,selection:CastSelection){
 if(actor.side!=='pc'||actor.masterCombatantId||isDniFeat('Inner Upheaval',INNER_UPHEAVAL)||selection.programChoice!==undefined)return;
 const plan=planCastResources(actor,selection);
 if(!plan.ok||plan.option.kind!=='focus'||!isInnerUpheaval(plan.spell))return;
 return {...plan,spell:{...plan.spell,traits:['concentrate','focus','monk'],actions:1 as const}};
}
/** The cast, a chosen damage option and the unarmed Strike requirement. Flurry
 * eligibility and each Strike are checked by the paired activity owner. */
export function innerUpheavalIssue(actor:Combatant,choice:InnerUpheavalChoice,weapons:readonly (WeaponAttack|undefined)[],flurry:boolean):string|undefined{
 if(!innerUpheavalCast(actor,{actorId:actor.id,optionKey:choice.optionKey,rank:choice.rank}))return 'Inner Upheaval focus cast unavailable';
 if(!innerUpheavalDamageChoices(actor).includes(choice.damage))return 'Inner Upheaval damage type unavailable';
 if(!flurry&&(weapons.length!==1||!weapons[0]||!weapons[0].traits.some(t=>/^unarmed$/i.test(t.trim()))))return 'Inner Upheaval requires an unarmed Strike';
}
/** Attack and damage contributions for each Strike the spell makes. */
export function innerUpheavalContributions(choice:InnerUpheavalChoice):{attackModifiers:NumericModifier[];damageContributions:StrikeDamageContributions}{
 const dice=Math.max(1,Math.ceil(choice.rank/4));
 return {attackModifiers:[{source:INNER_UPHEAVAL,type:'status',value:1}],
  damageContributions:{extraSpellDamage:{formula:dice+'d6',type:innerUpheavalDamageType(choice.damage),label:'Inner Upheaval'}}};
}
export function applyInnerUpheavalDebit(state:readonly Combatant[],change:StateChange):Combatant[]{
 const d=change.data,a=state.find(c=>c.id===change.entityId);
 if(!a||change.source.id!==INNER_UPHEAVAL||change.source.kind!=='spell'||Object.keys(d).length!==2||typeof d.optionKey!=='string'||typeof d.rank!=='number')throw Error('Invalid Inner Upheaval focus receipt');
 const cast=innerUpheavalCast(a,{actorId:a.id,optionKey:d.optionKey,rank:d.rank});
 if(!cast)throw Error('Inner Upheaval focus unavailable');
 return state.map(c=>c.id===a.id?{...c,...cast.resources}:c);
}
/** One unarmed Strike, or a Flurry of Blows when two weapons are given. */
export function innerUpheavalRequest(id:string,selection:CastSelection,targetId:string,weaponIds:readonly string[],damage:string):ActionRequest{
 return {id,actorId:selection.actorId,actionId:weaponIds.length===2?'activity:flurry-of-blows':'activity:inner-upheaval',targetIds:[targetId],
  choices:{weaponIds:[...weaponIds],upheaval:{optionKey:selection.optionKey,rank:selection.rank,damage}}};
}
/** Board choices: one unarmed Strike, or a Flurry with the same attack, for
 * each damage option. The resolver re-checks every choice before paying. */
export function innerUpheavalChoices(actor:Combatant,target:Combatant|undefined,turnOwnerId:string|undefined){
 if(!target||target.side!=='enemy'||target.defeated||turnOwnerId!==actor.id||!actor.focusSpells?.some(isInnerUpheaval))return [];
 const fists=actor.weapons.filter(w=>!w.isRanged&&w.traits.some(t=>/^unarmed$/i.test(t.trim())));
 const flurry=!actor.flourishUsed&&hasActionGrant(actor,'activity:flurry-of-blows');
 return innerUpheavalDamageChoices(actor).flatMap(damage=>fists.flatMap(w=>[
  {key:JSON.stringify(['strike',w.id,damage]),sourceLabel:w.name+' Strike, '+damage},
  ...(flurry?[{key:JSON.stringify(['flurry',w.id,damage]),sourceLabel:w.name+' Flurry, '+damage}]:[])]));
}
export function innerUpheavalChoiceRequest(id:string,selection:CastSelection,targetId:string,key:string|undefined):ActionRequest|undefined{
 try{
  const [mode,weaponId,damage]=JSON.parse(key??'') as unknown[];
  if((mode!=='strike'&&mode!=='flurry')||typeof weaponId!=='string'||typeof damage!=='string')return;
  return innerUpheavalRequest(id,selection,targetId,mode==='flurry'?[weaponId,weaponId]:[weaponId],damage);
 }catch{return;}
}
