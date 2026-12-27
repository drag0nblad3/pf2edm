import type {Combatant,SpellcasterProfile} from '../../../types/pf2e';
import {curriculumProgressionValid,isCurriculumChoice} from './curriculumResources';
import {fontChoiceShapeValid} from './fontChoice';
import {equalJson} from '../core/predicates';

/** Expected profiles must come from independently authorized encounter inputs,
 * never from a restored snapshot. This port does not mint acquisition approval. */
export type RestrictedSpellAuthority=ReadonlyMap<string,ReadonlyMap<number,Readonly<SpellcasterProfile>>>;
export const hasRestrictedSpellCandidate=(sc:SpellcasterProfile|undefined)=>Boolean(sc&&(sc.curriculum!==undefined||sc.fontAcquisition!==undefined||
 Object.values(sc.preparedSlots??{}).some(list=>list.some(s=>s.curriculum))));
const same=(a:unknown,b:unknown)=>a===undefined||b===undefined?a===b:equalJson(JSON.parse(JSON.stringify(a)),JSON.parse(JSON.stringify(b)));
/** All immutable casting data must be supplied by the campaign roster, not a
 * resumed session or checkpoint. Daily choices and expenditure are separate. */
export function sameRestrictedSpellBaseline(a:SpellcasterProfile,b:SpellcasterProfile):boolean{
 const baseline=(s:SpellcasterProfile)=>{
  const {slotsUsed:_used,preparedSlots:_slots,preparedCantrips:_cantrips,curriculum,...rest}=s;
  return {...rest,curriculum:curriculum&&{...curriculum,cantripName:null}};
 };
 return same(baseline(a),baseline(b));
}
function validFont(sc:SpellcasterProfile,level:number):boolean{
 if(!sc.fontAcquisition||!fontChoiceShapeValid(sc)||sc.curriculum||sc.batterySlotRank!==undefined||
  !Number.isSafeInteger(level)||level<1||level>5||sc.fontSlots!==(level===5?5:4))return false;
 const top=Math.ceil(level/2),count=sc.fontSlots!;
 return Object.keys(sc.slotsMax).length===top&&Object.keys(sc.preparedSlots??{}).length===top&&
  Array.from({length:top},(_,i)=>i+1).every(r=>{
   const list=sc.preparedSlots?.[r],max=(level>=2*r?3:2)+(r===top?count:0);
   return sc.slotsMax[r]===max&&list?.length===max&&sc.slotsUsed[r]===list.filter(s=>s.expended).length&&
    list.filter(s=>s.font).length===(r===top?count:0)&&list.every(s=>!s.curriculum&&(!s.font||s.spellName===(sc.fontSpell==='heal'?'Heal':'Harm')));
  });
}
export function validateRestrictedSpellProfile(sc:SpellcasterProfile,level:number,owner:string):boolean{
 if(sc.curriculum)return !sc.fontAcquisition&&sc.curriculum.ownerId===owner&&curriculumProgressionValid(sc,level)&&
  isCurriculumChoice(sc,0,sc.curriculum.cantripName)&&Object.entries(sc.preparedSlots??{}).every(([r,list])=>
   list.every(s=>!s.font&&(!s.curriculum||isCurriculumChoice(sc,Number(r),s.spellName))));
 return sc.fontAcquisition?.ownerId===owner&&validFont(sc,level);
}
/** Validate invariant initial preparations, allowing expenditure but not
 * recovery of initially spent slots. Not a transaction receipt audit. */
export function restrictedSpellCheckpointIssue(actor:Combatant,authority?:RestrictedSpellAuthority):string|undefined{
 const expected=authority?.get(actor.id),profiles=actor.spellcasters??[];
 const indices=new Set([...profiles.map((_,i)=>i),...(expected?.keys()??[])]);
 for(const i of indices){
  const actual=profiles[i],initial=expected?.get(i);
  if(!hasRestrictedSpellCandidate(actual)&&!initial)continue;
  const fail='Restricted spell acquisition or prepared state differs from authoritative encounter input';
  if(!actual||!initial||!hasRestrictedSpellCandidate(initial)||actor.side!=='pc'||!actor.sourceCharacterId||
    actor.id!=='comb-pc-'+actor.sourceCharacterId||!validateRestrictedSpellProfile(actual,actor.level,actor.sourceCharacterId)||
    !validateRestrictedSpellProfile(initial,actor.level,actor.sourceCharacterId)||!sameRestrictedSpellBaseline(actual,initial)||!same(actual.preparedCantrips,initial.preparedCantrips)||
    !same(actual.curriculum,initial.curriculum)||!same(actual.fontAcquisition,initial.fontAcquisition)||
    actual.fontSpell!==initial.fontSpell||actual.fontSlots!==initial.fontSlots||
    !same(actual.slotsMax,initial.slotsMax))return fail;
  for(const [r,list] of Object.entries(initial.preparedSlots??{})){
   const now=actual.preparedSlots?.[Number(r)];
   if(!now||now.length!==list.length||list.some((s,j)=>{const n=now[j];return !n||
    typeof n.expended!=='boolean'||s.expended&&!n.expended||s.spellName!==n.spellName||s.dayUse!==n.dayUse||s.blendedRank!==n.blendedRank||
    Boolean(s.font)!==Boolean(n.font)||Boolean(s.curriculum)!==Boolean(n.curriculum);}))return fail;
  }
 }
}
