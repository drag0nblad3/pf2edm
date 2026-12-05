import type {CharacterSheet,SpellcasterProfile} from '../../../types/pf2e';
import {ensurePreparedSlots} from '../../spellcasting';
import {curriculumShapeValid,curriculumProgressionValid,isCurriculumChoice,editPreparedSlot} from '../integration/curriculumResources';

export interface WizardSubstitutionSlot {casterIndex:number;rank:number;slotIndex:number;oldName:string;choices:string[]}
export interface WizardSubstitutionSelection {casterIndex:number;rank:number;slotIndex:number;oldName:string;newName:string}
type Wizard=Pick<CharacterSheet,'id'|'className'|'wizardThesis'|'level'|'spellcasters'>;

/** Spell Substitution (class-features:QzWXMCSGNfvvpYgF).
 * A 10-minute exploration activity, not daily preparation or slot recovery. */
export function wizardSubstitutionSlots(pc:Wizard):WizardSubstitutionSlot[]{
 if(pc.className!=='Wizard'||pc.wizardThesis!=='Spell Substitution')return [];
 const matches=pc.spellcasters.map((sc,i)=>({sc,i})).filter(({sc})=>sc.name==='Wizard (Arcane)'&&sc.tradition==='arcane'&&sc.castingType==='prepared');
 if(matches.length!==1)return [];
 const {sc:raw,i:casterIndex}=matches[0];
 if(!curriculumShapeValid(raw)||raw.fontSlots||raw.curriculum&&(raw.curriculum.ownerId!==pc.id||!curriculumProgressionValid(raw,pc.level)))return [];
 const sc=ensurePreparedSlots(raw);
 const slots:WizardSubstitutionSlot[]=[];
 for(const [key,list] of Object.entries(sc.preparedSlots??{})){
  const rank=Number(key);
  if(!Number.isSafeInteger(rank)||rank<1||rank>Math.ceil(pc.level/2)||sc.slotsMax[rank]!==list.length||
    sc.slotsUsed[rank]!==list.filter(s=>s.expended).length)continue;
  list.forEach((slot,slotIndex)=>{
   if(slot.expended||slot.font||!slot.spellName)return;
   const choices=[...new Set(sc.spells.filter(s=>s.rank>=1&&s.rank<=rank&&!s.isCantrip&&!s.isFocus&&!s.isInnate&&s.tradition==='arcane'&&
    s.name!==slot.spellName&&(!slot.curriculum||isCurriculumChoice(sc,rank,s.name))).map(s=>s.name))];
   if(choices.length)slots.push({casterIndex,rank,slotIndex,oldName:slot.spellName,choices});
  });
 }
 return slots;
}
export function planWizardSubstitution(pc:Wizard,selection:WizardSubstitutionSelection,completed:boolean):SpellcasterProfile[]|undefined{
 if(!completed)return;
 const slot=wizardSubstitutionSlots(pc).find(s=>s.casterIndex===selection.casterIndex&&s.rank===selection.rank&&s.slotIndex===selection.slotIndex&&s.oldName===selection.oldName);
 if(!slot||!slot.choices.includes(selection.newName))return;
 const sc=ensurePreparedSlots(pc.spellcasters[slot.casterIndex]);
 const next=editPreparedSlot(sc,slot.rank,slot.slotIndex,selection.newName);
 if(next===sc)return;
 return pc.spellcasters.map((s,i)=>i===slot.casterIndex?next:s);
}
