import type {CharacterSheet,ProficiencyRank,SpellcasterProfile,PreparedSlot} from '../../types/pf2e';
import {animistApparitions,validApparitions,apparitionSpellPool,primaryVessel,animistFocusCapacity,apparitionCount} from '../animistApparitions';
import {reducedPreparedCapacity} from '../reducedPreparedCasting';
import {refreshCantrip,usedFromPrepared} from '../rules/spellcasting/preparation';
import {sourceClassRankFloor} from '../sourceClassProgression';

export function newApparitionOptions(pc:CharacterSheet,toLevel:number){
 return pc.className==='Animist'&&apparitionCount(toLevel)>apparitionCount(pc.level)?animistApparitions.filter(a=>!pc.animistApparitions?.includes(a.id)):[];
}
export function animistAdvanceIds(pc:CharacterSheet,toLevel:number,choice?:string){
 if(pc.className!=='Animist'||pc.source!=='builder'||toLevel!==pc.level+1||toLevel>8||!validApparitions(pc.level,pc.animistApparitions))return;
 const needs=apparitionCount(toLevel)>apparitionCount(pc.level);
 if(needs?!newApparitionOptions(pc,toLevel).some(a=>a.id===choice):choice!==undefined)return;
 const ids=[...pc.animistApparitions!,...(choice?[choice]:[])];
 return validApparitions(toLevel,ids)?ids:undefined;
}
/** Preserve old prepared spells and spent slots; only new capacity is empty.
 * The apparition repertoire is reconstructed from exact attuned source IDs. */
export function advanceAnimistPools(pc:CharacterSheet,toLevel:number,ids:readonly string[],wis:number){
 const oldPrepared=pc.spellcasters.find(s=>s.name==='Animist (Divine)'&&s.castingSource==='class'&&s.castingType==='prepared');
 const oldApparition=pc.spellcasters.find(s=>s.name==='Apparition (Divine)'&&s.castingSource==='class'&&s.castingType==='spontaneous');
 if(!oldPrepared?.preparedSlots||!oldApparition||pc.spellcasters.length!==2)return;
 const rank=sourceClassRankFloor('Animist',toLevel)?.spellcasting as ProficiencyRank|undefined;
 if(!rank)return;
 const stats={proficiencyRank:rank,attackBonus:wis+toLevel+rank,spellDC:10+wis+toLevel+rank};
 const slotsMax=reducedPreparedCapacity(toLevel),preparedSlots:Record<number,PreparedSlot[]>={};
 for(const [r,n] of Object.entries(slotsMax)){
  const key=Number(r),old=oldPrepared.preparedSlots[key]??[];
  if(old.length!==(oldPrepared.slotsMax[key]??0)||old.length>n||old.some(s=>s.font||s.curriculum)||old.filter(s=>s.expended).length!==(oldPrepared.slotsUsed[key]??0))return;
  preparedSlots[key]=[...old.map(s=>({...s})),...Array.from({length:n-old.length},()=>({spellName:null,expended:false}))];
 }
 const prepared:SpellcasterProfile={...oldPrepared,...stats,slotsMax,preparedSlots,slotsUsed:usedFromPrepared(preparedSlots),spells:oldPrepared.spells.map(s=>s.isCantrip?refreshCantrip(s,toLevel):s)};
 const apparition=apparitionSpellPool(ids,toLevel,wis,rank,pc.feats),vessel=primaryVessel(ids,toLevel);
 if(!apparition||!vessel)return;
 for(const [r,used] of Object.entries(oldApparition.slotsUsed)){const key=Number(r);if(!Number.isInteger(used)||used<0||used>(oldApparition.slotsMax[key]??0)||used>(apparition.slotsMax[key]??0))return;apparition.slotsUsed[key]=used;}
 const oldCapacity=animistFocusCapacity(pc.feats,pc.animistApparitions??[],pc.level,pc.focusSpells.length);
 const newCapacity=animistFocusCapacity(pc.feats,ids,toLevel,pc.focusSpells.length);
 const max=Math.min(3,Math.max(newCapacity,pc.focusPointsMax+newCapacity-oldCapacity));
 return {spellcasters:[prepared,apparition],animistApparitions:[...ids],focusSpells:[vessel,...pc.focusSpells.filter(s=>s.publishedSpellSourceId!==vessel.publishedSpellSourceId)],focusPointsMax:max,focusPointsCurrent:Math.min(max,pc.focusPointsCurrent)};
}
