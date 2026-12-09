import type {CharacterSheet,PreparedSlot,SpellcasterProfile} from '../../types/pf2e';
import {preparesFromFullList,divineFontCount,slotRanks} from '../spellcasting';
import {fontChoiceShapeValid} from '../rules/integration/fontChoice';
import {usedFromPrepared} from '../rules/spellcasting/preparation';
import {mainClassPreparationAccess,legacyPreparationAccess} from '../rules/spellcasting/preparationAccess';

/** First explicit spell advancement slice: native Cleric and Druid, levels
 * 1→2 and 2→3, with a single verified ordinary full-list prepared class pool.
 * Full-list casters need no permanent repertoire selection. Daily preparation
 * remains separate; do not fill new slots or renew spent daily resources. */
export function fullListAdvancementPool(pc:CharacterSheet,toLevel:number):SpellcasterProfile|undefined{
 if(pc.source!=='builder'||toLevel!==pc.level+1||toLevel<2||toLevel>3||
   !['Cleric','Druid'].includes(pc.className)||pc.spellcasters.length!==1)return;
 const sc=pc.spellcasters[0];
 if(sc.castingType!=='prepared'||sc.ability!=='wis'||sc.curriculum||sc.batterySlotRank||
   sc.archetypeDedicationSourceId||sc.castingSource&&sc.castingSource!=='class'||
   mainClassPreparationAccess(pc.className,sc.tradition)!=='tradition'||
   !preparesFromFullList(sc,pc.className)||!sc.castingSource&&legacyPreparationAccess(sc,pc.className)!=='tradition'||
   !sc.preparedSlots||!Array.isArray(sc.preparedCantrips))return;
 if(pc.className==='Cleric'){
   if(!['Warpriest','Cloistered Cleric'].includes(pc.subclass??'')||
     sc.fontSlots!==divineFontCount(pc.level)||!sc.fontSpell||!fontChoiceShapeValid(sc)||
     sc.fontAcquisition&&sc.fontAcquisition.ownerId!==pc.id)return;
 }else if(sc.fontSlots||sc.fontSpell||sc.fontAcquisition)return;
 const slots=sc.preparedSlots[1],font=sc.fontSlots??0;
 const expected=(pc.level===1?2:3)+font;
 if(slotRanks(sc).join(',')!=='1'||sc.slotsMax[1]!==expected||slots?.length!==expected||
   Object.keys(sc.preparedSlots).some(k=>k!=='1')||slots.some(x=>x.curriculum)||
   slots.filter(x=>x.font).length!==font||slots.filter(x=>x.font).some(x=>x.spellName!==(sc.fontSpell==='heal'?'Heal':'Harm'))||
   slots.filter(x=>x.expended).length!==(sc.slotsUsed[1]??0))return;
 return sc;
}

/** Preserve old ordinary prepared choices and expenditure, leave new ordinary
 * slots empty, and require the existing Font adapter to carry restricted uses. */
export function settleFullListPreparedAdvance(previous:SpellcasterProfile,projected:SpellcasterProfile,toLevel:number):SpellcasterProfile|undefined{
 const top=toLevel===2?1:2,ordinaryMax=toLevel===2?{1:3}:{1:3,2:2};
 const font=previous.fontSlots??0;
 if(projected.name!==previous.name||projected.tradition!==previous.tradition||
   slotRanks(projected).join(',')!==Object.keys(ordinaryMax).join(',')||
   (projected.fontSlots??0)!==font||previous.fontSpell!==projected.fontSpell)return;
 const old=previous.preparedSlots!;
 const oldFont=old[1].filter(s=>s.font);
 const newFont=(projected.preparedSlots?.[top]??[]).filter(s=>s.font);
 if(newFont.length!==font||newFont.some(s=>s.spellName!==(previous.fontSpell==='heal'?'Heal':'Harm'))||
   newFont.filter(s=>s.expended).length!==oldFont.filter(s=>s.expended).length)return;
 const preparedSlots:Record<number,PreparedSlot[]>={};
 for(const [key,cap] of Object.entries(ordinaryMax)){
   const rank=Number(key),extra=rank===top?font:0;
   if(projected.slotsMax[rank]!==cap+extra)return;
   const prior=(old[rank]??[]).filter(s=>!s.font);
   if(prior.length>cap)return;
   preparedSlots[rank]=[...prior.map(s=>({...s})),
     ...Array.from({length:cap-prior.length},():PreparedSlot=>({spellName:null,expended:false})),
     ...(extra?newFont.map(s=>({...s})):[])];
 }
 return {...projected,preparedSlots,preparedCantrips:[...previous.preparedCantrips!],slotsUsed:usedFromPrepared(preparedSlots)};
}
