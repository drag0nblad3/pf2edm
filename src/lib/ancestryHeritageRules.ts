import {DRAGON_RESISTANCES} from '../data/archetypes/dedications';
import {ownedArchetypeGrant} from './rules/imports/archetypeGrants';
import { draconicResistance } from './versatileHeritageChoices';
import {elfAtavismHeritage} from './versatileHeritageChoices';
import {versatileHeritage,versatileHeritageAllowed} from '../data/characterBuilder/versatileHeritages';
import { heritagePassive } from '../data/characterBuilder/ancestryArchive';
import { listCompendiumSpells, lookupCompendiumSpell } from './pf2eRulesCompendium';
import { resolveSpellEntry } from './pf2eCompendium';
import {isDniCompendiumSpell} from './compendium/contentDni';
import { calculateFallingDamage } from './pf2eRules';
import type { NumericModifier } from './rules/resolution/modifiers';
import { ancestryIdentity, matchesAncestryFeat } from './ancestryFeatSlots';
import {ownsAncestryFeat} from './ancestryFeatEffects';
import {ownedFixedAncestrySource} from './ancestryAcquisition';
import {preparedAncestryResistances} from './ancestryPreparedChoices';
import {fireSavvyRecovery,coralSymbiotesPoisonRecovery,practicedBrawn,practicedBrawnShove,blastResistance,ancestryClimbSwimUpgrade} from './ancestryCombatPassives';
import { heritageSourceFacts } from './characterSourceFacts';
import { resistanceValue } from './rules/imports/ownedDefenseTranslation';
import type { CharacterSheet, Combatant, SkillKey, ProficiencyRank, SpellcasterProfile, DegreeOfSuccess } from '../types/pf2e';

/** Exact identity pairing for reviewed native heritage mechanics. A versatile
 * heritage has a null ancestry restriction. These rows are source facts, not
 * authorization for arbitrary Foundry rule execution. */
export function heritageMatches(ancestry:string,heritage:string,row:{ancestry:string|null;heritage:string}):boolean{
  return ancestryIdentity(heritage)===ancestryIdentity(row.heritage)&&
    (row.ancestry===null||ancestryIdentity(ancestry)===ancestryIdentity(row.ancestry));
}
/** Published heritage resistances from character source facts, including the
 * heritage an Elf Atavism choice grants. Unknown/conditional effects stay manual. */
export function ancestryHeritageResistances(pc:Pick<CharacterSheet,'ancestry'|'heritage'|'level'>&Partial<Pick<CharacterSheet,'feats'|'versatileChoices'>>):NonNullable<Combatant['resistances']>{
  if(!Number.isSafeInteger(pc.level)||pc.level<1||pc.level>20)return [];
  const byType=new Map<string,number>();
  const atavism=elfAtavismHeritage(pc.heritage,pc.feats??[],pc.versatileChoices);
  for(const row of [...(heritageSourceFacts(pc.ancestry,pc.heritage)?.resistances??[]),...(atavism?heritageSourceFacts('Elf',atavism)?.resistances??[]:[])]){
    const value=resistanceValue(row.value,pc.level);
    if(value!==undefined&&value>0)byType.set(row.type,Math.max(byType.get(row.type)??0,value));
  }
  return [...byType].map(([type,value])=>({type,value}));
}
export function heritageAncestryHp(ancestry:string,heritage:string,fallback:number):number{
 const hp=heritagePassive(ancestry,heritage)?.hp;
 return hp?.mode==='override'?hp.value:hp?.mode==='upgrade'?Math.max(fallback,hp.value):fallback;
}
export function fixedHeritageFeats(ancestry:string,heritage:string):string[]{
 return [...new Set(heritagePassive(ancestry,heritage)?.feats??[])];
}
export function fixedHeritageSkills(ancestry:string,heritage:string):SkillKey[]{
 return (heritagePassive(ancestry,heritage)?.skills??[]).map(r=>r.skill);
}
export function replaceableHeritageSkills(ancestry:string,heritage:string):SkillKey[]{
 return (heritagePassive(ancestry,heritage)?.skills??[]).filter(r=>r.replacement).map(r=>r.skill);
}
export {heritageNaturalWeapons,projectAncestryNaturalUpgrade} from './ancestryNaturalWeapons';

type InnateTradition='arcane'|'divine'|'occult'|'primal';
export interface HeritageMagicChoice {tradition?:InnateTradition;cantrip?:string}
type MagicRow={ancestry:string|null;heritage:string;traditions:readonly InnateTradition[];fixed?:string;additionalFixed?:readonly string[];nonDamaging?:boolean;options?:readonly string[]};
const magicRows:readonly MagicRow[]=[
  {ancestry:'Elf',heritage:'Seer Elf',traditions:['arcane'],fixed:'Detect Magic'},
  {ancestry:'Catfolk',heritage:'Liminal Catfolk',traditions:['occult'],fixed:'Detect Magic'},
  {ancestry:'Gnome',heritage:'Fey-Touched Gnome',traditions:['primal']},
  {ancestry:'Gnome',heritage:'Wellspring Gnome',traditions:['arcane','divine','occult']},
  {ancestry:'Kobold',heritage:'Spellhorn Kobold',traditions:['arcane']},
  {ancestry:'Shisk',heritage:'Spellkeeper Shisk',traditions:['occult','primal']},
  {ancestry:'Centaur',heritage:'Budding Speaker Centaur',traditions:['divine','primal']},
  {ancestry:'Samsaran',heritage:'Oracular Samsaran',traditions:['arcane','divine','occult']},
  {ancestry:'Conrasu',heritage:'Rite of Invocation',traditions:['arcane','occult']},
  {ancestry:'Automaton',heritage:'Mage Automaton',traditions:['arcane']},
  {ancestry:'Jotunborn',heritage:'Plane-Hopper Jotunborn',traditions:['occult']},
  {ancestry:'Wayang',heritage:'Shadow of the Hermit',traditions:['occult']},
  {ancestry:'Goblin',heritage:'Dokkaebi Goblin',traditions:['occult'],fixed:'Figment'},
  {ancestry:'Kholo',heritage:'Witch Kholo',traditions:['occult'],fixed:'Figment'},
  {ancestry:'Goloma',heritage:'Vigilant Goloma',traditions:['arcane'],fixed:'Detect Magic'},
  {ancestry:null,heritage:'Talos',traditions:['arcane'],fixed:'Detect Metal'},
  // Pinned heritages:WczVM4KQq7xybsPZ and heritages:wHO5luJMODbDLXNi.
  {ancestry:'Yaksha',heritage:'Respite of Loam and Leaf',traditions:['primal']},
  {ancestry:'Fetchling',heritage:'Bright Fetchling',traditions:['occult'],fixed:'Light',additionalFixed:['Shield']},
  // Pinned heritages:ptpK6H1rM4Bu3ry4, gfXSF1TafBAmZo2u, bHgGh3vtXL7fkhIy, By1y7HCfVPgX2GmI, Iaq8C3bbC9EzZhBJ, RXn2y7QVHVB0XHr8.
  {ancestry:'Tengu',heritage:'Mountainkeeper Tengu',traditions:['primal'],fixed:'Vitality Lash'},
  {ancestry:'Sprite',heritage:'Kirakor Sprite',traditions:['primal'],fixed:'Figment'},
  {ancestry:'Vanara',heritage:'Ragdyan Vanara',traditions:['divine'],nonDamaging:true},
  {ancestry:'Yaoguai',heritage:'Born of Celestial',traditions:['divine']},
  {ancestry:'Yaoguai',heritage:'Born of Elements',traditions:['primal'],options:['Electric Arc','Frostbite','Ignition','Needle Darts','Timber','Scatter Scree','Slashing Gust','Spout']},
];
export function heritageMagicSpec(ancestry:string,heritage:string){return magicRows.find(r=>heritageMatches(ancestry,heritage,r));}
export function heritageCantripOptions(tradition:InnateTradition,spec?:Pick<MagicRow,'nonDamaging'|'options'>){
  return listCompendiumSpells(s=>{
    if(!(s.r===0||s.t.includes('cantrip'))||s.fo||!s.tr.includes(tradition)||(s.ra&&s.ra!=='common'))return false;
    if(spec?.nonDamaging&&s.dm?.some(d=>d.t!=='healing'))return false;
    if(spec?.options&&!spec.options.some(n=>n.trim().toLowerCase()===s.n.trim().toLowerCase()))return false;
    return true;
  }).sort((a,b)=>a.n.localeCompare(b.n));
}
export function resolveHeritageMagic(ancestry:string,heritage:string,choice?:HeritageMagicChoice){
  const spec=heritageMagicSpec(ancestry,heritage);
  if(!spec)return {required:false,complete:true} as const;
  const tradition=spec.traditions.length===1?spec.traditions[0]:choice?.tradition;
  if(!tradition||!spec.traditions.includes(tradition))return {required:true,complete:false} as const;
  const name=spec.fixed??choice?.cantrip;
  const spell=name?lookupCompendiumSpell(name):undefined;
  if(!spell||isDniCompendiumSpell(spell)||!(spell.r===0||spell.t.includes('cantrip'))||spell.fo||
    (!spec.fixed&&(!spell.tr.includes(tradition)||(spell.ra&&spell.ra!=='common')||
      (spec.nonDamaging&&spell.dm?.some(d=>d.t!=='healing'))||
      (spec.options&&!spec.options.some(n=>n.trim().toLowerCase()===spell.n.trim().toLowerCase())))))
    return {required:true,complete:false} as const;
  if(spec.additionalFixed?.some(name=>{const s=lookupCompendiumSpell(name);return !s||isDniCompendiumSpell(s)||s.fo||!(s.r===0||s.t.includes('cantrip'));}))return {required:true,complete:false} as const;
  return {required:true,complete:true,tradition,name:spell.n} as const;
}
export function heritageInnateCaster(ancestry:string,heritage:string,choice:HeritageMagicChoice|undefined,level:number,cha:number,rank:ProficiencyRank):SpellcasterProfile|undefined{
  const magic=resolveHeritageMagic(ancestry,heritage,choice);
  if(!magic.required||!magic.complete)return undefined;
  const attackBonus=level+Math.max(2,rank)+cha;
  return {name:heritage+' (Innate)',tradition:magic.tradition,castingType:'innate',ability:'cha',attackBonus,spellDC:10+attackBonus,
    slotsMax:{},slotsUsed:{},spells:[magic.name,...(heritageMagicSpec(ancestry,heritage)?.additionalFixed??[])].map(name=>resolveSpellEntry(name,0,magic.tradition,level,false,true))};
}

/** Ancestry identity is projected from the owning character at encounter
 * initialization. No creature's name, damage type or feat text implies it. */
type HeritageActor=Pick<Combatant,'side'|'sourceCharacterId'|'playerAncestry'|'playerHeritage'>&Partial<Pick<Combatant,'masterCombatantId'|'feats'|'versatileChoices'|'level'>>;
export function hasActorHeritage(actor:HeritageActor,ancestry:string,heritage:string):boolean{
 return actor.side==='pc'&&!actor.masterCombatantId&&!!actor.sourceCharacterId&&!!actor.playerAncestry&&!!actor.playerHeritage&&
  (heritageMatches(actor.playerAncestry,actor.playerHeritage,{ancestry,heritage})||ancestryIdentity(ancestry)==='elf'&&elfAtavismHeritage(actor.playerHeritage,actor.feats??[],actor.versatileChoices)===heritage);
}
const heritageSaveRows:readonly {ancestry:string;heritage:string;traits:readonly string[];value:number;save?:'fortitude'|'reflex'|'will'}[]=[
 {ancestry:'Orc',heritage:'Grave Orc',traits:['death','void'],value:1},
 {ancestry:'Orc',heritage:'Rainfall Orc',traits:['disease'],value:1},
 {ancestry:'Kobold',heritage:'Dragonscaled Kobold',traits:['sleep'],value:1},
 {ancestry:'Tripkee',heritage:'Thickskin Tripkee',traits:['disease','poison'],value:1},
 {ancestry:'Nagaji',heritage:'Venomshield Nagaji',traits:['poison'],value:1},
 {ancestry:'Nymph',heritage:'Dryad Nymph',traits:['disease','poison'],value:1},
 {ancestry:'Ratfolk',heritage:'Sewer Rat',traits:['disease','poison'],value:1},
 {ancestry:'Fleshwarp',heritage:'Created Fleshwarp',traits:['disease'],value:2},
 {ancestry:'Vanara',heritage:'Wajaghand Vanara',traits:['emotion'],value:1},
 {ancestry:'Tanuki',heritage:'Even-Tempered Tanuki',traits:['emotion'],value:1},
 {ancestry:'Faun',heritage:'Dreaming Faun',traits:['sleep','dream','nightmare'],value:2},
 {ancestry:'Goblin',heritage:'Dokkaebi Goblin',traits:['illusion'],value:1,save:'will'},
 {ancestry:'Leshy',heritage:'Chrysanthemum Leshy',traits:['poison'],value:1}, // published text corrects archive typo "posion"
 {ancestry:'Centaur',heritage:'Ponygait Centaur',traits:[],value:1,save:'reflex'},
];
/** Only explicit effect traits or inflicted conditions. Unsupported origin/condition
 * predicates stay manual instead of inferring a match from prose or damage. */
export function heritageSaveModifiers(actor:HeritageActor,traits?:readonly string[],save?:'fortitude'|'reflex'|'will',inflictedConditions?:readonly string[]):NumericModifier[]{
 const observed=new Set((traits??[]).map(t=>t.trim().toLowerCase()));
 const conditions=new Set((inflictedConditions??[]).map(c=>c.trim().toLowerCase()));
 const out:NumericModifier[]=heritageSaveRows.filter(r=>hasActorHeritage(actor,r.ancestry,r.heritage)&&(!r.save||r.save===save)&&(r.traits.length===0||r.traits.some(t=>observed.has(t))))
  .map(r=>({source:'heritage:'+r.heritage,type:'circumstance',value:r.value}));
 if(conditions.has('confused')&&hasActorHeritage(actor,'Minotaur','Ghost Bull Minotaur'))
  out.push({source:'heritage:Ghost Bull Minotaur',type:'circumstance',value:1});
 return out;
}
// Pinned heritage save-degree clauses. Apply one change to the original
// degree, never a chain of upgrades or a bonus to static save DCs.
const heritageSaveDegreeRows:readonly {ancestry:string;heritage:string;sourceId:string;traits:readonly string[];from:DegreeOfSuccess;to:DegreeOfSuccess}[]=[
 {"ancestry":"Bugbear","heritage":"Koblak Bugbear","sourceId":"heritages:H16ph8CHJG0fpyqA","traits":["emotion"],"from":"success","to":"criticalSuccess"},
 {"ancestry":"Fleshwarp","heritage":"Discarded Fleshwarp","sourceId":"heritages:OtqOC3ElpF444qMe","traits":["transmutation"],"from":"success","to":"criticalSuccess"},
 {"ancestry":"Sprite","heritage":"Dijiang","sourceId":"heritages:TXBsQbzDg1AjJnop","traits":["emotion"],"from":"failure","to":"success"},
 {"ancestry":"Fetchling","heritage":"Resolute Fetchling","sourceId":"heritages:VAo6NnrCEAAOUSkc","traits":["emotion"],"from":"success","to":"criticalSuccess"},
 {"ancestry":"Fleshwarp","heritage":"Technological Fleshwarp","sourceId":"heritages:n2DKA0OQQcfvZRly","traits":["emotion"],"from":"success","to":"criticalSuccess"},
 {"ancestry":"Tengu","heritage":"Jinxed Tengu","sourceId":"heritages:g4FRxyuHndZu4KTo","traits":["curse","misfortune"],"from":"success","to":"criticalSuccess"},
 {"ancestry":"Poppet","heritage":"Wishborn Poppet","sourceId":"heritages:w5801ArZQCU8IXnU","traits":["emotion","fear"],"from":"success","to":"criticalSuccess"},
];
export function heritageSaveDegree(actor:HeritageActor,degree:DegreeOfSuccess,traits?:readonly string[]):DegreeOfSuccess{
 const observed=new Set((traits??[]).map(t=>t.trim().toLowerCase()));
 if(hasActorHeritage(actor,'Tanuki','Even-Tempered Tanuki')&&observed.has('emotion')&&degree==='failure')return 'criticalFailure';
 const rule=heritageSaveDegreeRows.find(r=>r.from===degree&&r.traits.some(t=>observed.has(t))&&hasActorHeritage(actor,r.ancestry,r.heritage)&&heritageSourceFacts(r.ancestry,r.heritage)?.id===r.sourceId);
 if(rule)return rule.to;
 if(degree!=='success')return degree;
 if(actor.side==='pc'&&!actor.masterCombatantId&&actor.sourceCharacterId&&actor.playerAncestry&&actor.playerHeritage&&versatileHeritageAllowed(actor.playerAncestry,actor.playerHeritage)&&versatileHeritage(actor.playerHeritage)?.fearSuccess&&observed.has('fear'))return 'criticalSuccess';
 if((hasActorHeritage(actor,'Vanara','Wajaghand Vanara')||hasActorHeritage(actor,'Tanuki','Even-Tempered Tanuki'))&&observed.has('emotion'))return 'criticalSuccess';
 if(hasActorHeritage(actor,'Ratfolk','Sewer Rat')&&(observed.has('poison')||observed.has('disease')))return 'criticalSuccess';
 if(hasActorHeritage(actor,'Halfling','Gutsy Halfling')&&observed.has('emotion'))return 'criticalSuccess';
 if(hasActorHeritage(actor,'Dwarf','Death Warden Dwarf')&&observed.has('void'))return 'criticalSuccess';
 return degree;
}

function ownsRecoveryFeat(actor:HeritageActor,ancestry:string,feat:string,sourceId:string,minimumLevel=5):boolean{
 return actor.side==='pc'&&!actor.masterCombatantId&&!!actor.sourceCharacterId&&actor.playerAncestry?.trim().toLowerCase()===ancestry&&(ownedFixedAncestrySource(actor.feats??[],actor.level??0,{feat,sourceId},'7d3884d3ef447afbb4434ec4d0802cceaa615ac7')?.level??0)>=minimumLevel;
}
/** Source-owned lineage, limited to the three printed persistent damage types. */
function cindersoulRecovery(actor:HeritageActor,type:string):boolean{
 return ['acid','bleed','poison'].includes(type)&&actor.side==='pc'&&!actor.masterCombatantId&&!!actor.sourceCharacterId&&
 !!actor.playerAncestry&&!!actor.playerHeritage&&matchesAncestryFeat(['naari'],actor.playerAncestry,actor.playerHeritage)&&
 !!ownedFixedAncestrySource(actor.feats??[],actor.level??0,{feat:'Cindersoul',sourceId:'feats:HZJqMESaEHTfefz3'},'7d3884d3ef447afbb4434ec4d0802cceaa615ac7');
}
/** Charhide changes only persistent fire recovery, not ordinary saves or
 * recovery checks of other damage types. */
export function heritagePersistentRecoveryDC(actor:HeritageActor,type:string):number{
 return cindersoulRecovery(actor,type)||coralSymbiotesPoisonRecovery(actor,type)||(type==='fire'&&(hasActorHeritage(actor,'Goblin','Charhide Goblin')||fireSavvyRecovery(actor,type)))||(type==='bleed'&&(ownsRecoveryFeat(actor,'orc','Scar-Thick Skin','feats:z2z3UTayfUhcGazv')||ownsRecoveryFeat(actor,'samsaran','Blood Like Water','feats:UzYLSiDBFCGewhFi')))?10:15;
}
/** Only the particularly appropriate, already validated assistance route uses this DC. */
export function heritageAssistedPersistentRecoveryDC(actor:HeritageActor,type:string):number{
 return cindersoulRecovery(actor,type)||coralSymbiotesPoisonRecovery(actor,type)||(type==='bleed'&&(ownsRecoveryFeat(actor,'samsaran','Blood Like Water','feats:UzYLSiDBFCGewhFi')||
  ownsRecoveryFeat(actor,'orc','Scar-Thick Skin','feats:z2z3UTayfUhcGazv')))||
  (type==='fire'&&fireSavvyRecovery(actor,type))?5:10;
}
/** Nine Lives removes the dying-value addend, while the existing Toughness
 * adjustment is preserved. Death-threshold authorization is independent. */
export function heritageRecoveryCheckDC(actor:HeritageActor,dying:number,toughness:boolean):number{
 return 10+(hasActorHeritage(actor,'Catfolk','Nine Lives Catfolk')?0:dying)-Number(toughness)-Number(ownsRecoveryFeat(actor,'orc','Defy Death','feats:OXhrwQgnZdOi81Yi'));
}

/** Exact heritage fall effects. Cat Fall and distance reduction both apply
 * before damage; zero damage means no fall-induced prone condition. */
export function ancestryFallingDamage(actor:HeritageActor&Pick<Combatant,'hasCatFall'|'skillRanks'>&Partial<Pick<Combatant,'feats'|'level'|'freeHands'>>,dropFt:number):number{
 // Windweb Tripkee (heritages:xaTTN5anLEBzWCzv) requires a free hand.
 if(hasActorHeritage(actor,'Tripkee','Windweb Tripkee')&&(actor.freeHands??0)>=1)return 0;
 if(hasActorHeritage(actor,'Leshy','Leaf Leshy')||hasActorHeritage(actor,'Surki','Elytron Surki')||hasActorHeritage(actor,'Poppet','Stuffed Poppet')||hasActorHeritage(actor,'Awakened Animal','Flying Animal')||hasActorHeritage(actor,'Tengu','Skyborn Tengu'))return 0;
 const windPillow=actor.side==='pc'&&!actor.masterCombatantId&&actor.sourceCharacterId&&actor.playerAncestry&&actor.playerHeritage&&
  matchesAncestryFeat(['sylph'],actor.playerAncestry,actor.playerHeritage)&&ownedFixedAncestrySource(actor.feats??[],actor.level??0,{feat:'Wind Pillow',sourceId:'feats:0198lXWmDdrVWolN'},'7d3884d3ef447afbb4434ec4d0802cceaa615ac7');
 const reduced=windPillow?Math.max(0,dropFt-10):dropFt;
 const distance=hasActorHeritage(actor,'Goblin','Unbreakable Goblin')?reduced/2:reduced;
 const plumekith=actor.playerHeritage&&ancestryIdentity(actor.playerHeritage)==='nephilim'&&actor.side==='pc'&&!actor.masterCombatantId&&actor.sourceCharacterId&&actor.feats?.some(f=>f.category==='Ancestry'&&!!f.slot&&f.name==='Plumekith');
 return Math.floor(calculateFallingDamage(distance,actor.hasCatFall,actor.skillRanks?.acrobatics??0)*(plumekith?0.5:1));
}

/** Explicit maneuver context only; do not change the actor's ordinary save DC. */
export function heritageManeuverDefense(actor:HeritageActor,action:string):NumericModifier[]{
 const applies=(['shove','trip','reposition'].includes(action)&&(hasActorHeritage(actor,'Dwarf','Rock Dwarf')||hasActorHeritage(actor,'Leshy','Root Leshy')))||
  (['shove','trip','reposition','disarm'].includes(action)&&hasActorHeritage(actor,'Tripkee','Stickytoe Tripkee'))||
  (['grapple','trip'].includes(action)&&(hasActorHeritage(actor,'Ghoran','Strong Oak')||hasActorHeritage(actor,'Nagaji','Sacred Nagaji')));
 const out:NumericModifier[]=applies?[{source:'heritage:'+actor.playerHeritage,type:'circumstance',value:2}]:[];
 // Earthbond contributes to the maneuver DC only, never unrelated saves.
 if((action==='shove'||action==='reposition')&&actor.side==='pc'&&!actor.masterCombatantId&&actor.sourceCharacterId&&actor.playerAncestry&&actor.playerHeritage&&matchesAncestryFeat(['dragonblood'],actor.playerAncestry,actor.playerHeritage)&&
  (ownedFixedAncestrySource(actor.feats??[],actor.level??0,{feat:'Earthbond',sourceId:'feats:ED4CiawXGklyubnk'},'7d3884d3ef447afbb4434ec4d0802cceaa615ac7')?.level??0)>=5)
  out.push({source:'feats:ED4CiawXGklyubnk',type:'circumstance',value:2});
 return out;
}
export function heritageForcedMovementDistance(actor:HeritageActor,distanceFt:number):number{
 return distanceFt>=10&&hasActorHeritage(actor,'Dwarf','Rock Dwarf')?distanceFt/2:distanceFt;
}
export function heritageAthleticsModifiers(actor:HeritageActor,action?:string):NumericModifier[]{
 if((action==='climb'||action==='swim')&&hasActorHeritage(actor,'Orc','Rainfall Orc'))return [{source:'heritage:Rainfall Orc',type:'circumstance',value:2}];
 if(action==='climb'&&hasActorHeritage(actor,'Goblin','Tailed Goblin'))return [{source:'heritage:Tailed Goblin',type:'circumstance',value:2}];
 if(action==='swim'&&hasActorHeritage(actor,'Kashrishi','Lethoci'))return [{source:'heritage:Lethoci',type:'circumstance',value:2}];
 if((action==='high-jump'||action==='long-jump')&&hasActorHeritage(actor,'Sprite','Kirakor Sprite'))return [{source:'heritage:Kirakor Sprite',type:'circumstance',value:2}];
 return practicedBrawn(actor,action);
}

/** Pinned Vine Leshy (evXJISqyhl3fHE9u), Caveclimber Kobold (5A1wMPdzN1OWE4cY),
 * Sure Feet, and Rock Runner (NIUSBGMmdqhkYtmo, stone/earth Balance only).
 * Other actions and all other degrees are unchanged. */
export function heritageAthleticsDegree(actor:HeritageActor&Partial<Pick<Combatant,'feats'|'level'>>,action:string,degree:DegreeOfSuccess,opts?:{stoneTerrain?:boolean}):DegreeOfSuccess{
 if(action==='swim'&&degree==='criticalFailure'&&hasActorHeritage(actor,'Kashrishi','Lethoci'))return 'failure';
 if(degree!=='success')return degree;
 if(action==='shove'&&practicedBrawnShove(actor)||ancestryClimbSwimUpgrade(actor,action))return 'criticalSuccess';
 if(action==='swim'&&(hasActorHeritage(actor,'Azarketi','River Azarketi')||hasActorHeritage(actor,'Shoony','Paddler Shoony')))return 'criticalSuccess';
 // Gecko's Grip upgrades the ordinary climb check except for Cliffscale,
 // which has a separate climb-speed acquisition instead.
 if(action==='climb'&&actor.side==='pc'&&!actor.masterCombatantId&&actor.sourceCharacterId&&
    ancestryIdentity(actor.playerAncestry??'')==='lizardfolk'&&!hasActorHeritage(actor,'Lizardfolk','Cliffscale Lizardfolk')&&
    actor.level!==undefined&&actor.level>=5&&(ownedFixedAncestrySource(actor.feats??[],actor.level,{feat:"Gecko's Grip",sourceId:'feats:kGed3uQbZ7x5SBB8'},'7d3884d3ef447afbb4434ec4d0802cceaa615ac7')?.level??0)>=5)return 'criticalSuccess';
 if(action==='climb'&&(hasActorHeritage(actor,'Leshy','Vine Leshy')||hasActorHeritage(actor,'Kobold','Caveclimber Kobold')||hasActorHeritage(actor,'Lizardfolk','Cliffscale Lizardfolk')||ownsSureFeet(actor)))return 'criticalSuccess';
 if(action==='balance'&&ownsSureFeet(actor))return 'criticalSuccess';
 if(action==='swim'&&ownsAncestryFeat(actor,'changeling','Brine May'))return 'criticalSuccess';
 if(action==='balance'&&opts?.stoneTerrain&&actor.side==='pc'&&!!actor.sourceCharacterId&&!!actor.playerAncestry&&!!actor.playerHeritage&&
   ancestryIdentity(actor.playerAncestry)==='dwarf'&&!!actor.feats?.some(f=>f.category==='Ancestry'&&!!f.slot&&f.name.trim().toLowerCase()==='rock runner'&&(actor.level===undefined||f.level<=actor.level)))
   return 'criticalSuccess';
 return degree;
}
/** Sure Feet (halfling): success to Balance or Climb becomes a critical
 * success, and you aren't off-guard while Balancing or Climbing. */
export function ownsSureFeet(actor:Partial<Pick<Combatant,'feats'|'level'>>):boolean{
 return !!actor.feats?.some(f=>f.name.trim().toLowerCase()==='sure feet'&&(actor.level===undefined||f.level<=actor.level));
}
/** Seer Elf (heritages:jEtVesbqYcWGbBYk): +1 circumstance bonus to Identify Magic and Decipher Writing of a magical nature. */
export function heritageMagicSkillModifiers(actor:HeritageActor,action?:string):NumericModifier[]{
 return (action==='identify-magic'||action==='decipher-writing')&&hasActorHeritage(actor,'Elf','Seer Elf')
  ?[{source:'heritage:Seer Elf',type:'circumstance',value:1}]:[];
}

/** Whisper Elf: hearing a concealed or hidden target lowers the targeting
 * flat check to 3 or 9. Requires that you can hear (not Deafened). */
export function whisperElfHears(actor:HeritageActor&Partial<Pick<Combatant,'conditions'>>):boolean{
 return hasActorHeritage(actor,'Elf','Whisper Elf')&&!actor.conditions?.some(c=>c.name==='Deafened');
}
/** Seek bonuses from Whisper Elf (hidden or undetected within 30 ft, if you
 * can hear) and Sensate Gnome (undetected within its 30-ft scent). Both are
 * circumstance bonuses, so they don't stack. Ported from stale PR #14. */
export function heritageSeekModifiers(actor:HeritageActor&Partial<Pick<Combatant,'conditions'>>,distanceFt:number,state:'observed'|'hidden'|'undetected'):NumericModifier[]{
 if(!Number.isFinite(distanceFt)||distanceFt<0||distanceFt>30||state==='observed')return [];
 const out:NumericModifier[]=[];
 if(whisperElfHears(actor))out.push({source:'heritage:Whisper Elf',type:'circumstance',value:2});
 if(state==='undetected'&&(hasActorHeritage(actor,'Gnome','Sensate Gnome')||hasActorHeritage(actor,'Ratfolk','Longsnout Rat')))out.push({source:'heritage:'+actor.playerHeritage,type:'circumstance',value:2});
 return out;
}

/** Source-owned ancestry and heritage resistances, shared by roster and encounter. */
export function characterAncestryResistances(pc:Pick<CharacterSheet,'ancestry'|'heritage'|'level'|'feats'|'versatileChoices'|'daily'>):NonNullable<Combatant['resistances']>{
 const dragon=draconicResistance(pc.heritage,pc.feats,pc.versatileChoices,pc.level);
 const owner={...pc,side:'pc'};
 const choice=ownedArchetypeGrant(owner,'dragonDisciple')?.feat.extra?.match(/^Dragon: ([A-Za-z]+)$/)?.[1];
 const type=choice&&Object.hasOwn(DRAGON_RESISTANCES,choice)?DRAGON_RESISTANCES[choice]:undefined;
 const value=Math.floor(pc.level/2)+(ownedArchetypeGrant(owner,'scales')?3:0);
 const mortType=ownedArchetypeGrant(owner,'mortification')?.feat.extra?.match(/^(bludgeoning|piercing|slashing)$/)?.[1];
 const hellknightCount=mortType?Math.max(2,pc.feats.filter(f=>f.category==='Archetype'&&f.level<=pc.level&&f.traits?.some(t=>t.toLowerCase()==='hellknight')).length):0;
 const wormType=ownedArchetypeGrant(owner,'wormskin')?.feat.extra?.match(/^(bludgeoning|cold|fire)$/)?.[1];
 const wormValue=wormType?Math.floor(pc.level/2):0;
 return [
  ...ancestryHeritageResistances(pc),
  ...blastResistance(pc),
  ...preparedAncestryResistances(pc),
  ...(dragon?[dragon]:[]),
  ...(type?[{type,value}]:[]),
  ...(mortType?[{type:mortType,value:hellknightCount}]:[]),
  ...(wormType&&wormValue>0?[{type:wormType,value:wormValue}]:[]),
 ];
}

export {heritageNaturalStrikeBindings} from './ancestryNaturalWeapons';
export {magicRows as heritageMagicBindings,heritageSaveRows,heritageSaveDegreeRows};
