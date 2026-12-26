import catalog from '../../../data/compendium/reviewed-restricted-spell-sources.json';
import type { SpellEntry } from '../../../types/pf2e';
import { SPELL_POOL_BY_TRADITION } from '../../../data/characterBuilder/spellPools';
import { lookupCompendiumSpell, listCompendiumSpells, normalizeRulesName } from '../../pf2eRulesCompendium';
import { resolveSpellEntry } from '../../pf2eCompendium';

/** Ordinary spellbook grants, excluding independently approved curriculum grants.
 * This is the level 1–3 creation budget, not a cap on Learn a Spell. */
export function wizardInitialRankedBudget(level:number,school:string):number {
  return 5 + Number(school==='School of Unified Magical Theory') + 2*Math.max(0,Math.min(3,level)-1);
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
  const preferred=rank===0?SPELL_POOL_BY_TRADITION.arcane.cantrips:rank===1?SPELL_POOL_BY_TRADITION.arcane.rank1:SPELL_POOL_BY_TRADITION.arcane.rank2;
  const eligible=(name:string)=>{
    const s=ordinaryArcaneSpell(name,rank);
    return s?.rm===1&&(!s.ra||s.ra==='common');
  };
  const excluded=new Set(existing.map(normalizeRulesName));
  const rest=listCompendiumSpells(s=>s.rm===1&&s.r===rank&&s.tr.includes('arcane')&&!s.fo&&(!s.ra||s.ra==='common'))
    .map(s=>s.n).sort((a,b)=>a.localeCompare(b));
  return wizardBookChoices([...preferred,...rest].filter(n=>eligible(n)&&!excluded.has(normalizeRulesName(n))),rank,count);
}
export function recommendedWizardBook(level:number,school:string){
  const rank2=level>=3?2:0;
  return {
    selectedCantrips:recommendations(0,WIZARD_INITIAL_CANTRIPS),
    selectedRank1Spells:recommendations(1,wizardInitialRankedBudget(level,school)-rank2),
    selectedRank2Spells:recommendations(2,rank2),
  };
}
/** Existing native advancement uses recommendations instead of an interactive
 * picker. Do not invent higher-rank copies or grant already-known spells. */
export function recommendedWizardLevelSpells(known:readonly SpellEntry[],level:number):SpellEntry[]{
  if(level!==2&&level!==3)return [];
  return recommendations(Math.ceil(level/2),2,known.map(s=>s.name))
    .map(n=>resolveSpellEntry(n,Math.ceil(level/2),'arcane',level));
}

/** Once a school has been independently approved, grant its spellbook additions.
 * Recommendations choose unseen curriculum spells first. If an ordinary choice
 * already covered the selected curriculum spell, keep that spell and use the
 * freed ordinary choice on another common arcane spell. No duplicate entries. */
export function addReviewedWizardCurriculumBook(known:readonly SpellEntry[],schoolId:string,rank:number,count:number,level:number):SpellEntry[]{
  if(!Number.isSafeInteger(count)||count<1||count>2||rank<1||rank>3)return [];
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
