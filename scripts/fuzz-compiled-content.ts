import {strikeListedManeuverDocs} from './compile-entries';
// Headless verification of Unified IR (slice 3.2). Checks every compiled entry
// against its pinned source, every passive rule against an independent reading,
// and every executable action in the live engine. It reports three things and
// never mixes them: failures (compiler, engine and source disagree), gaps
// (nothing could run it) and verified entries. Every executable entry ends in
// exactly one disposition, and a gap that is the harness's own fault fails.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import overrideFile from '../src/data/compendium/ir-overrides.json';
import {ActionResolver} from '../src/lib/rules/core/actionResolver';
import type {CompiledEntry,Predicate} from '../src/lib/rules/core/contracts';
import {RuleRegistry} from '../src/lib/rules/core/ruleRegistry';
import {SeededRandom} from '../src/lib/rules/core/transactionSupport';
import {actorDistanceFact,selfWoundedFact,damageTypeOption,naturalReachOption,targetTraitOption,triggerOptions} from '../src/lib/rules/core/triggerOptions.mjs';
import {checkUseEntry} from './fuzz-use-entries';
import {checkSpellheartEntry} from './fuzz-spellheart-entries';
import {spellheartUsage} from '../src/lib/rules/imports/spellheartRules';
import {playsWhileWorn} from '../src/lib/rules/imports/wornRules';
import { archiveDocs, archiveGlossary, awaitingVerification, compileDocs, isExcluded, hasOwnBonuses, plain, playsConstantly, runtimeEntries, runtimeFile, serializeEntries, sourceKind, type EntryOverrides, type SourceDoc, isUnplayedClause } from './compile-entries';
import {checkWeaponEntry} from './fuzz-weapon-entries';
import {isWeaponEntry} from '../src/lib/rules/effects/weaponDamage';
import {checkBombEntry} from './fuzz-bomb-entries';
import {checkLightEntry} from './fuzz-light-entries';
import {checkRuneEntry} from './fuzz-rune-entries';
import {checkCreatureBlock,checkDefenseEntry} from './fuzz-defense-entries';
import {checkAmmunitionEntry} from './fuzz-ammunition-entries';
import {checkCoatingEntry} from './fuzz-coating-entries';
import {checkConstantEntry} from './fuzz-constant-entries';
import {checkPassiveRules} from './fuzz-passive-rules';
import {checkDeckEntry,checkInscriptionEntry} from './fuzz-inscription-entries';
import {INSCRIBED_SPELL,SPELL_CARDS} from '../src/lib/rules/effects/inscribedItems';
import {checkItemActivity} from './fuzz-item-activities';
import {checkItemEntry,checkResistancePotion} from './fuzz-item-entries';
import {checkPoisonEntry} from './fuzz-poison-entries';
import {checkFlightEntry} from './fuzz-flight-entries';
import {checkManeuverEntry} from './fuzz-maneuver-entries';
import {checkStrikeProgram} from './fuzz-strike-programs';
import {checkSkillProgram} from './fuzz-check-programs';
import {checkPlayerDefense} from './fuzz-player-defenses';
import {checkReactionEntry,placementGap} from './fuzz-reaction-entries';
import {checkCreatureSurvival,checkSurvivalEntry} from './fuzz-survival-entries';
import {checkCounteractEntry} from './fuzz-counteract-entries';
import {checkMutagenEntry} from './fuzz-mutagen-entries';
import {checkTreatmentEntry} from './fuzz-treatment-entries';
import {checkUtilityEntry} from './fuzz-utility-entries';
import {checkSpellgunEntry} from './fuzz-spellgun-entries';
import {ITEM_SPELLGUN} from '../src/lib/rules/effects/compiledSpellguns';
import {checkSnareEntry} from './fuzz-snare-entries';
import {checkAuraEntry} from './fuzz-aura-entries';
import {checkDeathBlastEntry} from './fuzz-death-blasts';
import {checkAdhesiveEntry,checkDustFormEntry,checkLandingEntry} from './fuzz-landing-and-form';
import {checkSpellAnswerEntry} from './fuzz-spell-answers';
import {checkCloudEntry,checkWaterAversionEntry,checkRushEntry,checkSmokeVisionEntry,checkSmokeSusceptibilityEntry} from './fuzz-creature-clouds';
import {checkAfterHolyCastEntry,checkGuardEntry,checkRallyEntry,checkDutyEntry,checkInterposeEntry,checkRecoilEntry,checkCriticalVulnerabilityEntry,checkContactSaveEntry,checkAllyCheckBonusEntry,checkMoveTripEntry,checkFollowupBleedEntry,checkRubbleStrideEntry,checkWeaknessAnswerEntry,checkLongStrikeEntry,checkHeldStrikeEntry,checkKinLineEntry,checkSplitEntry,checkFocusedEntry,checkRetaliationEntry,checkStrideStrikeEntry,checkTrailEntry,checkExtraReactionsEntry,checkEngulfEntry,checkCriticalWardEntry,checkAttachedYoungEntry,checkAfterCastEntry,checkRechargeEntry,checkSeriesEntry} from './fuzz-creature-strikes';
import {checkSaveEntry} from './fuzz-save-entries';
import {checkSpellAreaEntry} from './fuzz-spell-areas';
import {checkSpellAuraEntry} from './fuzz-spell-auras';
import {checkAttackResponseSpellEntry,checkReactionSpellEntry} from './fuzz-reaction-spells';
import {checkSpellEntry} from './fuzz-spell-entries';
import { checkFormEntry, checkBorrowedForms } from './fuzz-battle-forms';
import {chosenDocs,countedDocs,checkSpellSaveEntry,checkSpellAttackEntry,checkSpellUtilityEntry,checkFixedRuneSpellEntry,checkTurnBoundarySpellEntry,checkMisfortuneCancellationEntry} from './fuzz-spell-saves';
import {checkLastingTalisman} from './fuzz-lasting-talisman-entries';
import {weaponTalismanEffects} from '../src/lib/rules/effects/compiledTalismans';
import {checkMovementTalisman,checkSurvivalTalisman} from './fuzz-armor-talisman-entries';
import {checkTalismanEntry} from './fuzz-talisman-entries';
import {checkWornEntry} from './fuzz-worn-entries';
import {wornSourceRules} from './entry-worn-rules';
import {fuzzAcrossCores} from './fuzz-parallel';

const vocabulary=new Set<string>(Object.values(triggerOptions));
const parameterized=[damageTypeOption(''),naturalReachOption(''),targetTraitOption('')];
function unknownNames(p:Predicate|undefined):string[]{
 if(!p)return [];
 if('all' in p)return p.all.flatMap(unknownNames);
 if('any' in p)return p.any.flatMap(unknownNames);
 if('not' in p)return unknownNames(p.not);
 if('option' in p)return vocabulary.has(p.option)||parameterized.some(x=>p.option.startsWith(x)&&p.option.length>x.length)?[]:[p.option];
 if('numeric' in p)return [p.numeric.left,p.numeric.right].flatMap(x=>'fact' in x&&x.fact!==actorDistanceFact&&x.fact!==selfWoundedFact?[x.fact]:[]);
 return 'fact' in p?[p.fact]:[];
}
/** A consumable's Activate line, read without the compiler's grammar. */
function publishedUse(system:SourceDoc['system'],explodes=false):{actions:number;reaction:number;traits:string[]}{
 // A potion, lozenge or oil without the line is used with one Interact action.
 if(!/<strong>\s*Activat/.test(String(system.description?.value??''))&&system.traits?.value?.some((t:string)=>t==='potion'||t==='lozenge'||t==='oil'))return {actions:1,reaction:0,traits:['manipulate']};
 const line=/<strong>\s*Activate\s*<\/strong>(.*?)<\/p>/s.exec(String(system.description?.value??''))?.[1].replace(/<[^>]*>/g,' ').toLowerCase()??'';
 // The spell in a wand or scroll sets the actions and traits.
 if(line.trim()==='cast a spell')return {actions:0,reaction:0,traits:[]};
 const glyph=line.trim()[0],words=line.match(/[a-z]{4,}/g)??[];
 // Readied with this action, then hurled with another; the blast has traits of its own.
 const text=plain(String(system.description?.value??'')),hurled=explodes&&/hurls [\w ]+ \((?:an|another) Interact action\)/.test(text)?1:0,blast=(explodes?/explodes in [^.]*, which has the (\w+)(?: and (\w+))? traits?/.exec(text):null)?.slice(1).filter(Boolean)??[];
 return {actions:hurled+(({a:1,d:2,t:3} as Record<string,number>)[glyph]??(Number(glyph)||0)),reaction:glyph==='r'?1:0,
  // Activated by making a Strike, it has the attack trait.
  traits:[...blast,...words].flatMap(w=>w==='interact'?'manipulate':w==='envision'?'concentrate':w==='command'?['auditory','concentrate']:w==='strike'?'attack':w)};
}
/** References and published debits, read again from the source document. */
export function checkReferences(entry:CompiledEntry,doc:SourceDoc):string[]{
 const issues:string[]=[],system=doc.system,fail=(text:string)=>issues.push(entry.sourceId+': '+text);
 const pools=new Map(entry.resources.map(r=>[r.id,r]));
 const ownLine=!!entry.worn||isWeaponEntry(entry);
 for(const item of [...entry.rules,...(ownLine?[]:entry.actions)])if(item.source.name!==doc.name)fail('source name differs');
 // What a worn item or magic weapon does when activated is held to its own Activate line instead.
 if(ownLine)return issues;
 for(const pool of entry.resources){
  const published=pool.id.endsWith('/frequency')?system.frequency?.max??(/<strong>Frequency<\/strong> once per day/.test(String(system.description?.value))?1:undefined):system.uses?.max;
  if(pool.max!==published)fail('pool size is not the published one');
 }
 // A spell cast with a choice of actions is held to what each count publishes, and one
 // with a choice of what it does to what each choice publishes.
 const counts=doc.type==='spell'&&entry.actions.length>1?chosenDocs(doc)?.map(c=>c.doc)??countedDocs(doc):[];
 if(counts.length&&counts.length!==entry.actions.length)fail('it can be cast in other ways');
 for(const [i,action] of entry.actions.entries()){
  const system=(counts[i]??doc).system,kind=system.actionType?.value,use=kind===undefined&&(doc.type==='consumable'||doc.type==='ammo')?publishedUse(system,action.effects[0]?.type==='save.activity'):undefined,spent=(resource:string)=>action.costs.filter(c=>c.resource===resource).reduce((n,c)=>n+c.amount,0);
  if(spent('reaction')!==(use?.reaction??(kind==='reaction'||doc.type==='spell'&&system.time?.value==='reaction'?1:0)))fail('reaction cost differs from the source');
  if(spent('actions')!==(use?.actions??(doc.type==='spell'?parseInt(system.time?.value)||0:kind==='action'?system.actions?.value??0:0)))fail('action cost differs from the source');
  for(const c of action.costs)if(!['actions','reaction'].includes(c.resource)&&!pools.has(c.resource))fail('cost names a missing pool '+c.resource);
  for(const pool of entry.resources)if((use||pool.id.endsWith('/frequency'))&&spent(pool.id)!==1)fail('limited use is not debited');
  // A trait gained by a choice that the text leaves open is named in the text's own list of choices.
  const gains=(action.effects[0]?.data.gains??[]) as string[],listed=gains.every(t=>String(system.description?.value).toLowerCase().includes('<strong>'+t+'</strong>'));
  const traits=(action.traits.action??[]).map(t=>t.id);
  if(!listed||JSON.stringify(traits)!==JSON.stringify([...new Set<string>([...system.traits?.value??[],...use?.traits??[],...gains])].sort()))fail('traits differ from the source');
  const earlier=new Set<string>();
  for(const effect of action.effects){
   if(effect.when&&!earlier.has(effect.when.effectId))fail('effect depends on one that has not run');
   earlier.add(effect.id);
  }
 }
 for(const t of entry.triggers)for(const name of unknownNames(t.predicate))fail('trigger reads an unknown name '+name);
 return issues;
}
/** A manual action must be refused before anything is paid or rolled. */
export function checkManualRefusal(entries:readonly CompiledEntry[]):string[]{
 const registry=new RuleRegistry();
 registry.registerEntries(entries); // also proves IDs are unique across the archive
 const touched=()=>{throw Error('touched state');};
 const resolver=new ActionResolver<{paid:number}>(registry,{
  context:(_s,d,r)=>({source:d.source,actionId:d.id,actorId:r.actorId,targetIds:r.targetIds,traits:d.traits,options:[],facts:{}}),
  validate:()=>[],pay:touched,mutate:touched,onStart:touched,resolve:touched,
 });
 return entries.flatMap(e=>e.actions.filter(a=>a.automation!=='automated').flatMap(a=>{
  try{
   const run=resolver.execute({revision:0,state:{paid:0},receipts:[]},{id:'manual',actionId:a.id,actorId:'a',targetIds:[]},0,{next:touched});
   return run.status==='rejected'&&run.issues.some(i=>i.code==='manual-action')?[]:[a.id+': manual action was not refused'];
  }catch(error){return [a.id+': '+(error instanceof Error?error.message:String(error))];}
 }));
}

/** The migration's catalogs. A creature is one row together with its embedded
 * abilities, because it is playable only as a whole. */
export function catalogOf(d:SourceDoc):string|undefined{
 const level=d.type==='npc'?d.system.details?.level?.value:d.system.level?.value;
 if(typeof level!=='number')return;
 if(d.type==='feat'&&d.pack==='feats')return level>=1&&level<=5?'feats L1-5':undefined;
 if(d.type==='spell')return (d.system.traits?.value??[]).includes('cantrip')||level<=3?'spells R0-3':undefined;
 if(d.type==='npc')return level>=-1&&level<=5?'creatures L-1-5':undefined;
 return sourceKind(d)==='item'&&level<=4?'items L0-4':undefined;
}
/** Why an entry could not be run, by who has to change something. `data`: the
 * game cannot place its owner or item. `engine`: no live owner plays it yet.
 * Any other reason means the harness did not look hard enough, so it fails the
 * run: a new effect type cannot ship without a check of what it does. */
export type GapKind='data'|'engine'|'harness';
const dataGaps=new Set(['creature is not in the runtime bestiary','creature has no supported combat action','creature cannot be placed','creature has no ready melee Strike',
 'creature is placed without its shield','the only allowed attack is missing from the runtime bestiary','item has no live stock']);
const engineGaps=new Set(['no live action plays these mechanics','no live action plays this defense','owner is not granted the live action',
 'poison has no live delivery','no poisoned Strike','no poisoned Strike is native','no eligible Strike lists it','a Strike that lists it is not native','a Strike it makes is not native','the ability it recharges has no live action']);
export const gapKind=(gap:string):GapKind=>dataGaps.has(gap)?'data':engineGaps.has(gap)||gap.startsWith('owner Strike not native: ')?'engine':'harness';
const catalogRow=()=>({sources:0,dni:0,nonMechanical:0,eligible:0,started:0,textComplete:0,verified:0});

export interface FuzzReport {
 readonly seed:number;readonly entries:number;
 readonly passive:{readonly entries:number;readonly rules:number;readonly cases:number};
 readonly executable:{readonly entries:number;readonly run:number;readonly trials:number;readonly accepted:number;readonly disrupted:number};
 readonly verified:readonly string[];
 /** Ran clean and plays, but names mechanics that are not played. */
 readonly partly:readonly string[];
 /** Worn items whose constant bonuses the live owner applied exactly. */
 readonly worn:{readonly cases:number;readonly bonuses:number;readonly verified:readonly string[]};
 /** What always applies and is never activated: a creature's constant abilities, each
  * checked on its own Strikes and saves, and what a magic weapon adds to its hits. */
 readonly constant:{readonly cases:number;readonly verified:readonly string[]};
 /** Every executable entry once. `text`: ran clean, but part of its text is not compiled. */
 readonly dispositions:Readonly<Record<'verified'|'text'|'data'|'engine',number>>;
 readonly gaps:Readonly<Record<string,number>>;
 readonly catalogs:Readonly<Record<string,ReturnType<typeof catalogRow>>>;
 readonly failures:readonly string[];
}
/** What the live engine did with one entry. */
export interface EntryPlay{readonly trials:number;readonly accepted:number;readonly disrupted:number;readonly gaps:readonly string[];readonly failures:readonly string[]}
// Seeded per entry, so a result never depends on which other entries ran, or where.
const entryRandom=(seed:number,id:string)=>{let h=seed>>>0;for(const ch of id)h=Math.imul(h^ch.charCodeAt(0),16777619)>>>0;return new SeededRandom(h);};
export const effectDocs=(docs:readonly SourceDoc[])=>docs.filter(d=>d.pack==='equipment-effects'||d.pack==='spell-effects'||d.type==='spell'||String(d.system.usage?.value).startsWith('etched-onto-'));
export const isExecutable=(e:CompiledEntry)=>e.actions.some(a=>a.automation==='automated');
export const sourceParts=(d:SourceDoc):SourceDoc[]=>d.type==='npc'||d.type==='hazard'?[d,...(d.items??[]).filter(i=>i.type==='action'),...strikeListedManeuverDocs(d)]:[d];
/** Dice can miss a rare case, such as one critical success, in one short run.
 * An entry whose play was clean but left a case unmet is played for longer. */
export function playEntry(e:CompiledEntry,d:SourceDoc,seed:number,trials:number,runtime:readonly CompiledEntry[],effects:readonly SourceDoc[]):EntryPlay{
 for(let n=trials;;n*=4){
  const r=playOnce(e,d,seed,n,runtime,effects);
  if(n>trials*4||!r.trials||r.failures.length||!r.gaps.some(g=>gapKind(g)==='harness'))return r;
 }
}
function playOnce(e:CompiledEntry,d:SourceDoc,seed:number,trials:number,runtime:readonly CompiledEntry[],effects:readonly SourceDoc[]):EntryPlay{
 const effect=e.actions[0].effects[0].type,rng=entryRandom(seed,e.sourceId),forms=e.actions[0].effects.slice(1).find(x=>x.type==='spell.battle-form');
 if(forms){
  // Forms offered beside the spell's own benefit are played on their own, and so is the benefit.
  const own=playOnce({...e,actions:e.actions.map(a=>({...a,effects:a.effects.filter(x=>x!==forms)}))},d,seed,trials,runtime,effects),lent=checkBorrowedForms(e,d,rng);
  return {trials:own.trials+lent.trials,accepted:own.accepted+lent.accepted,disrupted:own.disrupted+lent.disrupted,gaps:[...own.gaps,...lent.gaps],failures:[...own.failures,...lent.failures]};
 }
 if(isWeaponEntry(e))return checkWeaponEntry(e,d);
 if(spellheartUsage(e.worn?.usage))return checkSpellheartEntry(runtime.find(r=>r.sourceId===e.sourceId),d);
 if(e.worn)return checkUseEntry(runtime.find(r=>r.sourceId===e.sourceId),d,rng);
 return (e.actions[0].effects[0].data.grants as {kind?:string}[]|undefined)?.[0]?.kind==='chosen-resistance'?checkResistancePotion(e,d,rng,trials):effect==='strike.resolve'?checkStrikeProgram(e,d,trials):effect==='check.skill-action'?checkSkillProgram(e,d):effect==='strike.attached-young'?checkAttachedYoungEntry(e,d,rng,trials):effect==='strike.critical-ward'?checkCriticalWardEntry(e,d,rng,Math.ceil(trials/4)):effect==='creature.engulf'?checkEngulfEntry(e,d,rng,Math.ceil(trials/4)):effect==='creature.extra-reactions'?checkExtraReactionsEntry(e,d,rng,Math.ceil(trials/8)):effect==='creature.trail'?checkTrailEntry(e,d,rng,trials):effect==='strike.landing'?checkLandingEntry(e,d,rng,Math.ceil(trials/4)):effect==='creature.adhesive'?checkAdhesiveEntry(e,d,rng,Math.ceil(trials/4)):effect==='creature.dust-form'?checkDustFormEntry(e,d,rng,Math.ceil(trials/12)):effect==='creature.rush'?checkRushEntry(e,d,rng,trials):effect==='creature.cloud'?checkCloudEntry(e,d,rng,trials):effect==='creature.spell-answer'?checkSpellAnswerEntry(e,d,rng,trials):effect==='creature.water-aversion'?checkWaterAversionEntry(e,d,rng,trials):effect==='creature.smoke-vision'?checkSmokeVisionEntry(e,d):effect==='creature.smoke-susceptibility'?checkSmokeSusceptibilityEntry(e,d):effect==='creature.critical-vulnerability'?checkCriticalVulnerabilityEntry(e,d):effect==='creature.contact-save'?checkContactSaveEntry(e,d):effect==='creature.ally-check-bonus'?checkAllyCheckBonusEntry(e,d):effect==='creature.move-trip'?checkMoveTripEntry(e,d):effect==='strike.followup-bleed'?checkFollowupBleedEntry(e,d):effect==='creature.rubble-stride'?checkRubbleStrideEntry(e,d):effect==='strike.after-cast'?checkAfterCastEntry(e,d,rng,trials):effect===ITEM_SPELLGUN?checkSpellgunEntry(e,d,rng,trials*3):effect===SPELL_CARDS?checkDeckEntry(e,d,rng,trials):effect===INSCRIBED_SPELL?checkInscriptionEntry(e,d,rng,Math.ceil(trials/2)):effect==='strike.series'?checkSeriesEntry(e,d,rng,Math.ceil(trials/6)):effect==='creature.split'?checkSplitEntry(e,d,rng,trials):effect==='save.activity'&&e.actions[0].effects[0].data.toKin===true?checkKinLineEntry(e,d,rng,trials):effect==='strike.held'?checkHeldStrikeEntry(e,d,rng,trials):effect==='strike.focused'?checkFocusedEntry(e,d,rng,trials):effect==='strike.hit-retaliation'?checkRetaliationEntry(e,d,rng,trials):effect==='strike.long'?checkLongStrikeEntry(e,d,rng,Math.ceil(trials/6)):effect==='strike.critical-recoil'?checkRecoilEntry(e,d,rng,trials):effect==='creature.weakness-answer'?checkWeaknessAnswerEntry(e,d,rng,Math.ceil(trials/6)):effect==='creature.interpose'?checkInterposeEntry(e,d,rng,trials):effect==='creature.rally'?checkRallyEntry(e,d,rng,Math.ceil(trials/6)):effect==='strike.guild-duty'?checkDutyEntry(e,d,rng,Math.ceil(trials/6)):effect==='creature.guard'?checkGuardEntry(e,d,rng,Math.ceil(trials/6)):effect==='strike.after-holy-cast'?checkAfterHolyCastEntry(e,d,rng,trials):effect==='strike.stride-strike'?checkStrideStrikeEntry(e,d,rng,Math.ceil(trials/6)):effect==='strike.critical-recharge'?checkRechargeEntry(e,d,rng,Math.ceil(trials/4)):effect==='save.death'?checkDeathBlastEntry(e,d,rng,Math.ceil(trials/3)):effect==='save.aura'?checkAuraEntry(e,d,rng,Math.ceil(trials/3)):effect==='snare.set'?checkSnareEntry(e,d,rng,trials*3):effect==='spell.timed-benefit'?checkSpellEntry(e,d,rng,trials,effects):effect==='spell.area'||effect==='spell.ground'?checkSpellAreaEntry(e,d,rng,Math.ceil(trials/3)):effect==='spell.attack-response'?checkAttackResponseSpellEntry(e,d):effect==='spell.reaction'?checkReactionSpellEntry(e,d,rng,trials):effect==='spell.aura'?checkSpellAuraEntry(e,d,rng,Math.ceil(trials/2)):effect==='spell.battle-form'?e.actions[0].effects[0].data.borrows?checkBorrowedForms(e,d,rng):checkFormEntry(e,d,rng,trials):effect==='spell.attack'?checkSpellAttackEntry(e,d):['spell.vigor-recovery','spell.visible-teleport'].includes(effect)?checkSpellUtilityEntry(e,d):['spell.action-obligation','spell.renewable-shield','spell.weapon-end-turn-damage'].includes(effect)?checkTurnBoundarySpellEntry(e,d):effect==='spell.fixed-rune'?checkFixedRuneSpellEntry(e,d):effect==='spell.cancel-misfortune'?checkMisfortuneCancellationEntry(e,d):effect==='spell.save'?checkSpellSaveEntry(e,d,rng,trials):effect==='strike.maneuver'?checkManeuverEntry(e,d,rng,Math.ceil(trials/4)):effect==='movement.fly'?checkFlightEntry(e,rng,trials):effect==='save.activity'&&e.sourceKind==='item'?checkItemActivity(e,d,rng,effects,Math.ceil(trials/4)):effect==='save.activity'?checkSaveEntry(e,d,rng,Math.ceil(trials/4)):effect==='affliction.expose'?runtime.some(r=>r.sourceId===e.sourceId)?checkPoisonEntry(e,d,rng,Math.ceil(trials/2)):{trials:0,accepted:0,disrupted:0,gaps:['poison has no live delivery'],failures:[]}:e.sourceKind==='item'&&effect==='reaction.survive'?checkSurvivalTalisman(e,d,rng,trials*2):effect==='talisman.movement'?checkMovementTalisman(e,d,rng,trials,effects):effect==='item.ammunition'?checkAmmunitionEntry(e,d,rng,trials):['weapon.property-rune','weapon.damage-bonus','weapon.material'].includes(effect)?checkLastingTalisman(e,d,rng,trials*2,effects):weaponTalismanEffects.includes(effect)?checkTalismanEntry(e,d,rng,Math.ceil(trials/2),effects):effect==='item.treatment'?checkTreatmentEntry(e,d,rng,trials,effects):effect==='item.mutagen'?checkMutagenEntry(e,d,rng,Math.ceil(trials/2),effects):effect==='item.counteract'?checkCounteractEntry(e,d,rng,trials):effect==='strike.bomb'?checkBombEntry(e,d,rng,trials):effect==='item.rune'?checkRuneEntry(e,d,rng,trials):effect==='item.light'?checkLightEntry(e,d,rng,Math.ceil(trials/2)):effect==='item.utility'?checkUtilityEntry(e,d,rng,Math.ceil(trials/2)):effect==='item.coating'?checkCoatingEntry(e,d,rng,trials,effects):e.sourceKind==='item'?checkItemEntry(e,d,rng,trials,e,effects):effect==='reaction.survive'?(e.sourceKind==='creature'?checkCreatureSurvival:checkSurvivalEntry)(e,rng,trials):effect==='reaction.shield-block'&&e.sourceId.includes('/item:')?checkCreatureBlock(e,rng,trials):['reaction.raise-shield','reaction.shield-block'].includes(effect)||effect==='reaction.check-modifier'&&!e.sourceId.includes('/item:')?checkPlayerDefense(e,rng,trials):effect==='reaction.check-modifier'?checkDefenseEntry(e,rng,trials):checkReactionEntry(e,runtime,rng,trials);
}
export function fuzz(docs:readonly SourceDoc[],entries:readonly CompiledEntry[],seed=1,trials=96,corrections:EntryOverrides=overrideFile.entries as EntryOverrides,played?:ReadonlyMap<string,EntryPlay>):FuzzReport{
 const byId=new Map(entries.map(e=>[e.sourceId,e])),runtime=runtimeEntries(entries),failures:string[]=[...checkManualRefusal(entries)];
 const verified=new Set<string>(),partly=new Set<string>(),gaps:Record<string,number>={},catalogs:Record<string,ReturnType<typeof catalogRow>>={};
 const passive={entries:0,rules:0,cases:0},executable={entries:0,run:0,trials:0,accepted:0,disrupted:0};
 const effects=effectDocs(docs);
 const dispositions={verified:0,text:0,data:0,engine:0};
 const wornRows=new Map(runtime.filter(e=>e.worn).map(e=>[e.sourceId,e])),worn={cases:0,bonuses:0,verified:[] as string[]};
 const constant={cases:0,verified:[] as string[]};
 let checked=0;
 const random=(id:string)=>entryRandom(seed,id);
 const check=(d:SourceDoc)=>{
  const e=byId.get(d.id);
  if(!e)return;
  checked++;
  failures.push(...checkReferences(e,d));
  if(e.rules.some(r=>r.id.startsWith(e.sourceId+'/constant:'))){
   if(playsConstantly(e)){
    const r=checkConstantEntry(e,d);
    constant.cases+=r.cases;failures.push(...r.failures);
    if(r.gap)gaps[r.gap]=(gaps[r.gap]??0)+1;
    else if(!r.failures.length){constant.verified.push(e.sourceId);verified.add(e.sourceId);}
   }
  }else if(isWeaponEntry(e)){
   // One with an activation is played as a whole below.
   if(!isExecutable(e)){
    const r=checkWeaponEntry(e,d);
    failures.push(...r.failures);
    for(const gap of r.gaps)gaps[gap]=(gaps[gap]??0)+1;
    constant.cases+=r.trials;
    if(!r.failures.length&&!r.gaps.length){constant.verified.push(e.sourceId);verified.add(e.sourceId);}
   }
  }else if(e.rules.length&&!spellheartUsage(e.worn?.usage)){
   // Worn rules are compared after the reviewed corrections; the check below reads the raw ones.
   const source=hasOwnBonuses(d)?{...d,system:{...d.system,rules:wornSourceRules(d.system.rules??[],plain(d.system.description?.value??''),corrections[d.id]?.worn).rules}}:d;
   const r=checkPassiveRules(e,source,random(e.sourceId));
   passive.entries++;passive.rules+=r.rules;passive.cases+=r.cases;failures.push(...r.failures);
  }
  const row=wornRows.get(e.sourceId);
  const heart=spellheartUsage(e.worn?.usage);
  if(row&&heart&&!isExecutable(e)){
   const r=checkSpellheartEntry(row,d);
   failures.push(...r.failures);
   if(!r.failures.length)worn.verified.push(e.sourceId);
  }else if(row&&!heart&&playsWhileWorn(row)){
   const r=checkWornEntry(row,d,corrections[d.id]?.worn);
   worn.cases+=r.cases;worn.bonuses+=r.bonuses;failures.push(...r.failures);
   if(!r.failures.length)worn.verified.push(e.sourceId);
  }
  if(!isExecutable(e))return;
  const r=played?played.get(e.sourceId):playEntry(e,d,seed,trials,runtime,effects);
  if(!r)throw Error(e.sourceId+' was never played');
  executable.entries++;executable.run+=r.trials?1:0;executable.trials+=r.trials;executable.accepted+=r.accepted;executable.disrupted+=r.disrupted;
  failures.push(...r.failures);
  if(row&&(heart||!playsWhileWorn(row))&&!r.failures.length&&!r.gaps.length)worn.verified.push(e.sourceId);
  // An owner the game cannot place explains any other reason it did not run.
  const root=/^(.+)\/item:/.exec(e.sourceId)?.[1],unplaced=r.gaps.length&&root?placementGap(root):undefined,open=unplaced?[unplaced]:r.gaps;
  for(const gap of open)gaps[gap]=(gaps[gap]??0)+1;
  const kinds=new Set(open.map(gapKind));
  if(kinds.has('harness'))failures.push(e.sourceId+': not checked in full: '+open.filter(g=>gapKind(g)==='harness').join('; '));
  // Only the missing headless run may still be open.
  if(!r.failures.length&&!r.gaps.length&&e.unresolvedClauses.every(c=>c===awaitingVerification))verified.add(e.sourceId);
  else if(!r.failures.length&&!r.gaps.length&&e.unresolvedClauses.every(c=>c===awaitingVerification||isUnplayedClause(c)))partly.add(e.sourceId);
  if(!r.failures.length&&!kinds.has('harness'))dispositions[verified.has(e.sourceId)?'verified':kinds.has('data')?'data':kinds.has('engine')?'engine':'text']++;
 };
 for(const d of docs){
  const parts=sourceParts(d);
  parts.forEach(check);
  const name=catalogOf(d);
  if(!name)continue;
  const row=catalogs[name]??=catalogRow(),mine=parts.flatMap(p=>byId.get(p.id)??[]).filter(e=>e.status!=='dni');
  row.sources++;
  if(isExcluded(d)){row.dni++;continue;}
  // Coins, gems and art objects have a price and no mechanics to verify.
  if(d.type==='treasure'){row.nonMechanical++;continue;}
  row.eligible++;
  if(mine.some(e=>e.status==='partial'))row.started++;
  if(mine.length&&mine.every(e=>e.unresolvedClauses.every(c=>c===awaitingVerification)))row.textComplete++;
  if(mine.length&&mine.every(e=>verified.has(e.sourceId)))row.verified++;
 }
 if(checked!==entries.length)failures.push('Checked '+checked+' of '+entries.length+' entries');
 const accounted=Object.values(dispositions).reduce((n,x)=>n+x,0);
 if(!failures.length&&accounted!==executable.entries)failures.push('Accounted for '+accounted+' of '+executable.entries+' executable entries');
 const sorted=<T>(o:Record<string,T>)=>Object.fromEntries(Object.entries(o).sort(([a],[b])=>a<b?-1:1));
 return {seed,entries:entries.length,passive,executable,verified:[...verified].sort(),partly:[...partly].sort(),worn:{...worn,verified:worn.verified.sort()},constant:{...constant,verified:constant.verified.sort()},dispositions,gaps:sorted(gaps),catalogs:sorted(catalogs),failures};
}
/** The entries play reads, marked automated. Every one must have been verified
 * by this very report. A stat block's own ability that could not be is left out,
 * so play does not offer it; any other unverified entry stops the build, because
 * a live owner depends on it. */
export function certify(entries:readonly CompiledEntry[],report:Pick<FuzzReport,'verified'|'partly'|'worn'|'failures'>):CompiledEntry[]{
 if(report.failures.length)throw Error('Not certified: '+report.failures[0]);
 const verified=new Set([...report.verified,...report.partly,...report.worn.verified]),partly=new Set(report.partly);
 return runtimeEntries(entries).filter(e=>verified.has(e.sourceId)||!e.sourceId.includes('/item:')).map(e=>{
  if(!verified.has(e.sourceId))throw Error('Not certified: '+e.sourceId+' is live but unverified');
  // A worn item's bonuses play, but the rest of its text does not.
  if(e.worn)return e;
  if(partly.has(e.sourceId))return {...e,unresolvedClauses:e.unresolvedClauses.filter(isUnplayedClause)};
  return {...e,status:'automated' as const,unresolvedClauses:[]};
 });
}

if(import.meta.main){
 const args=process.argv.slice(2),mode=args[0]==='--certify'||args[0]==='--check'?args.shift():undefined,seed=args.length?Number(args[1]):1;
 if(args.length&&(args.length!==2||args[0]!=='--seed'||!Number.isSafeInteger(seed)||seed<0))throw Error('Usage: bun scripts/fuzz-compiled-content.ts [--certify | --check] [--seed <n>]');
 const root=fileURLToPath(new URL('../',import.meta.url)),source=path.join(root,'data/pf2e-source'),docs=[...archiveDocs(source)];
 const entries=compileDocs(docs,overrideFile.entries,archiveGlossary(source),overrideFile.glossary),report=await fuzzAcrossCores(docs,entries,seed);
 fs.writeSync(1,JSON.stringify({...report,failures:report.failures.slice(0,50),failureCount:report.failures.length},null,1)+'\n');
 if(report.failures.length)process.exitCode=1;
 else if(mode){
  const file=path.join(root,runtimeFile),text=serializeEntries(certify(entries,report));
  if(mode==='--certify')fs.writeFileSync(file,text);
  else if(fs.readFileSync(file,'utf8')!==text)throw Error(runtimeFile+' is stale; run bun scripts/compile-entries.ts --runtime, then bun scripts/fuzz-compiled-content.ts --certify');
 }
}
