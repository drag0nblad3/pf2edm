import {activeCompanion,companionChoices} from '../../activeCompanion';
import type {CompanionProfile} from '../../../types/pf2e';
import {INITIATIVE_DEEDS,initiativeDeedOptions} from './gunslingerInitiativeDeeds';
import type {WeaponAttack,Combatant,CombatEncounterData,GridTile,MapLightSource} from '../../../types/pf2e';
import {QUICK_TEMPERED,quickTemperedOptions,quickTemperedRage} from './rage';
import {designateRangerPrey} from '../../playerRules';
import {FAVORED_PREY_OPTIONS} from '../../favoredPreyOptions';
import {getTargetVisibilityState,checkCreatureLine} from '../combat/visibility';
import {ownedCommanderTacticNames,commanderTacticChoices} from '../../commanderTactics';
import {characterSourceRevision} from '../../characterSourceFacts';
import {isDniFeat} from '../../compendium/contentDni';
import {applyRecallResult,getRecallSkillOptions,resolveOrganizedPlayRecallKnowledge} from '../combat/recallKnowledge';
// From its own file: this list is read as the module loads, when recallKnowledge may not have.
import {RECALL_QUESTIONS} from '../combat/recallQuestions';
import type {RecallRandomPorts} from '../combat/recallKnowledge';
import {ownsLowLevelSource} from '../exploration/lowLevelSkillFeats';
import {effectiveCombatSkillRank} from './temporaryMutagenSkills';
import {ordinaryDemoralizeTarget} from './combatDemoralize';
import {planSocialCheck,socialDegree,settleSocialCheck,socialTotal} from './nativeSocialChecks';
import type {ImportedFeat,RecallQuestionKey} from '../../../types/pf2e';
import {ownsAncestryFeat} from '../../ancestryFeatEffects';
import {hasSpentAncestryDailyUse,ownsAncestryAbility,spendAncestryDailyUse} from '../../ancestryReactions';
import {OPENING_COVER_OPTIONS,settleOpeningStride} from './openingStride';

/** Free actions whose trigger is "you are about to roll initiative". The
 * player chooses them in the start-of-combat prompt; the choices are recorded
 * in the encounter-start evidence as sorted "key:characterId" entries and
 * replayed with the seed. Add a new initiative trigger as a profile here. */
type SheetLike={companions?:readonly CompanionProfile[];id:string;name?:string;className?:string;level:number;explorationActivity?:string;ancestry?:string;heritage?:string;skills?:{intimidation?:{profRank:number}};feats?:readonly {category?:string;level:number;name:string;extra?:string;slot?:string|null;id?:string;publishedFeatSourceId?:string;sourceLink?:ImportedFeat['sourceLink']}[];weapons?:readonly WeaponAttack[];subclass?:string;specials?:readonly string[];daily?:{ancestryUses?:readonly string[];classFeatureDailyUses?:readonly string[];folio?:readonly string[];preparedTactics?:readonly string[]}};
export interface InitiativeFreeActionProfile {
 key:string;
 label:string;
 /** One-line rules summary shown in the prompt. */
 summary:(pc:SheetLike)=>string;
 owns:(pc:SheetLike)=>boolean;
 /** Circumstance bonus to this character's own initiative roll. */
 bonus?:number;
 /** Targeted actions designate one enemy the player picks (by authored enemy
  * index); the entry is then "key:characterId@index". */
 target?:(pc:SheetLike,enemyTraits:readonly string[])=>boolean;
 /** Optional question attached to a targeted opening Recall Knowledge. */
 targetChoices?:readonly {id:string;label:string}[];
 openingRecall?:true;
 openingDemoralize?:true;
 replacePrepared?:true;
 /** Actions with a choice of their own (which weapon to draw): the entry is
  * then "key:characterId@optionId". */
 options?:(pc:SheetLike)=>readonly {id:string;label:string}[];
}
const ownsFeat=(pc:SheetLike,name:string,level:number,classes?:readonly string[])=>pc.level>=level&&
 (!classes||classes.includes(pc.className?.trim().toLowerCase()??''))&&
 !!pc.feats?.some(f=>(f.category==='Class'||f.category==='Archetype')&&f.level<=pc.level&&f.name.trim().toLowerCase()===name);
/** Swaggering Initiative (PC2 swashbuckler L4, feats:2ZtPLoLsRNyDBB6V): +2
 * circumstance bonus to your initiative roll; if you are the first to act,
 * you gain panache. (Its free Interact to draw a weapon is not modeled:
 * weapons start in hand on this board.) */
export const SWIFT_GUARDIAN='swift-guardian',TIMESTREAM='timestream';
export const CHRONOSKIMMER_ID='feats:ygdbkfPPgSoWxaBa';
export const SWAGGERING_INITIATIVE='swaggering-initiative';
/** Scout's Warning (PC1 ranger/rogue L4): when you roll Perception, Stealth or
 * Survival for initiative, each ally gains a +1 circumstance bonus to
 * initiative, +2 if you are using the Scout exploration activity. */
export const SCOUTS_WARNING='scouts-warning';
/** Duelist's Edge (Aldori Duelist archetype L4, feats:Bk07joho2dUG3lVw): +2
 * circumstance bonus to initiative. Its free draw is not modeled, as above. */
export const DUELISTS_EDGE='duelists-edge';
/** All This Has Happened Before (samsaran L5, feats:A2X3EBf8s5XSCYG0): once per
 * day, a reaction for a +4 circumstance bonus to initiative; quickened for 1
 * round, with the extra action only for Recall Knowledge or a Step. */
export const HAPPENED_BEFORE='happened-before';
const HAPPENED_BEFORE_SOURCE='feats:A2X3EBf8s5XSCYG0';
/** Favored Prey (PC1 ranger L4, feats:oGu9AtUAx0SpRXy8): when you roll
 * initiative and can see an enemy of your chosen category (the feat's choice,
 * recorded on the feat), Hunt Prey as a free action designating it. */
const ownsClassSource=(pc:SheetLike,name:string,id:string,level:number,cls:string)=>pc.level>=level&&pc.className?.toLowerCase()===cls&&!isDniFeat(name,id)&&
 !!pc.feats?.some(f=>f.category==='Class'&&f.level>=level&&f.level<=pc.level&&f.name.toLowerCase()===name.toLowerCase()&&
 (!f.publishedFeatSourceId||f.publishedFeatSourceId===id)&&(!f.id?.startsWith('feats:')||f.id===id)&&
 (!f.sourceLink||f.sourceLink.documentId===id&&f.sourceLink.revision===characterSourceRevision));
export const BATTLE_CRY='battle-cry';
const BATTLE_CRY_SOURCE='feats:ePObIpaJDgDb9CQj';
export const RAPID_ASSESSMENT='rapid-assessment',ADAPTIVE_STRATAGEM='adaptive-stratagem';
/** These options never increase prepared capacity or add a tactic to the folio. */
function preparedSwapOptions(pc:SheetLike){
 if(pc.className!=='Commander')return [];
 const owned=new Set(ownedCommanderTacticNames({source:'builder',className:'Commander',level:pc.level,feats:[...(pc.feats??[])] as ImportedFeat[]}));
 const eligible=new Set<string>(commanderTacticChoices(pc.level).map(t=>t.name));
 const prepared=[...new Set(pc.daily?.preparedTactics??[])],folio=[...new Set(pc.daily?.folio??[])].filter(n=>owned.has(n));
 return prepared.filter(n=>eligible.has(n)&&folio.includes(n)).flatMap(from=>folio.filter(n=>!prepared.includes(n)).map(to=>({id:JSON.stringify([from,to]),label:from+' → '+to})));
}
/** The sheet as the ancestry owners read it. */
const ancestryOwner=(pc:SheetLike)=>({...pc,side:'pc',id:'comb-pc-'+pc.id,sourceCharacterId:pc.id,playerAncestry:pc.ancestry,playerHeritage:pc.heritage}) as unknown as Combatant;
/** Scurry! (feats:UHJ93iBd1Q5iKbKa) and Scurry! (Gremlin) (feats:mzSKb12YVNN8U0NC): Stride into cover. */
export const SCURRY='scurry';
const SCURRIERS=[['awakened-animal','Scurry!'],['gremlin','Scurry! (Gremlin)']] as const;
/** Sense for Trouble (feats:T8cBEhuHWkh3MqgO): Cat's Luck rerolls initiative and keeps the higher die. The rule lets
 * the player look at the roll first, so the choice made beforehand is how low it must be. */
export const SENSE_FOR_TROUBLE='sense-for-trouble';
const TROUBLE_LIMITS=[{id:'5',label:'Reroll a 5 or lower'},{id:'10',label:'Reroll a 10 or lower'},{id:'15',label:'Reroll a 15 or lower'},{id:'19',label:'Reroll anything but a 20'}] as const;
const sensesTrouble=(pc:SheetLike)=>{const cat=ancestryOwner(pc);return ownsAncestryFeat(cat,'catfolk','Sense for Trouble')&&ownsAncestryAbility(cat,"Cat's Luck")&&!hasSpentAncestryDailyUse(cat.daily,"Cat's Luck");};
/** The highest die this character rerolls, if it chose to. */
export function initiativeRerollLimit(entries:readonly string[]|undefined,pc:SheetLike):number|undefined{
 const option=chosenInitiativeOption(entries,pc,SENSE_FOR_TROUBLE)?.option;
 return TROUBLE_LIMITS.some(l=>l.id===option)?Number(option):undefined;
}
export const spendInitiativeReroll=(daily:Combatant['daily'])=>spendAncestryDailyUse(daily,"Cat's Luck");
export const FAVORED_PREY='favored-prey';
const favoredPreyTraits=(pc:SheetLike)=>{const extra=pc.feats?.find(f=>f.category==='Class'&&f.name.trim().toLowerCase()==='favored prey')?.extra;return extra&&Object.hasOwn(FAVORED_PREY_OPTIONS,extra)?FAVORED_PREY_OPTIONS[extra]:undefined;};
/** Exploration activities whose initiative roll is Stealth. */
const STEALTH_ACTIVITIES:ReadonlySet<string>=new Set(['Avoid Notice','Follow the Expert']);
const deedOwner=(pc:SheetLike)=>({...pc,side:'pc' as const}) as unknown as Parameters<typeof initiativeDeedOptions>[0];
let table:readonly InitiativeFreeActionProfile[]|undefined;
/** Built at first use, because the profiles come from modules that import each other. */
export const initiativeFreeActions=():readonly InitiativeFreeActionProfile[]=>table??=[
 {key:BATTLE_CRY,label:'Battle Cry',
  owns:pc=>(pc.skills?.intimidation?.profRank??0)>=6&&ownsLowLevelSource({...pc,feats:pc.feats as readonly ImportedFeat[]},BATTLE_CRY_SOURCE,7,'Skill'),
  target:()=>true,openingDemoralize:true,summary:()=> 'Demoralize one observed foe within 30 feet as a free action when you roll initiative.'},
 {key:RAPID_ASSESSMENT,label:'Rapid Assessment',owns:pc=>ownsClassSource(pc,'Rapid Assessment','feats:4BbywSvO2ByHxdbZ',2,'commander'),
  target:()=>true,targetChoices:RECALL_QUESTIONS.map(q=>({id:q.key,label:q.label})),openingRecall:true,
  summary:()=> 'Recall Knowledge about one observed enemy for free; choose the question. Uses your best eligible skill.'},
 {key:ADAPTIVE_STRATAGEM,label:'Adaptive Stratagem',owns:pc=>ownsClassSource(pc,'Adaptive Stratagem','feats:44pzixSVmRQiUoba',2,'commander')&&preparedSwapOptions(pc).length>0,
  options:preparedSwapOptions,replacePrepared:true,summary:()=> 'Replace one prepared tactic with another tactic from your folio.'},
 {key:FAVORED_PREY,label:'Favored Prey',owns:pc=>ownsFeat(pc,'favored prey',4,['ranger'])&&!!favoredPreyTraits(pc),
  target:(pc,traits)=>!!favoredPreyTraits(pc)?.some(t=>traits.some(x=>x.trim().toLowerCase()===t)),
  summary:pc=>'Hunt Prey as a free action against a visible '+(pc.feats?.find(f=>f.name.trim().toLowerCase()==='favored prey')?.extra??'').toLowerCase()+' enemy.'},
 {key:SWAGGERING_INITIATIVE,label:'Swaggering Initiative',owns:pc=>ownsFeat(pc,'swaggering initiative',4,['swashbuckler']),bonus:2,
  summary:()=>'+2 circumstance bonus to your initiative; panache if you act first.'},
 {key:DUELISTS_EDGE,label:"Duelist's Edge",owns:pc=>ownsFeat(pc,"duelist's edge",4),bonus:2,
  summary:()=>'+2 circumstance bonus to your initiative.'},
 {key:HAPPENED_BEFORE,label:'All This Has Happened Before',bonus:4,
  owns:pc=>pc.level>=5&&!!pc.feats?.some(f=>f.category==='Ancestry'&&!!f.slot&&f.level<=pc.level&&f.name.trim().toLowerCase()==='all this has happened before')&&
   !pc.daily?.classFeatureDailyUses?.includes(HAPPENED_BEFORE_SOURCE),
  summary:()=>'Once per day, as a reaction: +4 circumstance bonus to your initiative, and quickened for 1 round (Recall Knowledge or Step only).'},
 {key:SCOUTS_WARNING,label:"Scout's Warning",owns:pc=>ownsFeat(pc,"scout's warning",4)&&scoutsWarningStatistic(pc),
  summary:pc=>'Allies gain a +'+(pc.explorationActivity==='Scout'?2:1)+' circumstance bonus to initiative.'},
 ...INITIATIVE_DEEDS.map((deed):InitiativeFreeActionProfile=>({key:deed.key,label:deed.label,summary:()=>deed.summary,
  options:pc=>initiativeDeedOptions(deedOwner(pc),deed),
  owns:pc=>(!deed.stealth||STEALTH_ACTIVITIES.has(pc.explorationActivity??''))&&initiativeDeedOptions(deedOwner(pc),deed).length>0})),
 {key:SCURRY,label:'Scurry!',summary:()=>'Stride into cover before anyone acts.',options:()=>OPENING_COVER_OPTIONS,
  owns:pc=>SCURRIERS.some(([trait,name])=>ownsAncestryFeat(ancestryOwner(pc),trait,name))},
 {key:SENSE_FOR_TROUBLE,label:'Sense for Trouble',summary:()=>"Cat's Luck: reroll a low initiative and keep the higher die. Uses today's Cat's Luck only if you reroll.",
  options:()=>TROUBLE_LIMITS,owns:sensesTrouble},
 {key:SWIFT_GUARDIAN,label:'Swift Guardian',summary:()=>'Send your companion away and call another one in its place.',
  options:pc=>swiftGuardianOptions(pc),owns:pc=>swiftGuardianOptions(pc).length>0},
 {key:TIMESTREAM,label:'Shift your timestream',summary:()=>'Instead of rolling initiative, count as 10 on the die, or risk a DC 11 flat check: 19 on a success, 1 on a failure.',
  options:()=>[{id:'stabilize',label:'Stabilize: 10 on the die'},{id:'destabilize',label:'Destabilize: 19 or 1'}],
  owns:pc=>ownsArchetypeSource(pc,CHRONOSKIMMER_ID,2)},
 {key:QUICK_TEMPERED,label:'Quick-Tempered',summary:()=>'Rage as a free action. Not while Encumbered or in heavy armor.',
  options:pc=>quickTemperedOptions(pc),owns:pc=>quickTemperedOptions(pc).length>0},
];
const ownsArchetypeSource=(pc:SheetLike,id:string,level:number)=>!!pc.feats?.some(f=>f.category==='Archetype'&&f.publishedFeatSourceId===id&&f.level>=level&&f.level<=pc.level);
/** A chronoskimmer acts before an enemy with the same result. */
export const winsInitiativeTies=(pc:SheetLike)=>ownsArchetypeSource(pc,CHRONOSKIMMER_ID,2);
/** The companions waiting nearby. */
function swiftGuardianOptions(pc:SheetLike){
 if(!ownsArchetypeSource(pc,'feats:tOtrtDR7ftHhPFm4',6))return [];
 const owner={...pc,companions:pc.companions?[...pc.companions]:undefined},active=activeCompanion(owner);
 return companionChoices(owner).filter(c=>c!==active).map(c=>({id:c.id,label:c.name+' ('+c.subtype+')'}));
}
/** The warning needs a Perception, Stealth or Survival initiative roll. */
function scoutsWarningStatistic(pc:SheetLike){
 return pc.explorationActivity!=='Deception Initiative (GM)'&&pc.explorationActivity!=='Solo Dancer Initiative'&&pc.explorationActivity!=='Gladiator Performance Initiative';
}
export const initiativeActionEntry=(key:string,characterId:string,targetIndex?:number|string)=>key+':'+characterId+(targetIndex===undefined?'':'@'+targetIndex);
/** The authored enemy index a targeted initiative action designated, if chosen. */
export function chosenInitiativeTarget(entries:readonly string[]|undefined,key:string,pc:SheetLike):number|undefined{
 const prefix=key+':'+pc.id+'@',entry=entries?.find(e=>e.startsWith(prefix));
 const idx=entry?Number(entry.slice(prefix.length)):NaN;
 return Number.isSafeInteger(idx)&&idx>=0&&initiativeFreeActions().find(p=>p.key===key)?.owns(pc)?idx:undefined;
}
/** After placement: Favored Prey designates the chosen enemy if it is of the
 * chosen category and the ranger can see it (not hidden or undetected). */
export function applyFavoredPrey(combatants:Combatant[],party:readonly SheetLike[],entries:readonly string[]|undefined,encounter:CombatEncounterData,tileMap:Map<string,GridTile>,lightSources:readonly MapLightSource[],logs:{actorName:string;summary:string;detail:string}[]):Combatant[]{
 const profile=initiativeFreeActions().find(p=>p.key===FAVORED_PREY)!;
 let next=combatants;
 for(const pc of party){
  const idx=chosenInitiativeTarget(entries,FAVORED_PREY,pc);
  if(idx===undefined)continue;
  const ranger=next.find(c=>c.id==='comb-pc-'+pc.id),prey=next.find(c=>c.side==='enemy'&&c.id.startsWith('comb-en-')&&c.id.endsWith('-'+idx)&&!c.defeated);
  if(!ranger||ranger.defeated||!prey||!profile.target!(pc,prey.traits??[]))continue;
  const seen=getTargetVisibilityState(ranger,prey,encounter,tileMap,[...lightSources],[]).state;
  if(seen==='hidden'){logs.push({actorName:ranger.name,summary:'Favored Prey',detail:prey.name+' is not visible: no free Hunt Prey.'});continue;}
  next=designateRangerPrey(next,ranger.id,prey.id);
  logs.push({actorName:ranger.name,summary:'Favored Prey',detail:'Hunt Prey (free): '+prey.name+'.'});
 }
 return next;
}
/** Resolve the chosen opening actions immediately, before anybody acts. The
 * normal knowledge engine keeps secrets, escalation and false information. */
export function settleOpeningInitiativeActions(state:Combatant[],party:readonly SheetLike[],entries:readonly string[]|undefined,encounter:CombatEncounterData,tileMap:Map<string,GridTile>,lightSources:readonly MapLightSource[],roll:()=>number,next:()=>number,logs:{actorName:string;summary:string;detail:string}[],skippedRolls:readonly string[]=[]):Combatant[]{
 let working=state;
 for(const pc of party)for(const profile of initiativeFreeActions()){
  if(!profile.openingRecall&&!profile.replacePrepared&&!profile.openingDemoralize||!profile.owns(pc))continue;
  const prefix=profile.key+':'+pc.id+'@',selected=entries?.filter(e=>e.startsWith(prefix));
  if(selected?.length!==1)continue;
  const option=selected[0].slice(prefix.length),actor=working.find(c=>c.id==='comb-pc-'+pc.id&&!c.defeated);
  if(!actor)continue;
  if(profile.replacePrepared){
   // Revalidate against the live daily projection instead of trusting the prompt's input.
   if(!actor.daily||!profile.options?.({...pc,daily:actor.daily}).some(o=>o.id===option))continue;
   const [from,to]=JSON.parse(option) as [string,string];
   working=working.map(c=>c.id===actor.id?{...c,daily:{...c.daily,preparedTactics:c.daily!.preparedTactics!.map(n=>n===from?to:n)}}:c);
   logs.push({actorName:actor.name,summary:profile.label,detail:from+' replaced with '+to+'.'});
  }else if(profile.openingDemoralize){
   if(skippedRolls.includes(pc.id)||(effectiveCombatSkillRank(actor,'intimidation')??0)<6||!/^\d+$/.test(option))continue;
   const target=working.find(c=>c.id.startsWith('comb-en-')&&c.id.endsWith('-'+Number(option))&&c.side==='enemy'&&!c.defeated);
   if(!target||!ordinaryDemoralizeTarget(actor,target,tileMap)||getTargetVisibilityState(actor,target,encounter,tileMap,[...lightSources],encounter.darknessZones??[]).state==='hidden')continue;
   const g={encounter,tileMap,lightSources:[...lightSources],darknessZones:encounter.darknessZones??[],round:1,turnOwnerId:actor.id};
   const plan=planSocialCheck(working,actor,target,'demoralize',{},g);
   if(!plan)continue;
   const natural=roll(),degree=socialDegree(plan,natural);
   working=settleSocialCheck(working,plan,degree,'initiative:'+profile.key+':'+actor.id+':'+target.id,undefined,undefined);
   logs.push({actorName:actor.name,summary:profile.label,detail:target.name+': Demoralize '+socialTotal(plan,natural)+' vs DC '+plan.dc+' ('+degree+').'});
  }else if(profile.openingRecall){
   const match=/^(\d+)\/([a-z_]+)$/.exec(option);
   if(!match||!profile.targetChoices?.some(c=>c.id===match[2]))continue;
   const idx=Number(match[1]),question=match[2] as RecallQuestionKey;
   const target=working.find(c=>c.id.startsWith('comb-en-')&&c.id.endsWith('-'+idx)&&c.side==='enemy'&&!c.defeated);
   if(!target||checkCreatureLine(actor,target,tileMap).blocked||getTargetVisibilityState(actor,target,encounter,tileMap,[...lightSources],encounter.darknessZones??[]).state==='hidden')continue;
   const skill=getRecallSkillOptions(actor,target,0,working,tileMap).find(s=>!s.allowedQuestions||s.allowedQuestions.includes(question));
   if(!skill)continue;
   const random:RecallRandomPorts={roll,next,factId:n=>`initiative:${profile.key}:${actor.id}:${target.id}:${n}`};
   const result=resolveOrganizedPlayRecallKnowledge(actor,target,question,null,skill,false,random);
   working=applyRecallResult(working,actor.id,target,result);
   logs.push({actorName:actor.name,summary:profile.label,detail:result.logText});
  }
 }
 return working;
}
const BY_NAME:ReadonlySet<string>=new Set([SWIFT_GUARDIAN,TIMESTREAM,SCURRY,SENSE_FOR_TROUBLE]);
/** The option (a weapon to draw) this character's owned action was given, if any. */
export function chosenInitiativeOption(entries:readonly string[]|undefined,pc:SheetLike,only?:string):{key:string;option:string}|undefined{
 for(const {key,options,owns} of initiativeFreeActions()){
  // These are asked for by name; they sit beside an opening deed.
  if(!options||(only?key!==only:BY_NAME.has(key)))continue;
  const prefix=key+':'+pc.id+'@',entry=entries?.find(e=>e.startsWith(prefix));
  if(entry&&owns(pc))return {key,option:entry.slice(prefix.length)};
 }
}
export function initiativeActionsFor(party:readonly SheetLike[]):{pc:SheetLike;profile:InitiativeFreeActionProfile}[]{
 return party.flatMap(pc=>initiativeFreeActions().filter(p=>p.owns(pc)).map(profile=>({pc,profile})));
}
/** Canonical evidence form: sorted unique entries of owned actions, omitted when empty. */
export function initiativeActionsEvidence(entries:readonly string[]):{initiativeActions?:readonly string[]}{
 const sorted=[...new Set(entries)].sort();
 return sorted.length?{initiativeActions:sorted}:{};
}
export function chosenInitiativeAction(entries:readonly string[]|undefined,key:string,pc:SheetLike):boolean{
 return !!entries?.includes(initiativeActionEntry(key,pc.id))&&!!initiativeFreeActions().find(p=>p.key===key)?.owns(pc);
}
/** Circumstance bonus to this character's own initiative roll from chosen
 * free actions (its own Swaggering Initiative, an ally's Scout's Warning). */
export function chosenInitiativeCircumstance(party:readonly SheetLike[],entries:readonly string[]|undefined,pc:SheetLike):number{
 const own=Math.max(0,...initiativeFreeActions().filter(p=>p.bonus&&chosenInitiativeAction(entries,p.key,pc)).map(p=>p.bonus!));
 const warned=Math.max(0,...party.filter(ally=>ally.id!==pc.id&&chosenInitiativeAction(entries,SCOUTS_WARNING,ally)).map(ally=>ally.explorationActivity==='Scout'?2:1));
 return Math.max(own,warned);
}
/** After ordering: what All This Has Happened Before costs and leaves behind.
 * The first to act has already recovered actions, so its extra one is added here. */
export function applyHappenedBefore(combatants:Combatant[],party:readonly SheetLike[],entries:readonly string[]|undefined,logs:{actorName:string;summary:string;detail:string}[]):Combatant[]{
 return combatants.map(c=>{
  const pc=c.side==='pc'&&!c.masterCombatantId&&!c.defeated?party.find(p=>'comb-pc-'+p.id===c.id):undefined;
  if(!pc||!chosenInitiativeAction(entries,HAPPENED_BEFORE,pc))return c;
  logs.push({actorName:c.name,summary:'All This Has Happened Before',detail:'Quickened for 1 round (Recall Knowledge or Step only).'});
  return {...c,...(c.firstTurnStarted?{quickenedAction:true}:{reactionAvailable:false}),daily:{...c.daily,classFeatureDailyUses:[...c.daily?.classFeatureDailyUses??[],HAPPENED_BEFORE_SOURCE]},
   conditions:[...c.conditions,{name:'Quickened' as const,value:1,extraActions:['recall-knowledge','step'],sourceId:c.id,durationRounds:1,expiresOnId:c.id,expiresAt:'end' as const}]};
 });
}
/** After ordering: a barbarian who chose Quick-Tempered enters the chosen rage. */
export function applyQuickTempered(combatants:Combatant[],party:readonly SheetLike[],entries:readonly string[]|undefined,logs:{actorName:string;summary:string;detail:string}[]):Combatant[]{
 return party.reduce((state,pc)=>{
  const choice=chosenInitiativeOption(entries,pc),actor=state.find(c=>c.id==='comb-pc-'+pc.id);
  if(choice?.key!==QUICK_TEMPERED||!actor)return state;
  const raged=quickTemperedRage(state,actor.id,choice.option);
  logs.push({actorName:actor.name,summary:'Quick-Tempered',detail:raged?.detail??'Not used: '+actor.name+' cannot Rage as a free action now.'});
  return raged?.state??state;
 },combatants);
}
/** Once everyone is in place: whoever chose to scurry moves into cover. */
export function applyOpeningStrides(combatants:Combatant[],party:readonly SheetLike[],entries:readonly string[]|undefined,encounter:CombatEncounterData,tileMap:Map<string,GridTile>,lightSources:readonly MapLightSource[],logs:{actorName:string;summary:string;detail:string}[]):Combatant[]{
 return party.reduce((state,pc)=>{
  const choice=chosenInitiativeOption(entries,pc,SCURRY),actor=state.find(c=>c.id==='comb-pc-'+pc.id);
  if(!choice||!actor)return state;
  const moved=settleOpeningStride(state,actor.id,choice.option,{encounter,tileMap,lightSources:[...lightSources],darknessZones:encounter.darknessZones??[],round:1,turnOwnerId:actor.id});
  logs.push({actorName:actor.name,summary:'Scurry!',detail:'issue' in moved?'Not used: '+moved.issue:moved.detail});
  return 'issue' in moved?state:moved.state;
 },combatants);
}
/** After ordering: a swaggering swashbuckler who acts first gains panache. */
export function applySwaggeringPanache(combatants:Combatant[],party:readonly SheetLike[],entries:readonly string[]|undefined,logs:{actorName:string;summary:string;detail:string}[]):Combatant[]{
 const first=combatants.find(c=>!c.defeated&&!c.masterCombatantId);
 const pc=first&&first.side==='pc'?party.find(p=>'comb-pc-'+p.id===first.id):undefined;
 if(!first||!pc||!chosenInitiativeAction(entries,SWAGGERING_INITIATIVE,pc))return combatants;
 logs.push({actorName:first.name,summary:'Swaggering Initiative',detail:'First to act: gains panache.'});
 return combatants.map(c=>c.id!==first.id||c.conditions.some(k=>k.name==='Panache'&&!k.durationRounds)?c:{...c,conditions:[...c.conditions.filter(k=>k.name!=='Panache'),{name:'Panache'}]});
}
