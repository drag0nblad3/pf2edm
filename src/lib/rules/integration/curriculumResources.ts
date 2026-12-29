import {dragonArcanaPreparation} from '../spellcasting/dragonArcana';
import type {ImportedFeat} from '../../../types/pf2e';
import type {PreparedSlot,SpellcasterProfile} from '../../../types/pf2e';
import catalog from '../../../data/compendium/reviewed-restricted-spell-sources.json';
import {preparedSlotRank} from '../spellcasting/dailySlotUses';
import {lookupCompendiumSpell} from '../../pf2eRulesCompendium';
import {approvedClericPreparation} from './clericDomains';
import {fontSlotSpellAllowed} from './fontChoice';

type CurriculumRow=readonly [string,string];
type School={id:string;name:string;curriculum:Record<string,readonly CurriculumRow[]>|null};
const schools=catalog.schools as unknown as readonly School[];
export const REVIEWED_CURRICULUM_ADVANCEMENT_MAX_LEVEL=20;
const maxRank=9;
const ranksAt=(level:number)=>Array.from({length:Math.ceil(level/2)},(_,i)=>i+1);
const ordinarySlots=(level:number,rank:number,rank10Capacity?:number)=>rank===10?(level===20&&rank10Capacity===2?2:1):level>=2*rank?3:2;
export type CurriculumAcquisition={schoolId:string;revision:string;ownerId:string};
const schoolFor=(id:string)=>schools.find(s=>s.id===id&&s.curriculum!==null);
/** Exact base-rank curriculum names only. Heightened lower-rank admissions
 * need additional source review. No arbitrary GM-added curriculum here. */
export function curriculumChoices(sc:SpellcasterProfile,rank:number):readonly CurriculumRow[]{
 const school=sc.curriculum&&schoolFor(sc.curriculum.schoolId);
 if(!school||!Number.isSafeInteger(rank)||rank<0||rank>maxRank)return [];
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
  c.ranks.every((r,i)=>r===i+1&&r<=maxRank&&Number.isSafeInteger(sc.slotsMax[r])&&sc.slotsMax[r]>=2)&&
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
 if(!Number.isSafeInteger(level)||level<1||level>REVIEWED_CURRICULUM_ADVANCEMENT_MAX_LEVEL||!ownerId||acquisition.ownerId!==ownerId||
  acquisition.revision!==catalog.revision||!schoolFor(acquisition.schoolId)||
  !authorize(acquisition)||sc.curriculum||sc.fontSlots||sc.castingType!=='prepared'||sc.tradition!=='arcane'||!sc.preparedSlots)return;
 const ranks=ranksAt(level);
 if(Object.keys(sc.slotsMax).length!==ranks.length||ranks.some(r=>{
  const expected=ordinarySlots(level,r,sc.slotsMax[10]);
  return sc.slotsMax[r]!==expected||sc.preparedSlots?.[r]?.length!==expected||
    sc.preparedSlots[r].some(s=>s.font||s.curriculum)||
    sc.slotsUsed[r]!==sc.preparedSlots[r].filter(s=>s.expended).length;
 }))return;
 const slots:Record<number,PreparedSlot[]>={},max={...sc.slotsMax};
 for(const r of ranks){slots[r]=[...sc.preparedSlots[r]];if(r<=maxRank){slots[r].push({spellName:null,expended:false,curriculum:true});max[r]++;}}
 return {...sc,slotsMax:max,preparedSlots:slots,curriculum:{...acquisition,ranks:ranks.filter(r=>r<=maxRank),cantripName:null}};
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
export function editPreparedSlot(sc:SpellcasterProfile,rank:number,index:number,name:string|null,owner?:{level:number;className?:string;feats?:readonly ImportedFeat[]}):SpellcasterProfile{
 if(!curriculumShapeValid(sc))return sc;
 const slot=sc.preparedSlots?.[rank]?.[index];
 if(!slot||slot.expended)return sc;
 if(slot.font){
  if(!fontSlotSpellAllowed(sc,name,owner))return sc;
  const other=name!==(sc.fontSpell==='harm'?'Harm':'Heal');
  return {...sc,preparedSlots:{...sc.preparedSlots,[rank]:sc.preparedSlots![rank].map((s,i)=>i!==index?s:other?{...s,spellName:name,versatileFont:true}:{spellName:name,expended:s.expended,font:true})}};
 }
 if(slot.curriculum)return prepareCurriculumSpell(sc,rank,name);
 if(sc.fontAcquisition&&name!==null&&!approvedClericPreparation(sc,name,rank)&&!(owner&&dragonArcanaPreparation(owner,sc,name,rank)))return sc;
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
  let i=0;
  return [r,list.map(s=>{
   if(s.font||s.curriculum||s.expended||s.spellName)return s;
   const rank=preparedSlotRank(s,Number(r)),at=known.filter(k=>k.rank===rank),lower=known.filter(k=>k.rank<rank).sort((a,b)=>b.rank-a.rank);
   const pool=at.length?at:lower;
   return pool.length?{...s,spellName:pool[i++%pool.length].name}:s;
  })];
 }));
 return {...sc,preparedSlots:slots};
}

/** Exact standard low-level candidate capacities; do not infer an extra
 * ordinary slot from an aggregate total or silently repair a stale pool. */
export function curriculumProgressionValid(sc:SpellcasterProfile,level:number):boolean{
 if(!sc.curriculum||!curriculumShapeValid(sc)||sc.batterySlotRank!==undefined||
  !Number.isSafeInteger(level)||level<1||level>REVIEWED_CURRICULUM_ADVANCEMENT_MAX_LEVEL)return false;
 const ranks=ranksAt(level);
 return sc.curriculum.ranks.length===Math.min(maxRank,ranks.length)&&
  Object.keys(sc.slotsMax).length===ranks.length&&
  Object.keys(sc.preparedSlots??{}).length===ranks.length&&
  ranks.every(r=>{
   const expected=ordinarySlots(level,r,sc.slotsMax[10])+Number(r<=maxRank),list=sc.preparedSlots?.[r];
   return sc.slotsMax[r]===expected&&list?.length===expected&&
    list.filter(s=>s.curriculum).length===Number(r<=maxRank)&&
    sc.slotsUsed[r]===list.filter(s=>s.expended).length;
  });
}
/** Carry the already installed candidate through one native level increment.
 * New ordinary and curriculum slots start empty; existing spend and choices
 * are copied exactly. No new acquisition approval or spellbook grant. */
export function advanceReviewedCurriculum(previous:SpellcasterProfile,updated:SpellcasterProfile,
 fromLevel:number,toLevel:number):SpellcasterProfile|undefined{
 if(toLevel!==fromLevel+1||toLevel>REVIEWED_CURRICULUM_ADVANCEMENT_MAX_LEVEL||!curriculumProgressionValid(previous,fromLevel)||
  updated.castingType!=='prepared'||updated.tradition!=='arcane'||updated.name!==previous.name)return;
 const ranks=ranksAt(toLevel);
 const slots:Record<number,PreparedSlot[]>={},max:Record<number,number>={},used:Record<number,number>={};
 for(const r of ranks){
  const old=previous.preparedSlots?.[r]??[],ordinary=old.filter(s=>!s.curriculum).map(s=>({...s}));
  const count=ordinarySlots(toLevel,r);
  while(ordinary.length<count)ordinary.push({spellName:null,expended:false});
  const restricted=old.find(s=>s.curriculum);
  slots[r]=r<=maxRank?[...ordinary,restricted?{...restricted}:{spellName:null,expended:false,curriculum:true}]:ordinary;
  max[r]=slots[r].length;
  used[r]=slots[r].filter(s=>s.expended).length;
 }
 const next:SpellcasterProfile={...updated,slotsMax:max,slotsUsed:used,preparedSlots:slots,
  curriculum:{...previous.curriculum!,ranks:ranks.filter(r=>r<=maxRank)}};
 return curriculumProgressionValid(next,toLevel)?next:undefined;
}

/** Reconcile an existing candidate against an ordinary-only blueprint
 * destination. Reject transitions that would erase any spent slot. */
export function resliceReviewedCurriculum(previous:SpellcasterProfile,incoming:SpellcasterProfile,
 fromLevel:number,toLevel:number,ownerId:string):SpellcasterProfile|undefined{
 if(!curriculumProgressionValid(previous,fromLevel)||previous.curriculum!.ownerId!==ownerId||
  !Number.isSafeInteger(toLevel)||toLevel<1||toLevel>REVIEWED_CURRICULUM_ADVANCEMENT_MAX_LEVEL||incoming.name!==previous.name||
  incoming.castingType!=='prepared'||incoming.tradition!=='arcane'||incoming.curriculum||
  incoming.fontSlots!==undefined||incoming.fontAcquisition||incoming.batterySlotRank!==undefined)return;
 const ranks=ranksAt(toLevel);
 if(Object.keys(incoming.slotsMax).length!==ranks.length||ranks.some(r=>incoming.slotsMax[r]!==ordinarySlots(toLevel,r,incoming.slotsMax[10]))||
  Object.values(incoming.preparedSlots??{}).some(list=>list.some(s=>s.font||s.curriculum||s.expended))||
  Object.values(incoming.slotsUsed).some(n=>n!==0))return;
 if(Object.entries(previous.preparedSlots??{}).some(([r,list])=>!ranks.includes(Number(r))&&list.some(s=>s.expended)))return;
 const slots:Record<number,PreparedSlot[]>={},max:Record<number,number>={},used:Record<number,number>={};
 const knows=(name:string|null,rank:number)=>name===null||incoming.spells.some(s=>s.name===name&&s.rank<=rank&&!s.isFocus&&!s.isInnate);
 const next:SpellcasterProfile={...incoming,curriculum:{...previous.curriculum!,ranks:ranks.filter(r=>r<=maxRank)},preparedSlots:slots,slotsMax:max,slotsUsed:used,
  preparedCantrips:previous.preparedCantrips?.filter(n=>knows(n,0))};
 if(!isCurriculumChoice(next,0,next.curriculum!.cantripName))next.curriculum={...next.curriculum!,cantripName:null};
 for(const r of ranks){
  const old=previous.preparedSlots?.[r]??[],ordinary=old.filter(s=>!s.curriculum),count=incoming.slotsMax[r];
  if(ordinary.filter(s=>s.expended).length>count)return;
  const retained=ordinary.length>count?[...ordinary.filter(s=>s.expended),...ordinary.filter(s=>!s.expended)].slice(0,count):ordinary;
  const list:PreparedSlot[]=retained.map(s=>({...s,spellName:knows(s.spellName,preparedSlotRank(s,r))?s.spellName:null}));
  while(list.length<count)list.push({spellName:null,expended:false});
  const restricted=old.find(s=>s.curriculum);
  if(r<=maxRank)list.push({curriculum:true,expended:restricted?.expended??false,
   spellName:restricted&&isCurriculumChoice(next,r,restricted.spellName)?restricted.spellName:null});
  slots[r]=list;max[r]=list.length;used[r]=list.filter(s=>s.expended).length;
 }
 return curriculumProgressionValid(next,toLevel)?next:undefined;
}
