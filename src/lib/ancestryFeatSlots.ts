import {COMMON_LANGUAGES,UNCOMMON_LANGUAGE_CHOICES,languageIdentity,culturalLanguageOptions} from '../data/characterBuilder/languages';
import type {ImportedFeat,ProficiencyRank} from '../types/pf2e';
import {versatileHeritage,versatileHeritageAllowed} from '../data/characterBuilder/versatileHeritages';
import type { AttributeKey, VisionType } from '../types/pf2e';
import { lookupCompendiumFeat, normalizeRulesName } from './pf2eRulesCompendium';
import { ancestryIdentity, ancestrySourceFacts, heritageSourceFacts } from './characterSourceFacts';
export { ancestryIdentity } from './characterSourceFacts';
import {ownedFixedAncestrySource} from './ancestryAcquisition';

const key = (value:string) => value.trim().toLowerCase().replace(/[-_]+/g,' ').replace(/\s+/g,' ');
/** Resolve the heritage owner and unconditional ancestry access from published records.
 * General actor traits (e.g. amphibious) do not themselves grant another ancestry's feats. */
export function matchesAncestryFeat(traits:readonly string[], ancestry:string, heritage:string):boolean {
  if(typeof ancestry!=='string'||!ancestry.trim())return false;
  const a=ancestryIdentity(ancestry);
  const source=typeof heritage==='string'&&heritage.trim()?heritageSourceFacts(ancestry,heritage):undefined;
  const access=new Set([a]);
  if(source){
    if(source.ancestry===null&&versatileHeritageAllowed(ancestry,heritage)){
      access.add(ancestryIdentity(source.name));
      for(const t of versatileHeritage(heritage)?.additionalFeatTraits??[])access.add(ancestryIdentity(t));
    }
    for(const alias of source.countsAs)access.add(ancestryIdentity(alias));
  }
  // Some older sheets encode a versatile heritage as the ancestry itself.
  const legacy=heritageSourceFacts('',ancestry);
  if(legacy?.ancestry===null)for(const alias of legacy.countsAs)access.add(ancestryIdentity(alias));
  return traits.some(t=>access.has(ancestryIdentity(t)));
}

// These sources gain the actor's ancestry trait. Adopted Ancestry alone
// cannot supply a physical trait from a different ancestry.
const adaptiveSources=new Set(['feats:3wYqZuyaIredjSZ6','feats:uUPc3k9a6gExLOnN']);
export function matchesAncestrySelection(feat:{sourceId?:string;t:readonly string[]},ancestry:string,heritage:string):boolean {
  if(!feat.sourceId||!adaptiveSources.has(feat.sourceId))return matchesAncestryFeat(feat.t,ancestry,heritage);
  const base=ancestrySourceFacts(ancestry);
  if(!base)return false;
  const h=heritageSourceFacts(ancestry,heritage);
  const traits=[...base.traits,...(h&&(h.ancestry!==null||versatileHeritageAllowed(ancestry,heritage))?h.traits:[])];
  return traits.some(t=>['ardande','plant','wood'].includes(t));
}

/** "Adopted Ancestry (Elf)" or "Adopted Ancestry: Elf" -> "elf". */
export function adoptedAncestryChoice(name:string):string|undefined{
  const m=/^adopted ancestry\s*(?:\(([^)]+)\)|:\s*(.+))$/i.exec(name.trim());
  const choice=(m?.[1]??m?.[2])?.trim();
  return choice?ancestryIdentity(choice):undefined;
}

export interface AncestryFeatSlot { level:number; label:string; paragon?:boolean }
export interface AncestryFeatSelection {
  ancestryName:string; heritageName:string; level:number; selectedFeats:readonly string[];
}
export function ancestryFeatSlots(level:number, paragon=false):AncestryFeatSlot[]{
  if(!Number.isSafeInteger(level)||level<1||level>20)return [];
  const slots=[1,5,9,13,17].filter(l=>l<=level).map(l=>({level:l,label:'Ancestry Feat '+l}));
  return [...slots,...(paragon&&level>=3?[{level:3,label:'Ancestral Paragon',paragon:true}]:[])].sort((a,b)=>a.level-b.level);
}

/** A budget and acquisition-order audit. Unmodeled cultural grants and repeatable
 * choices remain manual. Paragon must be independently verified by the caller. */
export function auditAncestryFeatSlots(d:AncestryFeatSelection,paragon=false){
  const slots=ancestryFeatSlots(d.level,paragon);
  const assigned=new Map<number,AncestryFeatSlot>();
  const unmatched:string[]=[];
  const seen=new Set<string>();
  let lineage=false;
  let adopted:string|undefined;
  for(const [index,name] of d.selectedFeats.entries()){
    // Adopted Ancestry (Player Core general feat): ancestry feats of the chosen
    // ancestry are available from the next pick on. Physiology limits stay GM-judged.
    const adoption=adoptedAncestryChoice(name);
    if(adoption&&adoption!==ancestryIdentity(d.ancestryName)){adopted ??= adoption;continue;}
    const feat=lookupCompendiumFeat(name);
    if(feat?.c!=='ancestry')continue;
    const nameKey=normalizeRulesName(feat.n);
    const slot=slots[assigned.size];
    const isLineage=feat.t.includes('lineage');
    const firstOnly=isLineage||(feat.t.includes('orc')&&['tusks','tusks (orc)'].includes(nameKey))||/you can (?:select|take) this feat only at (?:1st|first) level/i.test(feat.d);
    if(!slot||feat.l>slot.level||!(matchesAncestrySelection(feat,d.ancestryName,d.heritageName)||adopted!==undefined&&!isLineage&&matchesAncestryFeat(feat.t,adopted,adopted))||seen.has(nameKey)||
       (firstOnly&&slot.level!==1)||(isLineage&&lineage)||(slot.paragon&&(feat.l!==1||isLineage))||
       (ancestryIdentity(d.heritageName)==='jinxed halfling'&&nameKey==='halfling luck')){
      unmatched.push(name);continue;
    }
    // Only reject fully modeled heritage alternatives and known ancestry feats.
    const missing=(feat.pre??'').split(/;\s*/).some(raw=>{
      const clause=raw.trim().replace(/@UUID\[[^\]]*\]\{([^}]+)\}/g,'$1').replace(/<[^>]*>/g,'').trim();
      if(!clause)return false;
      const heritageAlternatives=clause.split(/\s+or\s+/i);
      if(heritageAlternatives.every(option=>/^[\w\s'’-]+ heritage$/i.test(option.trim())))
        return !heritageAlternatives.some(option=>ancestryIdentity(option.trim().replace(/\s+heritage$/i,''))===ancestryIdentity(d.heritageName));
      const exact=lookupCompendiumFeat(clause);
      const alternatives=exact?[exact]:clause.split(/\s+or\s+/i).map(n=>lookupCompendiumFeat(n.trim()));
      return alternatives.length>0&&alternatives.every(f=>f?.c==='ancestry')&&!alternatives.some(f=>f&&seen.has(normalizeRulesName(f.n)));
    });
    if(missing){unmatched.push(name);continue;}
    assigned.set(index,slot);seen.add(nameKey);lineage ||= isLineage;
  }
  return {slots,assigned,unmatched,used:assigned.size};
}

/** Display labels only; language membership comes from archived IDs. */
const displayLanguage=(id:string)=>id.charAt(0).toUpperCase()+id.slice(1);
export function ancestryStartingLanguages(ancestry:string):string[]{
  const source=ancestrySourceFacts(ancestry);
  if(!source)return ['Common'];
  return [...source.languages].sort((a,b)=>Number(b==='common')-Number(a==='common')).map(displayLanguage);
}
export function resolveAncestryVision(ancestry:string,heritage:string,features:readonly string[]=[],fallback:VisionType='normal'):VisionType{
  const a=ancestryIdentity(ancestry);
  const source=ancestrySourceFacts(a);
  const base:VisionType=source?.vision==='darkvision'?'darkvision':source?.vision==='low-light-vision'?'low-light':source?.vision==='normal'?'normal':fallback;
  if(base==='darkvision')return base;
  const row=heritageSourceFacts(ancestry,heritage);
  const senses=row?.senses.filter(rule=>rule.predicate.length===0||
    (base==='low-light'&&rule.predicate.length===1&&rule.predicate[0]==='self:low-light-vision:from-ancestry'))??[];
  const names=new Set(features.map(key));
  if(senses.some(r=>r.selector==='darkvision')||names.has('darkvision')||names.has('greater darkvision'))return 'darkvision';
  const h=ancestryIdentity(heritage);
  // Hag's Sight (changeling) grants darkvision with no prerequisite.
  if(h==='changeling'&&names.has("hag's sight"))return 'darkvision';
  // Draconic Sight: low-light vision, or darkvision if the ancestry already grants low-light vision.
  if(h==='dragonblood'&&names.has('draconic sight'))return base==='low-light'?'darkvision':'low-light';
  const lowLight=base==='low-light'||senses.some(r=>r.selector==='low-light-vision')||names.has('low light vision');
  // Feats whose prerequisite is low-light vision and which grant darkvision:
  // Orc Sight (orc), Eyes of Night (dhampir), Gravesight (duskwalker), Nephilim Eyes (nephilim).
  if(lowLight&&(names.has('orc sight')||(h==='dhampir'&&names.has('eyes of night'))||(h==='duskwalker'&&names.has('gravesight'))||(h==='nephilim'&&names.has('nephilim eyes'))))return 'darkvision';
  if(lowLight)return 'low-light';
  return base;
}
// Fixed published vision grants. Preserve existing ordinary/low-light/dark
// representation; greater darkvision, scent and other precise senses are separate.
const visionGrants:readonly {feat:string;sourceId:string;traits:readonly string[];minimumLevel:number;vision:'low-light'|'darkvision';requiresLowLight?:true;requiresFeat?:string}[]=[
 {feat:'Nightvision Adaptation',sourceId:'feats:cixf1uAQF2Y3w1Qx',traits:['android'],minimumLevel:1,vision:'darkvision'},
 {feat:'Arcane Eye',sourceId:'feats:YG6OCTbbqZwqRTr3',traits:['automaton'],minimumLevel:1,vision:'darkvision',requiresLowLight:true},
 {feat:'Deep Vision',sourceId:'feats:qVk9htKv47niPmXS',traits:['fleshwarp'],minimumLevel:1,vision:'darkvision'},
 {feat:'Pierce the Darkness',sourceId:'feats:NN1U8ifiURc0h4Fx',traits:['goloma'],minimumLevel:1,vision:'darkvision',requiresLowLight:true},
 {feat:'Gloomseer',sourceId:'feats:sL2GmYve5NXJ0wc1',traits:['human'],minimumLevel:1,vision:'low-light'},
 {feat:'Darkseer',sourceId:'feats:XM4zR0q9rBxjR3lG',traits:['human'],minimumLevel:5,vision:'darkvision',requiresFeat:'feats:sL2GmYve5NXJ0wc1'},
 {feat:"Jotun's Eyes",sourceId:'feats:RDRNtaFEq9p6KzEO',traits:['jotunborn'],minimumLevel:1,vision:'darkvision',requiresLowLight:true},
 {feat:"Nalinivati's Light",sourceId:'feats:sza9YDyDBSHbzCjc',traits:['nagaji'],minimumLevel:1,vision:'darkvision'},
 {feat:'Elucidating Vision',sourceId:'feats:mAhmb9CkYe0J2bCD',traits:['samsaran'],minimumLevel:1,vision:'darkvision'},
 {feat:'Elemental Eyes',sourceId:'feats:6ENHSzqg88J6dri6',traits:['ardande','naari','oread','suli','sylph','talos','undine'],minimumLevel:1,vision:'darkvision',requiresLowLight:true},
 {feat:'Nocturnal Tripkee',sourceId:'feats:BNIAfaJPNCWKs3FN',traits:['tripkee'],minimumLevel:1,vision:'darkvision'},
 {feat:'Canopy Sight',sourceId:'feats:akrj9t0lTrndmf0q',traits:['vanara'],minimumLevel:1,vision:'low-light'},
 {feat:"Hag's Sight",sourceId:'feats:WzJaArukCUf9hpeP',traits:['changeling'],minimumLevel:1,vision:'darkvision'},
 {feat:'Eyes of Night',sourceId:'feats:5EpkOj9CFOjt8vsK',traits:['dhampir'],minimumLevel:1,vision:'darkvision',requiresLowLight:true},
 {feat:'Orc Sight',sourceId:'feats:SCgqIo8VQZZKZ1Ws',traits:['dromaar'],minimumLevel:1,vision:'darkvision',requiresLowLight:true},
 {feat:'Gravesight',sourceId:'feats:hxCqQPjlyVI57vQt',traits:['duskwalker'],minimumLevel:1,vision:'darkvision',requiresLowLight:true},
 {feat:'Nephilim Eyes',sourceId:'feats:akCO62yBCJLjjCZJ',traits:['nephilim'],minimumLevel:1,vision:'darkvision',requiresLowLight:true},
 {feat:'Alabaster Eyes',sourceId:'feats:e0Gz3tjd55A5ggYK',traits:['vishkanya'],minimumLevel:1,vision:'darkvision'},
];
const progressiveVisionGrants=[
 {feat:'Aquatic Eyes',sourceId:'feats:Kz4MLcrfXFrdKhyS',trait:'undine'},
 {feat:"Ember's Eyes",sourceId:'feats:yQZ6naE8AP6JYTSH',trait:'naari'},
 {feat:'Twilight Dweller',sourceId:'feats:xk2gh29knxrZwFFR',trait:'yaoguai'},
 {feat:'Hungry Eyes',sourceId:'feats:iW62jmvNlR5Y9cv3',trait:'hungerseed'},
 {feat:'Draconic Sight',sourceId:'feats:8JyyB66LK0pOpnYv',trait:'dragonblood'},
] as const;
export function projectOwnedAncestryVision(ancestry:string,heritage:string,feats:readonly ImportedFeat[],level:number,baseline:VisionType,versatileChoices?:{animalSense?:string;naturalSense?:string}):VisionType{
 if(baseline==='darkvision')return baseline;
 const owned=visionGrants.filter(r=>matchesAncestryFeat(r.traits,ancestry,heritage)&&
  (ownedFixedAncestrySource(feats,level,r,'7d3884d3ef447afbb4434ec4d0802cceaa615ac7')?.level??0)>=r.minimumLevel);
 const animalOwned=matchesAncestryFeat(['beastkin'],ancestry,heritage)&&!!ownedFixedAncestrySource(feats,level,{feat:'Animal Senses',sourceId:'feats:AKrxQ2JuDObM8coY'},'7d3884d3ef447afbb4434ec4d0802cceaa615ac7');
 const naturalOwned=matchesAncestryFeat(['awakened-animal'],ancestry,heritage)&&!!ownedFixedAncestrySource(feats,level,{feat:'Natural Senses',sourceId:'feats:ZTVvk5HgcWbXegZ6'},'7d3884d3ef447afbb4434ec4d0802cceaa615ac7');
 const lowLight=baseline==='low-light'||owned.some(r=>r.vision==='low-light')||(animalOwned&&versatileChoices?.animalSense==='low-light-vision')||(naturalOwned&&versatileChoices?.naturalSense==='low-light-vision');
 if(owned.some(r=>r.vision==='darkvision'&&(!r.requiresLowLight||lowLight)&&(!r.requiresFeat||owned.some(prerequisite=>prerequisite.sourceId===r.requiresFeat))))return 'darkvision';
 if((animalOwned&&versatileChoices?.animalSense==='darkvision'&&lowLight)||(naturalOwned&&versatileChoices?.naturalSense==='darkvision'))return 'darkvision';
 const progressive=progressiveVisionGrants.filter(r=>matchesAncestryFeat([r.trait],ancestry,heritage)&&ownedFixedAncestrySource(feats,level,r,'7d3884d3ef447afbb4434ec4d0802cceaa615ac7'));
 if(progressive.length){
  // Recompute the initial vision rather than promote an already-projected low-light
  // baseline again on every unrelated advancement.
  const initial=resolveAncestryVision(ancestry,heritage,[], 'normal');
  if(initial==='darkvision'||initial==='low-light')return 'darkvision';
  if(progressive.some(r=>new Set(feats.filter(f=>ownedFixedAncestrySource([f],level,r,'7d3884d3ef447afbb4434ec4d0802cceaa615ac7')).map(f=>f.id)).size>=2))return 'darkvision';
  return 'low-light';
 }
 return lowLight?'low-light':baseline;
}
const attributes=new Set<AttributeKey>(['str','dex','con','int','wis','cha']);
/** An ancestry free boost may offset a flaw, but cannot double a fixed boost. */
export function validAncestryBoosts(picks:readonly AttributeKey[],fixed:readonly AttributeKey[],count:number):AttributeKey[]{
  return [...new Set(picks)].filter(k=>attributes.has(k)&&!fixed.includes(k)).slice(0,count);
}

export const MULTILINGUAL_ID='feats:P9HCz0uR6xPHuw72';
const gnomePolyglot=(feats:readonly ImportedFeat[],level:number)=>!!ownedFixedAncestrySource(feats,level,{feat:'Gnome Polyglot',sourceId:'feats:ccWf2F5DqiqFwiQ1'},'7d3884d3ef447afbb4434ec4d0802cceaa615ac7');
const multilingualOwned=(feats:readonly ImportedFeat[],level:number)=>lookupCompendiumFeat('Multilingual')?.rm?feats.filter(f=>f.publishedFeatSourceId===MULTILINGUAL_ID&&!!f.slot&&f.level<=level&&['Skill','General'].includes(f.category)).length:0;
const societyLanguages=(society:ProficiencyRank)=>Number(society>=6)+Number(society>=8);
/** How many languages one Multilingual teaches this character now. */
export const multilingualEach=(feats:readonly ImportedFeat[],society:ProficiencyRank,level:number,heritage='')=>
 (gnomePolyglot(feats,level)?3:2)+Number(ancestryIdentity(heritage)==='nomadic halfling')+societyLanguages(society);
/** Count only source-backed, acquired Multilingual feats, not unassigned picks.
 * A source's Society rank adds its normal bonus at master and legendary. */
export function multilingualAllowance(feats:readonly ImportedFeat[],society:ProficiencyRank,level:number,heritage=''):number{
 return (gnomePolyglot(feats,level)?3:0)+multilingualOwned(feats,level)*multilingualEach(feats,society,level,heritage);
}
/** The languages each Multilingual already owned adds when Society becomes master or legendary. */
export const multilingualRankLanguages=(feats:readonly ImportedFeat[],level:number,from:ProficiencyRank,to:ProficiencyRank)=>
 multilingualOwned(feats,level)*Math.max(0,societyLanguages(to)-societyLanguages(from));
/** Every common and uncommon language this character does not know. */
export function multilingualOptions(known:readonly string[]):string[]{
 const owned=new Set(known.map(languageIdentity));
 return [...COMMON_LANGUAGES,...UNCOMMON_LANGUAGE_CHOICES].filter(l=>!owned.has(languageIdentity(l))).sort();
}
export interface LanguagePlanOptions {access?:readonly string[];multilingual?:number;granted?:readonly string[]}
export function ancestryLanguagePlan(ancestry:string,heritage:string,int:number,choices:readonly string[]=[],context:LanguagePlanOptions={}){
 const source=ancestrySourceFacts(ancestry),heritageSource=heritageSourceFacts(ancestry,heritage);
 const distinct=(names:readonly string[])=>[...new Map(names.map(n=>[languageIdentity(n),languageIdentity(n)==='common'?'Common':n])).values()];
 const base=distinct([...ancestryStartingLanguages(ancestry),...(context.granted??[])]);
 const extra=source?.additionalLanguageCount??0,heritageExtra=heritageSource?.extraLanguageCount??0;
 const ordinaryMaximum=Math.max(0,Math.floor(Number.isFinite(int)?int:0))+extra+heritageExtra;
 const multilingual=Math.max(0,Math.floor(context.multilingual??0));
 const maximum=ordinaryMaximum+multilingual;
 const owned=new Set(base.map(languageIdentity));
 const ordinary=distinct([...COMMON_LANGUAGES,...(source?.additionalLanguages??[]).map(displayLanguage),...(versatileHeritage(heritage)?.extraLanguages??[]),...culturalLanguageOptions(context.access)]).filter(n=>!owned.has(languageIdentity(n)));
 const ordinaryKeys=new Set(ordinary.map(languageIdentity));
 const options=distinct([...ordinary,...(multilingual?UNCOMMON_LANGUAGE_CHOICES:[])]).filter(n=>!owned.has(languageIdentity(n))).sort();
 const selected:string[]=[];
 let featOnlyUsed=0;
 for(const choice of choices){
  if(selected.length>=maximum)break;
  const id=languageIdentity(choice),option=options.find(o=>languageIdentity(o)===id);
  if(!option||selected.includes(option))continue;
  if(!ordinaryKeys.has(id)){if(featOnlyUsed>=multilingual)continue;featOnlyUsed++;}
  selected.push(option);
 }
 const selectable=options.filter(n=>selected.includes(n)||selected.length<maximum&&(ordinaryKeys.has(languageIdentity(n))||featOnlyUsed<multilingual));
 const attainable=Math.min(maximum,options.length,ordinary.length+multilingual);
 return {base,options,maximum,ordinaryMaximum,multilingual,selected,selectable,languages:[...base,...selected],complete:selected.length===attainable};
}

/** Intelligence increases use the same ordinary language access as creation.
 * Multilingual access does not carry over to an unrelated intelligence pick. */
export function advancementLanguageOptions(ancestry:string,heritage:string,known:readonly string[],access:readonly string[]=[]):string[]{
 const plan=ancestryLanguagePlan(ancestry,heritage,0,[],{access});
 const owned=new Set([...known,...plan.base].map(languageIdentity));
 return plan.options.filter(n=>!owned.has(languageIdentity(n)));
}
