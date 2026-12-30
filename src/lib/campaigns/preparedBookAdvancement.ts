import {classAdvancementPools} from '../rules/spellcasting/advancementPools';
import {dragonArcanaAccess} from '../rules/spellcasting/dragonArcana';
import type {CharacterSheet,SpellEntry,SpellcasterProfile,PreparedSlot} from '../../types/pf2e';
import {listCompendiumSpells,lookupCompendiumSpell,normalizeRulesName} from '../pf2eRulesCompendium';
import {resolveSpellEntry} from '../pf2eCompendium';
import {remasteredMagusSlotCapacity,magusStudiousBookGrants} from '../rules/spellcasting/magusSpellcasting';
import {necromancerHarm} from '../reducedPreparedCasting';
import {pinnedBoundedSlotCapacity} from '../pf2eClassProgression';
import {preparedSlotRank} from '../rules/spellcasting/dailySlotUses';
import {slotRanks} from '../spellcasting';
import {necromancerSlotCapacity} from '../rules/spellcasting/lateClassSlots';
import {ordinaryFullListCapacity,settleFullListPreparedAdvance} from './preparedSpellAdvancement';
import {witchPatron} from '../rules/integration/witchPatrons';
import {curriculumProgressionValid,advanceReviewedCurriculum,REVIEWED_CURRICULUM_ADVANCEMENT_MAX_LEVEL} from '../rules/integration/curriculumResources';
import {wizardThesisChoice} from '../rules/spellcasting/wizardTheses';
import catalog from '../../data/compendium/reviewed-restricted-spell-sources.json';

export interface PreparedBookChoices {ordinarySourceIds:string[];curriculumSourceId?:string}
type Choice={sourceId:string;name:string;rank:number};
type Requirement={pool:SpellcasterProfile;capacity:Record<number,number>;ordinary:Choice[];curriculum:Choice[];needsCurriculum:boolean;bounded:boolean;fixedGrants:SpellEntry[]};
const norm=normalizeRulesName;
/** Wizard Spellcasting S6WW4Yyg4XonXGHD and Familiar (Witch)
 * yksPhweBZYVCsE1A: two new known spells, of any available rank.
 * An approved curriculum gains one separate book spell at rank unlock.
 * No generic rank-wide learning and no refilling prepared slots. */
export function preparedBookRequirements(pc:CharacterSheet,toLevel=pc.level+1):Requirement|undefined{
 if(pc.source!=='builder'||toLevel!==pc.level+1||toLevel<2||toLevel>20||classAdvancementPools(pc).length!==1)return;
 const sc=classAdvancementPools(pc)[0],wizard=pc.className==='Wizard',magus=pc.className==='Magus',necromancer=pc.className==='Necromancer',patron=pc.className==='Witch'?witchPatron(pc.subclass):undefined;
 if(!wizard&&!magus&&!necromancer&&!patron||sc.castingSource!=='class'||sc.castingType!=='prepared'||sc.ability!=='int'||sc.preparationAccess!=='known'||
 sc.tradition!==((wizard||magus)?'arcane':necromancer?'occult':patron!.tradition)||sc.archetypeDedicationSourceId||sc.batterySlotRank||sc.fontSlots||sc.fontAcquisition||
 !sc.preparedSlots||!Array.isArray(sc.preparedCantrips))return;
 if(wizard){
  // Every thesis learns the same spells; blended and given-up slots keep their place.
  if(!wizardThesisChoice(pc.className,pc.wizardThesis))return;
  if(sc.curriculum){
   if(toLevel>REVIEWED_CURRICULUM_ADVANCEMENT_MAX_LEVEL||sc.curriculum.ownerId!==pc.id||!curriculumProgressionValid(sc,pc.level))return;
  }else if(pc.subclass!=='School of Unified Magical Theory')return;
 }else if(magus){
  if(sc.curriculum||toLevel>(sc.magusSlotModel==='impossible-magic'?8:6))return;
 }else if(necromancer){
  if(sc.curriculum||toLevel>8)return;
 }else if(necromancer){
  if(toLevel>18||sc.curriculum)return;
 }else if(sc.curriculum||pc.companions?.filter(c=>c.kind==='familiar').length!==1)return;
 const remastered=magus&&sc.magusSlotModel==='impossible-magic';
 const capacityFor=magus?(remastered?remasteredMagusSlotCapacity:pinnedBoundedSlotCapacity):necromancer?necromancerSlotCapacity:ordinaryFullListCapacity;
 const before=capacityFor(pc.level),capacity=capacityFor(toLevel),ranks=Object.keys(before);
 if(slotRanks(sc).join(',')!==ranks.join(',')||Object.keys(sc.preparedSlots).some(r=>!ranks.includes(r)))return;
 const known=new Set<string>();
 const knows=(name:string,rank:number)=>sc.spells.some(s=>norm(s.name)===norm(name)&&s.rank<=rank&&!s.isFocus&&!s.isInnate);
 for(const entry of sc.spells){
  const hit=lookupCompendiumSpell(entry.name),name=norm(entry.name);
  if(!hit?.sourceId||hit.sourceId!==entry.publishedSpellSourceId||entry.isFocus||entry.isInnate||entry.rank!==hit.r||
   (!hit.tr.includes(sc.tradition)&&!dragonArcanaAccess(pc,sc,hit)&&!(necromancer&&name==='harm'&&necromancerHarm(pc.level)?.publishedSpellSourceId===entry.publishedSpellSourceId))||known.has(name)||entry.rank>Math.ceil(pc.level/2))return;
  known.add(name);
 }
 if(sc.spells.filter(s=>s.rank===0).length<(magus||necromancer?8:10)||sc.spells.filter(s=>s.rank>0).length<(magus||necromancer?5:6)+2*(pc.level-1))return;
 if(sc.preparedCantrips.some(n=>!knows(n,0))||necromancer&&!knows('Harm',1))return;
 if(necromancer&&!sc.spells.some(s=>s.name==='Harm'&&s.publishedSpellSourceId===necromancerHarm(pc.level)?.publishedSpellSourceId))return;
 for(const r of ranks.map(Number)){
  const list=sc.preparedSlots[r],count=before[r]+Number(!!sc.curriculum&&r<10);
  if(sc.slotsMax[r]!==count||list?.length!==count||list.filter(s=>s.expended).length!==(sc.slotsUsed[r]??0)||
    list.some(s=>s.font||s.spellName&&!knows(s.spellName,preparedSlotRank(s,r))))return;
 }
 const priorGrants=remastered?magusStudiousBookGrants(pc.subclass,pc.level):[];
 const nextGrants=remastered?magusStudiousBookGrants(pc.subclass,toLevel):[];
 if(!priorGrants||!nextGrants||priorGrants.some(g=>!sc.spells.some(s=>s.publishedSpellSourceId===g.publishedSpellSourceId)))return;
 const fixedGrants=nextGrants.filter(g=>!known.has(norm(g.name)));
 const maxRank=Math.min(magus||wizard&&toLevel===20?9:10,Math.ceil(toLevel/2));
 const school=sc.curriculum&&catalog.schools.find(s=>s.id===sc.curriculum!.schoolId);
 const curriculumNames=((school?.curriculum as Record<string,readonly (readonly string[])[]>|null|undefined)?.[String(maxRank)]??[]).filter(([name,id])=>{const hit=lookupCompendiumSpell(name);return hit?.sourceId===id&&hit.tr.includes(sc.tradition);}).map(x=>norm(x[0]));
 const needsCurriculum=!!sc.curriculum&&toLevel%2===1&&toLevel<=17&&curriculumNames.length>0;
 const rows=listCompendiumSpells(s=>!!s.sourceId&&s.r>0&&s.r<=maxRank&&!s.fo&&!s.t.includes('ritual')&&(s.tr.includes(sc.tradition)||dragonArcanaAccess(pc,sc,s))&&!known.has(norm(s.n))&&!fixedGrants.some(g=>norm(g.name)===norm(s.n)))
 const choice=(s:typeof rows[number]):Choice=>({sourceId:s.sourceId!,name:s.n,rank:s.r});
 const order=(a:Choice,b:Choice)=>b.rank-a.rank||a.name.localeCompare(b.name)||a.sourceId.localeCompare(b.sourceId);
 const ordinary=rows.filter(s=>!s.ra||s.ra==='common').map(choice).sort(order);
 const curriculum=needsCurriculum?rows.filter(s=>s.r===maxRank&&s.rm===1&&curriculumNames.includes(norm(s.n))).map(choice).sort(order):[];
 if(ordinary.length<2||needsCurriculum&&!curriculum.length)return;
 return {pool:sc,capacity,ordinary,curriculum,needsCurriculum,bounded:magus||necromancer,fixedGrants};
}
function resolved(req:Requirement,choice:Choice,level:number):SpellEntry|undefined{
 const entry=resolveSpellEntry(choice.name,choice.rank,req.pool.tradition,level);
 return entry.publishedSpellSourceId===choice.sourceId&&entry.rank===choice.rank&&!entry.isFocus&&!entry.isInnate&&!entry.isCantrip?entry:undefined;
}
export function suggestPreparedBook(req:Requirement,level:number):PreparedBookChoices|undefined{
 const extra=req.curriculum.find(c=>resolved(req,c,level));
 if(req.needsCurriculum&&!extra)return;
 const ordinarySourceIds=req.ordinary.filter(c=>c.sourceId!==extra?.sourceId&&resolved(req,c,level)).slice(0,2).map(c=>c.sourceId);
 return ordinarySourceIds.length===2?{ordinarySourceIds,...(extra?{curriculumSourceId:extra.sourceId}:{})}:undefined;
}
export function settlePreparedBook(req:Requirement,projected:SpellcasterProfile,level:number,choices?:PreparedBookChoices){
 const fail=(reason:string)=>({ok:false as const,reason});
 if(!choices||!Array.isArray(choices.ordinarySourceIds)||choices.ordinarySourceIds.length!==2||
 new Set(choices.ordinarySourceIds).size!==2||Boolean(choices.curriculumSourceId)!==req.needsCurriculum||
 choices.ordinarySourceIds.includes(choices.curriculumSourceId??''))return fail('Choose two new book spells and the required separate curriculum spell');
 const picked=[...choices.ordinarySourceIds.map(id=>req.ordinary.find(c=>c.sourceId===id)),...(req.needsCurriculum?[req.curriculum.find(c=>c.sourceId===choices.curriculumSourceId)]:[])];
 const entries=picked.map(c=>c&&resolved(req,c,level));
 if(entries.some(e=>!e))return fail('Invalid or already known book spell');
 const added=[...(entries as SpellEntry[]),...req.fixedGrants];
 const pool=req.bounded?settleBoundedPreparations(req.pool,projected,req.capacity):req.pool.curriculum?advanceReviewedCurriculum(req.pool,projected,level-1,level):settleFullListPreparedAdvance(req.pool,projected,level);
 if(!pool)return fail('Prepared book capacity could not be reconciled');
 return {ok:true as const,pool:{...pool,spells:[...pool.spells.filter(s=>s.rank===0||s.isCantrip),...req.pool.spells.filter(s=>s.rank>0),...added]},highlights:[...added.map(s=>'New known spell: '+s.name),...(req.pool.magusSlotModel==='impossible-magic'&&level===7?['Studious Spells: free Arcane Cascade permission not yet automated']:[])]};
}

/** A disappearing rank does not restore today's spent casts. Preserve all
 * surviving slots and carry the expenditure of removed slots to new empty
 * slots; known spells remain in the book. */
function settleBoundedPreparations(previous:SpellcasterProfile,projected:SpellcasterProfile,capacity:Record<number,number>):SpellcasterProfile|undefined{
 if(previous.name!==projected.name||previous.tradition!==projected.tradition||!previous.preparedSlots||
 slotRanks(projected).join(',')!==Object.keys(capacity).join(',')||Object.entries(capacity).some(([r,n])=>projected.slotsMax[Number(r)]!==n))return;
 let debt=Object.entries(previous.preparedSlots).reduce((n,[r,slots])=>n+(capacity[Number(r)]?0:slots.filter(s=>s.expended).length),0);
 const preparedSlots:Record<number,PreparedSlot[]>={};
 for(const [key,count] of Object.entries(capacity)){
  const rank=Number(key),old=previous.preparedSlots[rank]??[];
  if(old.length>count)return;
  preparedSlots[rank]=[...old.map(s=>({...s})),...Array.from({length:count-old.length},()=>{const expended=debt>0;if(expended)debt--;return {spellName:null,expended};})];
 }
 if(debt)return;
 return {...projected,preparedSlots,preparedCantrips:[...previous.preparedCantrips!],slotsUsed:Object.fromEntries(Object.entries(preparedSlots).map(([r,s])=>[r,s.filter(x=>x.expended).length]))};
}
