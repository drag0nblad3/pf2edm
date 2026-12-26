import type {CharacterSheet,SpellcasterProfile} from '../../../types/pf2e';
import {ensurePreparedSlots} from '../../spellcasting';
import {lookupCompendiumSpell,normalizeRulesName} from '../../pf2eRulesCompendium';
import {curriculumShapeValid,curriculumProgressionValid,isCurriculumChoice,editPreparedSlot} from '../integration/curriculumResources';
import {preparedSlotRank} from './dailySlotUses';
import {ownsReviewedClassFeat} from '../imports/reviewedClassFeatOwnership';

export interface SlotReplacement {casterIndex:number;rank:number;slotIndex:number;oldName:string;choices:string[]}
export interface SlotReplacementSelection {casterIndex:number;rank:number;slotIndex:number;oldName:string;newName:string}
type Owner=Pick<CharacterSheet,'id'|'className'|'wizardThesis'|'level'|'spellcasters'>&Partial<Pick<CharacterSheet,'feats'|'companions'>>;
interface Rule {
 title:string;
 text:string;
 className:string;
 owns:(pc:Owner)=>boolean;
 /** Replacement spells for one unspent slot of this rank. */
 choices:(pc:Owner,sc:SpellcasterProfile,rank:number,curriculum:boolean)=>string[];
}
const RITES={source:'feats:j01dM0ZAC7KzShx0',name:'Rites of Convocation',className:'witch',level:4},
 ELEMENTAL={source:'feats:011wnYpjIwCEzFtl',name:'Elemental Summons',className:'druid',level:4};
const ownsFeat=(pc:Owner,feat:typeof RITES)=>ownsReviewedClassFeat({...pc,side:'pc'},feat,true);
/** One fixed spell, castable from any slot of at least its own rank. */
const fixedSpell=(name:string|undefined,rank:number)=>{const hit=name?lookupCompendiumSpell(name):undefined;return hit&&hit.r>=1&&hit.r<=rank?[hit.n]:[];};
/** Ten-minute activities that swap one uncast prepared spell for another. They
 * are exploration activities, never daily preparation or slot recovery. */
const RULES:readonly Rule[]=[
 // Spell Substitution (class-features:QzWXMCSGNfvvpYgF).
 {title:'Spell Substitution',className:'wizard',owns:pc=>pc.wizardThesis==='Spell Substitution',
  text:'Replace one uncast prepared spell with another from your spellbook.',
  choices:(_,sc,rank,curriculum)=>[...new Set(sc.spells.filter(s=>s.rank>=1&&s.rank<=rank&&!s.isCantrip&&!s.isFocus&&!s.isInnate&&s.tradition==='arcane'&&
   (!curriculum||isCurriculumChoice(sc,rank,s.name))).map(s=>s.name))]},
 {title:ELEMENTAL.name,className:'druid',owns:pc=>ownsFeat(pc,ELEMENTAL),
  text:'Replace one uncast druid spell with Summon Elemental of the same rank.',
  choices:(_,_sc,rank)=>fixedSpell('Summon Elemental',rank)},
 {title:RITES.name,className:'witch',owns:pc=>ownsFeat(pc,RITES)&&!!pc.companions?.some(c=>c.kind==='familiar'),
  text:'Commune with your familiar to replace one uncast witch spell with your chosen summon spell.',
  choices:(pc,sc,rank)=>{
   const chosen=pc.feats?.find(f=>normalizeRulesName(f.name)===normalizeRulesName(RITES.name))?.extra,hit=chosen?lookupCompendiumSpell(chosen):undefined;
   return hit?.t.includes('summon')&&hit.tr.includes(sc.tradition)?fixedSpell(chosen,rank):[];
  }},
];
export function slotReplacementRule(pc:Owner):Rule|undefined{
 return RULES.find(r=>r.className===pc.className?.trim().toLowerCase()&&r.owns(pc));
}
export function slotReplacements(pc:Owner):SlotReplacement[]{
 const rule=slotReplacementRule(pc);
 if(!rule)return [];
 const matches=pc.spellcasters.map((sc,i)=>({sc,i})).filter(({sc})=>sc.castingType==='prepared'&&(!sc.castingSource||sc.castingSource==='class')&&
  sc.name.toLowerCase().startsWith(rule.className+' (')&&(rule.className!=='wizard'||sc.tradition==='arcane'));
 if(matches.length!==1)return [];
 const {sc:raw,i:casterIndex}=matches[0];
 if(!curriculumShapeValid(raw)||raw.fontSlots||raw.curriculum&&(raw.curriculum.ownerId!==pc.id||!curriculumProgressionValid(raw,pc.level)))return [];
 const sc=ensurePreparedSlots(raw);
 const slots:SlotReplacement[]=[];
 for(const [key,list] of Object.entries(sc.preparedSlots??{})){
  const rank=Number(key);
  if(!Number.isSafeInteger(rank)||rank<1||rank>Math.ceil(pc.level/2)||sc.slotsMax[rank]!==list.length||
    sc.slotsUsed[rank]!==list.filter(s=>s.expended).length)continue;
  list.forEach((slot,slotIndex)=>{
   if(slot.expended||slot.font||!slot.spellName)return;
   const choices=rule.choices(pc,sc,preparedSlotRank(slot,rank),!!slot.curriculum).filter(name=>name!==slot.spellName);
   if(choices.length)slots.push({casterIndex,rank,slotIndex,oldName:slot.spellName,choices});
  });
 }
 return slots;
}
export function planSlotReplacement(pc:Owner,selection:SlotReplacementSelection,completed:boolean):SpellcasterProfile[]|undefined{
 if(!completed)return;
 const slot=slotReplacements(pc).find(s=>s.casterIndex===selection.casterIndex&&s.rank===selection.rank&&s.slotIndex===selection.slotIndex&&s.oldName===selection.oldName);
 if(!slot||!slot.choices.includes(selection.newName))return;
 const sc=ensurePreparedSlots(pc.spellcasters[slot.casterIndex]);
 const next=editPreparedSlot(sc,slot.rank,slot.slotIndex,selection.newName);
 if(next===sc)return;
 return pc.spellcasters.map((s,i)=>i===slot.casterIndex?next:s);
}
