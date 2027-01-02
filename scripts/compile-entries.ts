// Unified IR emission (slice 3.1): pinned archive -> validated CompiledEntry
// shards by source kind. DNI is decided first. Only structured fields and fully
// matched Trigger and effect text compile; everything else stays unresolved.
// An entry whose text fully compiles still waits for headless verification
// (3.2), so the compiler itself never emits one as automated: only
// fuzz-compiled-content.ts --certify does, after running it.
import {spellheartUsage} from '../src/lib/rules/imports/spellheartRules';
import fs from 'node:fs';
import path from 'node:path';
import {OVERCHARGE,SPOTLIGHT,inscriptionEffect,OFF_BOARD,readInscription,readSpellCards} from './entry-inscription';
import {fileURLToPath} from 'node:url';
import dni from '../src/data/compendium/content-dni.json';
import type {ActionDefinition,CompiledEntry,CompiledResource,CompiledTrigger,EffectDefinition,Json,Predicate,RuleCost,RuleElement,RuleSource,SourceKind} from '../src/lib/rules/core/contracts';
import {validateCompiledEntry} from '../src/lib/rules/core/compiledEntryValidation';
import {loadArchive} from './foundry-content-automation.mjs';
import {loadLocalization} from './primitive-localization-source.mjs';
import {hasSentence,onlyFlavor,parseAfflictionEffects,parseDiseaseEffects,parseEffects,parseItemEffects,parseItemFacts,parseShortFlight,toggledModifier} from './entry-effects-grammar.mjs';
import overrideFile from '../src/data/compendium/ir-overrides.json';
import programFile from '../src/data/compendium/authored-programs.json';
import {authoredProgram,type AuthoredProgram} from './entry-authored-program';
import {readGrantedActivity} from './entry-granted-activity';
import {readItemActivity,readUseActivity} from './entry-item-activity';
import {readSpellgun} from './entry-spellgun';
import {linkedGrants} from './entry-linked-effect';
import {ammunitionFits} from './entry-ammunition-grammar.mjs';
import {spellBenefit,withoutForms} from './entry-spell-effect';
import {readSpellSave} from './entry-spell-save';
import {readSpellAffliction} from './entry-spell-affliction';
import {spellCasts} from './entry-spell-casts';
import {readVigorRecovery,readVisibleTeleport,readFixedRuneSpell,readActionObligation,readRenewableShield,readWeaponEndTurnDamage,readMisfortuneCancellation} from './entry-spell-utility';
import {readGradedAttackCasts} from './entry-spell-attack';
import {readSpellArea,readSpellGround} from './entry-spell-area';
import {spellChoices} from './entry-spell-choices';
import {readReactionSpell,readAttackResponseSpell} from './entry-spell-reaction';
import {readSpellAura} from './entry-spell-aura';
import {impliedActivation,parseActivation} from './entry-activation-grammar.mjs';
import {listedDistance,parseManeuver} from './entry-maneuver-grammar.mjs';
import {maneuverAbility,STRIKE_MANEUVER} from '../src/lib/rules/imports/maneuverAbility';
import {readSaveActivity} from './extract-prose-ir.mjs';
import {readSaveAura} from './entry-save-aura';
import {readDeathBlast} from './entry-death-blast';
import {readTraditionBite,readTraditionBreath} from './entry-tradition-breath';
import {readAdhesive,readDustForm,readLanding,readSpellAnswer,readWaterAversion,readRush,readCloud,readSmokeVision,readSmokeSusceptibility,readContactSave,readAllyCheckBonus,readMoveTrip,readFollowupBleed,readRubbleStride,readEngulf,readCriticalWard,readCriticalVulnerability,readExtraReactions,readPounce,readWoundSpray,readAfterCast,readAfterHolyCast,readFocusedStrike,readHeldStrike,readGuard,readTrail,readAttachedYoung,readHitRetaliation,readInterpose,readGuildDuty,readRally,readCriticalRecoil,readWeaknessAnswer,readLongStrike,readSplit,readCriticalRecharge,readSpellSlots,readStrideStrike,readStrikeSeries} from './entry-creature-strikes';
import {degreeCheck,passiveParts} from './literal-passive-rules.mjs';
import {parseCreaturePassive} from './entry-passive-grammar.mjs';
import {settledForms} from './entry-battle-form';
import {printedForms} from './entry-battle-form-text';
import {isWornMark,wornOwnRule,wornSourceRules,type WornCorrection} from './entry-worn-rules';
import {bombSplashOnFailure,healSpellBonus,persistentRecovery,ignoresBombCover,isLoreSelector,playsWhileWorn,targetDistanceFact,wornOptionDomain,wornSelectors} from '../src/lib/rules/imports/wornRules';
import {publishedAfflictionByItem} from '../src/lib/rules/imports/publishedAfflictions';
import {translatePredicate} from '../src/lib/rules/imports/foundryTranslation.mjs';
import {admissibleOwnedValue} from '../src/lib/rules/imports/ownedValueFacts';
import {nativeOptionDomain} from '../src/lib/rules/core/nativeRollOptions';
import {formulaFacts} from '../src/lib/rules/core/foundryFormula';
import creatureCatalog from '../src/data/compendium/creatures.json';
import spellCatalog from '../src/data/compendium/spells.json';
import spellPrograms from '../src/data/compendium/primitive-spell-actions.json';
import runningEntries from '../src/data/compendium/compiled-entries.json';
import {isSpellheart,readSpellheart,type SpellFacts} from './entry-spellheart';
import {afterItemSpell} from '../src/lib/rules/imports/spellheartRules';
import equipmentCatalog from '../src/data/compendium/equipment.json';
import {RuleRegistry} from '../src/lib/rules/core/ruleRegistry';
import {triggerOptions} from '../src/lib/rules/core/triggerOptions.mjs';
import {parseUses} from './entry-use-grammar.mjs';
import {linkedUse} from './entry-linked-use';
import {parseWeaponText} from './entry-weapon-grammar.mjs';
import {isWeaponEntry,WEAPON_DAMAGE,WEAPON_SURGE,wieldedUsage} from '../src/lib/rules/effects/weaponDamage';
import {trainedRequirement} from './entry-talisman-grammar.mjs';
import {insteadOfFalling,parseRequirement,parseTrigger} from './entry-triggers-grammar.mjs';

export interface SourceDoc {
 id:string;sourceId:string;name:string;type:string;pack:string;items?:SourceDoc[];
 publication?:{remaster?:boolean;title?:string};
 // Raw upstream document; each field is checked where it is read.
 // eslint-disable-next-line @typescript-eslint/no-explicit-any
 system:Record<string,any>;
}
const excluded=new Set(dni.entries.filter(e=>e.status==='DNI').map(e=>e.id));
const rareAllowed=new Set(dni.rareAllowed.map(e=>e.id));
const clauses=new Map<string,string[]>();
for(const c of dni.clauseExclusions)if(c.status==='DNI')clauses.set(c.id,[...(clauses.get(c.id)??[]),c.clause]);

/** Reviewed corrections, keyed by source ID. `flavor` lists exact sentences
 * that carry no mechanics; `unplayed` lists a used item's exact sentences whose
 * mechanics the game does not play, which stay on its entry; `native` lists a spell's exact sentences that
 * the engine itself plays while the spell runs (sustainedGifts.ts and the readers of `spellRunning`);
 * `worn` settles a worn item's rule by its own text.
 * A correction that no longer applies is an error. */
export type EntryOverrides=Readonly<Record<string,{readonly flavor?:readonly string[];readonly unplayed?:readonly string[];readonly native?:readonly string[];readonly worn?:readonly WornCorrection[];readonly printed?:readonly string[];/** Passages of a spell in the words the readers know, beside the printed ones. */readonly restated?:readonly {readonly printed:string;readonly said:string}[]}>>;
/** What one glossary text says, for creature abilities whose whole text is a
 * link to it. The text comes from Foundry's own language file, pinned beside
 * the archive, and goes through the same grammar as any other ability. */
type Reading={readonly name:string;readonly activation:'reaction'|'action'|'free';readonly triggers:readonly Pick<CompiledTrigger,'event'|'predicate'>[];readonly effects:readonly EffectDefinition[]};
export type Glossary=Readonly<Record<string,string>>;
export type GlossaryOverrides=EntryOverrides;
export const awaitingVerification='Headless execution not verified';
const notPlayed='Not played: ';
/** Known mechanics left out of an entry that otherwise ran in full. */
export const isUnplayedClause=(clause:string)=>clause.startsWith(notPlayed);

const itemTypes=new Set(['equipment','consumable','weapon','armor','shield','ammo','treasure','backpack','kit','book']);
export function sourceKind(d:SourceDoc):SourceKind|undefined{
 if(itemTypes.has(d.type))return 'item';
 if(d.type==='feat')return d.pack==='class-features'?'class':d.pack==='ancestry-features'?'ancestry':'feat';
 return ({action:'basic',spell:'spell',npc:'creature',hazard:'hazard',condition:'condition',class:'class',ancestry:'ancestry',heritage:'ancestry'} as Record<string,SourceKind>)[d.type];
}
const dniId=(d:SourceDoc,root?:SourceDoc)=>root?root.id+'#'+d.sourceId:d.id;
export function isExcluded(d:SourceDoc,root?:SourceDoc):boolean{
 if(root)return isExcluded(root)||excluded.has(dniId(d,root));
 const rareDefault=d.type==='feat'||d.type==='spell'||itemTypes.has(d.type);
 return excluded.has(d.id)||rareDefault&&d.system.traits?.rarity==='rare'&&!rareAllowed.has(d.id);
}

/** Readable text. Inline @Check, @Damage and @Template stay verbatim. */
export const plain=(html:string)=>html.replace(/@UUID\[[^\]]*\]\{([^}]*)\}/g,'$1').replace(/@UUID\[[^\]]*\.Item\.([^\]]*)\]/g,'$1')
 .replace(/<[^>]*>/g,' ').replace(/&nbsp;/g,' ').replace(/&amp;/g,'&').replace(/\s+/g,' ').replace(/ ([.,;])/g,'$1').trim();
const section=(html:string,label:string)=>new RegExp('<strong>\\s*'+label+'\\s*</strong>([\\s\\S]*?)(?=</p>|<strong>|<br|<hr|$)').exec(html);

const recovery:Record<string,CompiledResource['recovery']>={
 day:{kind:'daily-preparations'},PT1M:{kind:'seconds',seconds:60},PT10M:{kind:'seconds',seconds:600},
 round:{kind:'round'},turn:{kind:'turn'},
 PT1H:{kind:'seconds',seconds:3600},P1W:{kind:'seconds',seconds:604800},
};
const periodText:Record<string,string>={day:'day',round:'round',turn:'turn',PT1M:'(?:1 )?minute',PT10M:'10 minutes',PT1H:'(?:1 )?hour',P1W:'week'};
const countText=['','once','twice','(?:three times|thrice)','four times','five times'];
/** A published Frequency line that says anything else is a conflict. */
const frequencyAgrees=(text:string,max:number,per:string)=>
 !!countText[max]&&new RegExp('^'+countText[max]+' (?:per|every|an?) '+periodText[per]+'[.;]?$').test(text.toLowerCase());

/** Sources whose rules apply for as long as they are owned (or equipped, which
 * the item owner decides). Activities and consumables are temporary; boons and
 * curses apply only while slotted or active. */
const passiveSource=(d:SourceDoc,root?:SourceDoc)=>!root&&(d.type==='heritage'||d.type==='feat'&&['feats','class-features','ancestry-features'].includes(d.pack)&&d.system.actionType?.value==='passive'||
 ['equipment','armor','weapon','shield'].includes(d.type));
/** Where an owned item must be for its owner to activate it. */
/** Weapons that no character can yet Strike with, so nobody could wield their powers (specificMagicWeapon.ts). */
const withoutStrike=new Set(['equipment:BzVwQ0Go1GFp9R0U','equipment:H23XWSdTgBV1UhBq','equipment:nz1v5aetUZVLBlvg','equipment:wIAmDPFsRIjKQl1A']);
function usedFrom(d:SourceDoc):string|undefined{
 if(withoutStrike.has(d.id))return;
 const usage=String(d.system.usage?.value??'');
 return d.type==='weapon'?wieldedUsage:d.type==='shield'?'held shield':d.type==='armor'?'worn armor':d.type==='equipment'&&/^(?:worn|implanted$|tattooed-on-the-body$|held-in-(?:one|two)-hands?$)/.test(usage)?usage:undefined;
}
/** Worn, or a graft that is part of its owner's body. */
export const isWorn=(d:SourceDoc)=>d.type==='equipment'&&/^(?:worn|implanted$)/.test(String(d.system.usage?.value));
/** A magic staff, whose own bonuses last while its owner wields it. */
export const isWielded=(d:SourceDoc)=>d.type==='weapon'&&d.system.baseItem==='staff'&&['magical','staff'].every(t=>d.system.traits?.value?.includes(t));
/** An item whose constant bonuses follow its own text. */
export const hasOwnBonuses=(d:SourceDoc)=>isWorn(d)||isWielded(d);
type OptionDomain=(option:string)=>'closed'|'open'|undefined;
const registry=new RuleRegistry();
/** Every option a source predicate names, mapped to itself when the native roll
 * projection can supply it. */
function optionMap(raw:unknown,domain:OptionDomain,map=new Map<string,string>()):Map<string,string>{
 if(typeof raw==='string'){if(domain(raw))map.set(raw,raw);}
 else if(raw&&typeof raw==='object')for(const v of Object.values(raw))optionMap(v,domain,map);
 return map;
}
/** Under a negation an option nobody supplied would read as false and switch
 * the rule on, so only options from a closed domain may appear there. */
function negationSafe(p:Predicate,domain:OptionDomain,negated=false):boolean{
 if('all' in p)return p.all.every(x=>negationSafe(x,domain,negated));
 if('any' in p)return p.any.every(x=>negationSafe(x,domain,negated));
 if('not' in p)return negationSafe(p.not,domain,true);
 return !negated||'option' in p&&domain(p.option)==='closed';
}
function passivePredicate(raw:unknown,worn:boolean):Predicate|undefined{
 const domain=worn?wornOptionDomain:nativeOptionDomain;
 const translated=translatePredicate(raw,optionMap(raw,domain),worn?new Map([[targetDistanceFact,targetDistanceFact]]):undefined) as {status:string;predicate?:Predicate};
 return translated.status==='candidate'&&translated.predicate&&negationSafe(translated.predicate,domain)?translated.predicate:undefined;
}
/** Owner facts at every level, or for literals just once. */
function* factCases(value:unknown):Generator<Record<string,number>>{
 const keys=typeof value==='number'?[]:formulaFacts(value),ranks=keys.filter(k=>k!=='self:level');
 for(let level=1;level<=(keys.includes('self:level')?20:1);level++)
  for(let rank=0;rank<=(ranks.length?4:0);rank++)yield {'self:level':level,...Object.fromEntries(ranks.map(k=>[k,rank]))};
}
/** Compiled only if the shared registry really reads every part, at every
 * level and rank its value depends on. */
function passiveRules(raw:unknown,id:string,source:RuleSource,worn=false):RuleElement[]|undefined{
 if(!raw||typeof raw!=='object')return;
 // Label and hideIfDisabled only affect Foundry's own roll dialog.
 const {predicate:condition,label,hideIfDisabled,...rule}=raw as {predicate?:unknown;label?:unknown;hideIfDisabled?:unknown;value?:unknown;key?:unknown};
 if(label!==undefined&&typeof label!=='string'||hideIfDisabled!==undefined&&typeof hideIfDisabled!=='boolean')return;
 const parts=passiveParts(rule,(v:unknown)=>v!==0&&admissibleOwnedValue(v),worn?[...wornSelectors,...[(rule as {selector?:unknown}).selector].flat().map(String).filter(isLoreSelector)]:[]);
 const conditional=Array.isArray(condition)?condition.length>0:condition!==undefined;
 const predicate=conditional?passivePredicate(condition,worn):undefined;
 if(!parts||conditional&&!predicate)return;
 const elements:RuleElement[]=parts.map((p:{key:string;type:string;data:RuleElement['data']})=>({id:id+':'+p.key,type:p.type,source,data:p.data}));
 if(rule.key==='AdjustDegreeOfSuccess'){
  // Each statistic is read on its own check.
  for(const e of elements){
   const selector=String(e.data.selector),out=registry.collect([e],{actorId:'owner',targetIds:[],actionId:id,source,traits:{},options:[],facts:{},
    roll:{id,kind:degreeCheck(selector) as 'save',selector,subjectId:'owner'}});
   if(out.issues.length||!out.degreeAdjustments.length)return;
  }
 }else for(const facts of factCases(rule.value)){
  const out=registry.collect(elements,{actorId:'owner',targetIds:[],actionId:id,source,traits:{},options:[],facts,
   roll:{id,kind:'damage',selector:'damage-mitigation',subjectId:'owner'}});
  if(out.issues.length||out.modifiers.length+out.damageDefenses.length!==elements.length)return;
 }
 return predicate?elements.map(e=>({...e,predicate})):elements;
}

/** All of them, or nothing. */
const everyRule=(parts:readonly (RuleElement[]|undefined)[]):RuleElement[]|undefined=>parts.every(p=>p!==undefined)?parts.flat():undefined;
/** The spell with each reviewed passage said the way the readers know. */
export function restated(d:SourceDoc,passages:NonNullable<EntryOverrides[string]['restated']>):SourceDoc{
 const value=passages.reduce((html,{printed,said})=>{if(html.split(printed).length!==2)throw Error('Stale correction: '+d.id+' '+printed);return html.replace(printed,()=>said);},String(d.system.description?.value??''));
 return {...d,system:{...d.system,description:{...d.system.description,value}}};
}
export function compileEntry(d:SourceDoc,root?:SourceDoc,override?:EntryOverrides[string],glossary?:(key:string,name:string,root:SourceDoc)=>Reading|undefined,texts:Glossary={},linked?:SourceDoc,spellEffects:readonly SourceDoc[]=[],effectNamed:(name:string)=>SourceDoc|undefined=()=>undefined,areaOf:(link:string)=>string|undefined=()=>undefined,spellNamed:(name:string)=>SourceDoc|undefined=()=>undefined):CompiledEntry|undefined{
 const kind=root?(root.type==='hazard'?'hazard':'creature'):sourceKind(d);
 if(!kind)return;
 const base={sourceId:d.id,sourceKind:kind};
 const empty={rules:[],actions:[],triggers:[],resources:[]};
 if(override&&(Object.keys(override).some(k=>!['flavor','unplayed','native','worn','printed','restated'].includes(k))||!override.flavor?.length&&!override.unplayed?.length&&!override.native?.length&&!override.worn?.length&&!override.printed?.length&&!override.restated?.length||override.restated&&(root||d.type!=='spell')||override.worn&&(root||!hasOwnBonuses(d)&&!isSpellheart(d))||isExcluded(d,root)))throw Error('Invalid correction: '+d.id);
 if(isExcluded(d,root))return {...base,status:'dni',unresolvedClauses:[],...empty};
 if(override?.restated)d=restated(d,override.restated);
 const system=d.system,unresolved:string[]=[],resources:CompiledResource[]=[],triggers:CompiledTrigger[]=[],actions:ActionDefinition[]=[];
 let html=typeof system.description?.value==='string'?system.description.value:'';
 const source={id:d.id,kind,name:d.name,...(d.publication?.remaster===undefined?{}:{edition:d.publication.remaster?'remaster' as const:'legacy' as const})};
 const cut=(match:RegExpExecArray)=>{html=html.replace(match[0],()=>'');};

 const benefit=d.type==='spell'?borrowedForms(d,source,override,clauses.get(d.id)??[],spellNamed)??(override?.native?linkedSpell(d,linked,source,override,clauses.get(d.id)??[],spellNamed):formSpell(d,spellEffects.filter(e=>e.system.rules?.some((r:{key?:unknown})=>r.key==='BattleForm')),source,override,clauses.get(d.id)??[])??auraSpell(d,source,override,clauses.get(d.id)??[],spellEffects)??(linked?reactionSpell(d,linked,source,override,clauses.get(d.id)??[])??linkedSpell(d,linked,source,override,clauses.get(d.id)??[]):undefined)??saveSpell(d,source,override,clauses.get(d.id)??[],spellEffects)):undefined;
 if(benefit)return {...base,...benefit};
 const strikes=d.type==='spell'&&!override&&!clauses.has(d.id)?readGradedAttackCasts(d):undefined;
 if(strikes)return {...base,...empty,status:'partial',unresolvedClauses:[awaitingVerification,...(strikes.some(c=>c.pull)?[notPlayed+'Pull distance is selected before the attack rather than after its outcome.']:[])],actions:strikes.map(({cost,...data})=>({id:d.id+'/action:'+cost,source,traits:{action:[...new Set<string>(system.traits.value)].sort().map(id=>({id}))},costs:[{id:d.id+'/cost:'+cost,resource:'actions',amount:cost}],target:{min:1,max:1,kind:'hostile-creature'},effects:[{id:d.id+'/attack:'+cost,type:'spell.attack',data:data as unknown as EffectDefinition['data']}],automation:'automated'}))};
 const utility=d.type==='spell'&&!override&&!clauses.has(d.id)?readVigorRecovery(d)??readVisibleTeleport(d):undefined;
 if(utility){const vigor='recoveryTypes' in utility;return {...base,...empty,status:'partial',unresolvedClauses:[awaitingVerification,...(vigor?[]:[notPlayed+'Rank '+utility.higherRank+' off-map travel and its immunity are not offered.']),...(!vigor?[notPlayed+'Teleporting with a carried creature is refused before spending the spell rather than losing it.']:[])],actions:[{id:d.id+'/action:2',source,traits:{action:[...new Set<string>(system.traits.value)].sort().map(id=>({id}))},costs:[{id:d.id+'/cost:2',resource:'actions',amount:2}],target:vigor?{min:1,max:1,kind:'creature'}:{min:0,max:0,kind:'self'},effects:[{id:d.id+'/utility',type:vigor?'spell.vigor-recovery':'spell.visible-teleport',data:utility as unknown as EffectDefinition['data']}],automation:'automated'}]};}
 const weaponEndTurn=d.type==='spell'&&!override&&!clauses.has(d.id)?readWeaponEndTurnDamage(d):undefined;
 if(weaponEndTurn)return {...base,...empty,status:'partial',unresolvedClauses:[awaitingVerification,notPlayed+'Unattended or transferred weapons are not offered.'],actions:[{id:d.id+'/action:2',source,traits:{action:[...new Set<string>(system.traits.value)].sort().map(id=>({id}))},costs:[{id:d.id+'/cost:2',resource:'actions',amount:2}],target:{min:1,max:1,kind:'creature'},effects:[{id:d.id+'/weapon',type:'spell.weapon-end-turn-damage',data:weaponEndTurn as unknown as EffectDefinition['data']}],automation:'automated'}]};
 const shield=d.type==='spell'&&!override&&!clauses.has(d.id)?readRenewableShield(d):undefined;
 if(shield)return {...base,...empty,status:'partial',unresolvedClauses:[awaitingVerification,notPlayed+'The single physical shield slot is required; a second simultaneous shield is not offered.'],actions:[{id:d.id+'/action:1',source,traits:{action:[...new Set<string>(system.traits.value)].sort().map(id=>({id}))},costs:[{id:d.id+'/cost:1',resource:'actions',amount:1}],target:{min:0,max:0,kind:'self'},effects:[{id:d.id+'/shield',type:'spell.renewable-shield',data:shield as unknown as EffectDefinition['data']}],automation:'automated'}]};
 const response=d.type==='spell'&&!override&&!clauses.has(d.id)?readAttackResponseSpell(d):undefined;
 if(response)return {...base,...empty,status:'partial',unresolvedClauses:[awaitingVerification,notPlayed+(response.kind==='before-ranged-attack'?'Ordinary ranged weapon Strikes only; spell and special attack reactions are not offered.':'Ordinary piercing/slashing weapon Strikes only; mixed damage, spell damage and persistent bleed triggers are not offered.')],actions:[{id:d.id+'/reaction',source,traits:{action:[...new Set<string>(system.traits.value)].sort().map(id=>({id}))},costs:[{id:d.id+'/cost',resource:'reaction',amount:1}],target:{min:1,max:1,kind:'creature'},effects:[{id:d.id+'/response',type:'spell.attack-response',data:response as unknown as EffectDefinition['data']}],automation:'automated'}]};
 const cancellation=d.type==='spell'&&!override&&!clauses.has(d.id)?readMisfortuneCancellation(d,linked):undefined;
 if(cancellation)return {...base,...empty,status:'partial',unresolvedClauses:[awaitingVerification,notPlayed+'Optional cancellation is offered for ordinary clearly observed weapon Strikes and single-target native spell attacks; saves, skill checks, attack volleys and special Strike variants are not played.'],actions:[{id:d.id+'/action:2',source,traits:{action:[...new Set<string>(system.traits.value)].sort().map(id=>({id}))},costs:[{id:d.id+'/cost:2',resource:'actions',amount:2}],target:{min:0,max:0,kind:'self'},effects:[{id:d.id+'/fortune',type:'spell.cancel-misfortune',data:cancellation}],automation:'automated'}]};
 const obligation=d.type==='spell'&&!override&&!clauses.has(d.id)?readActionObligation(d):undefined;
 if(obligation)return {...base,...empty,status:'partial',unresolvedClauses:[awaitingVerification,notPlayed+'Unusual GM-selected movement types are not offered.'],actions:[{id:d.id+'/action:2',source,traits:{action:[...new Set<string>(system.traits.value)].sort().map(id=>({id}))},costs:[{id:d.id+'/cost:2',resource:'actions',amount:2}],target:{min:1,max:1,kind:'creature'},effects:[{id:d.id+'/obligation',type:'spell.action-obligation',data:obligation as unknown as EffectDefinition['data']}],automation:'automated'}]};
 const fixedRune=d.type==='spell'&&!override&&!clauses.has(d.id)?readFixedRuneSpell(d,linked):undefined;
 if(fixedRune)return {...base,...empty,status:'partial',unresolvedClauses:[awaitingVerification,notPlayed+'Unattended or transferred weapons, unknown weapon material, and weapons without a free property-rune slot are not offered.'],actions:[{id:d.id+'/action:2',source,traits:{action:[...new Set<string>(system.traits.value)].sort().map(id=>({id}))},costs:[{id:d.id+'/cost:2',resource:'actions',amount:2}],target:{min:1,max:1,kind:'creature'},effects:[{id:d.id+'/rune',type:'spell.fixed-rune',data:fixedRune as unknown as EffectDefinition['data']}],automation:'automated'}]};
 // A wand or scroll: its owner casts the spell in it, which owns every cost but the item's own use.
 const held=!root&&!override&&!clauses.has(d.id)?readInscription(d):undefined;
 if(held){
  const daily=system.category==='wand'||held.spotlight===true,pool:CompiledResource={id:d.id+(daily?'/frequency':'/uses'),scope:'source',max:1,recovery:{kind:daily?'daily-preparations':'never'}};
  return {...base,...empty,status:'partial',unresolvedClauses:[awaitingVerification,...(daily?[notPlayed+OVERCHARGE]:[]),...(held.spotlight?[notPlayed+SPOTLIGHT]:[])],resources:[pool],
   actions:[{id:d.id+'/action',source,traits:{action:[...new Set<string>(system.traits?.value??[])].sort().map(id=>({id}))},costs:[{id:pool.id+'-cost',resource:pool.id,amount:1}],target:{min:0,max:0,kind:'inscribed-spell'},effects:[{id:d.id+'/spell',type:'item.inscribed-spell',data:inscriptionEffect(held)}],automation:'automated'}]};
 }
 // Prose too varied for a grammar has a program written by hand, held to the text it was written from.
 const program=root?undefined:(programFile.programs as unknown as Readonly<Record<string,AuthoredProgram>>)[d.id];
 if(program)return {...base,...empty,status:'partial',unresolvedClauses:[awaitingVerification],actions:[authoredProgram(d,program,source,plain(html))]};
 // A specific magic weapon that only deals more damage: the whole text is read.
 const weapon=!root&&!override&&!clauses.has(d.id)&&d.type==='weapon'&&system.runes?.potency>0&&!system.runes.striking&&!system.runes.property?.length?parseWeaponText(html,system.runes.potency,plain):undefined;
 if(weapon){
  const {extra,critical,surge}=weapon,id=d.id+'/use:surge',rule=(key:string,data:RuleElement['data']):RuleElement=>({id:d.id+'/rule:'+key,type:WEAPON_DAMAGE,source,data});
  return {...base,...empty,status:'partial',unresolvedClauses:[awaitingVerification],
   rules:[...(extra?[rule('extra',extra)]:[]),...(critical?[rule('critical',{formula:critical.formula,type:String(system.damage.damageType),criticalUnseen:true})]:[])],
   resources:surge?[{id:id+'/frequency',scope:'source',max:1,recovery:recovery.PT10M}]:[],
   actions:surge?[{id,source:{...source,name:surge.name},traits:{action:[{id:'concentrate'}]},automation:'automated',target:{min:0,max:0,kind:'wielder'},
    costs:[{id:id+'/cost',resource:'actions',amount:1},{id:id+'/frequency-cost',resource:id+'/frequency',amount:1}],effects:[{id:id+'/surge',type:WEAPON_SURGE,data:{formula:surge.formula,type:surge.type}}]}]:[]};
 }
 const deck=!root&&!override&&!clauses.has(d.id)?readSpellCards(d):undefined;
 if(deck){
  const pool:CompiledResource={id:d.id+'/uses',scope:'source',max:deck.cards,recovery:{kind:'never'}};
  return {...base,...empty,status:'partial',unresolvedClauses:[awaitingVerification,notPlayed+OFF_BOARD],resources:[pool],
   actions:[{id:d.id+'/action',source,traits:{action:[...new Set<string>(system.traits?.value??[])].sort().map(id=>({id}))},costs:[{id:pool.id+'-cost',resource:pool.id,amount:1}],target:{min:0,max:0,kind:'inscribed-spell'},effects:[{id:d.id+'/cards',type:'item.spell-cards',data:{...deck}}],automation:'automated'}]};
 }
 const gun=!root&&!override&&!clauses.has(d.id)?readSpellgun(d):undefined;
 if(gun){
  const pool:CompiledResource={id:d.id+'/uses',scope:'source',max:1,recovery:{kind:'never'}};
  return {...base,...empty,status:'partial',unresolvedClauses:[awaitingVerification,...gun.unplayed.map(c=>notPlayed+c)],resources:[pool],
   actions:[{id:d.id+'/action',source,traits:{action:[...new Set<string>([...system.traits.value,'attack'])].sort().map(id=>({id}))},costs:[{id:d.id+'/cost',resource:'actions',amount:2},{id:pool.id+'-cost',resource:pool.id,amount:1}],target:{min:1,max:1,kind:'creature'},effects:[{id:d.id+'/shot',type:'item.spellgun',data:JSON.parse(JSON.stringify(gun.facts))}],automation:'automated'}]};
 }
 const f=system.frequency;
 if(f){
  const line=section(html,'Frequency'),text=line&&plain(line[1]),max=f.max;
  if(Object.hasOwn(recovery,f.per)&&Number.isSafeInteger(max)&&max>0&&(!text||frequencyAgrees(text,max,f.per))){
   resources.push({id:d.id+'/frequency',scope:kind==='item'?'source':'owner',max,recovery:recovery[f.per]});
   if(line)cut(line);
  }else unresolved.push('Frequency not compiled: '+max+' per '+f.per);
 }
 // A destroyed-when-empty consumable is a finite pool per copy. Anything else
 // with uses (such as a wand) recovers by its own rule, which stays unresolved.
 const uses=d.type==='consumable'||d.type==='ammo'?system.uses:undefined;
 if(uses){
  if(uses.autoDestroy===true&&Number.isSafeInteger(uses.max)&&uses.max>0)resources.push({id:d.id+'/uses',scope:'source',max:uses.max,recovery:{kind:'never'}});
  else unresolved.push('Item uses not compiled');
 }

 const activation=system.actionType?.value;
 if(activation==='action'||activation==='reaction'||activation==='free'){
  const costs:RuleCost[]=[],amount=system.actions?.value;
  if(activation==='reaction')costs.push({id:d.id+'/cost',resource:'reaction',amount:1});
  else if(activation==='action'&&[1,2,3].includes(amount))costs.push({id:d.id+'/cost',resource:'actions',amount});
  else if(activation==='action')unresolved.push('Action cost not published');
  const pool=resources.find(r=>r.id===d.id+'/frequency');
  if(pool)costs.push({id:d.id+'/frequency-cost',resource:pool.id,amount:1});
  const traits=Array.isArray(system.traits?.value)?[...new Set<string>(system.traits.value)].sort():[];
  // Manual: targets and effects are not compiled, so it can never run by itself.
  const action:ActionDefinition={id:d.id+'/action',source,traits:{action:traits.map(id=>({id}))},costs,target:{min:0,max:0,kind:'uncompiled'},effects:[],automation:'manual'};
  actions.push(action);
  const line=section(html,'Trigger');
  if(line&&activation!=='action'){
   const parsed=parseTrigger(plain(line[1]),root?.name);
   if(parsed){
    parsed.forEach((t:Pick<CompiledTrigger,'event'|'predicate'>,i:number)=>triggers.push({id:d.id+'/trigger:'+i,event:t.event,activation:activation==='free'?'free-action':'reaction',actionId:action.id,predicate:t.predicate}));
    cut(line);
    // A readable requirement joins every trigger; any other stays unresolved.
    const needs=section(html,'Requirements?'),option=needs&&parseRequirement(plain(needs[1]),root?.name);
    if(needs&&option){
     for(const [i,t] of triggers.entries())triggers[i]={...t,predicate:{all:[...(t.predicate as {all:Predicate[]}).all,option]}};
     cut(needs);
    }
   }
  }
 }
 // Using a finite consumable costs its published actions and one of its uses.
 const stock=resources.find(r=>r.id===d.id+'/uses'),access=stock&&!activation?section(html,'Access'):undefined;
 if(access)cut(access); // says who may buy it
 // The weapons a piece of ammunition fits are printed before its activation.
 const loads=d.type==='ammo'?section(html,'Ammunition'):undefined,fits=d.type==='ammo'&&!system.baseItem?ammunitionFits(loads?plain(loads[1]):undefined,d.name):undefined;
 if(loads&&fits)cut(loads);
 // The talisman's stock says where it goes; this line only repeats it.
 const usage=!activation&&stock&&system.traits?.value?.includes('talisman')?section(html,'Usage'):undefined;
 if(usage&&/^affixed to (?:a weapon|armor)$/.test(plain(usage[1])))cut(usage);
 const activate=!activation&&stock?section(html,'Activate'):undefined;
 // Text before the line could qualify it, so only reviewed flavor may stand there.
 const leading=activate?plain(html.slice(0,activate.index)):'';
 const use=activate&&(!leading||onlyFlavor(leading,override?.flavor))?parseActivation(plain(activate[1])):!activation&&stock&&!activate&&!/<strong>\s*Activat/.test(html)?impliedActivation(system.traits?.value??[]):undefined;
 if(use&&stock){
  const traits=[...new Set<string>([...system.traits?.value??[],...use.traits])].sort();
  actions.push({id:d.id+'/action',source,traits:{action:traits.map(id=>({id}))},target:{min:0,max:0,kind:'uncompiled'},effects:[],automation:'manual',
   costs:[...(use.kind==='free'?[]:[{id:d.id+'/cost',resource:use.kind==='reaction'?'reaction':'actions',amount:use.amount||1}]),{id:d.id+'/uses-cost',resource:stock.id,amount:1}]});
  if(activate)cut(activate);
 }
 // A talisman's user may need training; the live action checks it.
 const needed=use?.kind==='action'&&system.traits?.value?.includes('talisman')?section(html,'Requirements?'):undefined,trained=needed&&trainedRequirement(plain(needed[1]));
 if(needed&&trained)cut(needed);
 // Another way to use the item is a use of its own, and is not compiled.
 const later=use?.kind==='action'?/<p>\s*<strong>\s*(?:Secondary Effect|Activate—[^<]*)\s*<\/strong>[\s\S]*$/.exec(html):undefined;
 if(later)html=html.slice(0,later.index);
 // A bomb is thrown as a Strike, which owns its cost.
 const thrown=!root&&d.type==='weapon'&&system.traits?.value?.includes('consumable')?section(html,'Activate'):undefined,bomb=!!thrown&&/^[1A] Strike$/i.test(plain(thrown[1]));
 if(thrown&&bomb)cut(thrown);
 const linkOnly=/<p>\s*@UUID\[Compendium\.pf2e\.equipment-effects\.Item\.[^\]]*\](?:\{[^}]*\})?\s*<\/p>/g;
 // A free activation or reaction names the event it answers.
 const answers=use&&use.kind!=='action'?section(html,'Trigger'):undefined,answered=answers?parseTrigger(plain(answers[1])) as Pick<CompiledTrigger,'event'|'predicate'>[]|undefined:undefined;
 if(answers&&answered){
  answered.forEach((t,i)=>triggers.push({id:d.id+'/trigger:'+i,event:t.event,activation:use!.kind==='free'?'free-action':'reaction',actionId:d.id+'/action',predicate:t.predicate}));
  cut(answers);
 }
 // Traits a poison may print and the live exposure honors.
 const traitIds:string[]=[...system.traits?.value??[]],venomous=traitIds.includes('poison')&&traitIds.every(t=>['poison','injury','acid','cold','divine','emotion','fear','fire','holy','incapacitation','mental','spirit','unholy','virulent'].includes(t));
 // A heart on armor helps whoever wears that armor, as a worn item does.
 const heart=!root&&isSpellheart(d)?readSpellheart(d,effectNamed,plain,heartSpells(),source):undefined;
 const worn=heart?wornSourceRules(heart.armor.rules,heart.armor.text,override?.worn):!root&&hasOwnBonuses(d)?wornSourceRules(system.rules??[],plain(html),override?.worn):undefined;
 const rules:RuleElement[]=[],published:readonly unknown[]=worn?.rules??system.rules??[];
 for(const [i,rule] of published.entries()){
  // A sibling that names this rule's slug adjusts it; compile neither alone.
  const slug=(rule as {slug?:unknown}|null)?.slug;
  const linked=typeof slug==='string'&&!worn?.reviewed.has(i)&&published.some((other,j)=>j!==i&&!worn?.toggled.has(j)&&JSON.stringify(other).includes(slug));
  const mark=worn?.reviewed.has(i)&&isWornMark(rule)?passivePredicate(rule.predicate,true):undefined;
  const own=worn&&!worn.unstated.has(i)?wornOwnRule(rule):undefined;
  const compiled=own?[{id:d.id+'/rule:'+i+':'+own.key,type:own.type,source,data:own.data}]:mark&&isWornMark(rule)?[{id:d.id+'/rule:'+i+':'+rule.selector,type:'RollOption',source,data:{selector:rule.selector,option:rule.option},predicate:mark}]
   :passiveSource(d,root)&&!linked&&!worn?.unstated.has(i)?everyRule((worn?.madeFor.get(i)??[rule]).map(r=>passiveRules(r,d.id+'/rule:'+i,source,!!worn))):undefined;
  if(compiled)rules.push(...compiled);
  else unresolved.push('Rule '+i+(worn?.unstated.has(i)?' not stated by the text: ':' not compiled: ')+String((rule as {key?:unknown}|null)?.key));
 }
 for(const clause of clauses.get(dniId(d,root))??[])unresolved.push('Excluded clause (DNI): '+clause);
 const text=plain(html);
 for(const sentence of [...override?.flavor??[],...override?.unplayed??[]])if(!hasSentence(text,sentence))throw Error('Stale correction: '+d.id);
 // The toggle pair and the sentence state one bonus; both must agree on it.
 const toggled=toggledModifier(published),pair=published.map((r,i)=>'Rule '+i+' not compiled: '+String((r as {key?:unknown}|null)?.key));
 const onlyToggle=!!toggled&&JSON.stringify(unresolved)===JSON.stringify(pair);
 // A linked Foundry effect restates the text; the verifier compares the two.
 const itemText=plain(html.replace(linkOnly,''));
 const factual=root?undefined:fits&&use?.kind==='action'?'ammunition':d.type==='ammo'?undefined:bomb?'bomb':d.type==='equipment'&&String(system.usage?.value).startsWith('etched-onto-')?'rune':traitIds.includes('snare')||/\bYou can scatter [a-z]+ in an empty square adjacent to you with an Interact action\.|\byou place it on the ground in a square within your reach, priming it to explode\b/.test(itemText)?'snare':stock&&!triggers.length&&!later&&(!use||use.kind==='action')?'light':undefined;
 const facts=factual&&!clauses.has(d.id)?parseItemFacts(factual,itemText,override,html):undefined;
 if(facts){
  const [action={id:d.id+'/action',source,traits:{action:[...new Set<string>(system.traits?.value??[])].sort().map(id=>({id}))},costs:stock?[{id:d.id+'/uses-cost',resource:stock.id,amount:1}]:[]}]=actions;
  // The text states each fact, so Foundry's own rules only confirm it: the verifier compares the two.
  return {...base,status:'partial',unresolvedClauses:[awaitingVerification,...facts.unplayed.map(c=>notPlayed+c)],rules:[],triggers:[],resources,
   actions:[{...action,target:bomb?{min:1,max:1,kind:'creature'}:{min:0,max:0,kind:'self'},effects:facts.effects.map(e=>({...e,...(fits?{data:{fits,...e.data}}:{}),id:d.id+'/'+e.id})),automation:'automated'}]};
 }
 const injury=use?.kind==='action'&&['alchemical','consumable','injury','poison'].every(t=>traitIds.includes(t))&&traitIds.every(t=>['alchemical','consumable','injury','poison','incapacitation','sleep'].includes(t));
 // A creature's venom has no action of its own: its Strike delivers it.
 const venom=!!root&&root.type==='npc'&&activation==='passive'&&(!override||Object.keys(override).every(k=>k==='flavor'))&&!unresolved.length&&!published.length&&venomous?(parseAfflictionEffects(text,override?.flavor) as EffectDefinition[]|undefined)?.map(e=>traitIds.includes('virulent')?{...e,data:{...e.data,virulent:true}}:e):undefined;
 // So does a disease, whose linked effect only marks the target.
 const disease=!venom&&!!root&&root.type==='npc'&&activation==='passive'&&!override&&!triggers.length&&!actions.length&&!published.length&&traitIds.includes('disease')&&traitIds.every(t=>['disease','divine','emotion','mental','fear','occult','primal','unholy'].includes(t))?parseDiseaseEffects(text.endsWith(' Effect: '+d.name)?text.slice(0,-(' Effect: '+d.name).length):text) as {effects:EffectDefinition[];unplayed:string[]}|undefined:undefined;
 if(disease)unresolved.length=0;
 if(venom||disease){
  const action:ActionDefinition={id:d.id+'/action',source,traits:{action:[...traitIds].sort().map(id=>({id}))},costs:[],target:{min:0,max:0,kind:'uncompiled'},effects:[],automation:'manual'};
  actions.push(action);
  triggers.push({id:d.id+'/trigger:0',event:'check.degree',activation:'automatic',actionId:action.id,predicate:{all:[{option:triggerOptions.self},{option:triggerOptions.meleeStrike},{option:triggerOptions.hit}]}});
 }
 const flight=d.type==='feat'&&activation==='action'&&JSON.stringify(unresolved)===JSON.stringify(pair)?parseShortFlight(text,published,override?.flavor) as EffectDefinition[]|undefined:undefined;
 const used=use?.kind==='action'&&!triggers.length&&!injury&&(!unresolved.length||onlyToggle)?(linked&&!override?.unplayed?linkedDose(d,linked,withoutFlavor(itemText,override?.flavor)):undefined)??parseItemEffects(itemText,override)??lentUse(d,html.replace(linkOnly,'')):undefined;
 // A whole text that is one save against an area is an activity of its own.
 const burst=use?.kind==='action'&&d.type==='consumable'&&!used&&!triggers.length&&!injury&&!unresolved.length&&!later&&!override?.unplayed?.length?readItemActivity(d,html,use.amount||1,areaOf,override?.flavor):undefined;
 if(burst&&'data' in burst){
  return {...base,status:'partial',unresolvedClauses:[awaitingVerification],rules:[],triggers:[],resources,
   actions:[{...actions[0],traits:{action:[...new Set([...system.traits?.value??[],...use!.traits,...burst.traits])].sort().map(id=>({id}))},costs:actions[0].costs.map(c=>c.resource==='actions'?{...c,amount:burst.actions}:c),
    target:{min:0,max:0,kind:'area'},effects:[{id:d.id+'/save',type:'save.activity',data:burst.data}],automation:'automated'}]};
 }
 const parsedEffects=(flight??venom??disease?.effects??(unresolved.length&&!onlyToggle?undefined:triggers.length?parseEffects(use?itemText:text,override?.flavor,root?.name):injury?parseAfflictionEffects(itemText,override?.flavor):used?.effects)) as EffectDefinition[]|undefined;
 const falling=triggers.length&&parsedEffects?settledBeforeFalling(triggers,parsedEffects):undefined;
 if(falling)triggers.splice(0,triggers.length,...falling.triggers.map((t,i)=>({...triggers[0],id:d.id+'/trigger:'+i,event:t.event,predicate:t.predicate})));
 const states=(e:EffectDefinition)=>!!toggled&&e.type==='reaction.check-modifier'&&(['selector','type','value'] as const).every(k=>e.data[k]===toggled[k]);
 const link=root&&actions.length&&!triggers.length&&!unresolved.length?/^@Localize\[([\w.]+)\]$/.exec(text)?.[1]:undefined;
 const found=link?glossary?.(link,d.name,root!):undefined,reading=found?.activation===activation?found:undefined;
 if(reading)reading.triggers.forEach((t,i)=>triggers.push({id:d.id+'/trigger:'+i,event:t.event,activation:reading.activation==='free'?'free-action':'reaction',actionId:actions[0].id,predicate:t.predicate}));
 const effects=reading?reading.effects:!flight&&onlyToggle&&!parsedEffects?.some(states)?undefined:falling?.effects??parsedEffects;
 // An activity whose whole text is one save against its area or target.
 const headed=root?.type==='npc'&&activation==='action'&&actions.length&&!override?readTraditionBreath(d):undefined;
 const activity=headed?readSaveActivity(headed.item,root,[]).mechanics:root?.type==='npc'&&activation==='action'&&actions.length&&!override?.worn&&!unresolved.length?readSaveActivity(withGlossary(d,texts),root,override?.flavor).mechanics:undefined;
 // A passive aura that calls for a save when a creature meets it.
 const met=root?.type==='npc'&&activation==='passive'&&!override?.worn&&!actions.length&&!resources.length&&!rules.length?readSaveAura(withGlossary(d,texts),root,override?.flavor,override?.unplayed):undefined;
 const aura=met&&'mechanics' in met?met:undefined;
 // What its death does to whoever stands around it.
 const demise=root?.type==='npc'&&activation==='passive'&&!override&&!actions.length&&!resources.length&&!rules.length?readDeathBlast(withGlossary(d,texts),root):undefined;
 // What a stat block's passive ability always does to its Strikes or saves.
 const bite=root?.type==='npc'&&activation==='passive'&&!override&&!actions.length&&!resources.length?readTraditionBite(d,root) as Pick<RuleElement,'type'|'data'|'predicate'>[]|undefined:undefined;
 const constant=bite??(root?.type==='npc'&&activation==='passive'&&!override&&!actions.length&&!resources.length&&!rules.length?
  parseCreaturePassive(text,root.name,(root.items??[]).filter(i=>i.type==='melee').map(i=>i.name),published) as Pick<RuleElement,'type'|'data'|'predicate'>[]|undefined:undefined);
 if(bite)rules.splice(0);
 // Several of the creature's own Strikes in one activity, or what its critical hits recharge.
 const bare=root?.type==='npc'&&!override&&!traitIds.length&&JSON.stringify(unresolved)===JSON.stringify(pair)&&!resources.length&&!rules.length;
 // "Frequency once per turn" on a one-action ability.
 const oncePer=(kind:string)=>root?.type==='npc'&&!override&&!traitIds.length&&!rules.length&&activation==='action'&&actions.length===1&&actions[0].costs.length===2&&actions[0].costs[0].amount===1&&resources.length===1&&resources[0].max===1&&resources[0].recovery.kind===kind&&JSON.stringify(unresolved)===JSON.stringify(pair),turnly=oncePer('turn');
 const flurry=turnly?readStrikeSeries(text.replace(/^Effect /,''),(root?.items??[]).filter(i=>i.type==='melee').map(i=>i.name),published,(root?.items??[]).filter(i=>i.type==='melee'&&!i.system.range&&!(i.system.traits?.value??[]).some((t:string)=>/^(?:thrown|range)/.test(t))).map(i=>i.name)):undefined,afterCast=turnly?readAfterCast(text,published):undefined;
 const scurry=(turnly||oncePer('round'))&&!flurry&&!afterCast?readStrideStrike(text.replace(/^Effect /,''),(root?.items??[]).filter(i=>i.type==='melee'&&!i.system.range).map(i=>i.name),published):undefined;
 const series=bare&&activation==='action'&&actions.length===1&&actions[0].costs.length===1&&actions[0].costs[0].amount===2?readStrikeSeries(text,(root.items??[]).filter(i=>i.type==='melee').map(i=>i.name),published):undefined;
 const stride=scurry??(!series&&bare&&activation==='action'&&actions.length===1&&actions[0].costs.length===1&&actions[0].costs[0].amount===2?readStrideStrike(text,(root.items??[]).filter(i=>i.type==='melee'&&!i.system.range).map(i=>i.name),published):undefined);
 const average=(i:SourceDoc)=>Object.values((i.system.damageRolls??{}) as Record<string,{damage?:string}>).reduce((n,r)=>{const m=/^(\d+)d(\d+)(?:\s*([+-])\s*(\d+))?$/.exec(r.damage??'');return n+(m?Number(m[1])*(Number(m[2])+1)/2+Number((m[3]??'')+(m[4]??0)):0);},0);
 const pounce=!stride&&!series&&bare&&activation==='action'&&actions.length===1&&actions[0].costs.length===1&&actions[0].costs[0].amount===1&&!rules.length?readPounce(text,(root.items??[]).filter(i=>i.type==='melee'&&!i.system.range&&!(i.system.traits?.value??[]).some((t:string)=>/^(?:thrown|range)/.test(t))).map(i=>({name:i.name,average:average(i)}))):undefined;
 const spray=root?.type==='npc'&&activation==='passive'&&!override&&!actions.length&&!resources.length&&!rules.length&&!traitIds.length?readWoundSpray(text):undefined;
 const reactions=root?.type==='npc'&&activation==='passive'&&!override&&!actions.length&&!resources.length&&!rules.length&&!traitIds.length?readExtraReactions(text,(root.items??[]).filter(i=>i.type==='melee').map(i=>i.name)):undefined;
 const melee=(root?.items??[]).filter(i=>i.type==='melee'&&!i.system.range).map(i=>i.name);
 const focused=!series&&!stride&&bare&&activation==='action'&&actions.length===1&&actions[0].costs.length===1&&actions[0].costs[0].amount===2?readFocusedStrike(text,melee):undefined;
 const heldStrike=!pounce&&root?.type==='npc'&&!override&&traitIds.every(t=>t==='attack')&&JSON.stringify(unresolved)===JSON.stringify(pair)&&!resources.length&&!rules.length&&activation==='action'&&actions.length===1&&actions[0].costs.length===1&&actions[0].costs[0].amount===1?readHeldStrike(text,melee):undefined;
 const long=root?.type==='npc'&&!override&&!traitIds.length&&!resources.length&&!rules.length&&activation==='action'&&actions.length===1&&actions[0].costs.length===1&&actions[0].costs[0].amount===1?readLongStrike(text,(root.items??[]).filter(i=>i.type==='melee'&&!i.system.range&&!(i.system.traits?.value??[]).some((t:string)=>/^(?:thrown|range)/.test(t))).map(i=>i.name),published):undefined;
 const engulfs=root?.type==='npc'&&!override&&!resources.length&&!rules.length&&!traitIds.length&&activation==='action'&&actions.length===1&&actions[0].costs.length===1&&actions[0].costs[0].amount===2?readEngulf(String(d.system.description?.value??'')):undefined;
 const rush=root?.type==='npc'&&!override&&!resources.length&&!rules.length&&activation==='action'&&actions.length===1&&actions[0].costs.length===1&&actions[0].costs[0].amount===2?readRush(text):undefined;
 const minute=resources.length===1&&resources[0].max===1&&resources[0].recovery.kind==='seconds'?resources[0].recovery.seconds:0;
 const cloud=root?.type==='npc'&&!override&&!rules.length&&minute&&activation==='action'&&actions.length===1&&actions[0].costs.length===2&&actions[0].costs[0].amount===2?readCloud(text,Number(root.system.details.level.value),minute):undefined;
 const smokeSight=root?.type==='npc'&&!override&&!traitIds.length&&!resources.length&&!rules.length&&activation==='passive'&&!actions.length&&readSmokeVision(text);
 const smokeSusceptibility=root?.type==='npc'&&!override&&!traitIds.length&&!resources.length&&!rules.length&&activation==='passive'&&!actions.length?readSmokeSusceptibility(text):undefined;
 const critVuln=root?.type==='npc'&&!override&&!traitIds.length&&!resources.length&&!rules.length&&activation==='passive'&&!actions.length?readCriticalVulnerability(text):undefined;
 const contactSave=root?.type==='npc'&&!override&&!traitIds.length&&!resources.length&&!rules.length&&activation==='passive'&&!actions.length?readContactSave(text):undefined;
 const allyBonus=root?.type==='npc'&&!override&&!published.length&&!rules.length&&!resources.length&&!triggers.length&&activation==='reaction'&&actions.length===1&&traitIds.every(t=>['auditory','concentrate','emotion','mental','visual'].includes(t))?readAllyCheckBonus(text):undefined;
 const moveTrip=root?.type==='npc'&&!override&&!published.length&&!rules.length&&!resources.length&&!triggers.length&&activation==='reaction'&&actions.length===1&&traitIds.every(t=>['move','attack'].includes(t))?readMoveTrip(text):undefined;
 const followupBleed=root?.type==='npc'&&!override&&!traitIds.length&&!published.length&&!rules.length&&!resources.length&&activation==='action'&&actions.length===1&&actions[0].costs.length===1&&actions[0].costs[0].amount===1?readFollowupBleed(text,melee):undefined;
 const rubbleStride=root?.type==='npc'&&!override&&!traitIds.length&&!resources.length&&!rules.length&&activation==='passive'&&!actions.length&&readRubbleStride(text);
 const aversion=root?.type==='npc'&&!override&&!traitIds.length&&!resources.length&&!rules.length&&activation==='passive'&&!actions.length?readWaterAversion(text):undefined;
 const spellAnswer=root?.type==='npc'&&!override&&!resources.length&&!rules.length&&activation==='reaction'&&actions.length===1?readSpellAnswer(text):undefined;
 const landing=root?.type==='npc'&&!override&&!resources.length&&!rules.length&&activation==='action'&&actions.length===1&&actions[0].costs.length===1&&[2,3].includes(actions[0].costs[0].amount)?readLanding(text,(root.items??[]).filter(i=>i.type==='melee'&&!i.system.range&&!(i.system.traits?.value??[]).some((t:string)=>/^(?:thrown|range|brutal)/.test(t))).map(i=>({name:i.name,average:average(i)}))):undefined;
 const adhesive=root?.type==='npc'&&!override&&!traitIds.length&&!resources.length&&!rules.length&&activation==='passive'&&!actions.length?readAdhesive(text):undefined;
 const dust=root?.type==='npc'&&!override&&!resources.length&&!rules.length&&activation==='action'&&actions.length===1&&actions[0].costs.length===1&&actions[0].costs[0].amount===1?readDustForm(text):undefined;
 const trail=root?.type==='npc'&&!override&&!resources.length&&!rules.length&&activation==='action'&&actions.length===1&&actions[0].costs.length===1&&actions[0].costs[0].amount===2?readTrail(text):undefined;
 const guard=root?.type==='npc'&&!override&&!traitIds.length&&!resources.length&&!rules.length&&activation==='action'&&actions.length===1&&actions[0].costs.length===1&&actions[0].costs[0].amount===1?readGuard(text,published):undefined;
 const struck=root?.type==='npc'&&!override&&!traitIds.length&&!published.length&&!rules.length&&!resources.length&&!triggers.length&&activation==='reaction'&&actions.length===1?readHitRetaliation(text,melee):undefined;
 const recoil=root?.type==='npc'&&!override&&!traitIds.length&&!published.length&&!rules.length&&!resources.length&&!triggers.length&&activation==='reaction'&&actions.length===1?readCriticalRecoil(text):undefined;
 const critWard=root?.type==='npc'&&!override&&!traitIds.length&&!published.length&&!rules.length&&!resources.length&&!triggers.length&&activation==='reaction'&&actions.length===1?readCriticalWard(text):undefined;
 const interposes=root?.type==='npc'&&!override&&!traitIds.length&&!published.length&&!rules.length&&!resources.length&&!triggers.length&&activation==='reaction'&&actions.length===1?readInterpose(text):undefined;
 const duty=root?.type==='npc'&&!override&&!traitIds.length&&!resources.length&&!rules.length&&activation==='passive'&&!actions.length?readGuildDuty(text,published):undefined;
 const rally=root?.type==='npc'&&!override&&!published.length&&!resources.length&&!rules.length&&!unresolved.length&&activation==='action'&&actions.length===1&&actions[0].costs.length===1&&actions[0].costs[0].amount===1&&traitIds.every(t=>['auditory','concentrate','emotion','mental'].includes(t))?readRally(text):undefined;
 const contract=bare&&activation==='passive'&&!actions.length&&!published.length?readWeaknessAnswer(text,(root.items??[]).filter(i=>i.type==='action').map(i=>i.name)):undefined;
 const young=root?.type==='npc'&&!override&&!traitIds.length&&!resources.length&&!rules.length&&activation==='passive'&&!actions.length&&!published.length?readAttachedYoung(text.replace(new RegExp(' Effect: '+d.name+'$'),''),system.slug??d.name.toLowerCase().replace(/\s+/g,'-'),root.items??[]):undefined;
 const splits=bare&&activation==='passive'&&!actions.length&&!published.length?readSplit(text):undefined;
 const holyCast=root?.type==='npc'&&!override&&activation==='passive'&&!actions.length&&!resources.length&&!rules.length?readAfterHolyCast(text,published):undefined;
 const recharge=bare&&activation==='passive'&&!actions.length?readCriticalRecharge(text,(root.items??[]).filter(i=>i.type==='action').map(i=>i.name),published,readSpellSlots(root.items??[])):undefined;
 if(flurry||afterCast){
  actions[0]={...actions[0],automation:'automated',target:{min:1,max:flurry?2:1,kind:'hostile-creature'},effects:[flurry?{id:d.id+'/strikes',type:'strike.series',data:{...flurry,cost:1,oncePerTurn:true} as unknown as Readonly<Record<string,Json>>}:{id:d.id+'/after-cast',type:'strike.after-cast',data:{formula:afterCast!.formula,type:afterCast!.type}}]};
  unresolved.splice(0,unresolved.length,awaitingVerification,...(afterCast?[notPlayed+'This Strike gains the '+afterCast.trait+' trait.']:[]),...(flurry?.grounded?[notPlayed+"It can't Fly until the end of its turn, and it uses this only on the ground."]:[]));
 }else if(series){
  actions[0]={...actions[0],automation:'automated',target:{min:1,max:series.weapons.length,kind:'hostile-creature'},effects:[{id:d.id+'/strikes',type:'strike.series',data:{...series}}]};
  unresolved.splice(0,unresolved.length,awaitingVerification);
 }else if(stride){
  actions[0]={...actions[0],automation:'automated',target:{min:1,max:1,kind:'hostile-creature'},effects:[{id:d.id+'/stride-strike',type:'strike.stride-strike',data:{...stride,...(scurry?{cost:1,oncePerTurn:true}:{})}}]};
  unresolved.splice(0,unresolved.length,awaitingVerification,...(/ or Climbs/.test(text)?[notPlayed+'It can Climb instead of Striding.']:[]));
 }else if(pounce){
  const {unplayed,...data}=pounce;
  actions[0]={...actions[0],automation:'automated',target:{min:1,max:1,kind:'hostile-creature'},effects:[{id:d.id+'/stride-strike',type:'strike.stride-strike',data:{...data,cost:1}}]};
  unresolved.splice(0,unresolved.length,awaitingVerification,...unplayed.map(c=>notPlayed+c));
 }else if(reactions){
  const {unplayed,...data}=reactions;
  actions.push({id:d.id+'/action',source,traits:{action:[]},costs:[],automation:'automated',target:{min:0,max:0,kind:'self'},effects:[{id:d.id+'/reactions',type:'creature.extra-reactions',data}]});
  unresolved.splice(0,unresolved.length,awaitingVerification,...unplayed.map(c=>notPlayed+c));
 }else if(spray){
  actions.push({id:d.id+'/action',source,traits:{action:[]},costs:[],automation:'automated',target:{min:1,max:1,kind:'triggering-creature'},effects:[{id:d.id+'/recoil',type:'strike.critical-recoil',data:{...spray}}]});
  unresolved.splice(0,unresolved.length,awaitingVerification,notPlayed+'Damage from a spell or anything else that is not a Strike.');
 }else if(focused){
  actions[0]={...actions[0],automation:'automated',target:{min:1,max:1,kind:'hostile-creature'},effects:[{id:d.id+'/focused',type:'strike.focused',data:{...focused}}]};
  unresolved.splice(0,unresolved.length,awaitingVerification);
 }else if(heldStrike){
  actions[0]={...actions[0],automation:'automated',target:{min:1,max:1,kind:'hostile-creature'},effects:[{id:d.id+'/held',type:'strike.held',data:{...heldStrike}}]};
  unresolved.splice(0,unresolved.length,awaitingVerification);
 }else if(engulfs){
  const {unplayed,...data}=engulfs;
  actions[0]={...actions[0],automation:'automated',target:{min:1,max:1,kind:'hostile-creature'},effects:[{id:d.id+'/engulf',type:'creature.engulf',data}]};
  unresolved.splice(0,unresolved.length,awaitingVerification,...unplayed.map(c=>notPlayed+c));
 }else if(rush){
  actions[0]={...actions[0],automation:'automated',target:{min:0,max:0,kind:'self'},effects:[{id:d.id+'/rush',type:'creature.rush',data:{...rush,traits:[...new Set(traitIds)].sort()}}]};
  unresolved.splice(0,unresolved.length,awaitingVerification);
 }else if(cloud){
  actions[0]={...actions[0],automation:'automated',target:{min:0,max:0,kind:'area'},effects:[{id:d.id+'/cloud',type:'creature.cloud',data:{...cloud,traits:[...new Set(traitIds)].sort()}}]};
  unresolved.splice(0,unresolved.length,awaitingVerification);
 }else if(landing&&(landing.cost??2)===actions[0].costs[0].amount){
  const {unplayed,...data}=landing;
  actions[0]={...actions[0],automation:'automated',target:{min:1,max:1,kind:'hostile-creature'},effects:[{id:d.id+'/landing',type:'strike.landing',data:{...data,...(traitIds.length?{traits:[...new Set(traitIds)].sort()}:{})}}]};
  unresolved.splice(0,unresolved.length,awaitingVerification,...unplayed.map(c=>notPlayed+c));
 }else if(spellAnswer){
  actions[0]={...actions[0],automation:'automated',target:{min:0,max:0,kind:'self'},effects:[{id:d.id+'/answer',type:'creature.spell-answer',data:spellAnswer}]};
  unresolved.splice(0,unresolved.length,awaitingVerification,notPlayed+'Dismissing the effect early.');
 }else if(adhesive){
  const {unplayed,...data}=adhesive;
  actions.push({id:d.id+'/action',source,traits:{action:[]},costs:[],automation:'automated',target:{min:0,max:0,kind:'self'},effects:[{id:d.id+'/adhesive',type:'creature.adhesive',data}]});
  unresolved.splice(0,unresolved.length,awaitingVerification,...unplayed.map(c=>notPlayed+c));
 }else if(dust){
  const {unplayed,...data}=dust;
  actions[0]={...actions[0],automation:'automated',target:{min:0,max:0,kind:'self'},effects:[{id:d.id+'/form',type:'creature.dust-form',data:{...data,traits:[...new Set(traitIds)].sort()}}]};
  unresolved.splice(0,unresolved.length,awaitingVerification,...unplayed.map(c=>notPlayed+c));
 }else if(aversion){
  const {unplayed,...data}=aversion;
  actions.push({id:d.id+'/action',source,traits:{action:[]},costs:[],automation:'automated',target:{min:0,max:0,kind:'self'},effects:[{id:d.id+'/aversion',type:'creature.water-aversion',data}]});
  unresolved.splice(0,unresolved.length,awaitingVerification,...unplayed.map(c=>notPlayed+c));
 }else if(smokeSight){
  actions.push({id:d.id+'/action',source,traits:{action:[]},costs:[],automation:'automated',target:{min:0,max:0,kind:'self'},effects:[{id:d.id+'/sight',type:'creature.smoke-vision',data:{}}]});
  unresolved.splice(0,unresolved.length,awaitingVerification);
 }else if(smokeSusceptibility){
  actions.push({id:d.id+'/action',source,traits:{action:[]},costs:[],automation:'automated',target:{min:0,max:0,kind:'self'},effects:[{id:d.id+'/smoke-susceptibility',type:'creature.smoke-susceptibility',data:smokeSusceptibility}]});
  unresolved.splice(0,unresolved.length,awaitingVerification);
 }else if(critVuln){
  actions.push({id:d.id+'/action',source,traits:{action:[]},costs:[],automation:'automated',target:{min:0,max:0,kind:'self'},effects:[{id:d.id+'/critical-vulnerability',type:'creature.critical-vulnerability',data:critVuln}]});
  unresolved.splice(0,unresolved.length,awaitingVerification);
 }else if(contactSave){
  const {unplayed,...data}=contactSave;
  actions.push({id:d.id+'/action',source,traits:{action:[]},costs:[],automation:'automated',target:{min:1,max:1,kind:'triggering-creature'},effects:[{id:d.id+'/contact-save',type:'creature.contact-save',data}]});
  unresolved.splice(0,unresolved.length,awaitingVerification,...unplayed.map(c=>notPlayed+c));
 }else if(allyBonus){
  const {unplayed,...data}=allyBonus;
  actions[0]={...actions[0],automation:'automated',target:{min:1,max:1,kind:'ally'},effects:[{id:d.id+'/ally-check-bonus',type:'creature.ally-check-bonus',data}]};
  unresolved.splice(0,unresolved.length,awaitingVerification,...unplayed.map(c=>notPlayed+c));
 }else if(moveTrip){
  actions[0]={...actions[0],automation:'automated',target:{min:1,max:1,kind:'triggering-creature'},effects:[{id:d.id+'/move-trip',type:'creature.move-trip',data:moveTrip}]};
  unresolved.splice(0,unresolved.length,awaitingVerification);
 }else if(followupBleed){
  actions[0]={...actions[0],automation:'automated',target:{min:1,max:1,kind:'struck-creature'},effects:[{id:d.id+'/followup-bleed',type:'strike.followup-bleed',data:followupBleed}]};
  unresolved.splice(0,unresolved.length,awaitingVerification);
 }else if(rubbleStride){
  actions.push({id:d.id+'/action',source,traits:{action:[]},costs:[],automation:'automated',target:{min:0,max:0,kind:'self'},effects:[{id:d.id+'/rubble-stride',type:'creature.rubble-stride',data:{}}]});
  unresolved.splice(0,unresolved.length,awaitingVerification);
 }else if(trail){
  actions[0]={...actions[0],automation:'automated',target:{min:0,max:0,kind:'self'},effects:[{id:d.id+'/trail',type:'creature.trail',data:{...trail,traits:[...new Set(traitIds)].sort()}}]};
  unresolved.splice(0,unresolved.length,awaitingVerification);
 }else if(guard){
  actions[0]={...actions[0],automation:'automated',target:{min:0,max:0,kind:'self'},effects:[{id:d.id+'/guard',type:'creature.guard',data:{...guard}}]};
  unresolved.splice(0,unresolved.length,awaitingVerification);
 }else if(long){
  actions[0]={...actions[0],automation:'automated',target:{min:1,max:1,kind:'hostile-creature'},effects:[{id:d.id+'/long',type:'strike.long',data:{...long}}]};
  unresolved.splice(0,unresolved.length,awaitingVerification);
 }else if(struck){
  const {unplayed,...data}=struck;
  actions[0]={...actions[0],automation:'automated',target:{min:1,max:1,kind:'triggering-creature'},effects:[{id:d.id+'/retaliation',type:'strike.hit-retaliation',data}]};
  unresolved.splice(0,unresolved.length,awaitingVerification,...unplayed.map(c=>notPlayed+c));
 }else if(critWard){
  actions[0]={...actions[0],automation:'automated',target:{min:0,max:0,kind:'self'},effects:[{id:d.id+'/ward',type:'strike.critical-ward',data:{...critWard}}]};
  unresolved.splice(0,unresolved.length,awaitingVerification);
 }else if(recoil){
  actions[0]={...actions[0],automation:'automated',target:{min:1,max:1,kind:'triggering-creature'},effects:[{id:d.id+'/recoil',type:'strike.critical-recoil',data:{...recoil}}]};
  unresolved.splice(0,unresolved.length,awaitingVerification);
 }else if(interposes){
  const {unplayed,...data}=interposes;
  actions[0]={...actions[0],automation:'automated',target:{min:1,max:1,kind:'ally'},effects:[{id:d.id+'/interpose',type:'creature.interpose',data}]};
  unresolved.splice(0,unresolved.length,awaitingVerification,...unplayed.map(c=>notPlayed+c));
 }else if(duty){
  actions.push({id:d.id+'/action',source,traits:{action:[]},costs:[],automation:'automated',target:{min:0,max:0,kind:'self'},effects:[{id:d.id+'/duty',type:'strike.guild-duty',data:{...duty}}]});
  unresolved.splice(0,unresolved.length,awaitingVerification);
 }else if(rally){
  actions[0]={...actions[0],automation:'automated',target:{min:1,max:20,kind:'ally'},effects:[{id:d.id+'/rally',type:'creature.rally',data:{...rally}}]};
  unresolved.splice(0,unresolved.length,awaitingVerification);
 }else if(contract){
  actions.push({id:d.id+'/action',source,traits:{action:[]},costs:[],automation:'automated',target:{min:0,max:0,kind:'self'},effects:[{id:d.id+'/answer',type:'creature.weakness-answer',data:{...contract}}]});
  unresolved.splice(0,unresolved.length,awaitingVerification);
 }else if(young){
  actions.push({id:d.id+'/action',source,traits:{action:[]},costs:[],automation:'automated',target:{min:1,max:1,kind:'struck-creature'},effects:[{id:d.id+'/young',type:'strike.attached-young',data:{...young}}]});
  unresolved.splice(0,unresolved.length,awaitingVerification);
 }else if(splits){
  actions.push({id:d.id+'/action',source,traits:{action:[]},costs:[],automation:'automated',target:{min:0,max:0,kind:'self'},effects:[{id:d.id+'/split',type:'creature.split',data:{...splits}}]});
  unresolved.splice(0,unresolved.length,awaitingVerification,notPlayed+'With no free space beside it, others are moved out of the way.');
 }else if(holyCast){
  actions.push({id:d.id+'/action',source,traits:{action:[...new Set(traitIds)].sort().map(id=>({id}))},costs:[],automation:'automated',target:{min:0,max:0,kind:'self'},effects:[{id:d.id+'/after-holy-cast',type:'strike.after-holy-cast',data:{...holyCast}}]});
  unresolved.splice(0,unresolved.length,awaitingVerification);
 }else if(recharge){
  actions.push({id:d.id+'/action',source,traits:{action:[]},costs:[],automation:'automated',target:{min:0,max:0,kind:'self'},effects:[{id:d.id+'/recharge',type:'strike.critical-recharge',data:{ability:recharge.ability,...(recharge.slots?{slots:recharge.slots as unknown as Json}:{})}}]});
  unresolved.splice(0,unresolved.length,awaitingVerification,...recharge.unplayed.map(c=>notPlayed+c));
 }else if(aura){
  const {mechanics,unplayed,...timing}=aura;
  actions.push({id:d.id+'/action',source,traits:{action:[...new Set(traitIds)].sort().map(id=>({id}))},costs:[],automation:'automated',target:{min:0,max:0,kind:'area'},
   effects:[{id:d.id+'/save',type:'save.aura',data:{...timing,...mechanics} as unknown as EffectDefinition['data']}]});
  unresolved.splice(0,unresolved.length,awaitingVerification,...unplayed.map(c=>notPlayed+c));
 }else if(demise){
  const {mechanics,unplayed,...about}=demise;
  actions.push({id:d.id+'/action',source,traits:{action:[...new Set(traitIds)].sort().map(id=>({id}))},costs:[],automation:'automated',target:{min:0,max:0,kind:'area'},
   effects:[{id:d.id+'/save',type:'save.death',data:{...about,...mechanics} as unknown as EffectDefinition['data']}]});
  unresolved.splice(0,unresolved.length,awaitingVerification,...unplayed.map(c=>notPlayed+c));
 }else if(activity){
  // Cost and traits are the action's own.
  const {actions:_cost,traits:_traits,magical:_magical,...own}=activity,data=headed?{...own,gains:headed.gains}:own;
  if(headed)unresolved.splice(0,unresolved.length,...headed.unplayed.map(c=>notPlayed+c));
  actions[0]={...actions[0],...(headed?{traits:{action:headed.gains.map(id=>({id}))}}:{}),automation:'automated',target:data.target.kind==='area'?{min:0,max:0,kind:'area'}:{min:1,max:1,kind:'hostile-creature'},effects:[{id:d.id+'/save',type:'save.activity',data:data as unknown as EffectDefinition['data']}]};
  unresolved.push(awaitingVerification);
 }else if(effects&&(!trained||effects[0].data.target==='wearer')){
  actions[0]={...actions[0],target:effects.some((e:EffectDefinition)=>e.data.target==='triggering-creature')?{min:1,max:1,kind:'triggering-creature'}:effects.some((e:EffectDefinition)=>e.data.target==='drinker')?{min:1,max:1,kind:'drinker'}:effects.some((e:EffectDefinition)=>e.data.target==='wearer')?{min:1,max:1,kind:'wearer'}:effects.some((e:EffectDefinition)=>e.data.target==='void-healed-creature')?{min:1,max:1,kind:'void-healed-creature'}:['item.coating','item.utility','item.treatment'].includes(effects[0].type)?{min:1,max:1,kind:String(effects[0].data.target)}:effects.some((e:EffectDefinition)=>e.data.target==='struck-creature')?{min:1,max:1,kind:'struck-creature'}:{min:0,max:0,kind:'self'},automation:'automated',
   effects:effects.map((e:EffectDefinition,i:number)=>({...e,id:d.id+'/'+e.id,...(trained&&i===0?{data:{...e.data,trained}}:{}),...(e.when?{when:{...e.when,effectId:d.id+'/'+e.when.effectId}}:{})}))};
  unresolved.splice(0,unresolved.length,awaitingVerification,...[...used?.unplayed??[],...disease?.unplayed??[],...(later?[plain(later[0].replace(linkOnly,''))]:[])].map(c=>notPlayed+c));
 }else if(constant){
  rules.push(...constant.map((p,i)=>({id:d.id+'/constant:'+i,source,...p})));
  unresolved.splice(0,unresolved.length,awaitingVerification,...(bite?[notPlayed+'The other traditions of its head.']:[]));
 }else if(text||later)unresolved.push([text,later?plain(later[0]):''].filter(Boolean).join(' '));
 // Worn items and shields do one more thing: what their owner activates. The
 // text above stays listed, because only the uses read here are played.
 const carry=root||actions.length?undefined:usedFrom(d),activated=carry&&!rules.some(r=>r.type===WEAPON_DAMAGE)?itemUses(d,source,effectNamed):undefined;
 // Only a worn item's constant rules have a live owner.
 if(activated?.actions.length&&!hasOwnBonuses(d))for(const r of rules.splice(0))unresolved.push('Rule '+/\/rule:(\d+)/.exec(r.id)?.[1]+' not compiled: '+r.type);
 if(heart){
  for(const s of heart.spells){
   const id=d.id+'/use:'+s.name.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
   if(s.daily)resources.push({id:id+'/frequency',scope:'source',max:1,recovery:recovery.day});
   actions.push({id,source:{...source,name:s.name},traits:{action:s.traits.map(t=>({id:t}))},automation:'automated',target:{min:1,max:1,kind:'spell-target'},effects:[{...s.effect,id:id+'/'+s.effect.id}],
    costs:[{id:id+'/cost',resource:'actions',amount:s.cost},...(s.daily?[{id:id+'/frequency-cost',resource:id+'/frequency',amount:1}]:[])]});
  }
  rules.push(...heart.after);unresolved.push(...heart.unplayed.map(c=>notPlayed+c));
 }
 if(activated){actions.push(...activated.actions);triggers.push(...activated.triggers);resources.push(...activated.resources);unresolved.push(...activated.unplayed.map(c=>notPlayed+c));}
 // Empty rules or text never certify an entry as complete.
 if(!unresolved.length)unresolved.push('Effects not compiled');
 return {...base,status:actions.length||resources.length||rules.length?'partial':'uncompiled',unresolvedClauses:unresolved,rules,actions,triggers,resources,
  ...(worn&&rules.length||activated?.actions.length||heart?.spells.length?{worn:{usage:isWielded(d)?wieldedUsage:carry??system.usage?.value,invested:!!system.traits?.value?.includes('invested'),publication:String(d.publication?.title??'')}}:{})};
}

/** What a worn item or shield does when its owner activates it. A triggered use
 * needs a trigger, and any requirement, that the compiler can read. */
function itemUses(d:SourceDoc,source:RuleSource,effects:(name:string)=>SourceDoc|undefined):Pick<CompiledEntry,'actions'|'triggers'|'resources'>&{unplayed:string[]}{
 const actions:ActionDefinition[]=[],triggers:CompiledTrigger[]=[],resources:CompiledResource[]=[],unplayed:string[]=[];
 const linked=(block:string,text:string)=>{
  const names=new Set([...block.matchAll(/@UUID\[Compendium\.pf2e\.equipment-effects\.Item\.([^\]]+)\]/g)].map(m=>m[1])),effect=names.size===1?effects([...names][0]):undefined,read=effect&&linkedUse(d,effect,text);
  return read&&!('refused' in read)?read:undefined;
 };
 const magical=(d.system.traits?.value??[]).some((t:string)=>['magical','arcane','divine','occult','primal'].includes(t));
 const saves=(_name:string,html:string,cost:{amount:number;traits:string[]})=>{
  const data=readUseActivity(d.name,html,cost.amount,cost.traits,magical,Number(d.system.range)||undefined);
  return data?{effects:[{id:'save',type:'save.activity',data}]}:undefined;
 };
 for(const use of parseUses(String(d.system.description?.value??''),plain,linked,saves)){
  const id=d.id+'/use:'+use.name.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,''),events=use.trigger?parseTrigger(use.trigger) as Pick<CompiledTrigger,'event'|'predicate'>[]|undefined:[],own=use.kind==='action'&&use.requirements?ownRequirement(use.requirements):undefined,needs=use.requirements&&!own?parseRequirement(use.requirements):undefined;
  // A cast's limit is kept by daily preparations alone.
  if(use.per&&use.per!=='day'&&use.effects[0].type==='item.spell')continue;
  if(actions.some(a=>a.id===id)||!events||(use.kind==='action')!==!events.length||use.requirements&&!own&&(!needs||!events.length))continue;
  // Activations printed under one Frequency spend the same use.
  const limit=use.per&&(use.shared?d.id+'/use:'+use.shared:id)+'/frequency';
  if(limit&&!resources.some(r=>r.id===limit))resources.push({id:limit,scope:'source',max:1,recovery:recovery[use.per!]});
  actions.push({id,source:{...source,name:use.name},traits:{action:use.traits.map(t=>({id:t}))},automation:'automated',...(own?{requirements:[{option:own}]}:{}),
   costs:[...(use.kind==='free'||!use.amount&&use.kind==='action'?[]:[{id:id+'/cost',resource:use.kind==='reaction'?'reaction':'actions',amount:use.amount||1}]),...(limit?[{id:id+'/frequency-cost',resource:limit,amount:1}]:[])],
   target:use.effects[0].type==='save.activity'?{min:0,max:use.effects[0].data.target.kind==='area'?0:1,kind:use.effects[0].data.target.kind}:use.effects.some(e=>['adjacent-willing','touched'].includes(e.data.target)||e.data.on==='choice')?{min:1,max:1,kind:use.effects[0].type==='item.spell'?'spell-target':'willing-creature'}:{min:0,max:0,kind:use.effects.some(e=>e.data.target==='allies')?'allies':'wearer'},
   effects:use.effects.map(e=>({...e,id:id+'/'+e.id}))});
  events.forEach((t,i)=>triggers.push({id:id+'/trigger:'+i,event:t.event,activation:use.kind==='free'?'free-action':'reaction',actionId:id,predicate:needs?{all:[...(t.predicate as {all:Predicate[]}).all,...('all' in needs?needs.all:[needs])]}:t.predicate}));
  unplayed.push(...use.unplayed);
 }
 return {actions,triggers,resources,unplayed};
}
/** What an owner must have ready to activate an item on their turn. */
const ownRequirement=(text:string):import('../src/lib/rules/effects/compiledUses').ItemRequirement|undefined=>{
 const line=text.toLowerCase().replace(/\s+/g,' ').replace(/[.;]$/,'');
 return line==='you have a free hand'?'self:free-hand':/^the [a-z ]+ is loaded$/.test(line)?'item:loaded':undefined;
};
/** "Is reduced to 0 HP" with "avoids being knocked out" replaces the fall, so
 * both the trigger and a printed Wounded limit are settled before the damage. */
/** A timed use whose linked effect and text agree in full. */
function linkedDose(d:SourceDoc,effect:SourceDoc,text:string):{effects:EffectDefinition[];unplayed:string[]}|undefined{
 const read=linkedGrants(d,effect,text);
 return 'refused' in read||read.grants.some(g=>g.kind==='temporary-hp')?undefined:{effects:[{id:'dose',type:'item.timed-effect',data:{target:'drinker',seconds:read.seconds,grants:read.grants}}],unplayed:[]};
}
/** Battle forms of other spells that a spell offers instead of its own benefit, each from a rank on; and the text without them. */
function besideForms(d:SourceDoc,spellNamed:(name:string)=>SourceDoc|undefined):{d:SourceDoc;forms?:EffectDefinition}{
 const borrows:{from:string;rank:number;only:string}[]=[],lasts=/^(?:sustained up to )?(\d+) minutes?$/.exec(String(d.system.duration?.value));
 const value=String(d.system.description?.value).replace(/<strong>Heightened \((\d+)\w\w\)<\/strong> You can choose to take on the (\w+)(?: elemental)? battle form from @UUID\[Compendium\.pf2e\.spells-srd\.Item\.([^\]]+)\](?:\{[^}]*\})? instead of [^.]+, heightened to the same level as this vessel spell\. When you do, this spell loses the morph trait and gains the polymorph trait\./g,(_,rank:string,only:string,name:string)=>{
  const lender=spellNamed(name);if(!lender||!lasts)throw Error('No spell lends its forms: '+name);
  borrows.push({from:lender.id,rank:Number(rank),only});return '';
 });
 return borrows.length?{d:{...d,system:{...d.system,description:{...d.system.description,value}}},forms:{id:d.id+'/form',type:'spell.battle-form',data:{seconds:Number(lasts![1])*60,...(d.system.duration.sustained?{sustained:true}:{}),forms:[],borrows}}}:{d};
}
/** A spell that only gives its target what its linked effect grants. */
function linkedSpell(d:SourceDoc,linked:SourceDoc|undefined,source:RuleSource,override:EntryOverrides[string]|undefined,excludedClauses:readonly string[],spellNamed?:(name:string)=>SourceDoc|undefined):Omit<CompiledEntry,'sourceId'|'sourceKind'>|undefined{
 const beside=override?.native&&spellNamed?besideForms(d,spellNamed):{d};d=beside.d;
 // A linked effect no reviewed difference names is not about the running spell.
 const native=override?.native,effect=native?linked&&override.printed?withoutForms(linked):{...d,system:{rules:[]}}:linked;
 if(!effect)return;
 // "1 to 3" is one target for each action; the reader checks it.
 const {system}=d,cost=system.time?.value==='1 to 3'?1:Number(system.time?.value);
 if(![1,2,3].includes(cost)||system.ritual||system.rules?.length)return;
 const text=plain(String(system.description?.value).replace(/<p>\s*@UUID\[Compendium\.pf2e\.spell-effects\.Item\.[^\]]*\](?:\{[^}]*\})?\s*<\/p>/g,'')),reviewed=override?.unplayed??[];
 const said=[...override?.flavor??[],...native??[],...reviewed];
 for(const sentence of said)if(!(override?.printed||native?text.includes(sentence):hasSentence(text,sentence)))throw Error('Stale correction: '+d.id);
 // Light a review leaves out of play is left out of the effect and the words too.
 const unlit=reviewed.some(s=>/\bcasts? (?:bright|dim) light\b/.test(s)),words=withoutFlavor(text,said).replace(unlit?/\blight\b/g:/(?!)/,' ').replace(/\s+/g,' ').trim();
 const read=spellBenefit(d,unlit?{...effect,system:{...effect.system,rules:effect.system.rules.filter((r:{key?:unknown})=>r.key!=='TokenLight')}}:effect,words,override?.printed,!!native);
 if('refused' in read){if(native)throw Error('Unread native spell: '+d.id+' '+read.refused);return;}
 if((system.time?.value==='1 to 3')!==(read.data.count==='actions'))return;
 // A spell nobody reviewed stays out; a review settles each difference by name.
 if(!native&&!override?.printed&&read.differs.length)return;
 if(JSON.stringify([...read.differs].sort())!==JSON.stringify([...override?.printed??[]].sort()))throw Error('Unreviewed spell effect difference: '+d.id+' '+JSON.stringify(read.differs));
 return {status:'partial',rules:[],triggers:[],resources:[],
  unresolvedClauses:[awaitingVerification,...excludedClauses.map(c=>'Excluded clause (DNI): '+c),...[...read.unplayed,...reviewed].map(c=>notPlayed+c)],
  actions:[{id:d.id+'/action',source,traits:{action:[...new Set<string>(system.traits?.value??[])].sort().map(id=>({id}))},automation:'automated',
   costs:[{id:d.id+'/cost',resource:'actions',amount:cost}],target:read.data.target!=='creature'?{min:0,max:0,kind:String(read.data.target)}:{min:1,max:read.data.count==='actions'?3:Number(read.data.count??1),kind:'creature'},
   effects:[{id:d.id+'/benefit',type:'spell.timed-benefit',data:read.data},...(beside.forms?[beside.forms]:[])]}]};
}
/** A spell that turns its caster into a battle form. Its linked effects hold the
 * forms; the printed text settles every number. */
function formSpell(d:SourceDoc,effects:readonly SourceDoc[],source:RuleSource,override:EntryOverrides[string]|undefined,excludedClauses:readonly string[]):Omit<CompiledEntry,'sourceId'|'sourceKind'>|undefined{
 const {system}=d,cost=Number(system.time?.value),lasts=/^(\d+) minutes?$/.exec(String(system.duration?.value)),reviewed=override?.unplayed??[],said=[...override?.flavor??[],...reviewed];
 if(!effects.length||![1,2,3].includes(cost)||!lasts||system.duration?.sustained||system.target?.value||system.range?.value||system.publication?.remaster!==true||!system.traits?.value?.includes('polymorph'))return;
 const text=plain(String(system.description?.value).replace(/<p>\s*@UUID\[Compendium\.pf2e\.spell-effects\.Item\.[^\]]*\](?:\{[^}]*\})?\s*<\/p>/g,'')),settled=settledForms(d,effects);
 if(settled.refused.length||!settled.forms.length)return;
 const left=said.reduce((t,s)=>{if(!t.includes(s))throw Error('Stale correction: '+d.id);return t.replace(s,' ');},text).replace(/\s+/g,' '),read=printedForms(left,settled.forms),accepted=override?.printed??[];
 if(read.unread.length)return;
 // A spell nobody reviewed stays out.
 if(!override&&read.differs.length)return;
 // Each difference from Foundry's effect was settled by a reviewer, by name.
 if(JSON.stringify([...read.differs].sort())!==JSON.stringify([...accepted].sort()))throw Error('Unreviewed battle form difference: '+d.id+' '+JSON.stringify(read.differs));
 return {status:'partial',rules:[],triggers:[],resources:[],
  unresolvedClauses:[awaitingVerification,...excludedClauses.map(c=>'Excluded clause (DNI): '+c),...reviewed.map(c=>notPlayed+c)],
  actions:[{id:d.id+'/action',source,traits:{action:[...new Set<string>(system.traits?.value??[])].sort().map(id=>({id}))},automation:'automated',
   costs:[{id:d.id+'/cost',resource:'actions',amount:cost}],target:{min:0,max:0,kind:'self'},
   effects:[{id:d.id+'/form',type:'spell.battle-form',data:{seconds:Number(lasts[1])*60,
    // Only the ranks at which something changes; a cast uses the last one it reaches.
    forms:read.forms.map(f=>({...f,ranks:f.ranks.filter((r,i,all)=>!i||JSON.stringify({...r,rank:0})!==JSON.stringify({...all[i-1],rank:0}))}))} as unknown as EffectDefinition['data']}]}]};
}
/** A spell that takes the forms other battle form spells list, each from a rank of its own on. */
function borrowedForms(d:SourceDoc,source:RuleSource,override:EntryOverrides[string]|undefined,excludedClauses:readonly string[],spellNamed:(name:string)=>SourceDoc|undefined):Omit<CompiledEntry,'sourceId'|'sourceKind'>|undefined{
 const {system}=d,cost=Number(system.time?.value),lasts=/^(\d+) minutes?$/.exec(String(system.duration?.value));
 let text=String(system.description?.value).replace(/@UUID\[Compendium\.pf2e\.spells-srd\.Item\.([^\]]+)\](?:\{[^}]*\})?/g,'<<$1>>');
 const singleForm=/You gain the effects of <<[^>]+>>, heightened to [^,]+(?:'s|’s) (?:level|rank), and you can only transform into an? ([a-z ]+)\./.test(text);
 if((!/You can polymorph into any form listed in <<[^>]+>>\./.test(text)&&!singleForm)||![1,2,3].includes(cost)||!lasts||system.target?.value||system.range?.value||!system.traits?.value?.includes('polymorph')||override?.unplayed||override?.printed||override?.native)return;
 const borrows:{from:string;rank:number;only?:string}[]=[],lend=(name:string,rank:number,only?:string)=>{const lender=spellNamed(name);if(!lender)throw Error('No spell lends its forms: '+name);borrows.push({from:lender.id,rank,...(only?{only}:{})});return ' ';};
 text=plain(text.replace(/<<([^>]+)>>/g,'[$1]'));
 for(const s of override?.flavor??[]){if(!text.includes(s))throw Error('Stale correction: '+d.id);text=text.replace(s,' ');}
 text=text.replace(/You can polymorph into any form listed in \[([^\]]+)\]\./,(_,name:string)=>lend(name,Number(system.level.value)))
  .replace(new RegExp("You gain the effects of \\[([^\\]]+)\\], heightened to "+d.name.toLowerCase()+"['’]s (?:level|rank), and you can only transform into an? ([a-z ]+)\\.",'i'),(_,name:string,only:string)=>lend(name,Number(system.level.value),only.toLowerCase()))
  .replace(/Heightened \((\d+)\w\w\) You can also transform into the forms listed in \[([^\]]+)\]\./g,(_,rank:string,name:string)=>lend(name,Number(rank)))
  .replace(new RegExp("When you transform into a form granted by a spell, you gain all the effects of the form you chose from a version of the spell heightened to "+d.name.toLowerCase()+"'s rank\\."),' ');
 // Each Sustain may bring another shape.
 if(system.duration.sustained)text=text.replace(/Each time you Sustain this Spell, you can choose to change to a different shape from those available via any of the associated spells\./,' ');
 if(text.trim())return;
 return {status:'partial',rules:[],triggers:[],resources:[],unresolvedClauses:[awaitingVerification,...excludedClauses.map(c=>'Excluded clause (DNI): '+c)],
  actions:[{id:d.id+'/action',source,traits:{action:[...new Set<string>(system.traits.value)].sort().map(id=>({id}))},automation:'automated',costs:[{id:d.id+'/cost',resource:'actions',amount:cost}],target:{min:0,max:0,kind:'self'},
   effects:[{id:d.id+'/form',type:'spell.battle-form',data:{seconds:Number(lasts[1])*60,...(system.duration.sustained?{sustained:true}:{}),forms:[],borrows}}]}]};
}
/** Every effect a spell links. */
function spellEffectLinks(effects:(name:string)=>SourceDoc|undefined):(d:SourceDoc)=>readonly SourceDoc[]{
 // An Aura rule grants a further effect to whoever is inside.
 const granted=(e:SourceDoc|undefined)=>(e?.system.rules??[]).flatMap((r:{key?:unknown;effects?:readonly {uuid?:unknown}[]})=>r.key==='Aura'?(r.effects??[]).map(g=>/^Compendium\.pf2e\.spell-effects\.Item\.(.+)$/.exec(String(g.uuid))?.[1]):[]).map((name?:string)=>name&&effects(name));
 return d=>d.type==='spell'?[...new Set([...String(d.system.description?.value).matchAll(/@UUID\[Compendium\.pf2e\.spell-effects\.Item\.([^\]]+)\]/g)].map(m=>effects(m[1])).flatMap(e=>[e,...granted(e)]))].filter(e=>e!==undefined&&e!==''):[];
}
/** A spell that is an aura around its caster, with what being inside it does. */
function auraSpell(d:SourceDoc,source:RuleSource,override:EntryOverrides[string]|undefined,excludedClauses:readonly string[],effects:readonly SourceDoc[]):Omit<CompiledEntry,'sourceId'|'sourceKind'>|undefined{
 const read=override?.unplayed||override?.printed?undefined:readSpellAura(d,effects,override?.flavor);
 return read&&{status:'partial',rules:[],triggers:[],resources:[],unresolvedClauses:[awaitingVerification,...excludedClauses.map(c=>'Excluded clause (DNI): '+c)],
  actions:[{id:d.id+'/action',source,traits:{action:[...new Set<string>(d.system.traits?.value??[])].sort().map(id=>({id}))},automation:'automated',
   costs:[{id:d.id+'/cost',resource:'actions',amount:Number(d.system.time.value)}],target:{min:0,max:0,kind:'aura'},effects:[{id:d.id+'/aura',type:'spell.aura',data:read}]}]};
}
/** A spell cast as a reaction to damage. */
function reactionSpell(d:SourceDoc,linked:SourceDoc,source:RuleSource,override:EntryOverrides[string]|undefined,excludedClauses:readonly string[]):Omit<CompiledEntry,'sourceId'|'sourceKind'>|undefined{
 if(d.system.time?.value!=='reaction'||override?.unplayed||override?.printed)return;
 const read=readReactionSpell(d,linked,plain(String(d.system.description?.value).replace(/<p>\s*@UUID\[Compendium\.pf2e\.spell-effects\.Item\.[^\]]*\](?:\{[^}]*\})?\s*<\/p>/g,'')),override?.flavor);
 return 'refused' in read?undefined:{status:'partial',rules:[],triggers:[],resources:[],unresolvedClauses:[awaitingVerification,...excludedClauses.map(c=>'Excluded clause (DNI): '+c)],
  actions:[{id:d.id+'/action',source,traits:{action:[...new Set<string>(d.system.traits?.value??[])].sort().map(id=>({id}))},automation:'automated',
   costs:[{id:d.id+'/cost',resource:'reaction',amount:1}],target:read.data.target==='self'?{min:0,max:0,kind:'self'}:{min:1,max:1,kind:'creature'},effects:[{id:d.id+'/reaction',type:'spell.reaction',data:read.data as unknown as EffectDefinition['data']}]}]};
}
/** A spell cast with as many actions as its caster likes: one action of the entry for each count. */
function countedSpell(d:SourceDoc,source:RuleSource,override:EntryOverrides[string]|undefined,excludedClauses:readonly string[],effects:readonly SourceDoc[]):Omit<CompiledEntry,'sourceId'|'sourceKind'>|undefined{
 const read=spellCasts(d);
 if(!read||'refused' in read)return;
 const each=read.casts.map(c=>({actions:c.actions,entry:onceSpell(c.spell as SourceDoc,source,override,excludedClauses,effects)})),kind=each[0].entry?.actions[0].effects[0].type;
 if(!['spell.save','spell.area'].includes(kind??'')||each.some(({entry})=>entry?.actions[0].effects[0].type!==kind))return;
 return {...each[0].entry!,unresolvedClauses:[...new Set([...each.flatMap(({entry})=>entry!.unresolvedClauses),...read.unplayed.map(c=>notPlayed+c)])],
  actions:each.map(({actions,entry})=>{const {id,costs,effects:done,...action}=entry!.actions[0];return {...action,id:id+':'+actions,costs:costs.map(c=>({...c,id:c.id+':'+actions})),effects:done.map(e=>({...e,id:e.id+':'+actions}))};})};
}
/** A spell whose caster chooses what it does: one action of the entry for each choice. */
function chosenSpell(d:SourceDoc,source:RuleSource,override:EntryOverrides[string]|undefined,excludedClauses:readonly string[],effects:readonly SourceDoc[]):Omit<CompiledEntry,'sourceId'|'sourceKind'>|undefined{
 const read=spellChoices(d,effects);
 if(!read||'refused' in read)return;
 const each=read.map(c=>({choice:c.choice,entry:onceSpell(c.spell as SourceDoc,source,override,excludedClauses,c.effects as SourceDoc[])})),kind=each[0].entry?.actions[0].effects[0].type;
 if(!['spell.save','spell.area'].includes(kind??'')||each.some(({entry})=>entry?.actions[0].effects[0].type!==kind))return;
 return {...each[0].entry!,unresolvedClauses:[...new Set([...each.flatMap(({entry})=>entry!.unresolvedClauses),...read.flatMap(c=>c.unplayed?notPlayed+c.unplayed:[])])],
  actions:each.map(({choice,entry})=>{const {id,costs,effects:done,...action}=entry!.actions[0];return {...action,id:id+':'+choice.key,costs:costs.map(c=>({...c,id:c.id+':'+choice.key})),effects:done.map(e=>({...e,id:e.id+':'+choice.key,data:{...e.data,choice:{...choice}}}))};})};
}
const saveSpell=(...[d,...rest]:Parameters<typeof onceSpell>)=>countedSpell(d,...rest)??chosenSpell(d,...rest)??onceSpell(d,...rest);
/** A spell that is one save against its target or area, asked again of who meets an area that stays, or an area that stays without one. */
function onceSpell(d:SourceDoc,source:RuleSource,override:EntryOverrides[string]|undefined,excludedClauses:readonly string[],effects:readonly SourceDoc[]):Omit<CompiledEntry,'sourceId'|'sourceKind'>|undefined{
 const {system}=d,reviewed=override?.unplayed??[],afflicts=readSpellAffliction(d);
 if(afflicts&&'refused' in afflicts)return;
 const once=readSpellSave(afflicts?.spell??d,override?.flavor,reviewed,effects,afflicts?'held':false),met='refused' in once&&!afflicts?readSpellArea(d,override?.flavor,reviewed,effects):once,read='refused' in met&&!afflicts?readSpellGround(d,override?.flavor,reviewed):met;
 if('refused' in read)return;
 const kind=!('save' in read.data)?'ground':'on' in read.data?'area':'save';
 return {status:'partial',rules:[],triggers:[],resources:[],
  unresolvedClauses:[awaitingVerification,...excludedClauses.map(c=>'Excluded clause (DNI): '+c),...[...read.unplayed,...afflicts?.unplayed??[],...reviewed].map(c=>notPlayed+c)],
  actions:[{id:d.id+'/action',source,traits:{action:[...new Set<string>(system.traits?.value??[])].sort().map(id=>({id}))},automation:'automated',
   costs:[{id:d.id+'/cost',resource:'actions',amount:Number(system.time.value)}],target:read.data.target.kind==='area'?{min:0,max:0,kind:'area'}:{min:1,max:1,kind:'hostile-creature'},
   effects:[{id:d.id+'/'+kind,type:'spell.'+kind,data:{...read.data,...(afflicts?{affliction:afflicts.affliction,...(afflicts.first?{first:afflicts.first}:{})}:{})} as unknown as EffectDefinition['data']}]}]};
}
/** A timed use that lends its user a save activity, such as a breath. */
function lentUse(d:SourceDoc,html:string):{effects:EffectDefinition[];unplayed:string[]}|undefined{
 const read=readGrantedActivity(d,html);
 return 'refused' in read?undefined:{effects:[{id:'dose',type:'item.timed-effect',data:{target:'drinker',seconds:read.seconds,grants:[{kind:'save-activity',name:read.name,activity:read.data}]}}],unplayed:[...read.unplayed]};
}
const withoutFlavor=(text:string,flavor:readonly string[]=[])=>flavor.reduce((t,s)=>t.replace(s,' '),text);
/** The spells a fight can use, as the last run left them: a program of steps, or a timed effect that wears away. */
const heartSpells=(()=>{
 const worn=(runningEntries as unknown as readonly CompiledEntry[]).filter(e=>e.actions[0]?.effects[0]?.data.wears);
 const battle=new Set([...spellPrograms.records.filter(r=>['ally','area','enemy'].includes(r.target)).map(r=>r.name),...worn.map(e=>e.actions[0].source.name)]);
 let rows:ReadonlyMap<string,SpellFacts>|undefined;
 return ()=>rows??=new Map((Object.values(spellCatalog) as unknown as readonly SpellFacts[]).map(s=>[s.n,{...s,battle:battle.has(s.n)}]));
})();
/** Every item of one pack, by the name or ID a text links. */
function linkedItems(docs:readonly SourceDoc[],pack:string):(name:string)=>SourceDoc|undefined{
 const same=(s:string)=>s.replace(/[’‘]/g,"'"),items=new Map(docs.filter(d=>d.pack===pack).flatMap(d=>[[d.sourceId,d],[same(d.name),d]] as const));
 return name=>items.get(same(name));
}
/** The one effect item a consumable's or spell's text links to. */
function effectLinks(effects:(name:string)=>SourceDoc|undefined,spells:(name:string)=>SourceDoc|undefined):(d:SourceDoc)=>SourceDoc|undefined{
 return d=>{
  if(d.type==='spell'){
   // One effect, or copies that differ only in how long they last.
   const all=[...new Set([...String(d.system.description?.value).matchAll(/@UUID\[Compendium\.pf2e\.spell-effects\.Item\.([^\]]+)\]/g)].map(m=>spells(m[1])))];
   return all.every(e=>JSON.stringify(e?.system.rules)===JSON.stringify(all[0]?.system.rules))?all[0]:undefined;
  }
  const names=new Set([...String(d.system.description?.value).matchAll(/@UUID\[Compendium\.pf2e\.equipment-effects\.Item\.([^\]]+)\]/g)].map(m=>m[1]));
  return d.type==='consumable'&&names.size===1?effects([...names][0]):undefined;
 };
}
function settledBeforeFalling(triggers:readonly {readonly event:string}[],effects:readonly EffectDefinition[]):Pick<Reading,'triggers'|'effects'>|undefined{
 if(effects.length!==1||effects[0].type!=='reaction.survive'||triggers.some(t=>t.event!=='damage.after'))return;
 const {unusableAtWounded:limit,...data}=effects[0].data;
 return {triggers:insteadOfFalling(limit as number|undefined) as Reading['triggers'],effects:[{...effects[0],data}]};
}
/** The ability with every glossary link replaced by the text it shows. */
function withGlossary(d:SourceDoc,texts:Glossary):SourceDoc{
 const said=String(d.system.description?.value??''),value=said.replace(/@Localize\[([\w.]+)\]/g,(link,key)=>texts[key]??link);
 return value===said?d:{...d,system:{...d.system,description:{...d.system.description,value}}};
}
function readGlossary(key:string,html:string,flavor?:readonly string[]):Reading|undefined{
 const name=key.split('.').at(-1)!.replace(/(?<=[a-z])(?=[A-Z])/g,' ').replace(' Of ',' of ');
 const maneuver=flavor?undefined:parseManeuver(plain(html),name);
 if(maneuver)return {name,activation:maneuver.free?'free':'action',triggers:maneuver.triggers,effects:maneuver.effects};
 const trigger=section(html,'Trigger'),parsed=trigger&&parseTrigger(plain(trigger[1]),'Monster') as Reading['triggers']|undefined;
 const found=trigger&&parsed&&parseEffects(plain(html.replace(trigger[0],'')),flavor,'Monster') as EffectDefinition[]|undefined;
 if(!found)return;
 return {name,activation:'reaction',triggers:parsed,effects:found,...settledBeforeFalling(parsed,found)};
}

/** A published Strike may itself list a standard maneuver even if the
 * upstream NPC has no separate action item for it. Use the real Strike
 * source ID, never fabricate an embedded item ID. A custom action that
 * references the glossary owns that variant instead. The action-view is
 * just a compiler input carrying the original attackEffects for verification. */
export function strikeListedManeuverDocs(root:SourceDoc):SourceDoc[]{
 if(root.type!=='npc'||isExcluded(root))return [];
 const compact=creatureRows.get(root.id);
 if(!compact)return [];
 const actions=(root.items??[]).filter(d=>d.type==='action');
 const seen=new Set<string>(),result:SourceDoc[]=[];
 for(const d of root.items??[]){
  if(d.type!=='melee'||isExcluded(d,root)||clauses.has(d.id))continue;
  const effects=d.system.attackEffects?.value;
  if(!Array.isArray(effects))continue;
  const listed=effects.filter((v:string)=>/^(improved-)?(grab|knockdown)$/.test(v));
  if(listed.length!==1)continue;
  const effect=listed[0] as string;
  if(seen.has(effect)||!compact.strikes.some(w=>w.id===d.sourceId&&(w.attackEffects as string[]).includes(effect)))continue;
  const name=effect.split('-').map(x=>x[0].toUpperCase()+x.slice(1)).join(' '),key=name.replace(/ /g,'');
  if(actions.some(a=>(a.name.toLowerCase()===name.toLowerCase()||a.name.toLowerCase().startsWith(name.toLowerCase()+' ('))||String(a.system.description?.value??'').includes('PF2E.NPC.Abilities.Glossary.'+key+']')||
    new RegExp('\\.Item\\.'+name+'(?:\\]|\\})','i').test(String(a.system.description?.value??''))))continue;
  const free=effect.startsWith('improved-');
  seen.add(effect);
  result.push({...d,type:'action',name,system:{attackEffects:d.system.attackEffects,actionType:{value:free?'free':'action'},actions:{value:free?null:1},traits:{value:[]},rules:[],description:{value:'<p>@Localize[PF2E.NPC.Abilities.Glossary.'+key+']</p>'}}});
 }
 return result;
}

/** Roots plus the abilities embedded in creatures and hazards. Their embedded
 * gear, spells and Strikes are copies owned by other compilers. */
export function compileDocs(source:Iterable<SourceDoc>,overrides:EntryOverrides={},glossary:Glossary={},glossaryOverrides:GlossaryOverrides={}):CompiledEntry[]{
 const docs=[...source],readings=new Map(Object.entries(glossary).map(([key,html])=>[key,readGlossary(key,html,glossaryOverrides[key]?.flavor)]));
 const stale=Object.keys(glossaryOverrides).find(key=>!readings.get(key));
 if(stale)throw Error('Glossary correction does not compile: '+stale);
 const read=(key:string,name:string,root:SourceDoc):Reading|undefined=>{
  // Some creatures link the wrong text, so the ability must carry its name.
  const reading=readings.get(key);
  if(!reading||!name.startsWith(reading.name))return;
  if(reading.effects.some(e=>e.data.distanceFt!==undefined)){
   const feet=listedDistance(name.slice(reading.name.length));
   return feet===undefined?undefined:feet?{...reading,effects:reading.effects.map(e=>({...e,data:{...e.data,distanceFt:feet}}))}:reading;
  }
  if(name===reading.name)return reading;
  // "(Tail Only)" limits the reaction's Strike to one of the creature's own.
  const weapon=/^ \((.+) only\)$/i.exec(name.slice(reading.name.length))?.[1].toLowerCase();
  const published=root.items?.filter(i=>i.type==='melee'&&i.name.toLowerCase()===weapon)??[];
  if(!weapon||published.length!==1||!reading.effects.some(e=>e.type==='reaction.melee-strike'))return;
  return {...reading,effects:reading.effects.map(e=>e.type==='reaction.melee-strike'?{...e,data:{...e.data,weapon}}:e)};
 };
 const areas=new Map(docs.filter(d=>d.type==='spell'&&d.system.area).map(d=>[d.name,'@Template['+d.system.area.type+'|distance:'+d.system.area.value+']']));
 const areaOf=(link:string)=>areas.get(/\.Item\.([^\]]+)\]/.exec(link)?.[1]??'');
 const effects=linkedItems(docs,'equipment-effects'),spellEffects=linkedItems(docs,'spell-effects'),linkedTo=effectLinks(effects,spellEffects),spellEffectsOf=spellEffectLinks(spellEffects),entries:CompiledEntry[]=[],seen=new Set<string>();
 const spellNamed=linkedItems(docs,'spells');
 const add=(entry:CompiledEntry|undefined)=>{
  if(!entry)return;
  const issues=validateCompiledEntry(entry);
  if(issues.length||seen.has(entry.sourceId))throw Error(entry.sourceId+': '+(issues.map(i=>i.message).join('; ')||'duplicate source'));
  seen.add(entry.sourceId);entries.push(entry);
 };
 for(const d of docs){
  add(compileEntry(d,undefined,overrides[d.id],undefined,undefined,linkedTo(d),spellEffectsOf(d),effects,areaOf,spellNamed));
  if(d.type==='npc'||d.type==='hazard')for(const item of [...(d.items??[]).filter(i=>i.type==='action'),...strikeListedManeuverDocs(d)])add(compileEntry(item,d,overrides[item.id],read,glossary));
 }
 const orphan=Object.keys(overrides).find(id=>!seen.has(id));
 if(orphan)throw Error('Correction without a source: '+orphan);
 return entries.sort((a,b)=>a.sourceId<b.sourceId?-1:1);
}

/** The creature ability glossary, verified byte for byte against upstream. */
export function archiveGlossary(root:string):Glossary{
 const {revision}=JSON.parse(fs.readFileSync(path.join(root,'manifest.json'),'utf8'));
 return loadLocalization(path.join(root,'static-lang-en.json'),revision).entries;
}
export function* archiveDocs(root:string):Generator<SourceDoc>{
 const {manifest}=loadArchive(root); // verifies every hash and count first
 for(const pack of manifest.packs)for(const file of pack.source.files)
  for(const line of fs.readFileSync(path.join(root,file.file),'utf8').split('\n'))if(line)yield JSON.parse(line);
}

// Read as data: the live engine refuses to load without the entries this
// script writes, so nothing here may import it.
const carried=new Set(equipmentCatalog.map(e=>e.id)),placed=new Set(creatureCatalog.map(c=>c.id));
/** An embedded ability plays from its own entry only when no shared action owns
 * all its mechanics (a restricted Reactive Strike adds its weapon), and only for creatures the game can place. */
/** A stat block's save activity is chosen on its turn, by its unique name. */
const savesOnTurn=(e:CompiledEntry)=>['save.activity','save.aura','save.death','strike.series','creature.split','creature.guard','creature.trail','creature.rush','creature.cloud','creature.smoke-vision','creature.smoke-susceptibility','creature.critical-vulnerability','creature.contact-save','creature.ally-check-bonus','creature.move-trip','strike.followup-bleed','creature.rubble-stride','creature.water-aversion','creature.spell-answer','strike.landing','creature.adhesive','creature.dust-form','creature.engulf','creature.extra-reactions','strike.attached-young','creature.weakness-answer','creature.interpose','creature.rally','strike.guild-duty','strike.critical-recoil','strike.critical-ward','strike.focused','strike.held','strike.long','strike.hit-retaliation','strike.stride-strike','strike.after-cast','strike.after-holy-cast','strike.critical-recharge'].includes(e.actions[0]?.effects[0]?.type)&&creatureRows.get(e.sourceId.split('/item:')[0])?.abilities.filter(a=>a.name===e.actions[0].source.name).length===1;
const exposureOf=(e:CompiledEntry)=>(e.actions[0]?.effects[0]?.data.exposure as {sourceItemId?:string}|undefined)?.sourceItemId;
const playsEmbedded=(e:CompiledEntry,exposed:ReadonlySet<string>)=>placed.has(e.sourceId.split('/item:')[0])&&(savesOnTurn(e)||listsManeuver(e)||e.actions.some(a=>a.effects.some(f=>['reaction.check-modifier','reaction.shield-block'].includes(f.type)||f.type==='reaction.melee-strike'&&f.data.weapon!==undefined))||deliversVenom(e,exposed));
/** Push may also be explicitly listed by an ordinary ranged Strike. */
function listsManeuver(e:CompiledEntry):boolean{
 const effect=maneuverAbility(e)?.effect;
 const root=e.sourceId.split('/item:')[0],rows=creatureRows.get(root)?.strikes??[];
 const implicit=rows.some(w=>e.sourceId===root+'/item:'+w.id);
 // A Strike-listed free-hand weapon still needs a general NPC hand owner.
 // Keep its parsed rule outside the verified runtime until that owner exists.
 return !!effect&&rows.some(w=>(!w.isRanged||effect==='push'||effect==='improved-push')&&(w.attackEffects as string[]).includes(effect))&&
  (!implicit||!rows.some(w=>(w.attackEffects as string[]).includes(effect)&&(w.traits as string[]).includes('free-hand')));
}
// How a Strike names an ability that prints no slug.
const sluggify=(name:string)=>name.toLowerCase().replace(/['’]/g,'').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
const creatureRows=new Map(creatureCatalog.map(c=>[c.id,c]));
/** A venom plays when every Strike that carries it carries nothing else, Grab
 * on a melee Strike aside, or when a save activity exposes to it. */
function deliversVenom(e:CompiledEntry,exposed:ReadonlySet<string>):boolean{
 if(e.actions[0]?.effects[0]?.type!=='affliction.expose')return false;
 const c=creatureRows.get(e.sourceId.split('/item:')[0]),mine=c?.abilities.filter(a=>a.name===e.actions[0].source.name)??[],slug=mine.length===1?('slug' in mine[0]?mine[0].slug:undefined)??sluggify(mine[0].name):undefined;
 const strikes=c?.strikes.filter(w=>!!slug&&(w.attackEffects as string[]).includes(slug))??[];
 if(!strikes.length)return exposed.has(e.sourceId);
 return strikes.every(w=>(w.attackEffects as string[]).every(x=>x===slug||x==='grab'&&!w.isRanged));
}
/** The entries play reads: every ability whose offered reaction compiled in
 * full and that has its own live owner, and every item in the
 * equipment catalog whose use did. */
/** A spell that an item casts needs the item's own statistic. An innate cantrip
 * whose attack or save needs one its text never gives stays unplayed, and so
 * does one that takes longer than a turn to cast. */
const spellRows=new Map((Object.values(spellCatalog) as unknown as readonly {n:string;a:string;t:string[];sv?:string;fo?:number}[]).map(s=>[s.n,s]));
const castable=(a:ActionDefinition)=>a.effects.every(f=>{
 const s=f.type==='item.spell'?spellRows.get(String(f.data.spell)):undefined;
  // An item sets no rank for a focus spell, which has none of its own.
 return f.type!=='item.spell'||!!s&&!(s.fo&&f.data.rank===undefined)&&(f.data.innate?/^[123]$/.test(s.a)&&!s.t.includes('attack')&&!s.sv:!s.t.includes('attack')||f.data.attack!==undefined);
});
const wornLive=new Set<string>(wornSelectors),wornKinds=new Set(['Resistance','Strike','BaseSpeed','DexterityModifierCap',ignoresBombCover,bombSplashOnFailure,healSpellBonus,persistentRecovery,afterItemSpell]);
/** In the catalog, and not both held and invested, which no live owner tracks. */
const usableItem=(e:CompiledEntry)=>carried.has(e.sourceId)&&!(e.worn?.invested&&/^held-/.test(e.worn.usage));
/** A worn item plays its constant bonuses, Speeds and resistances, and the
 * activations read whole. Everything else it does stays
 * listed, so it is never mistaken for a complete item. */
function runtimeWorn(e:CompiledEntry):CompiledEntry{
 const played=(r:RuleElement)=>wornKinds.has(r.type)||r.type!=='AdjustDegreeOfSuccess'&&(wornLive.has(String(r.data.selector))||isLoreSelector(String(r.data.selector))),other=e.rules.filter(r=>!played(r));
 const actions=usableItem(e)?e.actions.filter(castable):[],idle=e.actions.filter(a=>!actions.includes(a)),kept=new Set(actions.map(a=>a.id));
 return {...e,status:'partial',rules:e.rules.filter(played),actions,triggers:e.triggers.filter(t=>kept.has(t.actionId)),resources:e.resources.filter(r=>actions.some(a=>a.costs.some(c=>c.resource===r.id))),
  unresolvedClauses:[...e.unresolvedClauses.filter(c=>/^(?:Rule |Excluded clause)/.test(c)||isUnplayedClause(c)),...idle.map(a=>notPlayed+a.source.name+(!carried.has(e.sourceId)?' belongs to an item the game does not stock.':usableItem(e)?' needs a spell attack or DC that the item never states, or longer than a turn.':' needs an item that is both held and invested.')),...other.map(r=>'Rule '+/\/rule:(\d+)/.exec(r.id)![1]+' not applied while worn: '+(r.data.selector??r.type+' '+r.data.type)),'Remaining text not compiled']};
}
export function runtimeEntries(entries:readonly CompiledEntry[]):CompiledEntry[]{
 // Without its live disease, an activity would silently leave half its text out.
 const venoms=new Set(entries.filter(e=>e.actions[0]?.effects[0]?.type==='affliction.expose').map(e=>e.sourceId));
 const carries=(e:CompiledEntry)=>{const id=exposureOf(e);return id===undefined||venoms.has(id)||publishedAfflictionByItem(id)?.review.definition.kind==='disease';};
 const exposed=new Set(entries.filter(savesOnTurn).map(exposureOf).filter(id=>id!==undefined));
 return entries.flatMap(e=>e.worn?spellheartUsage(e.worn.usage)&&!carried.has(e.sourceId)?[]:playsWhileWorn(e)||e.actions.some(castable)&&usableItem(e)?[runtimeWorn(e)]:[]:isWeaponEntry(e)?carried.has(e.sourceId)?[e]:[]:playsConstantly(e)||playsFromUse(e,exposed)&&carries(e)?[e]:[]);
}
/** A creature's constant ability, for a creature the game can place. */
export const playsConstantly=(e:CompiledEntry)=>!e.actions.length&&e.rules.some(r=>r.id.startsWith(e.sourceId+'/constant:'))&&placed.has(e.sourceId.split('/item:')[0]);
const playsFromUse=(e:CompiledEntry,exposed:ReadonlySet<string>):boolean=>(!e.sourceId.includes('/item:')&&!e.sourceId.startsWith('bestiary-ability-glossary-srd:')||playsEmbedded(e,exposed))&&
 e.actions.some(a=>a.automation==='automated'&&(e.sourceKind==='item'?carried.has(e.sourceId):savesOnTurn(e)||['strike.resolve','check.skill-action','movement.fly','spell.timed-benefit','spell.attack','spell.vigor-recovery','spell.visible-teleport','spell.fixed-rune','spell.cancel-misfortune','spell.action-obligation','spell.renewable-shield','spell.weapon-end-turn-damage','spell.save','spell.area','spell.ground','spell.aura','spell.reaction','spell.attack-response','spell.battle-form',STRIKE_MANEUVER].includes(a.effects[0]?.type)||e.triggers.some(t=>(t.activation!=='automatic'||e.sourceId.includes('/item:'))&&t.actionId===a.id)));
/** One entry a line, in ASCII order of source ID. */
export const serializeEntries=(rows:readonly CompiledEntry[])=>'[\n'+[...rows].sort((a,b)=>a.sourceId<b.sourceId?-1:a.sourceId>b.sourceId?1:0).map(e=>JSON.stringify(e)).join(',\n')+'\n]\n';
/** One line for each entry with this exact ID or, failing that, this text in its ID. */
export function previewEntries(entries:readonly CompiledEntry[],only:string):string[]{
 const exact=entries.filter(e=>e.sourceId===only),live=new Set(runtimeEntries(entries).map(e=>e.sourceId));
 return (exact.length?exact:entries.filter(e=>e.sourceId.includes(only))).map(({sourceId,status,unresolvedClauses,...rest})=>JSON.stringify({sourceId,runtime:live.has(sourceId),status,unresolvedClauses,...rest}));
}
export const runtimeFile='src/data/compendium/compiled-entries.json';

if(import.meta.main){
 const root=fileURLToPath(new URL('../',import.meta.url)),args=process.argv.slice(2);
 const runtime=args.length===1&&args[0]==='--runtime',only=args.length===2&&args[0]==='--only'&&!args[1].startsWith('--')?args[1]:undefined;
 if(args.length&&!runtime&&!only&&(args.length!==2||args[0]!=='--out'))throw Error('Usage: bun scripts/compile-entries.ts [--out <directory> | --runtime | --only <id-or-substring>]');
 const entries=compileDocs(archiveDocs(path.join(root,'data/pf2e-source')),overrideFile.entries,archiveGlossary(path.join(root,'data/pf2e-source')),overrideFile.glossary);
 if(only){
  const lines=previewEntries(entries,only);
  if(!lines.length)throw Error('No compiled entry matches '+only);
  console.log(lines.join('\n'));
 }else{
  // Uncertified: the live engine must read the new mechanics before the fuzzer
  // can run them.
  if(runtime)fs.writeFileSync(path.join(root,runtimeFile),serializeEntries(runtimeEntries(entries)));
  const shards=new Map<SourceKind,CompiledEntry[]>();
  for(const e of entries)shards.set(e.sourceKind,shards.get(e.sourceKind)??[]).get(e.sourceKind)!.push(e);
  if(args[1]){
   // Runtime shards are committed only after campaign parity.
   const refuse=(dir:string)=>{if(['src','data'].some(d=>(dir+path.sep).startsWith(path.join(root,d)+path.sep)))throw Error('Refusing runtime/source output');};
   refuse(path.resolve(args[1]));
   fs.mkdirSync(args[1],{recursive:true});
   const out=fs.realpathSync(args[1]);
   refuse(out);
   for(const [kind,rows] of shards)fs.writeFileSync(path.join(out,kind+'.json'),serializeEntries(rows));
  }
  const count=(rows:readonly CompiledEntry[])=>({entries:rows.length,partial:rows.filter(e=>e.status==='partial').length,uncompiled:rows.filter(e=>e.status==='uncompiled').length,
   dni:rows.filter(e=>e.status==='dni').length,actions:rows.reduce((n,e)=>n+e.actions.length,0),executableActions:rows.reduce((n,e)=>n+e.actions.filter(a=>a.automation==='automated').length,0),rules:rows.reduce((n,e)=>n+e.rules.length,0),withTriggers:rows.filter(e=>e.triggers.length).length,resources:rows.reduce((n,e)=>n+e.resources.length,0)});
  console.log(JSON.stringify({total:count(entries),byKind:Object.fromEntries([...shards].sort(([a],[b])=>a<b?-1:1).map(([k,rows])=>[k,count(rows)]))},null,1));
 }
}
