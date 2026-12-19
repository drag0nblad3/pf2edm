import type {CharacterSheet,SpellcasterProfile,SkillKey} from '../../../types/pf2e';
import type {CharacterBuilderDraft} from '../../pf2eBuilderData';
import {lookupCompendiumSpell,normalizeRulesName} from '../../pf2eRulesCompendium';
import {resolveSpellEntry,classifyImportedFeat} from '../../pf2eCompendium';
import {WEAPON_CATALOG} from '../../../data/characterBuilder/equipment';
import {getClassWeaponRank} from '../../pf2eClassProgression';
import {ALL_SKILLS} from '../../pf2eRules';
import {CHAMPION_DEITIES} from '../progression/championDeity';
import {DOMAIN_INITIAL_SPELLS} from '../progression/domainSpells';

/** Pinned Divine Mysteries deities (deities-001.jsonl, revision
 * 7d3884d3ef447afbb4434ec4d0802cceaa615ac7): primary domains, font, skill,
 * favored weapon and sanctification are shared with the champion table.
 * Alternate domains and repeated Domain Initiate selections are separate. */
const deity=(id:string)=>CHAMPION_DEITIES.find(d=>d.id===id);
export function clericDomainOptions(deityId:string):{domain:string;spell:string}[]{
 return (deity(deityId)?.domains??[]).filter(d=>DOMAIN_INITIAL_SPELLS[d]).map(domain=>({domain,spell:DOMAIN_INITIAL_SPELLS[domain].name}));
}
export function hasNativeDomainInitiate(sheet:CharacterSheet):boolean{
 return sheet.source==='builder'&&sheet.className==='Cleric'&&sheet.feats.some(f=>
  f.name.trim().toLowerCase()==='domain initiate'&&f.level>=1&&f.level<=sheet.level&&
  (f.category==='Feature'&&f.slot==='Subclass grant'&&sheet.subclass==='Cloistered Cleric'||
   f.category==='Class'&&!!f.slot&&!f.isFreeArchetype));
}
/** Called after independent Font/deity approval. A missing selection does not
 * invent a domain; a stale or ineligible selection fails. */
export function bindNativeClericDomain(sheet:CharacterSheet,deityId:string,choice:CharacterBuilderDraft['clericDomain']):CharacterSheet|undefined{
 if(!choice)return sheet;
 if(choice.deityId!==deityId||!hasNativeDomainInitiate(sheet))return;
 const selected=clericDomainOptions(deityId).find(o=>o.domain===choice.domain);
 if(!selected||!lookupCompendiumSpell(selected.spell)||sheet.focusSpells.length||sheet.focusPointsMax)return;
 const spell=resolveSpellEntry(selected.spell,1,'divine',sheet.level,true);
 if(!spell.isFocus||spell.ruleStatus==='custom')return;
 return {...sheet,focusSpells:[spell],focusPointsMax:1,focusPointsCurrent:1,
  specials:[...sheet.specials,'Domain: '+selected.domain]};
}

/** Deity-granted spells through rank two from the same pinned deity records.
 * A future-rank grant is listed now, but cannot be prepared or cast without
 * the ordinary slots of that rank. It does not create slots or Font uses. */
const deitySpells:Readonly<Record<string,readonly {name:string;rank:number}[]>>={
 'deities:eErEiVmBqltYXFJ6':[{name:'Sure Strike',rank:1},{name:'Enlarge',rank:2}],
 'deities:QRkcFciCOmFoxF1B':[{name:'Charm',rank:1}],
 'deities:AlL9GtlTldbqNoVm':[{name:'Charm',rank:1}],
 'deities:v67fHklTZ6LoU54q':[{name:'Fleet Step',rank:1},{name:'Stupefy',rank:2}],
 'deities:JgqH3BhuEuA4Zyqs':[{name:'Sleep',rank:1}],
 'deities:mm1j6UbHqFCI8fwB':[{name:'Sure Strike',rank:1}],
 'deities:swwwP7eVmlNuWTb7':[{name:'Gust of Wind',rank:1}],
 'deities:qqqrbq4uCrelQvgH':[{name:'Jump',rank:1}],
 'deities:aipkJQxP4GBsTaGq':[{name:'Spider Sting',rank:1},{name:'Animal Form',rank:2}],
 'deities:9EKyWmjLUu42evxC':[{name:'Force Barrage',rank:1},{name:'Embed Message',rank:2}],
 'deities:GX6PF9ifR47Xyjg9':[{name:'Illusory Disguise',rank:1},{name:'Invisibility',rank:2}],
 'deities:Bhxji0kxIbMKqdkw':[{name:'Breathe Fire',rank:1},{name:'Enlarge',rank:2}],
 'deities:BNycwu3I21dTh4D9':[{name:'Breathe Fire',rank:1}],
 'deities:gxwmzxUWBOhdgFSN':[{name:'Dizzying Colors',rank:1}],
 'deities:22n3N47sqbqbDxbp':[{name:'Goblin Pox',rank:1},{name:'False Vitality',rank:2}],
 'deities:ZfN7jkK6boU1FuiS':[{name:'Phantom Pain',rank:1}],
 'deities:HtRxo4J3elFteIqu':[{name:'Endure',rank:1},{name:'Animus Mine',rank:2}],
 'deities:jL1qiVOZBKXETtVD':[{name:'Penumbral Shroud',rank:1}],
 'deities:s9opv94lGDRKnw6W':[{name:'Sure Strike',rank:1}],
 'deities:r5vooG7NfvA9prJK':[{name:'Ant Haul',rank:1},{name:'Enlarge',rank:2}],
 // Abadar (Illusory Object), Pharasma and Torag (Mindlink): DNI rank-1 grants are omitted.
};
export function clericDeitySpells(deityId:string):readonly {name:string;rank:number}[]{
 return deitySpells[deityId]??[];
}
/** Only bind after the existing approved, owner-specific Font choice. */
export function bindClericDeitySpells(sc:SpellcasterProfile,level:number):SpellcasterProfile|undefined{
 const a=sc.fontAcquisition;
 if(!a||!Object.hasOwn(deitySpells,a.deityId)||sc.tradition!=='divine'||sc.castingType!=='prepared')return;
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
type DeityBenefits={name:string;skill:SkillKey;skills:readonly SkillKey[];weaponId:string;sanctification:readonly Sanctification[];required:boolean};
/** The favored weapon must be in the catalog (Foundry slugs use hyphens,
 * catalog ids underscores). A deity with two skills offers a choice; skill
 * is the default shown before the choice is made. */
function benefitsFor(id:string):DeityBenefits|undefined{
 const d=deity(id),slug=d?.weapons[0];
 const weaponId=slug&&[slug,slug.replace(/-/g,'_')].find(w=>WEAPON_CATALOG.some(x=>x.id===w));
 if(!d||!d.skills.length||!weaponId)return;
 return {name:d.name,skill:d.skills[0],skills:d.skills,weaponId,sanctification:d.sanctification,required:!d.sanctification.includes('None')};
}
export function clericDeityBenefits(deityId:string):DeityBenefits|undefined{return benefitsFor(deityId);}
/** Deity (Cleric), class-features:DutW12WMFPHBoLTH; First Doctrine
 * (Warpriest), class-features:xxkszluN9icAiTO4. Only native equipped
 * catalog IDs are adjusted, never a guessed imported weapon name. */
export function bindNativeClericDeityBenefits(sheet:CharacterSheet,deityId:string,choice:CharacterBuilderDraft['clericSanctification']):CharacterSheet|undefined{
 const deity=clericDeityBenefits(deityId),sc=sheet.spellcasters.find(s=>s.fontAcquisition?.deityId===deityId&&s.fontAcquisition.ownerId===sheet.id);
 if(!deity||!sc||sheet.source!=='builder'||sheet.className!=='Cleric'||sheet.level<1||sheet.level>5)return;
 if(choice&&choice.deityId!==deityId)return;
 const sanctification=choice?.choice??(deity.required?deity.sanctification[0]:'None');
 const chosenSkill=choice?.skill??(deity.skills.length===1?deity.skill:undefined);
 if(!chosenSkill||!deity.skills.includes(chosenSkill))return;
 if(!deity.sanctification.includes(sanctification))return;
 const item=WEAPON_CATALOG.find(w=>w.id===deity.weaponId);
 if(!item)return;
 const skill=sheet.skills[chosenSkill],ability=ALL_SKILLS.find(s=>s.key===chosenSkill)?.ability;
 if(!ability||!skill)return;
 const skills={...sheet.skills,[chosenSkill]:skill.profRank>=2?skill:{profRank:2 as const,modifier:sheet.attributes[ability]+sheet.level+2}};
 const deadly=sheet.subclass==='Warpriest'&&(item.category==='simple'||item.category==='unarmed');
 const feats=[...sheet.feats];
 if(deadly&&!feats.some(f=>normalizeRulesName(f.name)==='deadly simplicity')){
  feats.push({...classifyImportedFeat('Deadly Simplicity','Feature',1),slot:'Subclass grant'});
 }
 // Use the actual class/category baseline so training does not stack with
 // the Warpriest's level-three martial training.
 const rank=getClassWeaponRank(sheet.className,sheet.level,item.category,item.group,undefined,sheet.subclass);
 const training=rank===0?sheet.level+2:0;
 const hasDeadly=(item.category==='simple'||item.category==='unarmed')&&(deadly||feats.some(f=>normalizeRulesName(f.name)==='deadly simplicity'&&f.category==='Class'&&!!f.slot&&f.level<=sheet.level));
 const dieSteps=[4,6,8,10,12];
 const weapons=sheet.weapons.map(w=>{
  if(w.id!=='wpn-b-'+item.id)return w;
  const i=dieSteps.indexOf(w.damageDie);
  return {...w,attackBonus:w.attackBonus+training,
   damageDie:hasDeadly&&i>=0?dieSteps[Math.min(i+1,dieSteps.length-1)]:w.damageDie};
 });
 return {...sheet,skills,weapons,feats,sanctification,specials:[...sheet.specials,'Deity: '+deity.name,'Favored Weapon: '+item.name]};
}

/** Exact catalog weapons in native level 1–3 Cleric builds. A favored weapon
 * is trained from the beginning, and never gains the same training twice. */
export function earlyClericWeaponProficiencyDelta(sheet:CharacterSheet,weaponId:string,toLevel:number):number|undefined{
 if(sheet.source!=='builder'||sheet.className!=='Cleric'||!['Warpriest','Cloistered Cleric'].includes(sheet.subclass??'')||
  sheet.level<1||toLevel!==sheet.level+1||toLevel>3)return;
 const item=WEAPON_CATALOG.find(w=>'wpn-b-'+w.id===weaponId);
 if(!item)return;
 const acquisition=sheet.spellcasters.find(s=>s.fontAcquisition?.ownerId===sheet.id)?.fontAcquisition;
 const favored=acquisition&&clericDeityBenefits(acquisition.deityId)?.weaponId===item.id;
 const subtotal=(level:number)=>{
  const baseline=getClassWeaponRank(sheet.className,level,item.category,item.group,undefined,sheet.subclass);
  const rank=favored?Math.max(2,baseline):baseline;
  return rank>0?level+rank:0;
 };
 return subtotal(toLevel)-subtotal(sheet.level);
}
