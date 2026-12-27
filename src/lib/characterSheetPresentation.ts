import { expectedWornSaveAcquisitions, projectWornSaveState } from './rules/imports/wornItemModifiers';
import { wornSaveModifiers } from './rules/imports/wornSaveModifiers';
import { stackModifiers } from './rules/resolution/modifiers';
import { innateResourceKey, innateUses } from './rules/spellcasting/castOptions';
import heritageSheetReference from '../data/compendium/heritage-sheet-reference.json';
import { characterSourceRevision, heritageSourceFacts } from './characterSourceFacts';
import { resistanceValue } from './rules/imports/ownedDefenseTranslation';
import { getEffectiveAC, resolveCombatPerceptionCheck, resolveCombatPerceptionDC, resolveCombatSkillCheck, resolveEffectiveSave } from './rules/combat/statistics';
import type { ModifierTrace } from './rules/resolution/modifiers';
import type { CharacterSheet, Combatant, SkillKey, SpellcasterProfile, ProficiencyRank } from '../types/pf2e';

export const SHEET_ATTRIBUTES = [
  ['str', 'Strength'], ['dex', 'Dexterity'], ['con', 'Constitution'],
  ['int', 'Intelligence'], ['wis', 'Wisdom'], ['cha', 'Charisma'],
] as const;

/** Read-only presentation: no reconstruction from classes, defaults or the compendium. */
export function recordedPreparation(sc: SpellcasterProfile) {
  return {
    cantrips: sc.preparedCantrips,
    ranks: Object.entries(sc.slotsMax ?? {})
      .map(([rank, capacity]) => ({ rank: Number(rank), capacity }))
      .filter(row => Number.isInteger(row.rank) && row.rank > 0 && row.capacity > 0)
      .sort((a, b) => a.rank - b.rank)
      .map(row => ({ ...row, slots: sc.preparedSlots?.[row.rank] })),
  };
}

export function recordedSlotUsage(sc: SpellcasterProfile, rank: number) {
  return { capacity: sc.slotsMax?.[rank], used: sc.slotsUsed?.[rank] };
}

/** Read-only resource evidence: don't repair or initialize an old save during
 * inspection. Only a complete, internally consistent slot record earns an
 * available-cast count. A blank prepared slot is not a castable spell. */
export function recordedRankResource(sc:SpellcasterProfile,rank:number) {
 const {capacity,used}=recordedSlotUsage(sc,rank);
 const validCount=(n:unknown):n is number=>typeof n==='number'&&Number.isSafeInteger(n)&&n>=0;
 if(!Number.isSafeInteger(rank)||rank<1||!validCount(capacity))return {state:'unknown' as const,capacity,used};
 if(sc.castingType==='innate')return {state:'unknown' as const,capacity,used};
 if(used!==undefined&&(!validCount(used)||used>capacity))return {state:'conflict' as const,capacity,used};
 if(sc.castingType==='spontaneous')return used===undefined?{state:'unknown' as const,capacity,used}:{state:'recorded' as const,capacity,used,available:capacity-used};
 const slots=sc.preparedSlots?.[rank];
 if(!Array.isArray(slots)||slots.length!==capacity)return {state:'incomplete' as const,capacity,used};
 if(slots.some(s=>!s||typeof s.expended!=='boolean'||(s.spellName!==null&&(typeof s.spellName!=='string'||!s.spellName.trim()))||(s.font&&s.curriculum)))return {state:'conflict' as const,capacity,used};
 const expended=slots.filter(s=>s.expended).length;
 if(used!==undefined&&used!==expended)return {state:'conflict' as const,capacity,used};
 return {state:'recorded' as const,capacity,used:expended,available:slots.filter(s=>s.spellName!==null&&!s.expended).length,empty:slots.filter(s=>s.spellName===null&&!s.expended).length};
}


/** Use the actual cast-option identity, not the spell's display name. An absent
 * legacy daily ledger is not evidence of an unspent daily resource. */
export function recordedInnateResource(pc:Pick<CharacterSheet,'spellcasters'|'daily'>,casterIndex:number,spellId:string) {
 const caster=pc.spellcasters[casterIndex];
 if(caster?.castingType!=='innate')return {state:'unknown' as const};
 const matches=caster.spells.filter(sp=>sp.id===spellId&&!sp.isCantrip&&!sp.isFocus&&sp.rank>0);
 if(matches.length!==1)return {state:matches.length?'conflict' as const:'unknown' as const};
 if(matches[0].innateAtWill===true&&matches[0].innateUsesPerDay===undefined)return {state:'at-will' as const};
 const capacity=matches[0].innateUsesPerDay;
 if(capacity===undefined)return {state:'unknown' as const};
 if(!Number.isSafeInteger(capacity)||capacity<0)return {state:'conflict' as const};
 const ledger=pc.daily?.innateUsed;
 if(!ledger)return {state:'unknown' as const,capacity};
 const used=caster.sharedDailyUse?Math.min(capacity,innateUses(caster,casterIndex,spellId,pc.daily)):ledger[innateResourceKey(casterIndex,spellId)]??0;
 if(!Number.isSafeInteger(used)||used<0||used>capacity)return {state:'conflict' as const,capacity};
 return {state:'recorded' as const,capacity,used,available:capacity-used};
}

export function recordedInnateResourceText(pc:Pick<CharacterSheet,'spellcasters'|'daily'>,casterIndex:number,spellId:string):string {
 const row=recordedInnateResource(pc,casterIndex,spellId);
 if(row.state==='at-will')return 'At will';
 if(row.state==='recorded')return row.available+' / '+row.capacity+' daily uses remaining (recorded)';
 if(row.state==='conflict')return 'Conflicting innate resource record';
 return row.capacity===undefined?'Daily frequency not recorded':row.capacity+' uses/day · expenditure not recorded';
}

/** Strike entries can include unarmed attacks; never infer they are owned items. */
export function recordedInventory(pc: CharacterSheet) {
  return {
    equipment: pc.equipment ?? [],
    consumables: pc.consumables ?? [],
    shield: pc.shield,
    formulaBook: pc.formulaBook,
  };
}

/** Preserve the distinction between explicitly recorded absence and unknown data. */
export function sheetRankText(rank: ProficiencyRank | undefined): string {
  switch (rank) {
    case 0: return 'Untrained';
    case 2: return 'Trained';
    case 4: return 'Expert';
    case 6: return 'Master';
    case 8: return 'Legendary';
    default: return 'Not recorded';
  }
}

export function sheetListText<T>(items: readonly T[] | undefined, format: (item: T) => string): string {
  return items === undefined ? 'Not recorded' : items.length === 0 ? 'None' : items.map(format).join(' · ');
}

export function sheetQuantityText(value: number | undefined, unit = ''): string {
  return typeof value === 'number' && Number.isFinite(value) ? String(value) + unit : 'Not recorded';
}

/** Preserve rank facts only when both old and new totals admit the same known
 * proficiency baseline. Unexplained modifiers remain unknown, not guessed. */
export function advanceVerifiedProficiencies(pc:CharacterSheet,level:number,attributes:CharacterSheet['attributes'],totals:Pick<CharacterSheet,'perception'|'classDC'|'saves'>,armor?:NonNullable<NonNullable<CharacterSheet['sheetDetails']>['proficiencies']>['armor']):CharacterSheet['sheetDetails'] {
 if(!pc.sheetDetails)return;
 const prior=pc.sheetDetails.proficiencies;
 const derive=(rank:ProficiencyRank|undefined,oldTotal:number,newTotal:number,oldAttribute:number,newAttribute:number,base=0):ProficiencyRank|undefined=>{
  if(rank===undefined||rank===0||oldTotal!==base+pc.level+rank+oldAttribute)return;
  const next=newTotal-base-level-newAttribute;
  return [2,4,6,8].includes(next)&&next>=rank?next as ProficiencyRank:undefined;
 };
 // Recorded descriptive facts remain recorded; only derived totals, equipment
 // snapshots, and potentially stale proficiency ranks are invalidated.
 return {currency:pc.sheetDetails.currency,resistances:pc.sheetDetails.resistances,weaknesses:pc.sheetDetails.weaknesses,immunities:pc.sheetDetails.immunities,senses:pc.sheetDetails.senses,alternateSpeeds:pc.sheetDetails.alternateSpeeds,proficiencies:{
  perception:derive(prior?.perception,pc.perception,totals.perception,pc.attributes.wis,attributes.wis),
  classDC:derive(prior?.classDC,pc.classDC,totals.classDC,pc.attributes[pc.keyAbility],attributes[pc.keyAbility],10),
  saves:{
   fortitude:derive(prior?.saves?.fortitude,pc.saves.fortitude,totals.saves.fortitude,pc.attributes.con,attributes.con,pc.armorResilient??0),
   reflex:derive(prior?.saves?.reflex,pc.saves.reflex,totals.saves.reflex,pc.attributes.dex,attributes.dex,pc.armorResilient??0),
   will:derive(prior?.saves?.will,pc.saves.will,totals.saves.will,pc.attributes.wis,attributes.wis,pc.armorResilient??0),
  },armor,
 }};
}
export function advanceVerifiedCasterRank(sc:SpellcasterProfile,oldLevel:number,newLevel:number,oldAttr:number,newAttr:number,bump:number):ProficiencyRank|undefined {
 const rank=sc.proficiencyRank;
 if(rank===undefined||rank===0||sc.attackBonus!==oldAttr+oldLevel+rank||sc.spellDC!==10+sc.attackBonus)return;
 const next=rank+bump;
 if(![2,4,6,8].includes(next)||!Number.isFinite(newAttr+newLevel))return;
 return next as ProficiencyRank;
}

/** Context-free live check snapshot of an actual encounter actor. Never create
 * a synthetic combatant from a roster sheet, reveal enemies, or claim that
 * target/effect/geometry-dependent modifiers are included. */
export function liveCharacterStatistics(actor:Combatant,allCombatants:readonly Combatant[]=[actor]) {
 if(actor.side==='enemy')return [];
 const row=(selector:string,result:{total:number;trace:ModifierTrace[]},kind:'check'|'dc'='check')=>({
  selector,kind,total:result.total,modifiers:result.trace.filter(t=>t.modifier.value!==0).map(t=>({
   label:t.modifier.source,value:t.modifier.value,type:t.modifier.type,applied:t.applied,reason:t.reason,suppressedBy:t.suppressedBy,
  })),
 });
 const ac=getEffectiveAC(actor,null,[...allCombatants],new Map());
 const perceptionDC=resolveCombatPerceptionDC(actor);
 return [
  row('AC',{total:ac.ac,trace:ac.modifierTrace},'dc'),
  row('Perception DC',{total:perceptionDC.dc,trace:perceptionDC.trace},'dc'),
  row('Perception',resolveCombatPerceptionCheck(actor,{hearingBased:true})),
  ...(['fortitude','reflex','will'] as const).map(save=>row(save,resolveEffectiveSave(actor,save))),
  ...Object.keys(actor.skills).filter(skill=>typeof actor.skills[skill as SkillKey]==='number').map(skill=>row(skill,resolveCombatSkillCheck(actor,skill as SkillKey,[],'rolled-skill'))),
 ];
}

export function formatLiveCharacterStatistics(actor:Combatant,allCombatants:readonly Combatant[]=[actor]):string {
 const signed=(n:number)=>(n>=0?'+':'')+n;
 return liveCharacterStatistics(actor,allCombatants).map(row=>row.selector+': '+(row.kind==='dc'?String(row.total):signed(row.total))+(row.modifiers.length?' — '+row.modifiers.map(m=>m.label+' '+signed(m.value)+' '+m.type+(m.applied?'':' (not applied: '+m.reason+')')).join('; '):'')).join('\n');
}

/** Published, unconditional heritage grants for display only. Never treat
 * these as a complete or runtime-authorized actor defense/speed inventory. */
export function publishedHeritageSheetFacts(pc:Pick<CharacterSheet,'ancestry'|'heritage'|'level'>) {
 if(heritageSheetReference.revision!==characterSourceRevision||!Number.isSafeInteger(pc.level)||pc.level<1||pc.level>20)return undefined;
 const source=heritageSourceFacts(pc.ancestry,pc.heritage);
 if(!source)return undefined;
 const facts=heritageSheetReference.facts.find(row=>row.id===source.id);
 if(!facts)return undefined;
 const weaknesses=facts.weaknesses.flatMap(row=>{
  const value=resistanceValue(row.value,pc.level);
  return value===undefined?[]:[{type:row.type,value}];
 });
 return {sourceId:source.id,senses:facts.senses,speeds:facts.speeds,weaknesses};
}


/** Equipment-only save projection. Reuse the encounter's source authority
 * and modifier stacking, without fabricating a combatant or effect traits.
 * The stored total includes resilient; remove that exact subtotal first. */
export function equipmentSaveProjection(pc:CharacterSheet) {
 const id='comb-pc-'+pc.id;
 const wornSaveState=projectWornSaveState(pc);
 const wornSaveAcquisition=expectedWornSaveAcquisitions([pc]).get(id);
 if(!wornSaveState||!wornSaveAcquisition)return undefined;
 const owner={id,side:'pc' as const,sourceCharacterId:pc.id,wornSaveState,wornSaveAcquisition};
 return (['fortitude','reflex','will'] as const).map(save=>{
  const worn=wornSaveModifiers(owner,save);
  const stacked=stackModifiers(worn.candidates);
  return {save,stored:pc.saves[save],includedResilient:worn.included,
   total:pc.saves[save]-worn.included+stacked.total,trace:stacked.trace,issues:worn.issues};
 });
}
