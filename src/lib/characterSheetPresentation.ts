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
