import type {CharacterSheet,ImportedFeat,ProficiencyRank,SaveKey,SkillKey} from '../types/pf2e';
import inventory from '../data/compendium/owned-rule-inventory.json';
import {COMMON_LANGUAGES,languageIdentity} from '../data/characterBuilder/languages';
import {MULTILINGUAL_ID,multilingualEach,multilingualOptions} from './ancestryFeatSlots';
import {ALL_SKILLS} from './pf2eRules';
import {listCompendiumFeats,normalizeRulesName,type CompendiumFeat} from './pf2eRulesCompendium';
import {classifyImportedFeat} from './pf2eCompendium';
import {canonicalFeatName,checkFeatEligibility,contextFromCharacter} from './rulesFilter';
import {isDniCompendiumFeat} from './compendium/contentDni';
import {childNeedsSubChoice} from './archetypeBasicClassFeats';
import {applyRecordedRankFloor,cannyRecordedRank,generalRankSources} from './generalProficiencyFeats';
import {rankUpgradeOperand} from './rules/imports/ownedRankUpgrades';
import {ancestralParagonSource} from './generalAncestryAccess';
import {projectClassSkillFloors} from './classSkillFloors';
import {reconcileClassFeatSkillGrants} from './classFeatSkillGrants';
import {projectClassFeatLores} from './rules/exploration/skillTrainingFeats';
import {blastElements,elementalEvolutionOptions,knownKineticElements} from './playerRules';
import {getClassWeaponRank,getWeaponSpecializationBonus} from './pf2eClassProgression';
import {WITCH_ARMAMENTS,witchArmamentAttack} from './rules/integration/witchPatrons';
import {eidolonCantripOptions} from './eidolonMagic';
import {nativeEidolonPreset} from './eidolonPresets';
import {rescaleCompanionToLevel} from './pf2eCompanions';
import {DRUID_ORDERS,subclassFeatGrants} from './classFeatSlots';
import {applyAncestryLevelUp,withSkillRank} from './ancestryLevelUp';

/** One reader for the choices that feats publish as Foundry ChoiceSet rules.
 * It walks a feat's rules in order, asks for each set with the options the
 * record lists, and gives what the rules after it grant. A list or condition
 * it cannot judge from the sheet offers nothing. */
type Rule=Record<string,unknown>;
type Record_={id:string;name:string;system:{rules:Rule[]}};
const records=new Map((inventory.records as unknown as Record_[]).map(r=>[r.id,r]));

/** Feats whose printed text was compared with what the rules below and the
 * live readers do. `times` is how often the feat can be taken. */
interface Admission {
 times?:number;
 /** What is left of the prerequisites once the offered options prove the rest. */
 prerequisite?:string;
 /** The exact rank a chosen skill must have before the feat raises it. */
 from?:Readonly<Record<string,ProficiencyRank>>;
 /** Slot label that a chosen child feat is stored under. */
 slot?:string;
 language?:true;
 /** How many answers to try when listing them all, for a feat whose own feats ask for long lists in turn. */
 listed?:number;
 /** Values that no live reader plays. */
 without?:readonly string[];
}
const admissions:Readonly<Record<string,Admission>>={
 'feats:Rfyhlyql1GSoDkI2':{}, // Natural Skill
 'feats:c9rhGmKft1BVT4JO':{times:5,from:{skillMaster:4,skillExpert:2},prerequisite:'Rogue Dedication or Investigator Dedication'}, // Skill Mastery
 'feats:1ZbLYY5m2YALrrgA':{prerequisite:'Monk Dedication'}, // Perfection's Path
 'feats:ciI4pld6HFRUjFB6':{times:2,language:true}, // Officer's Education
 'feats:D3SuA5MaKucO1flE':{times:20,slot:'General Training grant'}, // General Training
 'feats:Ht6b8H9DpA9lWzAg':{times:20}, // Advanced General Training
 'feats:PodajLVxqYSAqVox':{slot:'Natural Ambition'}, // Natural Ambition
 [ancestralParagonSource]:{slot:'Ancestral Paragon grant',listed:30}, // Ancestral Paragon
 'feats:wtTye8OrC9cuK7YP':{}, // Beast Trainer
 'feats:oM5TORDkpchJF0R2':{}, // Scion of Many Planes
 'feats:2UhnxV2RWMmmgKja':{times:3}, // Precious Alloys
 'feats:OwJRuy4EW8vW09AI':{}, // Metal-veined Strikes
 'feats:S1Z5dFAkMKkFSofk':{}, // War Conditioning
 'feats:FI4MnH0KQfIKJRNT':{}, // Arcane Locomotion
 'feats:FayzcoNaiIdyPS2j':{times:2,without:['echo-precise','tremor-precise']}, // Greater Animal Senses
};
/** Choices the character builder already plays, offered here from its lists. */
type Walk=(state:CharacterSheet,take:(options:readonly string[])=>string|undefined,record:ImportedFeat,nested:NestedFeats)=>CharacterSheet|undefined;
const specials:Readonly<Record<string,{times?:number;walk:Walk}>>={
 // Multilingual: any common or uncommon language. A later Society rank adds one more, chosen with that increase.
 [MULTILINGUAL_ID]:{times:20,walk:(pc,take)=>{
  let state=pc;
  for(let left=multilingualEach(pc.feats,pc.skills.society?.profRank??0,pc.level,pc.heritage);left>0;left--){
   const open=multilingualOptions(state.languages);
   if(!open.length)return state===pc?undefined:state;
   const pick=take(open);
   if(pick===undefined)return undefined;
   state={...state,languages:[...state.languages,pick]};
  }
  return state;
 }},
 // Incredible Companion (Druid): the one mature animal companion still to specialize.
 'feats:qgW8uHJXJGl3DKBS':{walk:(pc,take)=>{
  const grown=(pc.companions??[]).filter(c=>c.kind==='animal_companion'&&!c.purchasedMount&&c.isMature&&!c.animalAdvancement),pick=take(pc.level>=8&&grown.length===1?['Nimble','Savage']:[]);
  return pick==='Nimble'||pick==='Savage'?{...pc,companions:pc.companions!.map(c=>c===grown[0]?rescaleCompanionToLevel({...c,animalAdvancement:pick},pc.level,pc.maxHp,pc.ac):c)}:undefined;
 }},
 // Elemental Evolution: Rage reads the saved damage type.
 'feats:XjoKCfvaSVaRHIV1':{walk:(pc,take)=>take(elementalEvolutionOptions(pc.subclass??''))===undefined?undefined:pc},
 // Witch's Armaments
 'feats:XHaxSBOaFMnBbBKt':{times:3,walk:(pc,take)=>{
  const attack=(n:typeof WITCH_ARMAMENTS[number])=>{const rank=getClassWeaponRank(pc.className,pc.level,'unarmed','brawling',undefined,pc.subclass);return witchArmamentAttack(n,pc.level,pc.attributes,rank,getWeaponSpecializationBonus(pc.className,pc.level,rank));};
  const open=WITCH_ARMAMENTS.filter(n=>!pc.weapons.some(w=>w.id===attack(n).id)),pick=take(open);
  return pick!==undefined?{...pc,weapons:[...pc.weapons,attack(pick as typeof WITCH_ARMAMENTS[number])]}:undefined;
 }},
 // Order Explorer. Orders whose feat brings a companion or focus spell need
 // more than the feat and are chosen in the character builder.
 'feats:9onf3uGvZRnNLPR6':{times:4,walk:(pc,take,record,nested)=>{
  const held=[pc.subclass??'',...pc.specials].map(normalizeRulesName);
  const open=Object.entries(DRUID_ORDERS).filter(([name,o])=>!held.includes(normalizeRulesName(name))&&!('companion' in o)&&o.feat!=='Untamed Form'&&!ownsName(pc,o.feat));
  const pick=take(open.map(([name])=>name)),order=open.find(([name])=>name===pick)?.[1];
  const next=order&&withChild(pc,record,order.feat,'Feature','Order Explorer grant',undefined,nested);
  return next&&{...next,specials:[...next.specials,pick!]};
 }},
 // Multifarious Muse
 'feats:a898miJnjgD93ZsX':{times:4,walk:(pc,take,record,nested)=>{
  const held=[pc.subclass??'',...pc.specials].map(normalizeRulesName);
  const open=['Enigma Muse','Polymath Muse','Trickster Muse','Warrior Muse'].filter(m=>!held.includes(normalizeRulesName(m))&&subclassFeatGrants('Bard',m).every(f=>!ownsName(pc,f)));
  const pick=take(open);
  if(pick===undefined)return undefined;
  const next=withChild(pc,record,subclassFeatGrants('Bard',pick)[0],'Feature','Multifarious Muse grant',undefined,nested);
  return next?{...next,specials:[...next.specials,pick]}:undefined;
 }},
 // Dual Studies: read by the eidolon's statistics; the summoner's half is an ordinary rank.
 'feats:2Lcwqwq8CF40TYHd':{walk:(pc,take)=>{
  const open=ALL_SKILLS.filter(s=>pc.skills[s.key]?.profRank===0),learned=take(open.map(s=>'Eidolon: '+s.label));
  const own=open.filter(s=>'Eidolon: '+s.label!==learned),mine=learned&&take(own.map(s=>'You: '+s.label)),skill=own.find(s=>'You: '+s.label===mine)?.key;
  return skill&&withSkillRank(pc,skill,pc.level>=7?4:2);
 }},
 // Magical Understudy. A fey eidolon has this feat already.
 'feats:WfbmFsRxbVyzMmCz':{walk:(pc,take)=>{
  const preset=nativeEidolonPreset(pc.companions?.find(c=>c.kind==='eidolon')?.subtype??'');
  if(!preset||preset.subtype==='Fey Eidolon')return undefined;
  const open=eidolonCantripOptions(preset),first=take(open);
  return first!==undefined&&take(open.filter(n=>n!==first))!==undefined?pc:undefined;
 }},
 // Skilled Partner: the eidolon's own feats, not the summoner's. A feat that
 // asks for a choice of its own (Assurance, Additional Lore) is not offered.
 'feats:xXHoyccK5ZG2AJKg':{walk:(pc,take,_,nested)=>{
  const open=(most:number)=>listCompendiumFeats().filter(f=>f.c==='skill'&&f.l>=1&&f.l<=most&&!f.t.includes('archetype')&&f.sourceId&&!isDniCompendiumFeat(f)&&!nested.asks(f)&&
   checkFeatEligibility(f,contextFromCharacter(pc),{slotLevel:pc.level}).status!=='blocked').map(f=>f.n).sort();
  const first=take(open(1));
  return first!==undefined&&take(open(2).filter(n=>n!==first))!==undefined?pc:undefined;
 }},
};
/** How the feat a choice grants asks for and settles its own choices. */
export interface NestedFeats {
 /** Undefined when the feat asks nothing; empty when it cannot be taken now. */
 next(pc:CharacterSheet,feat:CompendiumFeat,answers:readonly string[]):readonly string[]|undefined;
 /** Whether every effect of acquiring it runs through `apply`. */
 settles(feat:CompendiumFeat):boolean;
 asks(feat:CompendiumFeat):boolean;
 apply(pc:CharacterSheet,feat:CompendiumFeat,record:ImportedFeat):CharacterSheet|undefined;
}
export const publishedChoiceFeat=(feat:CompendiumFeat)=>!!feat.sourceId&&(Object.hasOwn(admissions,feat.sourceId)&&records.get(feat.sourceId)?.name===feat.n||Object.hasOwn(specials,feat.sourceId))&&!isDniCompendiumFeat(feat);
/** The prerequisites left to check when the options themselves prove the rest. */
export const publishedChoicePrerequisite=(feat:CompendiumFeat)=>publishedChoiceFeat(feat)?admissions[feat.sourceId!]?.prerequisite:undefined;
export const publishedChoicesListed=(feat:CompendiumFeat)=>admissions[feat.sourceId??'']?.listed??160;
export const publishedChoiceTimes=(feat:CompendiumFeat)=>admissions[feat.sourceId??'']?.times??specials[feat.sourceId??'']?.times??1;

const ownsName=(pc:CharacterSheet,name:string)=>pc.feats.some(f=>canonicalFeatName(f.name)===canonicalFeatName(name));
const camel=(name:string)=>name.toLowerCase().replace(/['’]/g,'').replace(/[^a-z0-9]+(.)?/g,(_,c?:string)=>c?c.toUpperCase():'');
const labelOf=(value:string)=>/^Compendium\.pf2e\.feats-srd\.Item\.(.+)$/.exec(value)?.[1]??value;
type Truth=boolean|undefined;
const every=(xs:readonly Truth[]):Truth=>xs.includes(false)?false:xs.includes(undefined)?undefined:true;
const some=(xs:readonly Truth[]):Truth=>xs.includes(true)?true:xs.includes(undefined)?undefined:false;
/** Three-valued predicate over one statement reader and one number reader. */
function judge(p:unknown,state:(option:string)=>Truth,number:(v:unknown)=>number|undefined):Truth{
 if(typeof p==='string')return state(p);
 if(Array.isArray(p))return every(p.map(x=>judge(x,state,number)));
 if(!p||typeof p!=='object'||Object.keys(p).length!==1)return undefined;
 const [op,arg]=Object.entries(p)[0],list=(Array.isArray(arg)?arg:[arg]) as unknown[];
 const not=(v:Truth):Truth=>v===undefined?undefined:!v;
 if(['gte','gt','lte','lt','eq'].includes(op)){
  const [a,b]=list.map(number);
  return a===undefined||b===undefined?undefined:op==='gte'?a>=b:op==='gt'?a>b:op==='lte'?a<=b:op==='lt'?a<b:a===b;
 }
 const each=list.map(x=>judge(x,state,number));
 return op==='and'?every(each):op==='or'?some(each):op==='not'||op==='nor'?not(some(each)):op==='nand'?not(every(each)):undefined;
}
const skillKeys=ALL_SKILLS.map(s=>s.key);
const saveKeys:readonly SaveKey[]=['fortitude','reflex','will'];
/** Facts of the sheet that option lists ask about. */
function sheetRank(pc:CharacterSheet,option:string):number|undefined{
 const [,kind,key]=/^(skill|save):([a-z]+):rank$/.exec(option)??[];
 if(kind==='skill')return pc.skills[key as SkillKey]===undefined?undefined:pc.skills[key as SkillKey].profRank/2;
 const rank=kind==='save'&&saveKeys.includes(key as SaveKey)?cannyRecordedRank(pc,key as SaveKey):undefined;
 return rank===undefined?undefined:rank/2;
}
function sheetJudge(pc:CharacterSheet,p:unknown,taken:ReadonlyMap<string,ReadonlySet<string>>):Truth{
 const number=(v:unknown)=>typeof v==='number'?v:v==='self:level'?pc.level:typeof v==='string'?sheetRank(pc,v):undefined;
 return judge(p,option=>{
  const rank=/^(.+:rank):(\d)$/.exec(option);
  if(rank){const have=sheetRank(pc,rank[1]);return have===undefined?undefined:have===Number(rank[2]);}
  const at=option.lastIndexOf(':'),picks=taken.get(option.slice(0,at));
  return picks?picks.has(option.slice(at+1)):undefined;
 },number);
}
/** Whether a stocked feat fits a published option filter. */
function featFits(feat:CompendiumFeat,filter:unknown,pc:CharacterSheet):Truth{
 const number=(v:unknown)=>typeof v==='number'?v:v==='item:level'?feat.l:v==='self:level'?pc.level:undefined;
 return judge(filter,option=>{
  // Whose ancestry feat it may be is a prerequisite, which grantable() judges.
  if(/^item:(?:tag:universal|trait:(?:ancestry|\{actor\|system\.details\.(?:ancestry|heritage)\..+\}))$/.test(option))return feat.c==='ancestry';
  const [,kind,value]=/^item:(level|category|trait|type):(.+)$/.exec(option.replace('{actor|system.details.class.trait}',pc.className.trim().toLowerCase()))??[];
  if(kind==='level')return feat.l===Number(value);
  if(kind==='category')return feat.c===value;
  if(kind==='trait')return feat.t.includes(value);
  if(kind==='type')return value==='feat';
  const slug=/^item:([a-z0-9-]+)$/.exec(option)?.[1];
  return slug?feat.n.toLowerCase().replace(/['’]/g,'').replace(/[^a-z0-9]+/g,'-')===slug:undefined;
 },number);
}
/** Feats whose acquisition changes the sheet in ways only their own slot settles. */
const slotOnly=new Set<string>([generalRankSources.armor,generalRankSources.weapon,ancestralParagonSource]);
function grantable(pc:CharacterSheet,feat:CompendiumFeat,nested:NestedFeats):boolean{
 if(!feat.sourceId||feat.ra&&feat.ra!=='common'||isDniCompendiumFeat(feat)||slotOnly.has(feat.sourceId))return false;
 if(!nested.asks(feat)&&(childNeedsSubChoice(feat)||ownsName(pc,feat.n))||nested.asks(feat)&&!nested.settles(feat))return false;
 if(feat.t.includes('impulse')){
  const owned=knownKineticElements([pc.subclass??'',...pc.specials]),needs=Object.keys(blastElements).filter(e=>feat.t.includes(e));
  if(!owned.length||needs.some(e=>!owned.includes(e as typeof owned[number])))return false;
 }
 // A jinxed halfling cannot learn Halfling Luck.
 if(feat.sourceId==='feats:ZbRVqf14RTJJIZXG'&&normalizeRulesName(pc.heritage)==='jinxed halfling')return false;
 return checkFeatEligibility(feat,contextOf(pc),{slotLevel:pc.level}).status==='ok'&&nested.next(pc,feat,[])?.length!==0;
}
const categoryOf=(feat:CompendiumFeat):ImportedFeat['category']=>feat.c==='ancestry'?'Ancestry':feat.t.includes('skill')||feat.c==='skill'?'Skill':feat.c==='general'?'General':'Class';
let byName:Map<string,CompendiumFeat[]>|undefined;
function stocked(name:string):CompendiumFeat|undefined{
 if(!byName){byName=new Map();for(const f of listCompendiumFeats()){const k=normalizeRulesName(f.n);byName.set(k,[...byName.get(k)??[],f]);}}
 const hits=byName.get(normalizeRulesName(name))??[];
 return hits.length===1?hits[0]:undefined;
}
/** Adds one granted feat and everything acquiring it gives. */
function withChild(pc:CharacterSheet,root:ImportedFeat,name:string,category:ImportedFeat['category']|undefined,slot:string,answers:readonly string[]|undefined,nested:NestedFeats):CharacterSheet|undefined{
 const feat=stocked(name);
 if(!feat?.sourceId||isDniCompendiumFeat(feat))return undefined;
 const extra=answers?.length?answers.join(' | '):undefined;
 const child=classifyImportedFeat(feat.n,category??categoryOf(feat),pc.level,extra);
 if(child.publishedFeatSourceId!==feat.sourceId)return undefined;
 const record:ImportedFeat={...child,id:root.id+':grant:'+feat.sourceId+(extra?':'+encodeURIComponent(extra):''),slot};
 let next:CharacterSheet|undefined={...pc,feats:[...pc.feats,record]};
 next=nested.asks(feat)?nested.apply(next,feat,record):applyAncestryLevelUp(next,feat,record);
 if(!next)return undefined;
 next=reconcileClassFeatSkillGrants(projectClassSkillFloors(next,next.level));
 if(next.source==='builder')next={...next,lores:projectClassFeatLores(next.lores,next.feats,next.level,next.attributes.int,next.className)};
 return next;
}
/** A skill feat goes with a skill when training in that skill is asked for. */
const goesWith=(feat:CompendiumFeat,skills:readonly string[])=>skills.some(s=>new RegExp('\\b(?:trained|expert|master|legendary) in (?:[^;]*\\b)?'+s+'\\b','i').test(feat.pre??''));

/** Feat lists per staged sheet: one screen asks for the same list many times. */
const offered=new WeakMap<CharacterSheet,Map<Rule,string[]>>();
const contexts=new WeakMap<CharacterSheet,ReturnType<typeof contextFromCharacter>>();
const contextOf=(pc:CharacterSheet)=>contexts.get(pc)??contexts.set(pc,contextFromCharacter(pc)).get(pc)!;
export type PublishedWalk={next:readonly string[]}|{done:CharacterSheet;used:number};
/** Walks one feat with the answers given so far. `pc` already holds `record`.
 * Undefined when an answer is not one the feat offers. */
export function walkPublishedChoice(pc:CharacterSheet,feat:CompendiumFeat,record:ImportedFeat,answers:readonly string[],nested:NestedFeats):PublishedWalk|undefined{
 if(!publishedChoiceFeat(feat))return undefined;
 let used=0,open:readonly string[]|undefined;
 const take=(options:readonly string[]):string|undefined=>{
  if(used===answers.length){open=options;return undefined;}
  const found=options.find(o=>o===answers[used]);
  if(found!==undefined)used++;
  return found;
 };
 const special=specials[feat.sourceId!];
 if(special){
  const done=special.walk(pc,take,record,nested);
  return open?{next:open}:done?{done,used}:undefined;
 }
 const source=records.get(feat.sourceId!)!,admission=admissions[feat.sourceId!];
 const copies=pc.feats.filter(f=>f.id!==record.id&&f.publishedFeatSourceId===feat.sourceId&&f.extra);
 const picks=new Map<string,string>(),pickedSkills:string[]=[];
 const written=(text:string)=>text.replace(/\{item\|flags\.system\.rulesSelections\.([A-Za-z0-9]+)\}/g,(all,flag:string)=>picks.get(flag)??all);
 const sets=source.system.rules.filter(r=>r.ignored!==true&&r.key==='ChoiceSet');
 let state=pc;
 if(admission.language){
  const known=new Set(state.languages.map(languageIdentity)),pick=take(COMMON_LANGUAGES.filter(l=>!known.has(languageIdentity(l))));
  if(pick===undefined)return open?{next:open}:undefined;
  state={...state,languages:[...state.languages,pick]};
 }
 for(const rule of source.system.rules){
  if(rule.ignored===true)continue;
  if(rule.key==='ChoiceSet'){
   const flag=typeof rule.flag==='string'?rule.flag:camel(source.name),roll=typeof rule.rollOption==='string'?rule.rollOption:undefined;
   const taken=new Map(roll?[[roll,new Set(copies.flatMap(f=>f.extra!.split(' | ')[sets.indexOf(rule)]??[]))]]:[]);
   const choices=rule.choices as unknown,config=(choices as {config?:string}|undefined)?.config;
   let values:string[]=[],child=false;
   if(Array.isArray(choices))values=(choices as {value:unknown;predicate?:unknown}[]).filter(c=>typeof c.value==='string'&&(c.predicate===undefined||sheetJudge(state,c.predicate,taken)===true)).map(c=>c.value as string);
   else if(config==='skills'||config==='saves'){
    const keys:readonly string[]=config==='skills'?skillKeys:saveKeys,asked=JSON.stringify((choices as Rule).predicate??[]),from=admission.from?.[flag];
    values=keys.filter(k=>sheetJudge(state,JSON.parse(asked.replaceAll('{choice|value}',k)),taken)===true&&!pickedSkills.includes(k)&&
     (from===undefined||state.skills[k as SkillKey]?.profRank===from));
   }else if(choices&&typeof choices==='object'&&Array.isArray((choices as Rule).filter)){
    child=true;
    const skills=admission.from?pickedSkills:undefined,at=state;
    const known=offered.get(at)??offered.set(at,new Map()).get(at)!;
    values=known.get(rule)??listCompendiumFeats().filter(f=>f.l<=at.level&&featFits(f,(choices as Rule).filter,at)===true&&(!skills||goesWith(f,skills))&&!!stocked(f.n)&&grantable(at,f,nested)).map(f=>f.n).sort((a,b)=>a.localeCompare(b,'en'));
    known.set(rule,values);
   }
   values=values.filter(v=>!admission.without?.includes(v)&&!(taken.get(roll??'')?.has(v)));
   if(!child&&values.length&&values.every(v=>v!==labelOf(v))){const at=state;values=values.filter(v=>{const f=stocked(labelOf(v));return !!f&&grantable(at,f,nested);});}
   const pick=take(values.map(labelOf));
   if(pick===undefined)return open?{next:open}:undefined;
   picks.set(flag,values.find(v=>labelOf(v)===pick)!);
   if(config==='skills')pickedSkills.push(pick);
   // The one feat a choice grants is its last question; what is left answers the feat's own.
   if(child||pick!==values.find(v=>labelOf(v)===pick)){
    const granted=stocked(pick)!,rest=answers.slice(used),asks=nested.next(state,granted,rest);
    if(asks)return {next:asks};
    const next=withChild(state,record,granted.n,undefined,admission.slot??'Granted by '+feat.n,rest,nested);
    if(!next)return undefined;
    state=next;used=answers.length;
   }
   continue;
  }
  if(rule.key!=='ActiveEffectLike'||rule.mode!=='upgrade'||typeof rule.path!=='string'||!/^system\.(skills|saves)\./.test(rule.path))continue;
  const path=written(rule.path),[,kind,key]=/^system\.(skills|saves)\.([a-z]+)\.rank$/.exec(path)??[];
  const taken=new Map<string,ReadonlySet<string>>();
  for(const set of sets){const flag=typeof set.flag==='string'?set.flag:camel(source.name),pick=picks.get(flag);if(typeof set.rollOption==='string'&&pick!==undefined)taken.set(set.rollOption,new Set([pick]));}
  const rank=rankUpgradeOperand(rule,path,{'self:level':state.level},rule.predicate===undefined?true:sheetJudge(state,rule.predicate,taken));
  if(rank===undefined)return undefined;
  if(kind==='skills'&&skillKeys.includes(key as SkillKey))state=withSkillRank(state,key as SkillKey,rank);
  else if(kind==='saves'&&saveKeys.includes(key as SaveKey)){
   const raised=applyRecordedRankFloor(state,key as SaveKey,rank);
   if(!raised)return undefined;
   state=raised;
  }else return undefined;
 }
 return {done:state,used};
}
