import {classAdvancementPools} from '../rules/spellcasting/advancementPools';
import type {CharacterSheet,PreparedSlot,SpellcasterProfile} from '../../types/pf2e';
import {preparesFromFullList,divineFontCount,slotRanks} from '../spellcasting';
import {fontChoiceShapeValid} from '../rules/integration/fontChoice';
import {usedFromPrepared} from '../rules/spellcasting/preparation';
import {mainClassPreparationAccess,legacyPreparationAccess} from '../rules/spellcasting/preparationAccess';

/** Ordinary three-slot full-list casting. Rank 10 is a separate single-slot
 * class grant, not another ordinary rank with two or three daily slots. */
export function ordinaryFullListCapacity(level:number):Record<number,number>{
 const capacity:Record<number,number>={};
 if(!Number.isSafeInteger(level)||level<1||level>20)return capacity;
 for(let rank=1;rank<=Math.ceil(level/2);rank++)
   capacity[rank]=rank===10?1:level===rank*2-1?2:3;
 return capacity;
}

/** Native single-pool Cleric/Druid advancement, with explicit expenditure and
 * preparation provenance. At level 19 the published Cleric table marks rank 10 with both
 * Font and Miraculous Spell footnotes: one ordinary slot plus restricted Font. */
export function fullListAdvancementPool(pc:CharacterSheet,toLevel:number):SpellcasterProfile|undefined{
 if(pc.source!=='builder'||toLevel!==pc.level+1||!Number.isSafeInteger(toLevel)||toLevel<2||toLevel>20||
   !['Cleric','Druid'].includes(pc.className)||classAdvancementPools(pc).length!==1)return;
 const sc=classAdvancementPools(pc)[0];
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
 const ordinary=ordinaryFullListCapacity(pc.level),ranks=Object.keys(ordinary),top=Math.ceil(pc.level/2);
 if(slotRanks(sc).join(',')!==ranks.join(',')||
   Object.keys(sc.preparedSlots).some(k=>!ranks.includes(k))||
   Object.entries(sc.slotsUsed).some(([k,n])=>!ranks.includes(k)&&n!==0))return;
 for(const rank of ranks.map(Number)){
   const font=rank===top?sc.fontSlots??0:0,expected=ordinary[rank]+font,slots=sc.preparedSlots[rank];
   if(sc.slotsMax[rank]!==expected||slots?.length!==expected||slots.some(x=>x.curriculum)||
      slots.filter(x=>x.font).length!==font||
      slots.filter(x=>x.font).some(x=>x.spellName!==(sc.fontSpell==='heal'?'Heal':'Harm'))||
      slots.filter(x=>x.expended).length!==(sc.slotsUsed[rank]??0))return;
 }
 return sc;
}

/** Preserve ordinary prepared choices and expenditure; new slots start empty.
 * Restricted Font slots move and grow without refunding any spent uses. */
export function settleFullListPreparedAdvance(previous:SpellcasterProfile,projected:SpellcasterProfile,toLevel:number):SpellcasterProfile|undefined{
 const top=Math.ceil(toLevel/2),ordinaryMax=ordinaryFullListCapacity(toLevel);
 const previousFont=previous.fontSlots??0,font=previousFont?divineFontCount(toLevel):0;
 if(!Object.keys(ordinaryMax).length||!previous.preparedSlots||
   projected.name!==previous.name||projected.tradition!==previous.tradition||
   slotRanks(projected).join(',')!==Object.keys(ordinaryMax).join(',')||
   (projected.fontSlots??0)!==font||previous.fontSpell!==projected.fontSpell)return;
 const old=previous.preparedSlots;
 const oldTop=Math.ceil((toLevel-1)/2);
 const oldFont=(old[oldTop]??[]).filter(s=>s.font);
 const newFont=(projected.preparedSlots?.[top]??[]).filter(s=>s.font);
 if(oldFont.length!==previousFont||newFont.length!==font||
   newFont.some(s=>s.spellName!==(previous.fontSpell==='heal'?'Heal':'Harm'))||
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
