import type {PreparedSlot,SpellcasterProfile} from '../../../types/pf2e';
import catalog from '../../../data/compendium/reviewed-restricted-spell-sources.json';
import {lookupCompendiumSpell} from '../../pf2eRulesCompendium';

type CurriculumRow=readonly [string,string];
type School={id:string;name:string;curriculum:Record<string,readonly CurriculumRow[]>|null};
const schools=catalog.schools as unknown as readonly School[];
export type CurriculumAcquisition={schoolId:string;revision:string;ownerId:string};
const schoolFor=(id:string)=>schools.find(s=>s.id===id&&s.curriculum!==null);
/** Exact base-rank curriculum names only. Heightened lower-rank admissions
 * need additional source review. No arbitrary GM-added curriculum here. */
export function curriculumChoices(sc:SpellcasterProfile,rank:number):readonly CurriculumRow[]{
 const school=sc.curriculum&&schoolFor(sc.curriculum.schoolId);
 if(!school||!Number.isSafeInteger(rank)||rank<0||rank>3)return [];
 return (school.curriculum?.[String(rank)]??[]).filter(([name])=>{
  const hit=lookupCompendiumSpell(name);
  return hit?.n===name&&hit.rm===1&&hit.r===rank&&hit.tr.includes('arcane')&&
   sc.spells.some(s=>s.name===name&&s.rank===rank&&s.tradition==='arcane'&&!s.isFocus&&!s.isInnate);
 });
}
export function isCurriculumChoice(sc:SpellcasterProfile,rank:number,name:string|null):boolean{
 return name===null||curriculumChoices(sc,rank).some(([n])=>n===name);
}
/** Validate shape independently of the persisted choices. This does not
 * attest acquisition; the installer must receive an authoritative port. */
export function curriculumShapeValid(sc:SpellcasterProfile):boolean{
 const c=sc.curriculum;
 if(!c)return !Object.values(sc.preparedSlots??{}).some(slots=>slots.some(s=>s.curriculum));
 return sc.castingType==='prepared'&&sc.tradition==='arcane'&&!sc.fontSlots&&
  Boolean(schoolFor(c.schoolId))&&typeof c.ownerId==='string'&&c.ownerId.length>0&&c.revision===catalog.revision&&Array.isArray(c.ranks)&&c.ranks.length>0&&
  c.ranks.every((r,i)=>r===i+1&&r<=3&&Number.isSafeInteger(sc.slotsMax[r])&&sc.slotsMax[r]>=2)&&
  (c.cantripName===null||typeof c.cantripName==='string')&&
  Boolean(sc.preparedSlots)&&c.ranks.every(r=>sc.preparedSlots?.[r]?.filter(s=>s.curriculum).length===1)&&
  !Object.entries(sc.preparedSlots??{}).some(([r,slots])=>slots.some(s=>s.curriculum&&s.font)||
   slots.filter(s=>s.curriculum).length>(c.ranks.includes(Number(r))?1:0));
}
export function curriculumSlot(sc:SpellcasterProfile,rank:number):boolean{
 return Boolean(sc.curriculum?.ranks.includes(rank));
}
/** Install extra slots on an ordinary, already materialized native profile.
 * Acquisition authority is external and independently reviewed. No default
 * spell, no auto-granted spellbook contents, no guessed higher ranks. */
export function installReviewedCurriculum(sc:SpellcasterProfile,level:number,acquisition:CurriculumAcquisition,
 ownerId:string,authorize:(choice:CurriculumAcquisition)=>boolean):SpellcasterProfile|undefined{
 if(!Number.isSafeInteger(level)||level<1||level>5||!ownerId||acquisition.ownerId!==ownerId||
  acquisition.revision!==catalog.revision||!schoolFor(acquisition.schoolId)||
  !authorize(acquisition)||sc.curriculum||sc.fontSlots||sc.castingType!=='prepared'||sc.tradition!=='arcane'||!sc.preparedSlots)return;
 const ranks=Array.from({length:Math.ceil(level/2)},(_,i)=>i+1);
 if(Object.keys(sc.slotsMax).length!==ranks.length||ranks.some(r=>{
  const expected=level>=2*r?3:2;
  return sc.slotsMax[r]!==expected||sc.preparedSlots?.[r]?.length!==expected||
    sc.preparedSlots[r].some(s=>s.font||s.curriculum)||
    sc.slotsUsed[r]!==sc.preparedSlots[r].filter(s=>s.expended).length;
 }))return;
 const slots:Record<number,PreparedSlot[]>={},max={...sc.slotsMax};
 for(const r of ranks){slots[r]=[...sc.preparedSlots[r],{spellName:null,expended:false,curriculum:true}];max[r]++;}
 return {...sc,slotsMax:max,preparedSlots:slots,curriculum:{...acquisition,ranks,cantripName:null}};
}
/** Daily choice changes cannot restore an already expended slot. */
export function prepareCurriculumSpell(sc:SpellcasterProfile,rank:number,name:string|null):SpellcasterProfile{
 if(!curriculumShapeValid(sc)||!sc.curriculum||!isCurriculumChoice(sc,rank,name))return sc;
 if(rank===0)return {...sc,curriculum:{...sc.curriculum,cantripName:name}};
 if(!curriculumSlot(sc,rank))return sc;
 const slots=sc.preparedSlots?.[rank];
 if(!slots||slots.filter(s=>s.curriculum).length!==1||slots.some(s=>s.curriculum&&s.expended))return sc;
 return {...sc,preparedSlots:{...sc.preparedSlots,[rank]:slots.map(s=>s.curriculum?{...s,spellName:name}:s)}};
}

/** Bulk prep controls must preserve spent slots and tags. A curriculum choice
 * never draws from the ordinary list and is never silently filled. */
export function editPreparedSlot(sc:SpellcasterProfile,rank:number,index:number,name:string|null):SpellcasterProfile{
 if(!curriculumShapeValid(sc))return sc;
 const slot=sc.preparedSlots?.[rank]?.[index];
 if(!slot||slot.font||slot.expended)return sc;
 if(slot.curriculum)return prepareCurriculumSpell(sc,rank,name);
 return {...sc,preparedSlots:{...sc.preparedSlots,[rank]:sc.preparedSlots![rank].map((s,i)=>i===index?{...s,spellName:name}:s)}};
}
export function clearUnspentPreparations(sc:SpellcasterProfile):SpellcasterProfile{
 if(!curriculumShapeValid(sc))return sc;
 return {...sc,preparedSlots:Object.fromEntries(Object.entries(sc.preparedSlots??{}).map(([r,slots])=>[
  r,slots.map(s=>s.font||s.expended?s:{...s,spellName:null})
 ]))};
}
export function fillUnspentOrdinaryPreparations(sc:SpellcasterProfile):SpellcasterProfile{
 if(!curriculumShapeValid(sc))return sc;
 const known=sc.spells.filter(s=>!s.isCantrip&&!s.isFocus&&s.rank>0);
 const slots=Object.fromEntries(Object.entries(sc.preparedSlots??{}).map(([r,list])=>{
  const rank=Number(r),at=known.filter(s=>s.rank===rank),lower=known.filter(s=>s.rank<rank).sort((a,b)=>b.rank-a.rank);
  const pool=at.length?at:lower;let i=0;
  return [r,list.map(s=>s.font||s.curriculum||s.expended||s.spellName||!pool.length?s:{...s,spellName:pool[i++%pool.length].name})];
 }));
 return {...sc,preparedSlots:slots};
}

/** Exact standard low-level candidate capacities; do not infer an extra
 * ordinary slot from an aggregate total or silently repair a stale pool. */
export function curriculumProgressionValid(sc:SpellcasterProfile,level:number):boolean{
 if(!sc.curriculum||!curriculumShapeValid(sc)||sc.batterySlotRank!==undefined||
  !Number.isSafeInteger(level)||level<1||level>5)return false;
 const ranks=Array.from({length:Math.ceil(level/2)},(_,i)=>i+1);
 return sc.curriculum.ranks.length===ranks.length&&
  Object.keys(sc.slotsMax).length===ranks.length&&
  Object.keys(sc.preparedSlots??{}).length===ranks.length&&
  ranks.every(r=>{
   const expected=(level>=2*r?3:2)+1,list=sc.preparedSlots?.[r];
   return sc.slotsMax[r]===expected&&list?.length===expected&&
    list.filter(s=>s.curriculum).length===1&&
    sc.slotsUsed[r]===list.filter(s=>s.expended).length;
  });
}
/** Carry the already installed candidate through one native level increment.
 * New ordinary and curriculum slots start empty; existing spend and choices
 * are copied exactly. No new acquisition approval or spellbook grant. */
export function advanceReviewedCurriculum(previous:SpellcasterProfile,updated:SpellcasterProfile,
 fromLevel:number,toLevel:number):SpellcasterProfile|undefined{
 if(toLevel!==fromLevel+1||toLevel>5||!curriculumProgressionValid(previous,fromLevel)||
  updated.castingType!=='prepared'||updated.tradition!=='arcane'||updated.name!==previous.name)return;
 const ranks=Array.from({length:Math.ceil(toLevel/2)},(_,i)=>i+1);
 const slots:Record<number,PreparedSlot[]>={},max:Record<number,number>={},used:Record<number,number>={};
 for(const r of ranks){
  const old=previous.preparedSlots?.[r]??[],ordinary=old.filter(s=>!s.curriculum).map(s=>({...s}));
  const count=toLevel>=2*r?3:2;
  while(ordinary.length<count)ordinary.push({spellName:null,expended:false});
  const restricted=old.find(s=>s.curriculum);
  slots[r]=[...ordinary,restricted?{...restricted}:{spellName:null,expended:false,curriculum:true}];
  max[r]=slots[r].length;
  used[r]=slots[r].filter(s=>s.expended).length;
 }
 const next:SpellcasterProfile={...updated,slotsMax:max,slotsUsed:used,preparedSlots:slots,
  curriculum:{...previous.curriculum!,ranks}};
 return curriculumProgressionValid(next,toLevel)?next:undefined;
}
