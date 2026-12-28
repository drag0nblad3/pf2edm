import type {CharacterSheet,SpellcasterProfile,SkillKey} from '../../../types/pf2e';
import type {CharacterBuilderDraft} from '../../pf2eBuilderData';
import {lookupCompendiumSpell,normalizeRulesName} from '../../pf2eRulesCompendium';
import {resolveSpellEntry,classifyImportedFeat} from '../../pf2eCompendium';
import {WEAPON_CATALOG} from '../../../data/characterBuilder/equipment';
import {getClassWeaponRank} from '../../pf2eClassProgression';
import {ALL_SKILLS} from '../../pf2eRules';
import {CHAMPION_DEITIES,catalogWeaponId,NATURAL_FAVORED} from '../progression/championDeity';
import {DOMAIN_INITIAL_SPELLS} from '../progression/domainSpells';
import {heldDomainsOf,splinteredDomain} from '../spellcasting/splinterFaith';
import {isDniSpell} from '../../compendium/contentDni';
import inventory from '../../../data/compendium/owned-rule-inventory.json';
import {publishedDeityGrantEligible,publishedDeityValueChoices} from '../imports/ownedValueChoices';

/** Pinned deity records (owned-rule-inventory `deities`): primary domains,
 * font, skill, favored weapon and sanctification are shared with champions.
 * Alternate domains and repeated Domain Initiate selections are separate. */
const deity=(id:string)=>CHAMPION_DEITIES.find(d=>d.id===id);
const clericDeitySource='class-features:DutW12WMFPHBoLTH';
const domainInitiateSource='feats:hT4INKGtly4QY8KN';
export function clericDomainOptions(deityId:string,sheet?:Pick<CharacterSheet,'feats'|'className'>):{domain:string;spell:string}[]{
 const primary=(sheet&&heldDomainsOf(sheet,deityId)?.domains)??deity(deityId)?.domains??[];
 return (publishedDeityValueChoices(domainInitiateSource,{flag:'domainInitiate'},deityId,primary)??[]).filter(d=>DOMAIN_INITIAL_SPELLS[d]&&!isDniSpell(DOMAIN_INITIAL_SPELLS[d].name,DOMAIN_INITIAL_SPELLS[d].sourceId)).map(domain=>({domain,spell:DOMAIN_INITIAL_SPELLS[domain].name}));
}
export function hasNativeDomainInitiate(sheet:CharacterSheet):boolean{
 return sheet.source==='builder'&&sheet.className==='Cleric'&&sheet.feats.some(f=>
  f.name.trim().toLowerCase()==='domain initiate'&&f.level>=1&&f.level<=sheet.level&&
  (!f.publishedFeatSourceId||f.publishedFeatSourceId===domainInitiateSource)&&(!f.sourceLink||f.sourceLink.documentId===domainInitiateSource&&f.sourceLink.revision===inventory.revision)&&
  (f.category==='Feature'&&f.slot==='Subclass grant'&&sheet.subclass==='Cloistered Cleric'||
   f.category==='Class'&&!!f.slot&&!f.isFreeArchetype));
}
/** Called after independent Font/deity approval. A missing selection does not
 * invent a domain; a stale or ineligible selection fails. */
export function bindNativeClericDomain(sheet:CharacterSheet,deityId:string,choice:CharacterBuilderDraft['clericDomain']):CharacterSheet|undefined{
 if(!choice)return sheet;
 if(choice.deityId!==deityId||!hasNativeDomainInitiate(sheet))return;
 const selected=clericDomainOptions(deityId,sheet).find(o=>o.domain===choice.domain);
 if(!selected||!lookupCompendiumSpell(selected.spell)||sheet.focusSpells.length||sheet.focusPointsMax)return;
 const spell=resolveSpellEntry(selected.spell,1,'divine',sheet.level,true);
 if(!spell.isFocus||spell.ruleStatus==='custom'||spell.publishedSpellSourceId!==DOMAIN_INITIAL_SPELLS[selected.domain].sourceId)return;
 const lower=splinteredDomain(sheet,deityId,selected.domain);
 return {...sheet,focusSpells:[lower?{...spell,focusRankLower:1 as const}:spell],focusPointsMax:1,focusPointsCurrent:1,
  specials:[...sheet.specials,'Domain: '+selected.domain]};
}

/** Every deity-granted spell, read from the pinned deity record.
 * A future-rank grant is listed now, but cannot be prepared or cast without
 * the ordinary slots of that rank. It does not create slots or Font uses.
 * DNI grants and spells without a native slot-spell entry are omitted. */
export function clericDeitySpells(deityId:string):readonly {name:string;rank:number}[]{
 return (inventory.deities.find(d=>d.id===deityId)?.spells??[]).flatMap(({rank,uuid})=>{
  const name=uuid.slice(uuid.lastIndexOf('.')+1),hit=lookupCompendiumSpell(name);
  return hit&&hit.r===rank&&!hit.fo&&!hit.t.includes('focus')&&!hit.t.includes('cantrip')&&!isDniSpell(hit.n)?[{name:hit.n,rank}]:[];
 });
}
/** Only bind after the existing approved, owner-specific Font choice. */
export function bindClericDeitySpells(sc:SpellcasterProfile,level:number):SpellcasterProfile|undefined{
 const a=sc.fontAcquisition;
 if(!a||!inventory.deities.some(d=>d.id===a.deityId)||sc.tradition!=='divine'||sc.castingType!=='prepared')return;
 const spells=[...sc.spells];
 for(const grant of clericDeitySpells(a.deityId)){
  const hit=lookupCompendiumSpell(grant.name);
  if(!hit||hit.r!==grant.rank||hit.fo||hit.t.includes('focus')||hit.t.includes('cantrip'))return;
  if(spells.some(s=>normalizeRulesName(s.name)===normalizeRulesName(grant.name)&&s.rank===grant.rank&&!s.isFocus&&!s.isInnate))continue;
  const spell=resolveSpellEntry(hit.n,grant.rank,'divine',level);
  if(spell.ruleStatus==='custom')return;
  spells.push(spell);
 }
 return {...sc,spells};
}
/** An approved cleric may prepare every common divine spell, not just
 * initial picks. Independently granted deity spells and other explicitly
 * known spells use the existing spell-list authority. */
export function approvedClericPreparation(sc:SpellcasterProfile,name:string,rank:number):boolean{
 if(!sc.fontAcquisition||sc.castingType!=='prepared'||sc.tradition!=='divine'||!Number.isSafeInteger(rank)||rank<0||rank>10||
  (rank>0&&!(sc.slotsMax[rank]>0))||typeof name!=='string')return false;
 const key=normalizeRulesName(name);
 if(sc.spells.some(sp=>normalizeRulesName(sp.name)===key&&!sp.isFocus&&!sp.isInnate&&
  (rank===0?sp.rank===0:sp.rank>0&&sp.rank<=rank)))return true;
 const hit=lookupCompendiumSpell(name);
 return !!hit&&normalizeRulesName(hit.n)===key&&hit.tr.includes('divine')&&(!hit.ra||hit.ra==='common')&&
  !hit.fo&&!hit.t.includes('focus')&&(rank===0?hit.r===0||hit.t.includes('cantrip'):
  hit.r>0&&hit.r<=rank&&!hit.t.includes('cantrip'));
}

type Sanctification=NonNullable<CharacterSheet['sanctification']>;
type DeityBenefits={name:string;skill:SkillKey;skills:readonly SkillKey[];weaponId:string;weaponIds:readonly string[];natural:readonly string[];sanctification:readonly Sanctification[];required:boolean};
/** The favored weapon must be in the catalog (Foundry slugs use hyphens,
 * catalog ids underscores). A deity with two skills offers a choice; skill
 * is the default shown before the choice is made. */
function benefitsFor(id:string):DeityBenefits|undefined{
 const d=deity(id);
 if(!d||!publishedDeityGrantEligible(clericDeitySource,id))return;
 const choices=publishedDeityValueChoices(clericDeitySource,{rollOption:'sanctification'},id);
 const sanctification=d.sanctification.filter(s=>choices?.includes(s.toLowerCase()));
 // Pinned favored-weapon rank covers every weapon the deity lists.
 const weaponIds=(d?.weapons??[]).flatMap(slug=>catalogWeaponId(slug)??[]);
 const weaponId=weaponIds[0];
 if(!d.skills.length||!weaponId||!sanctification.length)return;
 return {name:d.name,skill:d.skills[0],skills:d.skills,weaponId,weaponIds,natural:d.weapons.filter(slug=>NATURAL_FAVORED.has(slug)),sanctification,required:!sanctification.includes('None')};
}
export function clericDeityBenefits(deityId:string):DeityBenefits|undefined{return benefitsFor(deityId);}
/** Deity (Cleric), class-features:DutW12WMFPHBoLTH; First Doctrine
 * (Warpriest), class-features:xxkszluN9icAiTO4. Only native equipped
 * catalog IDs are adjusted, never a guessed imported weapon name. */
export function bindNativeClericDeityBenefits(sheet:CharacterSheet,deityId:string,choice:CharacterBuilderDraft['clericSanctification']):CharacterSheet|undefined{
 const deity=clericDeityBenefits(deityId),sc=sheet.spellcasters.find(s=>s.fontAcquisition?.deityId===deityId&&s.fontAcquisition.ownerId===sheet.id);
 if(!deity||!sc||sheet.source!=='builder'||sheet.className!=='Cleric'||sheet.level<1||sheet.level>8)return;
 if(choice&&choice.deityId!==deityId)return;
 const sanctification=choice?.choice??(deity.required?deity.sanctification[0]:'None');
 const chosenSkill=choice?.skill??(deity.skills.length===1?deity.skill:undefined);
 if(!chosenSkill||!deity.skills.includes(chosenSkill))return;
 if(!deity.sanctification.includes(sanctification))return;
 const items=deity.weaponIds.flatMap(id=>WEAPON_CATALOG.find(w=>w.id===id)??[]);
 if(items.length!==deity.weaponIds.length)return;
 const skill=sheet.skills[chosenSkill],ability=ALL_SKILLS.find(s=>s.key===chosenSkill)?.ability;
 if(!ability||!skill)return;
 const skills={...sheet.skills,[chosenSkill]:skill.profRank>=2?skill:{profRank:2 as const,modifier:sheet.attributes[ability]+sheet.level+2}};
 const lowDie=(c:string)=>c==='simple'||c==='unarmed';
 const deadly=sheet.subclass==='Warpriest'&&(items.some(i=>lowDie(i.category))||deity.natural.length>0);
 const feats=[...sheet.feats];
 if(deadly&&!feats.some(f=>normalizeRulesName(f.name)==='deadly simplicity')){
  feats.push({...classifyImportedFeat('Deadly Simplicity','Feature',1),slot:'Subclass grant'});
 }
 const hasDeadly=deadly||feats.some(f=>normalizeRulesName(f.name)==='deadly simplicity'&&f.category==='Class'&&!!f.slot&&f.level<=sheet.level);
 const dieSteps=[4,6,8,10,12];
 const weapons=sheet.weapons.map(w=>{
  // A natural favored attack only changes when its die is below d6.
  if(hasDeadly&&w.weaponCategory==='unarmed'&&w.damageDie===4&&deity.natural.includes(w.name.toLowerCase().replace(/s?$/,'')==='jaw'?'jaws':w.name.toLowerCase()))
   return {...w,damageDie:6};
  const item=items.find(i=>w.id==='wpn-b-'+i.id);
  if(!item)return w;
  // Use the actual class/category baseline so training does not stack with
  // the Warpriest's level-three martial training.
  const rank=getClassWeaponRank(sheet.className,sheet.level,item.category,item.group,undefined,sheet.subclass);
  const i=dieSteps.indexOf(w.damageDie);
  return {...w,attackBonus:w.attackBonus+(rank===0?sheet.level+2:0),
   damageDie:hasDeadly&&lowDie(item.category)&&i>=0?dieSteps[Math.min(i+1,dieSteps.length-1)]:w.damageDie};
 });
 return {...sheet,skills,weapons,feats,sanctification,specials:[...sheet.specials,'Deity: '+deity.name,...items.map(i=>'Favored Weapon: '+i.name)]};
}

/** Exact catalog weapons in native level 1–8 Cleric builds. A favored weapon
 * is trained from the beginning, and never gains the same training twice. */
export function earlyClericWeaponProficiencyDelta(sheet:CharacterSheet,weaponId:string,toLevel:number):number|undefined{
 if(sheet.source!=='builder'||sheet.className!=='Cleric'||!['Warpriest','Cloistered Cleric'].includes(sheet.subclass??'')||
  sheet.level<1||toLevel!==sheet.level+1||toLevel>8)return;
 const item=WEAPON_CATALOG.find(w=>'wpn-b-'+w.id===weaponId);
 if(!item)return;
 const acquisition=sheet.spellcasters.find(s=>s.fontAcquisition?.ownerId===sheet.id)?.fontAcquisition;
 const favored=acquisition&&clericDeityBenefits(acquisition.deityId)?.weaponIds.includes(item.id);
 const subtotal=(level:number)=>{
  const baseline=getClassWeaponRank(sheet.className,level,item.category,item.group,undefined,sheet.subclass);
  const rank=favored?Math.max(2,baseline):baseline;
  return rank>0?level+rank:0;
 };
 return subtotal(toLevel)-subtotal(sheet.level);
}
