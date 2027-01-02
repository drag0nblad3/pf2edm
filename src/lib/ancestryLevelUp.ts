import type {CharacterSheet,ImportedFeat,ProficiencyRank,SkillKey} from '../types/pf2e';
import {atRank} from './skillRank';
import {ALL_SKILLS} from './pf2eRules';
import {BUILDER_BACKGROUNDS,isPlainBackground} from '../data/characterBuilder/backgrounds';
import {searchEquipment} from './equipmentCompendium';
import {classifyImportedFeat} from './pf2eCompendium';
import {listCompendiumSpells,lookupCompendiumFeat,normalizeRulesName,type CompendiumFeat} from './pf2eRulesCompendium';
import {ancestryIdentity} from './characterSourceFacts';
import {matchesAncestryFeat} from './ancestryFeatSlots';
import {ancestryGrantedFeatIdentity} from './generalFeatSlots';
import {isDniCompendiumSpell,isDniFeat} from './compendium/contentDni';
import {getClassWeaponRank,getWeaponSpecializationBonus} from './pf2eClassProgression';
import {rogueRacketName} from './rules/integration/sneakAttack';
import {additionalLoreRank,projectNamedLoreRankFloor} from './rules/exploration/skillTrainingFeats';
import {CONSULT_THE_STARS_SKILLS,DWARF_CLAN_LORE_TABLE,HOLD_MARK_EMBLEMS,WARMASK_SOURCES,NATURAL_MUTAGENS,chosenAncestrySkillGrant,iruxiClawUpgrade,mergeAncestryLores,naturalAttackChoices,ownedFixedAncestryLore,resolveFreeHeartBackground} from './ancestryAcquisition';
import {ancestryFeatBonusGrants,ancestryTrainingPlan} from './ancestryFeatEffects';
import {ancestryFeatWeapons} from './ancestryFeatWeapons';
import {wellspringMagic,earlierInnateTraditions,ancestryFeatCantripOptions,ancestryFeatInnateCasters,adaptedCantripSpell,adaptiveAdeptSpell,withAdaptedCantrip,ancestryMagicFeats,rankedAncestryGrants,type AncestryMagicFeat} from './ancestryFeatMagic';
import {fixedHeritageFeats,heritageInnateCaster,heritageNaturalWeapons} from './ancestryHeritageRules';
import {CULTURAL_FEATS,GOBLIN_HERITAGES,DRACONIC_EXEMPLARS,VERSATILE_ATTACKS,allowedExemplars,draconicResistanceOptions,resolveVersatileChoices,type VersatileChoices} from './versatileHeritageChoices';

/** Ancestry feats at level-up, through the same grants the character builder
 * uses: training, Lore, bonus feats, natural attacks, innate cantrips and
 * Speed. A choice the builder asks for is asked here too, one part at a time;
 * nothing is chosen for the player. */
type Choices=VersatileChoices;
type Part=(pc:CharacterSheet,feat:CompendiumFeat,answers:readonly string[])=>readonly string[];
interface ChoiceSpec {parts:readonly Part[];save:(answers:readonly string[],pc:CharacterSheet)=>Partial<Choices>}
const fixed=(options:readonly string[]):Part=>()=>options;
const one=(options:readonly string[],save:(answer:string)=>Partial<Choices>):ChoiceSpec=>({parts:[fixed(options)],save:([a])=>save(a)});
const two=(options:readonly string[],save:(pair:string[])=>Partial<Choices>):ChoiceSpec=>({parts:[fixed(options),(_pc,_feat,[first])=>options.filter(o=>o!==first)],save:a=>save([...a])});
const title=(s:string)=>s.replace(/(^|[ -])\p{L}/gu,c=>c.toUpperCase());
const previous=(pc:CharacterSheet,feat:CompendiumFeat)=>[...pc.feats,{...classifyImportedFeat(feat.n,'Ancestry',pc.level),slot:'Preview'}];
/** Weapons whose traits name an ancestry, which is what the feat asks for. */
const ancestryWeaponTraits=['catfolk','conrasu','dwarf','elf','fetchling','geniekin','ghoran','gnoll','gnome','goblin','grippli','halfling','hobgoblin','kobold','kholo','nagaji','orc','tengu','tripkee','vanara','vishkanya','azarketi'];
let uncommonWeapons:readonly string[]|undefined;
const unconventional=()=>uncommonWeapons??=[...new Set(searchEquipment({type:'weapon',maxLevel:1}).filter(e=>e.ra==='uncommon'&&(e.category==='simple'||e.category==='martial')&&e.t.some(t=>ancestryWeaponTraits.includes(t))).map(e=>e.n))].sort();
const commonAncestries=['dwarf','elf','gnome','goblin','halfling','human','leshy','orc'];
let commonWeapons:readonly {name:string;traits:readonly string[]}[]|undefined;
const commonAncestryWeapons=()=>commonWeapons??=searchEquipment({type:'weapon',maxLevel:1}).flatMap(e=>{const traits=e.t.filter(t=>commonAncestries.includes(t));return traits.length?[{name:e.n,traits}]:[];}).sort((a,b)=>a.name.localeCompare(b.name));
const traditions=['arcane','divine','occult','primal'] as const;
const classCaster=(pc:CharacterSheet)=>pc.spellcasters.find(s=>s.castingSource==='class');
const ownsNamed=(pc:CharacterSheet,name:string)=>pc.feats.some(f=>normalizeRulesName(f.name)===normalizeRulesName(name));
/** Not judged once the feat is on the sheet: the builder shows the answer beside what it gave. */
const culturalOptions=(pc:CharacterSheet,ancestry:string)=>(CULTURAL_FEATS[ancestry]??[]).filter(n=>pc.versatileChoices?.culturalFeat?.feat===n||!ownsNamed(pc,n));
/** The next question of the learned feat itself, such as another skill for one already trained. */
const culturalQuestion:Part=(pc,_feat,[,name,...answers])=>{const learned=name&&!ownsNamed(pc,name)?lookupCompendiumFeat(name):undefined;return learned?ancestryLevelUpNext(pc,learned,answers)??[]:[];};
const koboldBenefactor=(dragon:string):Partial<Choices>=>{
 const e=DRACONIC_EXEMPLARS.find(x=>x.dragon===dragon);
 return {koboldBreathBenefactor:e&&{shape:e.shape,damageType:e.damageType,save:e.save,tradition:e.tradition} as Choices['koboldBreathBenefactor']};
};
const specs:Readonly<Record<string,ChoiceSpec>>={
 ...Object.fromEntries(naturalAttackChoices.map(row=>[row.sourceId,{parts:[pc=>!row.heritage||row.heritage===ancestryIdentity(pc.heritage)?row.options.map(o=>o.name):[]],save:([a])=>({[row.key]:a})} satisfies ChoiceSpec])),
 'feats:U38YThMudfDihnj1':one(VERSATILE_ATTACKS['Draconic Aspect'].map(a=>a.name),draconicAspect=>({draconicAspect})),
 'feats:eUyZBi8vV5QDxOXD':one(VERSATILE_ATTACKS['Bestial Manifestation'].map(a=>a.name),bestialManifestation=>({bestialManifestation})),
 'feats:95DHxSO4TOP8W7qM':one(['climb','swim'],a=>({sublimeMobility:a as Choices['sublimeMobility']})),
 'feats:qCV04rZMty2TJBrX':{parts:[pc=>ancestryIdentity(pc.heritage)==='frozen wind kitsune'?[]:['electricity','fire']],save:([a])=>({foxfireDamage:a as Choices['foxfireDamage']})},
 'feats:6lMKIvO6McMW0FBJ':{parts:[pc=>ancestryIdentity(pc.heritage)==='born of item'?['bludgeoning','slashing']:[]],save:([a])=>({morphicDamage:a})},
 'feats:yMfZulJcoSomQ6dO':one(['acid','cold','electricity','fire'],a=>({elementalWrathDamage:a as Choices['elementalWrathDamage']})),
 'feats:AKrxQ2JuDObM8coY':{parts:[pc=>pc.vision==='low-light'?['darkvision','scent']:['low-light-vision','scent']],save:([a])=>({animalSense:a as Choices['animalSense']})},
 'feats:ZTVvk5HgcWbXegZ6':one(['darkvision','echolocation','low-light-vision','scent','tremorsense'],a=>({naturalSense:a as Choices['naturalSense']})),
 'feats:DFSeNLLmFyUzprIx':one(['acid','cold','electricity','fire','sonic','poison','spirit','mental'],a=>({benefactorDamage:a as Choices['benefactorDamage']})),
 'feats:aQNsD2t0Tb4vToA4':one(Object.keys(HOLD_MARK_EMBLEMS),a=>({holdMark:a as Choices['holdMark']})),
 'feats:1HsH8hE79MDsi8kK':one(Object.keys(WARMASK_SOURCES),a=>({warmask:a as Choices['warmask']})),
 // A warmask keeps its source; only one painted before the sheet recorded it is asked about here.
 'feats:RrtqD8WmoUumauJD':{parts:[pc=>pc.versatileChoices?.warmask?[]:Object.keys(WARMASK_SOURCES)],save:([a])=>a?{warmask:a as Choices['warmask']}:{}},
 'feats:AJHMnoK9Xp1DTj4g':one(Object.keys(DWARF_CLAN_LORE_TABLE),a=>({clanLore:a as Choices['clanLore']})),
 'feats:UBAARc8Zo3Gzfhul':one(Object.keys(NATURAL_MUTAGENS),a=>({naturalMutagen:a as Choices['naturalMutagen']})),
 'feats:AAYN41WtyMZaLV1N':one(['fresh','salt'],a=>({nativeWaters:a as Choices['nativeWaters']})),
 'feats:mmYAiK3x0UMcgiNv':two(['air','earth','fire','water'],a=>({dualbornElements:a as Choices['dualbornElements']})),
 'feats:qvxHGcOUYVG7Tqt4':two(['Engineering Lore','Explosive Lore','Firearm Lore'],a=>({dongunLores:a as Choices['dongunLores']})),
 'feats:hTdf9tpuImptkZLM':{parts:[pc=>BUILDER_BACKGROUNDS.filter(b=>b.name!==pc.background&&isPlainBackground(b)).map(b=>b.name).sort()],save:([a])=>({freeHeartBackground:a})},
 'feats:49mBVNF4SK6iYdJm':{parts:[()=>unconventional()],save:([a])=>({unconventionalWeapon:a})},
 'feats:mI6dFvu28r66SfY0':{
  parts:[(pc,feat)=>allowedExemplars(previous(pc,feat)).filter(e=>!pc.versatileChoices?.exemplar||e.dragon===pc.versatileChoices.exemplar).map(e=>e.dragon),
   (_pc,_feat,[dragon])=>draconicResistanceOptions(dragon)],
  save:([exemplar,resistance])=>({exemplar,resistance})},
 'feats:PPUNMjRLQYnmwQvF':one(DRACONIC_EXEMPLARS.map(e=>e.dragon),koboldBenefactor),
 // A kobold has one benefactor, so Kobold Breath's answer stands.
 'feats:9tO7Kovo3Ugy0175':{parts:[pc=>pc.versatileChoices?.koboldBreathBenefactor?[]:DRACONIC_EXEMPLARS.map(e=>e.dragon)],save:([dragon])=>dragon?koboldBenefactor(dragon):{}},
 'feats:eVn6hBjNjTB4liKw':{parts:[pc=>GOBLIN_HERITAGES.filter(h=>ancestryIdentity(h)!==ancestryIdentity(pc.heritage))],save:([a])=>({lamashtuHeritage:a})},
 // The ancestry, its feat, and at level-up whatever that feat asks in turn.
 'feats:Z56DtGBd3AcZOCeG':{parts:[
   pc=>Object.keys(CULTURAL_FEATS).filter(a=>ancestryIdentity(a)!==ancestryIdentity(pc.ancestry)&&culturalOptions(pc,a).length>0),
   (pc,_feat,[ancestry])=>culturalOptions(pc,ancestry),culturalQuestion,culturalQuestion,culturalQuestion,
  ],save:([ancestry,feat])=>ancestry&&feat?{culturalFeat:{ancestry,feat}}:{}},
 'feats:DBWfPOYZaupwo3rz':{parts:[pc=>{const from=pc.versatileChoices?.adaptedCantrip?.tradition;return !from?[]:listCompendiumSpells(s=>s.r<=1&&!s.fo&&s.tr.includes(from)&&(!s.ra||s.ra==='common')&&!isDniCompendiumSpell(s)).map(s=>s.n).sort();}],save:([adaptiveAdept])=>({adaptiveAdept})},
 'feats:NySPRgD0FjZY2QGs':{parts:[],save:()=>({})},
 // Two weapons, each from a different common ancestry.
 'feats:5dOAR7OypjgUTz07':{parts:[()=>commonAncestryWeapons().map(w=>w.name),(_pc,_feat,[first])=>{
   const taken=commonAncestryWeapons().find(w=>w.name===first)?.traits??[];
   return commonAncestryWeapons().filter(w=>!w.traits.some(t=>taken.includes(t))).map(w=>w.name);
  }],save:a=>({samsaranWeapons:[...a]})},
 // The tradition, its cantrip, and for a repertoire the cantrip it replaces.
 'feats:X9tKWtQrAcmn26Nv':{parts:[
   pc=>{const own=classCaster(pc)?.tradition;return own?traditions.filter(t=>t!==own):[];},
   (_pc,_feat,[tradition])=>listCompendiumSpells(s=>(s.r===0||s.t.includes('cantrip'))&&!s.fo&&s.tr.includes(tradition)&&(!s.ra||s.ra==='common')&&!isDniCompendiumSpell(s)).map(s=>s.n).sort(),
   pc=>{const caster=classCaster(pc);return caster?.castingType==='spontaneous'?[...new Set([...pc.versatileChoices?.adaptedCantrip?.replaces?[pc.versatileChoices.adaptedCantrip.replaces]:[],...caster.spells.filter(s=>s.isCantrip&&s.name!==pc.versatileChoices?.adaptedCantrip?.spell).map(s=>s.name)])]:[];},
  ],save:([tradition,spell,replaces])=>({adaptedCantrip:tradition?{tradition:tradition as 'arcane',spell:spell??'',...(replaces?{replaces}:{})}:undefined})},
};
/** Lore feats whose skill or Lore the player picks. */
const loreSpecs:Readonly<Record<string,{skills?:readonly SkillKey[];pick?:readonly SkillKey[];lores:readonly string[]}>>={
 'feats:FhCsnHjdIUyKteCM':{pick:['nature','occultism'],lores:['Astrology Lore','Lizardfolk Lore']},
 'feats:O8ZMCPp7jgDCN71m':{lores:['Fey Lore','First World Lore']},
 'feats:CO7O8PT8RSAR2S1I':{skills:['intimidation'],pick:['arcana','nature','occultism','religion'],lores:['Dragon Lore']},
};
/** Skills of the player's choice, without a list to pick from. */
const freeSkills:Readonly<Record<string,number>>={'feats:XXAqMjml33jnQiDO':2}; // Old Soul
const trainedSkills=(pc:CharacterSheet)=>ALL_SKILLS.filter(s=>(pc.skills[s.key]?.profRank??0)>0).map(s=>s.key);
const isAncestry=(feat:CompendiumFeat)=>feat.c==='ancestry'&&!!feat.sourceId&&!isDniFeat(feat.n,feat.sourceId);
const cantripFeat=(name:string)=>(ancestryMagicFeats as readonly string[]).includes(name)?name as AncestryMagicFeat:undefined;
interface Resolved {next?:readonly string[];answers:readonly string[];choices:Partial<Choices>;skills:SkillKey[];lores:string[];cantrip?:string;fallback:ReturnType<typeof ancestryTrainingPlan>['fallbackFeats']}
/** Walks the parts of one feat. `next` lists what the player can answer now. */
function resolve(pc:CharacterSheet,feat:CompendiumFeat,answers:readonly string[],root:ImportedFeat):Resolved|undefined{
 const id=feat.sourceId!,out:Resolved={answers:[],choices:{},skills:[],lores:[],fallback:[]};
 let at=0;
 const take=(options:readonly string[]):string|undefined=>{
  if(at===answers.length){out.next=options;return undefined;}
  const found=options.find(o=>o===answers[at]);
  if(found!==undefined)at++;
  return found;
 };
 const spec=specs[id];
 if(spec){
  const given:string[]=[];
  for(const part of spec.parts){
   const options=part(pc,feat,given);
   if(!options.length)continue;
   const pick=take(options);
   if(pick===undefined)return out.next?out:undefined;
   given.push(pick);
  }
  if(given.length)out.choices=spec.save(given,pc);
 }
 const lore=loreSpecs[id],granted:SkillKey[]=[...lore?.skills??[]];
 if(lore?.pick){const pick=take(lore.pick);if(pick===undefined)return out.next?out:undefined;granted.push(pick as SkillKey);}
 if(lore){
  if(lore.lores.length===1)out.lores.push(lore.lores[0]);
  else{const pick=take(lore.lores);if(pick===undefined)return out.next?out:undefined;out.lores.push(pick);}
 }
 const magic=cantripFeat(feat.n);
 if(magic){
  const options=ancestryIdentity(pc.heritage)==='wellspring gnome'&&!wellspringMagic(pc.spellcasters)?[]:ancestryFeatCantripOptions(magic,pc.ancestry,pc.heritage,wellspringMagic(pc.spellcasters),earlierInnateTraditions(pc,magic)).map(s=>s.n);
  const pick=take(options);
  if(pick===undefined)return out.next?out:undefined;
  out.cantrip=pick;
 }
 const before=trainedSkills(pc),plan=ancestryTrainingPlan(before,[],[root]);
 out.fallback=plan.fallbackFeats;
 out.skills=[...plan.locked].filter(s=>!before.includes(s));
 let replacements=plan.replacements+(freeSkills[id]??0);
 const train=(skill:SkillKey,replaceable:boolean)=>{
  if(!before.includes(skill)&&!out.skills.includes(skill))out.skills.push(skill);
  else if(replaceable)replacements++;
 };
 for(const s of granted)train(s,true);
 if(out.choices.holdMark)train(HOLD_MARK_EMBLEMS[out.choices.holdMark].skill,false);
 if(out.choices.warmask)train(WARMASK_SOURCES[out.choices.warmask].skill,false);
 if(out.choices.clanLore)for(const s of DWARF_CLAN_LORE_TABLE[out.choices.clanLore].skills)train(s,true);
 if(out.choices.freeHeartBackground){const bg=resolveFreeHeartBackground([root],pc.level,out.choices.freeHeartBackground);if(bg)train(bg.trainedSkill,false);}
 for(;replacements>0;replacements--){
  const options=ALL_SKILLS.map(s=>s.key).filter(s=>pc.skills[s]&&!before.includes(s)&&!out.skills.includes(s));
  if(!options.length)break;
  const pick=take(options);
  if(pick===undefined)return out.next?out:undefined;
  out.skills.push(pick as SkillKey);
 }
 out.answers=answers.slice(0,at);
 return at===answers.length?out:undefined;
}
/** The parts of a feat's choice that the character builder asks at creation.
 * Training that follows from it has the builder's own skill fields. */
export function ancestryCreationNext(pc:CharacterSheet,sourceId:string,answers:readonly string[]):readonly string[]|undefined{
 const spec=specs[sourceId],feat=pc.feats.find(f=>f.publishedFeatSourceId===sourceId);
 if(!spec||!feat)return undefined;
 const given:string[]=[],source=lookupCompendiumFeat(feat.name)!;
 for(const part of spec.parts){
  const options=part(pc,source,given);
  if(!options.length)continue;
  const answer=answers[given.length];
  if(answer===undefined)return options;
  if(!options.includes(answer))return [];
  given.push(answer);
 }
}
export const ancestryCreationChoices=(pc:CharacterSheet,sourceId:string,answers:readonly string[]):Partial<Choices>=>specs[sourceId].save(answers,pc);
/** Owned ancestry feats with such a choice. */
export const ancestryCreationFeats=(pc:CharacterSheet)=>pc.feats.filter(f=>f.category==='Ancestry'&&!!f.slot&&!!f.publishedFeatSourceId&&!!specs[f.publishedFeatSourceId]?.parts.length);
const preview=(pc:CharacterSheet,feat:CompendiumFeat):ImportedFeat=>({...classifyImportedFeat(feat.n,'Ancestry',pc.level),slot:'Preview'});
/** The next answers a player can give, or undefined once the feat has none left. */
export function ancestryLevelUpNext(pc:CharacterSheet,feat:CompendiumFeat,answers:readonly string[]):readonly string[]|undefined{
 if(!isAncestry(feat))return undefined;
 const step=resolve(pc,feat,answers,preview(pc,feat));
 return step?step.next:[];
}
/** Ancestry feats settled here. Those with one published skill list keep their own route. */
export function ancestryLevelUpFeat(feat:CompendiumFeat):boolean{
 return isAncestry(feat)&&!chosenAncestrySkillGrant(feat);
}
/** Whether the builder's choices for this feat are all known here. */
export const ancestryChoicesKnown=(feat:CompendiumFeat)=>!!feat.sourceId&&(Object.hasOwn(specs,feat.sourceId)||Object.hasOwn(loreSpecs,feat.sourceId)||Object.hasOwn(freeSkills,feat.sourceId)||!!cantripFeat(feat.n));
export const ancestryFeatTaken=(pc:CharacterSheet,feat:CompendiumFeat)=>pc.feats.some(f=>f.publishedFeatSourceId===feat.sourceId||normalizeRulesName(f.name)===normalizeRulesName(feat.n));
/** Trains a skill, or raises it to a published rank. A higher rank stays. */
export function withSkillRank(pc:CharacterSheet,skill:SkillKey,rank:ProficiencyRank):CharacterSheet{
 const old=pc.skills[skill];
 if(!old||old.profRank>=rank)return pc;
 return {...pc,skills:{...pc.skills,[skill]:atRank(old,rank,pc.level)}};
}
function withGrantedFeat(pc:CharacterSheet,root:ImportedFeat,grant:{name:string;category:'Skill'|'General';extra?:string}):CharacterSheet{
 const key=ancestryGrantedFeatIdentity(grant.name,grant.extra);
 if(pc.feats.some(f=>ancestryGrantedFeatIdentity(f.name,f.extra)===key))return pc;
 const child=classifyImportedFeat(grant.name,grant.category,root.level,grant.extra);
 if(!child.publishedFeatSourceId||isDniFeat(child.name,child.publishedFeatSourceId))return pc;
 return {...pc,feats:[...pc.feats,{...child,id:root.id+':grant:'+encodeURIComponent(key),slot:root.name+' grant'}]};
}
/** Gives everything the acquired ancestry feat `record` grants. `pc` already
 * holds the record. Undefined when the saved answers do not fit the feat. */
export function applyAncestryLevelUp(pc:CharacterSheet,feat:CompendiumFeat,record:ImportedFeat,given?:readonly string[]):CharacterSheet|undefined{
 if(!isAncestry(feat)||record.category!=='Ancestry'||!record.slot||record.publishedFeatSourceId!==feat.sourceId)return pc;
 const before={...pc,feats:pc.feats.filter(f=>f.id!==record.id)};
 const chosen=chosenAncestrySkillGrant(feat),answers=given??(!chosen&&record.extra?record.extra.split(' | '):[]);
 const plan=resolve(before,feat,answers,record);
 if(!plan||plan.next&&!chosen)return undefined;
 let next=pc;
 for(const s of chosen?[]:plan.skills)next=withSkillRank(next,s,2);
 if(Object.keys(plan.choices).length)next={...next,versatileChoices:{...next.versatileChoices,...plan.choices}};
 const versatile=resolveVersatileChoices(next.heritage,next.feats,next.versatileChoices).choices;
 // Lore, with the bonus Additional Lore feat that keeps it growing.
 const int=next.attributes.int;
 const additional=[...plan.lores,...ownedFixedAncestryLore([record],next.level).filter(r=>r.additional).map(r=>r.name)];
 let lores=mergeAncestryLores(next.lores,[record],next.level,int,next.heritage,versatile.dongunLores,versatile.clanLore,versatile.freeHeartBackground);
 for(const name of additional)lores=projectNamedLoreRankFloor(lores,title(name),additionalLoreRank(next.level),next.level,int);
 next={...next,lores};
 for(const name of additional)next=withGrantedFeat(next,record,{name:'Additional Lore',category:'Skill',extra:name});
 for(const g of ancestryFeatBonusGrants([record],plan.fallback))next=withGrantedFeat(next,record,g);
 const heart=versatile.freeHeartBackground&&resolveFreeHeartBackground([record],next.level,versatile.freeHeartBackground);
 if(heart){const [,name,extra]=/^(.*?)(?:\s*\(([^)]+)\))?$/.exec(heart.bonusFeat)??[];if(name)next=withGrantedFeat(next,record,{name,category:'Skill',extra});}
 if(chosen?.bonusFeat&&record.extra){
  const grant=chosen.bonusFeat(record.extra as SkillKey,new Set(trainedSkills(before)));
  if(grant)next=withGrantedFeat(next,record,grant);
 }
 // Natural attacks, with this feat's own only: the sheet keeps its others.
 const rank=getClassWeaponRank(next.className,next.level,'unarmed','brawling',next.fighterWeaponGroup,next.subclass);
 const thief=next.className==='Rogue'&&rogueRacketName(next.subclass??'')==='thief';
 const attacks=ancestryFeatWeapons(next.feats,next.level,next.attributes,rank,getWeaponSpecializationBonus(next.className,next.level,rank),thief,next.ancestry,next.heritage,versatile);
 const had=new Set(next.weapons.map(w=>w.id)),earlier=new Set(ancestryFeatWeapons(before.feats,next.level,next.attributes,rank,0,thief,next.ancestry,next.heritage,versatile).map(w=>w.id));
 next={...next,weapons:[...next.weapons,...attacks.filter(w=>!had.has(w.id)&&!earlier.has(w.id))]};
 if(iruxiClawUpgrade([record],next.level,ancestryIdentity(next.ancestry),versatile.iruxiArmaments))next={...next,weapons:next.weapons.map(w=>w.id==='ancestry-heritage-NfkxFWUeG6g41e8w'?{...w,damageDie:6,traits:[...new Set([...w.traits,'versatile p'])]}:w)};
 if(plan.choices.culturalFeat&&record.publishedFeatSourceId==='feats:Z56DtGBd3AcZOCeG'){
  const {ancestry,feat:name}=plan.choices.culturalFeat,learned=lookupCompendiumFeat(name)!;
  next=withGrantedFeat(next,record,{name:'Adopted Ancestry',category:'General',extra:ancestry});
  const child={...classifyImportedFeat(learned.n,'Ancestry',record.level),id:record.id+':learned',slot:record.name+' grant'};
  const taught=applyAncestryLevelUp({...next,feats:[...next.feats,child]},learned,child,plan.answers.slice(2));
  if(!taught)return undefined;
  next=taught;
 }
 const second=plan.choices.lamashtuHeritage;
 if(second){
  for(const name of fixedHeritageFeats('Goblin',second))next=withGrantedFeat(next,record,{name,category:'Skill'});
  const teeth=heritageNaturalWeapons('Goblin',second,next.level,next.attributes,rank,getWeaponSpecializationBonus(next.className,next.level,rank),thief,next.feats);
  next={...next,weapons:[...next.weapons,...teeth.filter(w=>!next.weapons.some(o=>o.id===w.id))]};
  const magic=heritageInnateCaster('Goblin',second,undefined,next.level,next.attributes.cha,Math.max(2,...next.spellcasters.map(s=>s.proficiencyRank??0)) as ProficiencyRank);
  if(magic&&!next.spellcasters.some(s=>s.name===magic.name))next={...next,spellcasters:[...next.spellcasters,magic]};
 }
 const adeptCaster=classCaster(next),adept=plan.choices.adaptiveAdept&&adeptCaster&&adeptCaster.tradition!=='innate'?adaptiveAdeptSpell(next.feats,next.level,adeptCaster.tradition,next.versatileChoices?.adaptedCantrip?.tradition,{spell:plan.choices.adaptiveAdept}):undefined;
 if(adept)next={...next,spellcasters:next.spellcasters.map(s=>s===adeptCaster&&!s.spells.some(x=>x.name===adept.name)?{...s,spells:[...s.spells,adept]}:s)};
 const caster=classCaster(next),adapted=caster&&caster.tradition!=='innate'?adaptedCantripSpell([record],next.level,caster.tradition,versatile.adaptedCantrip):undefined;
 if(caster&&adapted)next={...next,spellcasters:next.spellcasters.map(s=>s===caster?{...s,spells:withAdaptedCantrip(s.spells,s.castingType,adapted,versatile.adaptedCantrip?.replaces)}:s)};
 // Innate cantrips. Daily innate spells have their own acquisition step.
 if(!rankedAncestryGrants.some(r=>r.feat===record.name)){
  const shared=Math.max(2,next.level>=12?4:2,...next.spellcasters.map(s=>s.proficiencyRank??0)) as ProficiencyRank;
  const casters=ancestryFeatInnateCasters([record],next.ancestry,next.heritage,plan.cantrip?{[record.name]:plan.cantrip}:undefined,wellspringMagic(next.spellcasters),next.level,next.attributes.cha,shared,versatile)
   .filter(c=>c.name===record.name+' (Innate)'&&!next.spellcasters.some(s=>s.name===c.name));
  if(casters.length)next={...next,spellcasters:[...next.spellcasters,...casters]};
 }
 return next;
}
