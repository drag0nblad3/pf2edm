import type {CharacterSheet,SpellcasterProfile,SpellEntry} from '../../types/pf2e';
import {listCompendiumSpells,lookupCompendiumSpell,normalizeRulesName} from '../pf2eRulesCompendium';
import {resolveSpellEntry} from '../pf2eCompendium';
import giftSchedules from '../../data/compendium/sorcerer-gift-schedules.json';
import {sorcererBloodline} from '../rules/spellcasting/sorcererAcquisition';
import {oracleMysteryName,ORACLE_MYSTERIES} from '../oracleClass';
import {psychicAcquisitionSchedule,psychicPsiNames,resolvePsiAcquisition,psychicFocusCapacity} from '../rules/spellcasting/psychicAcquisition';
import {validateOracleAccess,ownedOracleAccess,type OracleAccessChoice,type OracleAccessRecord} from './oracleDivineAccess';
import {bardMuseSpell} from '../rules/spellcasting/bardAcquisition';
import {ordinaryFullListCapacity} from './preparedSpellAdvancement';
import {slotRanks} from '../spellcasting';

export interface RepertoireAdvanceChoices{
 learnedSourceIds:string[];
 signatures:{rank:number;sourceId:string}[];
}
type Choice={sourceId:string;name:string;baseRank:number};
type Requirement={rank:number;learnCount:number;signatureRanks:number[];candidates:Choice[];pool:SpellcasterProfile;capacity:Record<number,number>;granted:SpellEntry[];psiGranted:SpellEntry[];oracleAccess?:OracleAccessRecord};
const ranked=(pool:SpellcasterProfile)=>pool.spells.filter(s=>s.rank>0&&!s.isCantrip&&!s.isFocus&&!s.isInnate);
const norm=normalizeRulesName;
export function repertoireSlotCapacity(className:string,level:number):Record<number,number>{
 const ordinary=ordinaryFullListCapacity(level);
 const delta=['Sorcerer','Oracle'].includes(className)?1:className==='Psychic'?-1:0;
 return Object.fromEntries(Object.entries(ordinary).map(([rank,n])=>[rank,Number(rank)===10?n:n+delta]));
}
type Tradition='arcane'|'divine'|'occult'|'primal';
type Schedule={tradition:Tradition;gifts:Partial<Record<number,string>>;included:boolean;maxLevel:number};
const schedules=giftSchedules as Record<string,{sourceId:string;gifts:Record<number,string>}>;
export function repertoireGrantSchedule(pc:Pick<CharacterSheet,'className'|'subclass'>):Schedule|undefined{
 if(pc.className==='Bard'){
  const muse=bardMuseSpell(pc.subclass??'');
  return muse?{tradition:'occult',gifts:{1:muse},included:false,maxLevel:20}:undefined;
 }
 if(pc.className==='Sorcerer'){
  const bloodline=sorcererBloodline(pc.className,pc.subclass??'');
  const schedule=bloodline&&schedules[bloodline.label];
  if(!bloodline||!schedule)return;
  // Form gifts constrained by exemplar/element need independent cast-option authority.
  const maxLevel=bloodline.label.startsWith('Elemental')?8:bloodline.label.startsWith('Draconic')?10:20;
  return {tradition:bloodline.tradition,gifts:schedule.gifts,included:true,maxLevel};
 }
 if(pc.className==='Psychic'){
  const mind=psychicAcquisitionSchedule(pc.subclass??'');
  return mind?{tradition:'occult',gifts:mind.gifts,included:false,maxLevel:20}:undefined;
 }
 if(pc.className==='Oracle'){
  const mystery=oracleMysteryName(pc.subclass);
  return mystery?{tradition:'divine',gifts:ORACLE_MYSTERIES[mystery].granted,included:false,maxLevel:20}:undefined;
 }
}
/** Subclass gifts may be outside the class tradition. Resolve the exact
 * published spell in its original tradition, then acquire it in the class
 * pool only under this independently identified source grant. */
export function resolveRepertoireGift(name:string,rank:number,tradition:Tradition,level:number):SpellEntry|undefined{
 const hit=lookupCompendiumSpell(name);
 if(!hit?.sourceId||hit.r<1||hit.r>rank||hit.fo||hit.t.includes('ritual'))return;
 const projected=resolveSpellEntry(name,rank,tradition,level);
 if(projected.publishedSpellSourceId===hit.sourceId)return projected;
 const sourceTradition=hit.tr.find((t):t is Tradition=>['arcane','divine','occult','primal'].includes(t));
 if(!sourceTradition)return;
 const exact=resolveSpellEntry(name,rank,sourceTradition,level);
 if(exact.publishedSpellSourceId!==hit.sourceId||exact.sourceBook!==projected.sourceBook||projected.ruleStatus==='custom')return;
 return {...projected,publishedSpellSourceId:hit.sourceId};
}
const failure=(reason:string)=>({ok:false as const,reason});

/** Native single-pool repertoire. Rank-ten class feature grants are two native rank-ten spells and a single
 * restricted slot. Additional slots from capstone feats remain independent. Old
 * incomplete repertoires are not silently repaired by acquiring extra spells. */
export function repertoireRequirements(pc:CharacterSheet,toLevel=pc.level+1,accessChoice?:OracleAccessChoice):Requirement|undefined{
 const schedule=repertoireGrantSchedule(pc);
 if(!schedule||pc.source!=='builder'||toLevel!==pc.level+1||toLevel<2||toLevel>schedule.maxLevel||pc.spellcasters.length!==1)return;
 const sc=pc.spellcasters[0],{tradition,gifts,included}=schedule;
 const oracle=pc.className==='Oracle';
 const newAccess=oracle&&toLevel===11?validateOracleAccess(pc,accessChoice,true):undefined;
 const priorAccess=oracle&&pc.level>=11?ownedOracleAccess(pc,sc.oracleDivineAccess):undefined;
 if(oracle&&toLevel===11&&!newAccess||oracle&&pc.level>=11&&!priorAccess||accessChoice&&(!oracle||toLevel!==11)||sc.oracleDivineAccess&&!priorAccess)return;
 const access=newAccess??priorAccess;
 const accessGrants=access?.grants??[];
 const priorAccessGrants=priorAccess?.grants??[];
 const psychic=pc.className==='Psychic';
 const oscillating=psychic&&pc.subclass==='The Oscillating Wave';
 if(sc.castingSource!=='class'||sc.tradition!==tradition||sc.castingType!=='spontaneous'||(psychic?sc.ability!==pc.keyAbility||!['cha','int'].includes(sc.ability):sc.ability!=='cha')||
 sc.archetypeDedicationSourceId||sc.preparedSlots||sc.fontSlots||sc.curriculum||sc.batterySlotRank||sc.polymathBook?.length||sc.polymathPrepared)return;
 const psiGranted:SpellEntry[]=[];
 if(psychic){
  if(pc.focusPointsMax!==psychicFocusCapacity(pc.level)||!Number.isSafeInteger(pc.focusPointsCurrent)||pc.focusPointsCurrent<0||pc.focusPointsCurrent>pc.focusPointsMax)return;
  const expected=psychicPsiNames(pc.subclass??'',pc.level);
  const cantrips=sc.spells.filter(s=>s.isCantrip||s.rank===0);
  if(new Set(cantrips.map(s=>norm(s.name))).size!==cantrips.length||expected.some(n=>!cantrips.some(s=>norm(s.name)===norm(n))))return;
  for(const n of psychicPsiNames(pc.subclass??'',toLevel).filter(n=>!expected.includes(n))){
   if(cantrips.some(s=>norm(s.name)===norm(n)))return;
   const entry=resolvePsiAcquisition(n,toLevel);
   if(!entry)return;
   psiGranted.push(entry);
  }
 }
 const before=repertoireSlotCapacity(pc.className,pc.level),after=repertoireSlotCapacity(pc.className,toLevel),ranks=Object.keys(before);
 if(slotRanks(sc).join(',')!==ranks.join(',')||Object.keys(sc.slotsMax).some(k=>!ranks.includes(k))||
 Object.entries(sc.slotsUsed).some(([k,n])=>!Number.isSafeInteger(n)||n<0||n>(before[Number(k)]??0)))return;
 const known=ranked(sc),names=known.map(s=>norm(s.name));
 if(sc.spells.some(s=>s.isFocus||s.isInnate)||new Set(names).size!==names.length)return;
 const owned:SpellEntry[]=[];
 for(const spell of known){
  const hit=lookupCompendiumSpell(spell.name),gift=gifts[spell.rank];
  const accessGift=priorAccessGrants.find(g=>g.rank===spell.rank&&norm(g.name)===norm(spell.name));
  const grant=gift&&norm(spell.name)===norm(gift)?gift:accessGift?.name;
  const isGift=!!grant;
  if(!hit?.sourceId||hit.fo||hit.r<1||hit.r>spell.rank||!before[spell.rank])return;
  if(isGift){
   const resolved=resolveRepertoireGift(grant!,spell.rank,tradition,pc.level);
   if(!resolved||spell.ruleStatus==='custom'||spell.sourceBook!==resolved.sourceBook||spell.publishedSpellSourceId&&spell.publishedSpellSourceId!==resolved.publishedSpellSourceId)return;
   owned.push({...spell,publishedSpellSourceId:resolved.publishedSpellSourceId,...(oscillating?{manualOnly:true}:{})});
  }else{
   if(hit.sourceId!==spell.publishedSpellSourceId||!hit.tr.includes(tradition)||spell.rank===10&&hit.r!==10)return;
   owned.push(spell);
  }
 }
 for(const rank of ranks.map(Number)){
  if(sc.slotsMax[rank]!==before[rank]||owned.filter(s=>s.rank===rank).length!==(rank===10?2:before[rank]+Number(!included&&!!gifts[rank])+priorAccessGrants.filter(g=>g.rank===rank).length))return;
  if(gifts[rank]&&!owned.some(s=>s.rank===rank&&norm(s.name)===norm(gifts[rank]!)))return;
  if(priorAccessGrants.filter(g=>g.rank===rank).some(g=>!owned.some(s=>s.rank===rank&&s.publishedSpellSourceId===g.sourceId)))return;
 }
 const signatures=sc.signatureSpells??[];
 if(new Set(signatures.map(norm)).size!==signatures.length)return;
 const priorSignatureRanks=signatures.map(n=>owned.find(s=>norm(s.name)===norm(n))?.rank);
 const expected=pc.level>=3?ranks.map(Number).filter(r=>r<10):[];
 if(priorSignatureRanks.length!==expected.length||expected.some(rank=>!priorSignatureRanks.includes(rank)))return;
 const rank=Math.ceil(toLevel/2),newGift=!before[rank]&&gifts[rank],granted:SpellEntry[]=[];
 if(newGift){
  const entry=resolveRepertoireGift(newGift,rank,tradition,toLevel);
  if(!entry||names.includes(norm(entry.name)))return;
  granted.push(oscillating?{...entry,manualOnly:true}:entry);
 }
 for(const gift of accessGrants.filter(g=>g.rank<=rank&&(!!newAccess||!before[g.rank]))){
  const entry=resolveRepertoireGift(gift.name,gift.rank,tradition,toLevel);
  if(!entry||entry.publishedSpellSourceId!==gift.sourceId||names.includes(norm(entry.name))||granted.some(s=>norm(s.name)===norm(entry.name)))return;
  granted.push(entry);
 }
 const learnCount=rank===10?(toLevel===19?2:0):after[rank]-(before[rank]??0)-Number(included&&granted.length>0);
 const giftNames=[...Object.values(gifts).map(n=>norm(n!)),...accessGrants.map(g=>norm(g.name))];
 const candidates=listCompendiumSpells(s=>!!s.sourceId&&s.r>0&&(rank===10?s.r===10:s.r<=rank)&&!s.fo&&!s.t.includes('ritual')&&s.tr.includes(tradition)&&(!s.ra||s.ra==='common')&&!names.includes(norm(s.n))&&!giftNames.includes(norm(s.n)))
 .map(s=>({sourceId:s.sourceId!,name:s.n,baseRank:s.r})).sort((a,b)=>b.baseRank-a.baseRank||a.name.localeCompare(b.name)||a.sourceId.localeCompare(b.sourceId));
 return {rank,learnCount,signatureRanks:toLevel===3?[1,2]:toLevel%2===1&&rank<10?[rank]:[],candidates,pool:{...sc,spells:[...sc.spells.filter(s=>s.rank===0||s.isCantrip),...owned]},capacity:after,granted,psiGranted,oracleAccess:access?.record};
}
export function bardRepertoireRequirements(pc:CharacterSheet,toLevel=pc.level+1){return pc.className==='Bard'?repertoireRequirements(pc,toLevel):undefined;}

function learned(req:Requirement,sourceIds:readonly string[],level:number):SpellEntry[]|undefined{
 if(!Array.isArray(sourceIds)||sourceIds.length>req.learnCount||new Set(sourceIds).size!==sourceIds.length)return;
 const spells:SpellEntry[]=[];
 for(const id of sourceIds){
  const choice=req.candidates.find(c=>c.sourceId===id);
  if(!choice)return;
  const entry=resolveSpellEntry(choice.name,req.rank,req.pool.tradition,level);
  if(entry.publishedSpellSourceId!==id||entry.rank!==req.rank||entry.isFocus||entry.isInnate||entry.isCantrip)return;
  spells.push(entry);
 }
 return spells;
}
export function repertoireSignatureOptions(req:Requirement,ids:readonly string[],level:number){
 const added=learned(req,ids,level);
 if(!added)return [];
 return req.signatureRanks.map(rank=>({rank,options:[...ranked(req.pool),...req.granted,...added].filter(s=>s.rank===rank&&!!s.publishedSpellSourceId)
 .map(s=>({sourceId:s.publishedSpellSourceId!,name:s.name}))}));
}
export function suggestRepertoire(req:Requirement,level:number):RepertoireAdvanceChoices|undefined{
 const learnedSourceIds:string[]=[];
 for(const c of req.candidates){
  if(learnedSourceIds.length===req.learnCount)break;
  const next=[...learnedSourceIds,c.sourceId];
  if(learned(req,next,level))learnedSourceIds.push(c.sourceId);
 }
 if(learnedSourceIds.length!==req.learnCount)return;
 const signatures=repertoireSignatureOptions(req,learnedSourceIds,level).flatMap(s=>s.options[0]?[{rank:s.rank,sourceId:s.options[0].sourceId}]:[]);
 if(signatures.length!==req.signatureRanks.length)return;
 return {learnedSourceIds,signatures};
}
/** Validate exactly the new repertoire and signature entitlements, without
 * refunding resources or granting every spell at the newly unlocked rank. */
export function settleRepertoire(req:Requirement,projected:SpellcasterProfile,level:number,choices:RepertoireAdvanceChoices|undefined){
 if(!choices||!Array.isArray(choices.learnedSourceIds)||!Array.isArray(choices.signatures)||choices.learnedSourceIds.length!==req.learnCount)
  return failure('Choose exactly '+req.learnCount+' rank '+req.rank+' repertoire spell(s)');
 const added=learned(req,choices.learnedSourceIds,level);
 if(!added)return failure('Repertoire spell source, access or rank is invalid');
 const options=repertoireSignatureOptions(req,choices.learnedSourceIds,level);
 if(choices.signatures.some(s=>!s||typeof s.sourceId!=='string'||!Number.isSafeInteger(s.rank))||choices.signatures.length!==options.length||new Set(choices.signatures.map(s=>s.rank)).size!==options.length)return failure('Choose one new signature spell for each required rank');
 const names:string[]=[];
 for(const row of options){
  const selected=choices.signatures.find(s=>s.rank===row.rank);
  const spell=row.options.find(s=>s.sourceId===selected?.sourceId);
  if(!spell)return failure('Signature spell must be learned at the selected rank');
  names.push(spell.name);
 }
 const capacity=req.capacity;
 if(projected.name!==req.pool.name||projected.tradition!==req.pool.tradition||slotRanks(projected).join(',')!==Object.keys(capacity).join(',')||
 Object.entries(capacity).some(([rank,count])=>projected.slotsMax[Number(rank)]!==count))return failure('Spell pool capacity changed unexpectedly');
 const spells=[...projected.spells.filter(s=>s.isCantrip||s.rank===0),...req.psiGranted,...ranked(req.pool),...req.granted,...added];
 const slotsUsed=Object.fromEntries(Object.keys(capacity).map(r=>[r,req.pool.slotsUsed[Number(r)]??0]));
 return {ok:true as const,pool:{...projected,spells,slotsUsed,...(req.oracleAccess?{oracleDivineAccess:req.oracleAccess}:{}),signatureSpells:[...(req.pool.signatureSpells??[]),...names]},highlights:[...req.psiGranted.map(s=>'Psi cantrip: '+s.name),...req.granted.map(s=>'Granted: '+s.name),...added.map(s=>'Learned: '+s.name),...names.map(n=>'Signature: '+n)]};
}

// Compatibility for the existing Bard-only regression callers.
export const suggestBardRepertoire=suggestRepertoire,settleBardRepertoire=settleRepertoire;
