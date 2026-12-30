import catalog from '../../../data/compendium/reviewed-restricted-spell-sources.json';
import type { SpellEntry } from '../../../types/pf2e';
import { SPELL_POOL_BY_TRADITION } from '../../../data/characterBuilder/spellPools';
import { lookupCompendiumSpell, listCompendiumSpells, normalizeRulesName } from '../../pf2eRulesCompendium';
import { resolveSpellEntry } from '../../pf2eCompendium';

/** Ordinary spellbook grants, excluding independently approved curriculum grants.
 * This is the level 1–20 creation budget, not a cap on Learn a Spell. */
export function wizardInitialRankedBudget(level:number,school:string):number {
  return 5 + Number(school==='School of Unified Magical Theory') + 2*Math.max(0,Math.min(20,level)-1);
}
/** Whether a school needs the GM's leave, as a note beside its name. */
export const wizardSchoolNote=(school:string):string=>catalog.schools.find(s=>s.name===school)?.rarity==='uncommon'?' (uncommon)':'';
export const WIZARD_INITIAL_CANTRIPS = 10;

function ordinaryArcaneSpell(name:string,rank:number) {
  const hit=lookupCompendiumSpell(name);
  return hit && normalizeRulesName(hit.n)===normalizeRulesName(name) &&
    hit.r===rank && hit.tr.includes('arcane') && !hit.fo && !hit.t.includes('focus') ? hit : undefined;
}
export function wizardBookChoices(names:readonly string[],rank:number,limit:number):string[]{
  const picked=new Set<string>();
  for(const name of names){
    if(picked.size>=limit)break;
    const hit=ordinaryArcaneSpell(name,rank);
    if(hit)picked.add(hit.n);
  }
  return [...picked];
}
function recommendations(rank:number,count:number,existing:readonly string[]=[]):string[]{
  const preferred=rank===0?SPELL_POOL_BY_TRADITION.arcane.cantrips:rank===1?SPELL_POOL_BY_TRADITION.arcane.rank1:rank===2?SPELL_POOL_BY_TRADITION.arcane.rank2:rank===3?SPELL_POOL_BY_TRADITION.arcane.rank3:rank===4?['Wall of Fire','Fly','Translocate','Weapon Storm','Confusion']:[];
  const eligible=(name:string)=>{
    const s=ordinaryArcaneSpell(name,rank);
    return s?.rm===1&&(!s.ra||s.ra==='common');
  };
  const excluded=new Set(existing.map(normalizeRulesName));
  const rest=listCompendiumSpells(s=>s.rm===1&&s.r===rank&&s.tr.includes('arcane')&&!s.fo&&(!s.ra||s.ra==='common'))
    .map(s=>s.n).sort((a,b)=>a.localeCompare(b));
  return wizardBookChoices([...preferred,...rest].filter(n=>eligible(n)&&!excluded.has(normalizeRulesName(n))),rank,count);
}
/** Maximum ordinary spells of this rank or higher that could have been
 * learned by the indicated level. Lower-rank choices may use unused capacity. */
export function wizardRankedBudgetFrom(level:number,school:string,rank:number):number {
  return rank===1?wizardInitialRankedBudget(level,school):rank===10?Number(level>=19)*2:rank>10?0:2*Math.max(0,Math.min(20,level)-2*rank+2);
}
export function recommendedWizardBook(level:number,school:string){
  const counts=Array.from({length:10},(_,i)=>i+1).map(rank=>wizardRankedBudgetFrom(level,school,rank)-wizardRankedBudgetFrom(level,school,rank+1));
  return {
    selectedCantrips:recommendations(0,WIZARD_INITIAL_CANTRIPS),
    selectedRank1Spells:recommendations(1,counts[0]),
    selectedRank2Spells:recommendations(2,counts[1]),
    selectedRank3Spells:recommendations(3,counts[2]),
    selectedRank4Spells:recommendations(4,counts[3]),
    selectedRank5Spells:recommendations(5,counts[4]),
    selectedRank6Spells:recommendations(6,counts[5]),
    selectedRank7Spells:recommendations(7,counts[6]),
    selectedRank8Spells:recommendations(8,counts[7]),
    selectedRank9Spells:recommendations(9,counts[8]),
    selectedRank10Spells:recommendations(10,counts[9]),

  };
}
/** Higher-rank choices reserve only the acquisition opportunities at or above
 * that rank. Unused opportunities may instead be spent on lower-ranked spells. */
export function wizardRankedBookChoices(level:number,school:string,choices:readonly (readonly string[])[]):string[][] {
  const result:string[][]=[];
  let used=0;
  for(let rank=10;rank>=1;rank--){
    const names=wizardBookChoices(choices[rank-1]??[],rank,Math.max(0,wizardRankedBudgetFrom(level,school,rank)-used));
    result[rank-1]=names;
    used+=names.length;
  }
  return result;
}
/** Existing native advancement uses recommendations instead of an interactive
 * picker. Do not invent higher-rank copies or grant already-known spells. */
export function recommendedWizardLevelSpells(known:readonly SpellEntry[],level:number):SpellEntry[]{
  if(level<2||level>20)return [];
  const rank=level===20?9:Math.ceil(level/2);
  const picked:SpellEntry[]=[];
  for(let r=rank;r>=1&&picked.length<2;r--){
    const names=recommendations(r,2-picked.length,[...known,...picked].map(s=>s.name));
    picked.push(...names.map(n=>resolveSpellEntry(n,r,'arcane',level)));
  }
  return picked;
}

/** Once a school has been independently approved, grant its spellbook additions.
 * Recommendations choose unseen curriculum spells first. If an ordinary choice
 * already covered the selected curriculum spell, keep that spell and use the
 * freed ordinary choice on another common arcane spell. No duplicate entries. */
export function addReviewedWizardCurriculumBook(known:readonly SpellEntry[],schoolId:string,rank:number,count:number,level:number):SpellEntry[]{
  if(!Number.isSafeInteger(count)||count<1||count>2||rank<1||rank>9)return [];
  const school=catalog.schools.find(s=>s.id===schoolId);
  const curriculum=school?.curriculum as Record<string,readonly (readonly string[])[]>|null|undefined;
  const sourceNames=(curriculum?.[String(rank)]??[]).map(row=>row[0]).filter(name=>ordinaryArcaneSpell(name,rank)?.rm===1);
  if(sourceNames.length<count)return [];
  const knownNames=new Set(known.map(s=>normalizeRulesName(s.name)));
  const missing=sourceNames.filter(name=>!knownNames.has(normalizeRulesName(name)));
  const added=missing.slice(0,count);
  if(added.length<count){
    added.push(...recommendations(rank,count-added.length,[...known.map(s=>s.name),...added]));
  }
  return added.map(name=>resolveSpellEntry(name,rank,'arcane',level));
}

/** Pinned Magus Spellcasting wXaz41gwqNtTn6tf: eight cantrips, five ranked spells. */
export function recommendedMagusInitialBook(){return {selectedCantrips:recommendations(0,8),selectedRank1Spells:recommendations(1,5)};}
