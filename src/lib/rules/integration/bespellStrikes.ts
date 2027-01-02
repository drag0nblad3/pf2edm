import {burningTorchGoblin} from '../../ancestryCombatPassives';
import {isNear} from '../combat/gridGeometry';
import {TAIL_TOXIN_READY} from './ancestryActionIds';
import type {ActivatedStrikeDamage} from '../effects/compiledTalismans';
import {hasScopedEffect} from '../effects/sourceScopedEffects';
import type {Combatant,ConditionInstance,WeaponAttack} from '../../../types/pf2e';
import type {ActionDefinition,ActionRequest,StateChange} from '../core/contracts';
import type {EffectHandler,EffectInvocation} from '../core/effectRegistry';
import type {StrikeDamageContributions} from './strikeContributions';
import {acquiredClassFeat} from '../../playerClassFeatOwnership';
import {cannotAct} from '../combat/conditionState';
import {weaponReady} from '../../playerRules';
import {PSI_STRIKES,justUnleashed} from './psychicPsyche';
import {lookupCreature} from '../../bestiary';

/** Bespell Strikes (PC1 oracle/sorcerer/wizard L4, feats:tWBK7Zbt80JlPryC; free, once per
 * turn). Requirement: your most recent action was to cast a non-cantrip
 * spell. Until the end of your turn one chosen weapon or unarmed attack deals
 * an extra 1d6 force damage; if the spell dealt a different damage type, the
 * Strike deals that type instead (your choice among the spell's types).
 * Not modeled: the gained tradition trait (no rule here reads it). */
/** Apparition's Enhancement (animist L4) is the same action with spirit damage. */
export const BESPELL_STRIKES='feat:bespell-strikes';
export const BESPELL_STRIKES_CHANGE='feat.bespell-strikes';
type Row={actionId:string;source:{id:string;kind:'feat';name:string};classes:readonly string[];
 /** Minimum level (default 4). */level?:number;
 /** Always this type, whatever the spell dealt. */type?:string;
 /** Extra damage formula (default 1d6). */formula?:string;
 /** Any spell will do, cantrips included, and so will unleashing the psyche; the extra damage then lasts as long as the psyche. */psyche?:true};
const rows:readonly Row[]=[
 {actionId:BESPELL_STRIKES,source:{id:'feats:tWBK7Zbt80JlPryC',kind:'feat',name:'Bespell Strikes'},classes:['oracle','sorcerer','wizard']},
 {actionId:'feat:apparitions-enhancement',source:{id:'feats:yxqNBGvFkwi3pLVD',kind:'feat',name:"Apparition's Enhancement"},classes:['animist'],type:'spirit'},
 {actionId:'feat:divine-weapon',source:{id:'feats:Trj5azJlaOk5jgBi',kind:'feat',name:'Divine Weapon'},classes:['cleric'],level:6,type:'spirit',formula:'1d4'},
 {actionId:'feat:psi-strikes',source:{id:PSI_STRIKES,kind:'feat',name:'Psi Strikes'},classes:['psychic'],type:'force',psyche:true},
];
const bySource=(id:string)=>rows.find(r=>r.source.id===id);
export const isBespellAction=(actionId:string)=>rows.some(r=>r.actionId===actionId);
export const bespellActionIds:ReadonlySet<string>=new Set(rows.map(r=>r.actionId));
/** The row for a feat the player picked, by name. */
export const bespellRow=(name:string)=>rows.find(r=>r.source.name.toLowerCase()===name.trim().toLowerCase().replace('’',"'"));
const owns=(a:Combatant,r:Row)=>r===rows[0]&&!!printedBespell(a)||r.classes.some(c=>acquiredClassFeat(a,c,r.source.name.toLowerCase(),r.level??4));
/** Damage types the player may pick: the spell's own types, or force. */
export function bespellDamageTypes(a:Combatant,row:Row=rows[0]):string[]{
 if(row.type)return [row.type];
 const types=a.mostRecentAction?.damageTypes?.filter(t=>t!=='healing'&&t!=='vitality-heal')??[];
 return types.length?[...types]:['force'];
}
export function bespellIssue(a:Combatant|undefined,weaponId:unknown,damageType:unknown,turnOwnerId:string|undefined,row:Row=rows[0]):string|undefined{
 const {name}=row.source;
 if(!a||!owns(a,row))return name+' requires the feat';
 if(turnOwnerId!==a.id||cannotAct(a))return name+' is used on your own turn';
 if(a.turnSourceUses?.includes(row.source.id))return name+' was already used this turn';
 const recent=a.mostRecentAction;
 if(row.psyche){if(recent?.kind!=='spell-cast'&&!justUnleashed(a))return 'Your most recent action must be to Cast a Spell or Unleash Psyche';}
 else if(recent?.kind!=='spell-cast'||recent.cantrip)return 'Your most recent action must be casting a non-cantrip spell';
 const w=a.weapons.find(x=>x.id===weaponId);
 if(!w||!weaponReady(a,w))return 'Choose a weapon you are wielding or an unarmed attack';
 if(typeof damageType!=='string'||!bespellDamageTypes(a,row).includes(damageType))return 'Choose one of the spell\'s damage types';
}
export const bespellStrikesDefinitions:readonly ActionDefinition[]=rows.map(r=>({id:r.actionId,source:r.source,automation:'automated',traits:{action:[]},costs:[],
 target:{kind:'self',min:0,max:0},effects:[{id:r.actionId+':siphon',type:BESPELL_STRIKES_CHANGE,data:{}}]}));
export function bespellStrikesRequest(id:string,actorId:string,weaponId:string,damageType:string,row:Row=rows[0]):ActionRequest{
 return {id,actorId,actionId:row.actionId,targetIds:[],choices:{weaponId,damageType}};
}
export function createBespellStrikesHandler(turnOwnerId?:string):EffectHandler<Combatant[]>{
 const issue=(state:readonly Combatant[],i:EffectInvocation)=>{
  const f=i.action.context.facts,row=rows.find(r=>r.actionId===i.action.definition.id);
  return !row||i.action.context.instance?.mode!=='ordinary'?'Bespell Strikes unavailable':
   bespellIssue(state.find(a=>a.id===i.action.context.actorId),f['bespell.weaponId'],f['bespell.damageType'],turnOwnerId,row);
 };
 return {type:BESPELL_STRIKES_CHANGE,
  validate(state,i){const m=issue(state,i);return m?[{code:'bespell-strikes-unavailable',ruleId:i.action.definition.id,message:m}]:[];},
  begin(state,i){
   const m=issue(state,i);if(m)throw Error(m);
   const f=i.action.context.facts;
   return {status:'continue',changes:[{id:i.occurrenceId,type:BESPELL_STRIKES_CHANGE,entityId:i.action.context.actorId,source:i.action.definition.source,data:{weaponId:String(f['bespell.weaponId']),damageType:String(f['bespell.damageType'])}}],events:[],trace:[]};
  }};
}
export function applyBespellStrikes(state:readonly Combatant[],change:StateChange):Combatant[]{
 const a=state.find(c=>c.id===change.entityId),{weaponId,damageType}=change.data,row=bySource(change.source.id);
 if(!a||!row||typeof weaponId!=='string'||typeof damageType!=='string'||a.turnSourceUses?.includes(row.source.id)||!owns(a,row))throw Error('Invalid Bespell Strikes');
 const mark:ConditionInstance={name:'Bespelled Strikes',weaponId,damageType,sourceId:a.id,...(row.psyche&&a.psychicPsyche?.activeTurns?{durationRounds:a.psychicPsyche.activeTurns,expiresAt:'start' as const}:{durationRounds:1,expiresAt:'end' as const}),expiresOnId:a.id,applicationId:row.source.id};
 return state.map(c=>c.id!==a.id?c:{...c,turnSourceUses:[...c.turnSourceUses??[],row.source.id],conditions:[...c.conditions.filter(k=>k.name!=='Bespelled Strikes'),mark]});
}
/** The same ability printed on a creature, with its own dice. */
function printedBespell(a:Combatant):string|undefined{
 if(a.side!=='enemy'||!a.monsterSaveRoot||!a.abilities?.some(b=>b.name===rows[0].source.name))return;
 const text=lookupCreature(a.monsterSaveRoot.parentId)?.abilities.find(b=>b.name===rows[0].source.name&&b.action==='free')?.text;
 return /Until the end of the turn, the weapon or unarmed attack deals an extra ([1-9]\d*d\d+) force damage/.exec(text??'')?.[1];
}
/** A creature uses it at once after casting, since it is free and it can only
 * help: on the weapon that hits hardest, for the damage type the spell dealt. */
export function bespellAfterCast(a:Combatant):Combatant{
 const recent=a.mostRecentAction,{source}=rows[0];
 if(recent?.kind!=='spell-cast'||recent.cantrip||a.turnSourceUses?.includes(source.id)||!printedBespell(a))return a;
 const held=a.weapons.filter(w=>!w.isRanged&&weaponReady(a,w)).sort((x,y)=>(y.damageDice*(y.damageDie+1)/2+y.damageBonus)-(x.damageDice*(x.damageDie+1)/2+x.damageBonus))[0];
 return held?applyBespellStrikes([{...a}],{id:source.id,type:BESPELL_STRIKES_CHANGE,entityId:a.id,source,data:{weaponId:held.id,damageType:bespellDamageTypes(a)[0]}})[0]:a;
}
/** Strix Vengeance: more precision damage against the sworn enemy, by the weapon's striking rune. */
const vengeance=(a:Combatant,w:WeaponAttack,target:Combatant|undefined):ActivatedStrikeDamage[]=>target&&hasScopedEffect(a.sourceScopedEffects??[],{ownerId:a.id,targetId:target.id,sourceId:'feats:wjhhlh82MABhfxCO',option:'vengeance'})?
 [{category:'precision',formula:(w.damageDice>=4?3:w.damageDice>=2?2:1)+'d6'}]:[];
const hasTrait=(c:Combatant|undefined,trait:string)=>!!c?.traits?.some(t=>t.trim().toLowerCase()===trait);
/** The Strike's extra damage while the weapon is bespelled or sanctified. */
export function bespellStrikeDamage(a:Combatant,w:WeaponAttack,target?:Combatant):StrikeDamageContributions|undefined{
 const mark=a.conditions.find(c=>c.name==='Bespelled Strikes'&&c.sourceId===a.id&&c.weaponId===w.id);
 const sanct=a.conditions.find(c=>c.name==='Sanctify Armament'&&c.weaponId===w.id);
 const sanctOpposed=!!(sanct&&target&&((sanct.applicationId==='holy'&&hasTrait(target,'unholy'))||(sanct.applicationId==='unholy'&&hasTrait(target,'holy'))));
 const toxin=a.conditions.find(c=>c.name===TAIL_TOXIN_READY&&c.weaponId===w.id);
 const venoms=a.conditions.filter(c=>c.name==='Weapon Venom'&&c.weaponId===w.id&&c.damageFormula&&c.damageType);
 const burning=!w.isRanged&&!!target&&isNear(a,target,5)&&burningTorchGoblin(a),sworn=vengeance(a,w,target);
 if(!mark?.damageType&&!sanctOpposed&&!toxin&&!venoms.length&&!burning&&!sworn.length)return undefined;
 const out:StrikeDamageContributions={};
 if(mark?.damageType){
  const row=bySource(mark.applicationId??'');
  let formula=printedBespell(a)??row?.formula??'1d6';
  if(row?.source.id==='feats:Trj5azJlaOk5jgBi'&&target&&((hasTrait(a,'holy')&&hasTrait(target,'unholy'))||(hasTrait(a,'unholy')&&hasTrait(target,'holy')))){
   formula='2d4';
  }
  out.extraSpellDamage={formula,type:mark.damageType,label:row?.source.name??'Bespell Strikes'};
 }
 if(sanctOpposed){
  out.activatedDamage=[{category:'ordinary',damageType:'spirit',formula:'2d6'}];
 }
 for(const v of venoms)out.activatedDamage=[...(out.activatedDamage??[]),{category:'persistent',damageType:v.damageType!,formula:v.damageFormula!}];
 if(toxin?.value)out.activatedDamage=[...(out.activatedDamage??[]),{category:'persistent',damageType:'poison',formula:String(toxin.value)}];
 if(sworn.length)out.activatedDamage=[...(out.activatedDamage??[]),...sworn];
 if(burning)out.activatedDamage=[...(out.activatedDamage??[]),{category:'ordinary',damageType:'fire',formula:String(Math.max(1,w.damageDice))}];
 return out;
}

/** Vow of Mortal Defiance (exemplar L1): 1d6 spirit damage the first time each
 * round you damage the sworn creature. Read by Strikes; other damage is not covered. */
export const MORTAL_VOW='feats:KFM6XeDnQoYQsIM5';
export const MORTAL_VOW_SOURCE={id:MORTAL_VOW,kind:'feat' as const,name:'Vow of Mortal Defiance'};
export const mortalVowDamage=(attacker:Combatant,target:Combatant):ActivatedStrikeDamage[]=>
 !attacker.turnSourceUses?.includes(MORTAL_VOW)&&hasScopedEffect(attacker.sourceScopedEffects??[],{ownerId:attacker.id,targetId:target.id,sourceId:MORTAL_VOW,option:'vow'})?
  [{category:'ordinary',damageType:'spirit',formula:'1d6'}]:[];

/** Duelist's Challenge (Duelist 4): with one one-handed melee weapon and the
 * other hand free, hits on the challenged foe deal more, and hits on anyone
 * else always deal less, by the number of weapon damage dice. */
export const DUELISTS_CHALLENGE='feats:5op3m0gwZjL4udit';
export function duelistDamage(a:Combatant,w:WeaponAttack,target:Combatant):StrikeDamageContributions|undefined{
 const challenged=(a.sourceScopedEffects??[]).find(e=>e.ownerId===a.id&&e.sourceId===DUELISTS_CHALLENGE);
 if(!challenged)return;
 const opponent=challenged.targetId===target.id,held=Object.entries(a.heldWeaponHands??{}).filter(([,hands])=>hands>0);
 if(opponent&&(w.isRanged||w.weaponCategory==='unarmed'||held.length!==1||held[0][0]!==w.id||held[0][1]!==1||(a.freeHands??0)<1))return;
 return {damageModifiers:[{source:"Duelist's Challenge",type:'circumstance',value:opponent?w.damageDice:-w.damageDice}]};
}
/** Slayer's Strike marks its target: more hits with that weapon burn it again. */
export const slayerFollowUp=(a:Combatant,t:Combatant,w:WeaponAttack):NonNullable<StrikeDamageContributions['activatedDamage']>=>
 t.conditions.some(c=>c.name==="Slayer's Strike"&&c.sourceId===a.id&&c.weaponId===w.id)?[{category:'ordinary',damageType:'vitality',formula:String(w.damageDice)}]:[];
