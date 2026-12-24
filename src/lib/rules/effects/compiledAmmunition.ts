import {lookupEquipment,type EquipmentRecord} from '../../equipmentCompendium';
import type {Combatant,ConditionInstance,ConsumableItem,DegreeOfSuccess,SpellSaveOutcome,WeaponAttack} from '../../../types/pf2e';
import type {RuleSource} from '../core/contracts';
import {spendItemUse} from '../resolution/itemUses';
import {itemEntries} from '../imports/compiledEntries';
import {validateExplicitSaveOutcomes} from '../integration/spellSaveOutcomes';
import {BANE_TYPES,lookupWeaponPropertyRune} from '../integration/propertyRuneCatalog';
import {weaponPotency} from '../../playerRules';
import type {ActivatedStrikeDamage} from './compiledTalismans';

export const ITEM_AMMUNITION='item.ammunition';
type SaveKey='fortitude'|'reflex'|'will';
type Outcomes=Readonly<Record<DegreeOfSuccess,SpellSaveOutcome>>;
/** What a piece leaves on its target for a number of the shooter's turns. */
export interface AmmunitionEffect {rounds:number;speedsFt?:number;
 attack?:{type:'status'|'circumstance';value:number;only?:'ranged'};
 /** Spell attack rolls and spell DCs. */
 spells?:{type:'status'|'circumstance';value:number};
 bleedWeakness?:number;
 /** Only after the Strike dealt damage. */
 requires?:'damage'}
/** Until the target Escapes. `easier` helps that one Escape. */
export interface AmmunitionHold {name:'Slowed';value:number;easier?:number}
/** What one activated piece does to the Strike that shoots it. */
export interface CompiledAmmunition {source:RuleSource;traits:readonly string[];
 /** The activation is a thought, not an Interact. */
 concentrate:boolean;
 /** Ammunition base types that weapons take; `rounds` covers every firearm. */
 fits:readonly string[];
 /** The weapon's runes for this Strike, instead of its own. */
 runes?:{potency:1|2|3;striking:1|2|3};
 damageType?:string;damage?:readonly ActivatedStrikeDamage[];
 /** The extra damage is only for these targets. */
 against?:'void-healing'|'recorded-type';types?:readonly string[];
 splash?:{amount:number;type:string};pushFt?:number;
 save?:{save:SaveKey;dc:number;vitalityOnly:boolean;outcomes:Outcomes;damageOnly:boolean;livingOnly:boolean;damage?:{formula:string;type:string};
  /** Another DC when the weapon has this rune, which then does nothing itself. */
  runeDC?:{rune:string;dc:number};
  held:Partial<Record<DegreeOfSuccess,AmmunitionHold>>;effects:Partial<Record<DegreeOfSuccess,readonly AmmunitionEffect[]>>};
 /** The attack roll again, against another defense. */
 versus?:{defense:'reflex';outcomes:Partial<Record<DegreeOfSuccess,readonly ConditionInstance[]>>};
 /** The hit does everything except damage. */
 noDamage?:true;nonlethal?:true;
 extraDice?:number;deadly?:number;attackAgainst?:{trait:string;value:number};
 effects?:readonly AmmunitionEffect[];
 /** Lights up an invisible target. */
 sparks?:{rounds:number};
 area?:{shape:'burst'|'emanation';feet:number;excludesTarget:boolean;save:SaveKey;dc:number;outcomes:Outcomes;
  darkvisionPenalty:number;
  /** Leaves rubble, and goes off on a miss that is no critical failure. */
  difficult:boolean;onMiss:boolean;
  damage?:{formula:string;type:string};push?:{failure:number;criticalFailure:number}};
 hold?:{speedPenaltyFt:number;rounds?:string;escapeDC:number;criticalImmobilized:boolean;criticalRounds?:number;persistent?:{formula:string;type:string}}}
const positive=(v:unknown):v is number=>Number.isSafeInteger(v)&&Number(v)>0;
const dice=(v:unknown):v is string=>typeof v==='string'&&/^[1-9]\d*(?:d(?:4|6|8|10|12))?$/.test(v);
const kinds=['any','arrows','bolts','rounds','sling-bullets'],saves=['fortitude','reflex','will'],known=['fits','runes','damageType','damage','against','types','splash','pushFt','save','area','hold','noDamage','nonlethal','extraDice','deadly','attackAgainst','effects','sparks','versus'];
const degrees:readonly DegreeOfSuccess[]=['criticalSuccess','success','failure','criticalFailure'];
const table=(row:(d:DegreeOfSuccess)=>SpellSaveOutcome):Outcomes=>Object.fromEntries(degrees.map(d=>[d,row(d)])) as Record<DegreeOfSuccess,SpellSaveOutcome>;
const basic={criticalSuccess:0,success:0.5,failure:1,criticalFailure:2} as const;
// Compiled data; every field read here is checked before it is kept.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Raw=Record<string,any>;
const validEffect=(e:Raw)=>positive(e.rounds)&&Object.keys(e).filter(k=>['speedsFt','attack','spells','bleedWeakness'].includes(k)).length===1&&(e.speedsFt===undefined||[-5,-10].includes(e.speedsFt))&&
 [e.attack,e.spells].every(m=>!m||['status','circumstance'].includes(m.type)&&Number.isSafeInteger(m.value)&&m.value<0&&(m.only===undefined||m.only==='ranged'))&&(e.bleedWeakness===undefined||positive(e.bleedWeakness)&&e.bleedDC===2);
/** Every duration here is counted on the shooter's turns. */
const conditionsOf=(row:Raw|undefined)=>(row?.conditions??[]).map(({rounds,...c}:Raw)=>({...c,...(rounds?{durationRounds:rounds,expiresOn:'caster',expiresAt:'start'}:{})}));
function read(d:Raw):Omit<CompiledAmmunition,'source'|'traits'|'concentrate'>|undefined{
 if(Object.keys(d).some(k=>!known.includes(k))||!Array.isArray(d.fits)||!d.fits.length||!d.fits.every((k:string)=>kinds.includes(k)))return;
 const against=d.against,out:Omit<CompiledAmmunition,'source'|'traits'|'concentrate'>={fits:d.fits};
 if(d.runes){if(!positive(d.runes.potency)||d.runes.potency>3||!positive(d.runes.striking)||d.runes.striking>3)return;out.runes=d.runes;}
 if(d.noDamage!==undefined){if(d.noDamage!==true||!d.save)return;out.noDamage=true;}
 if(d.nonlethal!==undefined){if(d.nonlethal!==true)return;out.nonlethal=true;}
 if(d.extraDice!==undefined){if(!positive(d.extraDice)||d.extraDice>4||![8,10,12].includes(d.deadly))return;out.extraDice=d.extraDice;out.deadly=d.deadly;}
 if(d.attackAgainst){if(typeof d.attackAgainst.trait!=='string'||!positive(d.attackAgainst.value))return;out.attackAgainst=d.attackAgainst;}
 if(d.effects){if(!Array.isArray(d.effects)||!d.effects.every(validEffect))return;out.effects=d.effects;}
 if(d.sparks){if(!positive(d.sparks.rounds)||d.sparks.reveals!=='hidden')return;out.sparks={rounds:d.sparks.rounds};}
 if(d.versus){if(d.versus.defense!=='reflex')return;out.versus={defense:'reflex',outcomes:{criticalSuccess:d.versus.criticalSuccess.conditions,success:d.versus.success.conditions}};}
 if(d.damageType!==undefined){if(!['bludgeoning','acid','cold'].includes(d.damageType))return;out.damageType=d.damageType;}
 if(d.damage){if(!Array.isArray(d.damage)||!d.damage.every((x:Raw)=>['ordinary','persistent'].includes(x.category)&&dice(x.formula)&&typeof x.damageType==='string'))return;out.damage=d.damage;}
 if(against!==undefined){if(against!=='void-healing'&&against!=='recorded-type'||!d.damage)return;out.against=against;}
 if((against==='recorded-type')!==(d.types!==undefined))return;
 if(d.types){if(!d.types.every((t:string)=>BANE_TYPES.some(b=>b===t)))return;out.types=d.types;}
 if(d.splash){if(!positive(d.splash.amount)||typeof d.splash.type!=='string')return;out.splash=d.splash;}
 if(d.pushFt!==undefined){if(!positive(d.pushFt)||d.pushFt%5)return;out.pushFt=d.pushFt;}
 if(d.save){
  const s=d.save;
  if(!saves.includes(s.save)||!positive(s.dc)||s.requires!==undefined&&!['vitality-damage','damage'].includes(s.requires)||s.damage&&(!dice(s.damage.formula)||typeof s.damage.type!=='string')||s.runeDC&&!positive(s.runeDC.dc)||degrees.some(k=>s[k]?.effects&&!s[k].effects.every(validEffect)||s[k]?.held&&(s[k].held.name!=='Slowed'||!positive(s[k].held.value))))return;
  const outcomes=table(k=>({damageMultiplier:s.damage?s[k]?.times??0:0,conditions:conditionsOf(s[k])}));
  if(validateExplicitSaveOutcomes(outcomes))return;
  out.save={save:s.save,dc:s.dc,vitalityOnly:s.requires==='vitality-damage',outcomes,damageOnly:s.requires==='damage',livingOnly:s.livingOnly===true,...(s.damage?{damage:s.damage}:{}),...(s.runeDC?{runeDC:s.runeDC}:{}),
   held:Object.fromEntries(degrees.flatMap(k=>s[k]?.held?[[k,s[k].held]]:[])),effects:Object.fromEntries(degrees.flatMap(k=>s[k]?.effects?[[k,s[k].effects]]:[]))};
 }
 if(d.area){
  const a=d.area,push=a.push;
  if(!['burst','emanation'].includes(a.shape)||!positive(a.feet)||a.feet%5||!saves.includes(a.save)||!positive(a.dc)||a.damage&&push||a.darkvisionPenalty!==undefined&&!positive(a.darkvisionPenalty)||a.damage&&(!dice(a.damage.formula)||typeof a.damage.type!=='string')||push&&(!positive(push.failure)||!positive(push.criticalFailure)))return;
  const outcomes=table(k=>({damageMultiplier:a.damage?basic[k]:0,conditions:conditionsOf(a[k])}));
  if(validateExplicitSaveOutcomes(outcomes)||!a.damage&&!push&&!degrees.some(k=>outcomes[k].conditions.length))return;
  out.area={shape:a.shape,feet:a.feet,excludesTarget:a.excludesTarget===true,save:a.save,dc:a.dc,outcomes,darkvisionPenalty:a.darkvisionPenalty??0,difficult:a.difficult===true,onMiss:a.onMiss===true,...(a.damage?{damage:a.damage}:{}),...(push?{push}:{})};
 }
 if(d.hold){
  const h=d.hold;
  if(![5,10,15,20].includes(h.speedPenaltyFt)||h.rounds!==undefined&&!dice(h.rounds)||!h.rounds===!h.persistent||h.persistent&&(!dice(h.persistent.formula)||typeof h.persistent.type!=='string')||h.criticalRounds!==undefined&&!positive(h.criticalRounds)||!positive(h.escapeDC)||h.critical!==undefined&&h.critical!=='Immobilized')return;
  out.hold={speedPenaltyFt:h.speedPenaltyFt,escapeDC:h.escapeDC,criticalImmobilized:h.critical==='Immobilized',...(h.rounds?{rounds:h.rounds}:{}),...(h.criticalRounds?{criticalRounds:h.criticalRounds}:{}),...(h.persistent?{persistent:h.persistent}:{})};
 }
 return Object.keys(out).length>1?out:undefined;
}
// Read on first use: the outcome validator imports this module back.
let pieces:ReadonlyMap<string,CompiledAmmunition>|undefined;
const readPieces=()=>new Map<string,CompiledAmmunition>(itemEntries.flatMap(entry=>{
 const [action]=entry.actions,[effect]=action?.effects??[];
 if(!action?.effects.some(e=>e.type===ITEM_AMMUNITION))return [];
 const traits=(action.traits.action??[]).map(t=>t.id),facts=read(effect.data),record=lookupEquipment(entry.sourceId);
 const concentrate=traits.includes('concentrate'),costs=action.costs.find(c=>c.resource==='actions')?.amount;
 if(!facts||!record||action.effects.length!==1||costs!==1||concentrate===traits.includes('manipulate'))throw Error('Unsupported compiled ammunition: '+entry.sourceId);
 return [[entry.sourceId,{source:action.source,traits:record.t.map(t=>t.toLowerCase()),concentrate,...facts}] as const];
}));
export const compiledAmmunition=(sourceId:string|undefined):CompiledAmmunition|undefined=>sourceId===undefined?undefined:(pieces??=readPieces()).get(sourceId);

/** Physical stock of published ammunition whose activation compiled in full. */
export function specialAmmunitionStock(record:EquipmentRecord|undefined,id:string,quantity:number):ConsumableItem|undefined{
 if(!record||lookupEquipment(record.id)!==record||!compiledAmmunition(record.id)||!Number.isSafeInteger(quantity)||quantity<1)return;
 return {id,name:record.n,equipmentSourceId:record.id,category:'other',quantity,usedThisSession:0,itemLevel:record.l,traits:record.t};
}
export const isSpecialAmmunition=(item:ConsumableItem|undefined):boolean=>!!item&&item.category==='other'&&!!compiledAmmunition(item.equipmentSourceId)&&!item.infused&&!item.healFormula&&!item.damageFormula;
export function ammunitionFitsBase(piece:CompiledAmmunition,baseType:string):boolean{
 // Magazines and packs hold many shots and are not a single piece.
 if(/magazine|backpack|^cutlery$/.test(baseType))return false;
 return piece.fits.includes('any')||piece.fits.includes(baseType)||piece.fits.includes('rounds')&&baseType.startsWith('rounds-');
}

const marker=(c:ConditionInstance)=>c.name==='Activated Ammunition';
/** The piece ready in a weapon. What it does is always read from its source. */
export function readyAmmunition(actor:Partial<Pick<Combatant,'conditions'|'consumables'>>,weaponId:string){
 const marks=(actor.conditions??[]).filter(c=>marker(c)&&c.weaponId===weaponId&&c.value===undefined),[mark]=marks;
 const item=actor.consumables?.find(i=>i.id===mark?.applicationId),piece=compiledAmmunition(mark?.sourceId);
 return marks.length===1&&piece&&item&&item.equipmentSourceId===mark.sourceId&&item.quantity>item.usedThisSession&&(piece.against!=='recorded-type'||item.baneType!==undefined&&item.baneType===mark.baneType&&piece.types!.includes(item.baneType))?{mark,item,piece}:undefined;
}
/** The piece is used up by the Strike that shoots it, in place of an ordinary
 * one. Its marker then names that Strike, which owns whatever the hit does. */
export function shootReadyAmmunition(actor:Combatant,weaponId:string,itemId:string,strikeId:string):Combatant{
 const ready=readyAmmunition(actor,weaponId);
 if(!ready||ready.item.id!==itemId)throw Error('Unbound special ammunition');
 return {...spendItemUse(actor,itemId),conditions:actor.conditions.map(c=>c===ready.mark?{...c,value:1,vsId:strikeId}:c)};
}
/** The piece that this very Strike shot. */
export function shotAmmunition(actor:Pick<Combatant,'conditions'>,weaponId:string,strikeId:string){
 const marks=actor.conditions.filter(c=>marker(c)&&c.weaponId===weaponId&&c.value===1&&c.vsId===strikeId),[mark]=marks,piece=compiledAmmunition(mark?.sourceId);
 return marks.length===1&&piece?{mark,piece}:undefined;
}
/** Splash of the piece in or just shot from a weapon. */
export function ammunitionSplash(actor:Pick<Combatant,'conditions'>,weaponId:string){
 return actor.conditions.filter(c=>marker(c)&&c.weaponId===weaponId).flatMap(c=>compiledAmmunition(c.sourceId)?.splash??[]).at(-1);
}
/** A magic piece makes the Strike that shoots it magical. */
export const ammunitionIsMagical=(actor:Partial<Pick<Combatant,'conditions'>>,weaponId:string):boolean=>
 (actor.conditions??[]).some(c=>marker(c)&&c.weaponId===weaponId&&c.value===undefined&&!!compiledAmmunition(c.sourceId)?.traits.includes('magical'));

/** The weapon as it is for the one Strike that shoots its ready piece. */
export function projectReadyAmmunition(actor:Combatant):Combatant{
 if(!actor.conditions?.some(c=>marker(c)&&c.value===undefined))return actor;
 return {...actor,weapons:actor.weapons.map(w=>{
  const piece=readyAmmunition(actor,w.id)?.piece;
  if(!piece)return w;
  let next:WeaponAttack=w;
  // "Instead of" the weapon's own runes: weaker runes replace stronger ones too.
  if(piece.runes)next={...next,attackBonus:next.attackBonus+piece.runes.potency-weaponPotency(w),potency:piece.runes.potency,striking:piece.runes.striking,damageDice:1+piece.runes.striking,propertyRunes:[]};
  if(piece.damageType)next={...next,damageType:piece.damageType,traits:next.traits.filter(t=>!/^(?:versatile\b|concussive$)/i.test(t.trim()))};
  if(piece.nonlethal)next={...next,traits:[...next.traits,'nonlethal']};
  if(piece.deadly&&!next.traits.some(t=>Number(/^deadly[ -]d(\d+)$/i.exec(t.trim())?.[1])>=piece.deadly!))next={...next,traits:[...next.traits.filter(t=>!/^deadly\b/i.test(t.trim())),'deadly d'+piece.deadly]};
  if(piece.save?.runeDC)next={...next,propertyRunes:next.propertyRunes?.filter(r=>r.name.trim().toLowerCase()!==piece.save!.runeDC!.rune)};
  if(piece.splash)next={...next,traits:[...next.traits,'splash']};
  return next;
 })};
}
/** A bonus to hit only some targets. */
export function ammunitionAttackModifiers(attacker:Pick<Combatant,'conditions'|'consumables'>,weaponId:string,target:Pick<Combatant,'traits'>|undefined):{source:string;type:'circumstance';value:number}[]{
 const ready=readyAmmunition(attacker,weaponId),bonus=ready?.piece.attackAgainst;
 return bonus&&target?.traits?.some(t=>t.trim().toLowerCase()===bonus.trait)?[{source:ready.item.name,type:'circumstance',value:bonus.value}]:[];
}
export const hasVoidHealing=(c:Pick<Combatant,'voidHealing'|'traits'>):boolean=>c.voidHealing===true||!!c.traits?.some(t=>t.trim().toLowerCase()==='undead');
/** Extra damage the ready piece adds to a hit on this target. */
export function ammunitionStrikeDamage(attacker:Combatant,weaponId:string,target:Combatant):readonly ActivatedStrikeDamage[]{
 const ready=readyAmmunition(attacker,weaponId);
 if(!ready?.piece.damage)return [];
 const {piece,item}=ready,types=piece.against==='recorded-type'?lookupWeaponPropertyRune('bane-'+item.baneType)?.targetTraits??[]:[];
 const applies=piece.against===undefined||(piece.against==='void-healing'?hasVoidHealing(target):!!target.traits?.some(t=>types.some(x=>x===t.trim().toLowerCase())));
 return applies?piece.damage!:[];
}
/** Bane ammunition comes in one form per creature type, recorded by its owner. */
export const ammunitionBaneTypes=(item:Pick<ConsumableItem,'equipmentSourceId'>|undefined):readonly string[]|undefined=>compiledAmmunition(item?.equipmentSourceId)?.types;
