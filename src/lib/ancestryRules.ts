/** Source-backed ancestry identity rules shared by the builder and Pathbuilder.
 * Base senses and languages: Foundry PF2e packs/pf2e/ancestries (Player Core/2).
 * Heritage vision: packs/pf2e/heritages; no inference from incidental words in feat names.
 */
import type { AttributeKey, VisionType } from '../types/pf2e';
import { sourceAncestry, sourceHeritage, sourceStartingLanguages, sourceVision } from './ancestrySource';

const normalize = (s: string) => s.trim().toLowerCase().replace(/[’‘]/g, "'").replace(/[-_]+/g, ' ').replace(/\s+/g, ' ');
const aliases: Record<string, string> = { gnoll: 'kholo', grippli: 'tripkee', 'half elf': 'aiuvarin', 'half orc': 'dromaar', 'aiuvarin (half elf)': 'aiuvarin', 'dromaar (half orc)': 'dromaar' };
export const ancestryKey = (name: string) => aliases[normalize(name)] ?? normalize(name);

const bases: Record<string, { vision: VisionType; languages: string[] }> = {
  human: {vision:'normal',languages:['Common']},
  elf: {vision:'low-light',languages:['Common','Elven']},
  dwarf: {vision:'darkvision',languages:['Common','Dwarven']},
  gnome: {vision:'low-light',languages:['Common','Fey','Gnomish']},
  goblin: {vision:'darkvision',languages:['Common','Goblin']},
  halfling: {vision:'normal',languages:['Common','Halfling']},
  leshy: {vision:'low-light',languages:['Common','Fey']},
  orc: {vision:'darkvision',languages:['Common','Orcish']},
  catfolk: {vision:'low-light',languages:['Common','Amurrun']},
  kobold: {vision:'darkvision',languages:['Common','Sakvroth']},
  hobgoblin: {vision:'darkvision',languages:['Common','Goblin']},
  kholo: {vision:'low-light',languages:['Common','Kholo']},
  lizardfolk: {vision:'normal',languages:['Common','Iruxi']},
  ratfolk: {vision:'low-light',languages:['Common','Ysoki']},
  tengu: {vision:'low-light',languages:['Common','Tengu']},
  tripkee: {vision:'low-light',languages:['Common','Tripkee']},
  fetchling: {vision:'darkvision',languages:['Common','Shadowtongue']},
  skeleton: {vision:'normal',languages:['Common','Necril']},
  kitsune: {vision:'low-light',languages:['Common']},
  android: {vision:'low-light',languages:['Common','Androffan']},
  azarketi: {vision:'low-light',languages:['Common','Alghollthu']},
};
const versatile = new Set(['aiuvarin','dromaar','ardande','beastkin','changeling','dhampir','dragonblood','duskwalker','fadrim','hungerseed','naari','nephilim','oread','reflection','suli','sylph','talos','undine','aasimar','tiefling','ganzi','aphorite','ifrit']);
const heritageUpgrade = new Set(['changeling','dhampir','duskwalker','nephilim']);
const darkHeritages = new Set(['cavern elf','umbral gnome','fungus leshy']);
const lowHeritages = new Set(['twilight halfling','aiuvarin','dromaar']);

export function ancestryFeatTraits(ancestry: string, heritage: string): Set<string> {
  const a = ancestryKey(ancestry);
  const h = ancestryKey(heritage);
  const result = new Set([a]);
  if (a === 'kholo') result.add('gnoll');
  if (a === 'tripkee') result.add('grippli');
  if (versatile.has(h)) result.add(h);
  const record=sourceHeritage(a,h);
  if(record?.system.ancestry===null)for(const trait of record.system.traits.value)result.add(normalize(trait));
  if (h === 'aiuvarin' || a === 'aiuvarin') { result.add('elf'); result.add('aiuvarin'); result.add('half elf'); }
  if (h === 'dromaar' || a === 'dromaar') { result.add('orc'); result.add('dromaar'); result.add('half orc'); }
  return result;
}
/** An adopted culture grants feat access, never biological ancestry traits or heritage. */
export function matchesAdoptedAncestryFeat(traits:string[],adopted?:string):boolean{
 return !!adopted&&!traits.includes('lineage')&&traits.some(t=>ancestryKey(t)===ancestryKey(adopted));
}
export function matchesAncestryFeat(traits: string[], ancestry: string, heritage: string): boolean {
  const access = ancestryFeatTraits(ancestry, heritage);
  return traits.some(t => access.has(normalize(t)));
}

export function resolveAncestryVision(ancestry: string, heritage: string, features: string[] = [], fallback: VisionType = 'normal'): VisionType {
  const a = ancestryKey(ancestry);
  const h = ancestryKey(heritage);
  const base = sourceVision(sourceAncestry(a)?.system.vision) ?? bases[a]?.vision ?? fallback;
  const rules=sourceHeritage(a,h)?.system.rules??[];
  const sense=(selector:string)=>rules.some(r=>r.key==='Sense'&&r.selector===selector&&(!r.predicate?.length||(base==='low-light'&&r.predicate.length===1&&r.predicate[0]==='self:low-light-vision:from-ancestry')));
  const names = new Set(features.map(normalize));
  if (base === 'darkvision' || sense('darkvision') || darkHeritages.has(h) || names.has('darkvision') || names.has('greater darkvision') || names.has('orc sight')) return 'darkvision';
  if (heritageUpgrade.has(h)) return base === 'low-light' ? 'darkvision' : 'low-light';
  if (base === 'low-light' || sense('low-light-vision') || lowHeritages.has(h) || names.has('low light vision') || names.has('elven eyes')) return 'low-light';
  return base;
}

export function baseAncestryLanguages(ancestry: string): string[] {
  return sourceStartingLanguages(ancestryKey(ancestry)) ?? [...(bases[ancestryKey(ancestry)]?.languages ?? ['Common'])];
}

const attributes = new Set<AttributeKey>(['str','dex','con','int','wis','cha']);
/** Invalid duplicate or fixed selections must not produce extra boosts. A flaw may be offset. */
export function validAncestryBoosts(picks: AttributeKey[], fixed: AttributeKey[], count: number): AttributeKey[] {
  return [...new Set(picks)].filter(k => attributes.has(k) && !fixed.includes(k)).slice(0, count);
}

/** Source-backed native language budget. The Human record has one extra language even at Int +0. */
const commonLanguages=['Common','Draconic','Dwarven','Elven','Fey','Gnomish','Goblin','Halfling','Jotun','Orcish'];
const languageLabel=(s:string)=>s.trim().split(/[- ]+/).map(w=>w.charAt(0).toUpperCase()+w.slice(1).toLowerCase()).join(' ');
export function ancestryLanguagePlan(ancestry:string,int:number,heritage?:string){
 const base=baseAncestryLanguages(ancestry);
 const source=sourceAncestry(ancestryKey(ancestry))?.system.additionalLanguages;
 const h=ancestryKey(heritage??'');
 const allowed=[...(source?.value?.length?source.value.map(languageLabel):commonLanguages),...(h==='dragonblood'?['Draconic']:[]),...(h==='nomadic halfling'?commonLanguages:[])].filter(n=>!base.some(b=>normalize(b)===normalize(n)));
 const count=Math.max(0,Math.floor(source?.count??(ancestryKey(ancestry)==='human'?1:0)))+Math.max(0,Math.floor(int))+(h==='nomadic halfling'?2:0);
 return {base,allowed:[...new Set(allowed)].sort(),count};
}
export function chosenAncestryLanguages(ancestry:string,int:number,choices:readonly string[]=[],other:readonly string[]=[],heritage?:string){
 const plan=ancestryLanguagePlan(ancestry,int,heritage),known=new Map(plan.allowed.map(n=>[normalize(n),n]));
 const seen=new Set(plan.base.map(normalize));
 const selected:string[]=[];
 for(const raw of [...choices.filter(n=>known.has(normalize(n))),...other]){
  const n=raw.trim(),key=normalize(n);
  if(!n||n.length>60||seen.has(key)||selected.length>=plan.count)continue;
  seen.add(key);selected.push(known.get(key)??languageLabel(n));
 }
 return {...plan,selected,languages:[...plan.base,...selected],remaining:plan.count-selected.length};
}
