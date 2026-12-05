import {deathThreshold as vitalityDeathThreshold,settleZeroHpDamage,resolveRecovery,effectiveMaxHp,type Vitality} from '../effects/vitality';
import {ownsHeritageDiehard} from './ancestryAuthority';
import type {CharacterSheet,Combatant,DegreeOfSuccess,DiehardAcquisition} from '../../../types/pf2e';
import {addOrUpdateCondition,getConditionValue,hasCondition,removeCondition} from '../../combatEngine';

import {generalFeatSlots} from '../../generalFeatSlots';
import {lookupCompendiumFeat} from '../../pf2eRulesCompendium';

/** Native builder selection, not an independently reviewed compiler source.
 * Require the exact printing and an exclusive legal general slot. */
export function nativeDiehardAcquisition(sheet:CharacterSheet):DiehardAcquisition|undefined{
 if(sheet.source!=='builder'||!sheet.id||!Number.isSafeInteger(sheet.level)||sheet.level<1||sheet.level>20)return;
 const source=lookupCompendiumFeat('Diehard');
 if(!source?.rm||source.n!=='Diehard'||source.l!==1||source.c!=='general'||source.a!=='p'||source.pre||source.ra)return;
 const matches=sheet.feats.filter(f=>f.name.trim().toLowerCase()==='diehard');
 if(matches.length!==1)return;
 const feat=matches[0];
 const slot=generalFeatSlots({level:sheet.level,ancestryName:sheet.ancestry,heritageName:sheet.heritage??'',selectedFeats:[]}).find(s=>s.label===feat.slot);
 if(!slot||feat.level!==slot.level||feat.category!=='General'||feat.sourceBook!==source.src||feat.actions!=='passive'||!feat.id||feat.isFreeArchetype||feat.dailyChoice||
    sheet.feats.filter(f=>f.slot===slot.label).length!==1)return;
 return {characterId:sheet.id,featId:feat.id,slotLabel:slot.label};
}
export function expectedDiehardAcquisitions(party:readonly CharacterSheet[]):ReadonlyMap<string,DiehardAcquisition>{
 return new Map(party.flatMap(sheet=>{
  const acquisition=nativeDiehardAcquisition(sheet);
  return acquisition?[[`comb-pc-${sheet.id}`,acquisition] as const]:[];
 }));
}
export function diehardCheckpointIssue(actor:Combatant,authority?:ReadonlyMap<string,DiehardAcquisition>):string|undefined{
 const expected=authority?.get(actor.id),actual=actor.diehardAcquisition;
 if(!expected&&!actual)return;
 if(!expected||!actual||actor.side!=='pc'||actor.masterCombatantId||
    actor.id!==`comb-pc-${expected.characterId}`||actor.sourceCharacterId!==expected.characterId||
    actual.characterId!==expected.characterId||actual.featId!==expected.featId||actual.slotLabel!==expected.slotLabel||
    Object.keys(actual).length!==3||dyingMaximum(actor)!==5)return 'Diehard acquisition differs from authoritative encounter input';
}
/** One native death threshold for damage and recovery. Diehard requires a
 * validated heritage grant or general-feat acquisition, never a feat name alone. */
export function dyingMaximum(actor:Pick<Combatant,'id'>&Partial<Pick<Combatant,'side'|'sourceCharacterId'|'masterCombatantId'|'diehardAcquisition'|'feats'|'playerAncestry'|'playerHeritage'|'heritageDiehard'>>):number {
 // Heritage grants are projected at encounter creation and validated on restoration.
 if(ownsHeritageDiehard(actor))return 5;
 const proof=actor.diehardAcquisition;
 return proof&&actor.side==='pc'&&!actor.masterCombatantId&&actor.sourceCharacterId===proof.characterId&&
  actor.id===`comb-pc-${proof.characterId}`&&actor.feats?.filter(f=>f.id===proof.featId&&f.name==='Diehard'&&f.slot===proof.slotLabel&&f.category==='General').length===1?5:4;
}
export function deathThreshold(actor:Combatant):number {
 return vitalityDeathThreshold({doomed:getConditionValue(actor,'Doomed')},dyingMaximum(actor));
}
export function dyingAfterDamage(actor:Combatant,critical:boolean):{value:number;dead:boolean;wasDying:boolean} {
 const wasDying=hasCondition(actor,'Dying');
 const settled=settleZeroHpDamage({...combatVitality(actor),hp:0},critical,true,dyingMaximum(actor));
 return {value:Math.min(deathThreshold(actor),settled.dying),dead:settled.dead,wasDying};
}
/** Replace rather than max-stack Dying: a successful recovery must actually
 * decrease the condition. Wounded increases only when Dying is removed. */
export function settleDyingRecovery(actor:Combatant,degree:DegreeOfSuccess):{actor:Combatant;value:number} {
 const old=getConditionValue(actor,'Dying');
 if(!hasCondition(actor,'Dying')||actor.defeated)return {actor,value:old};
 const limit=deathThreshold(actor);
 const recovered=resolveRecovery(combatVitality(actor),degree,dyingMaximum(actor));
 const value=Math.min(limit,recovered.dying);
 const without=removeCondition(actor.conditions,'Dying');
 const conditions=value===0
  ?addOrUpdateCondition(without,{name:'Wounded',value:recovered.wounded})
  :addOrUpdateCondition(without,{name:'Dying',value});
 return {actor:{...actor,conditions,defeated:recovered.dead},value};
}

/** Live combat stores base max HP; the universal vitality record uses effective max HP. */
export function combatVitality(actor:Combatant):Vitality{
 const drained=getConditionValue(actor,'Drained');
 return {hp:actor.currentHp,maxHp:effectiveMaxHp(actor.maxHp,drained,actor.level??1),temporaryHp:actor.tempHp,dying:getConditionValue(actor,'Dying'),wounded:getConditionValue(actor,'Wounded'),doomed:getConditionValue(actor,'Doomed'),drained,dead:actor.defeated};
}
