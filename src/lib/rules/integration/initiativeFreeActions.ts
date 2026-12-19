import type {Combatant,CombatEncounterData,GridTile,MapLightSource} from '../../../types/pf2e';
import {designateRangerPrey} from '../../playerRules';
import {FAVORED_PREY_OPTIONS} from '../../favoredPreyOptions';
import {getTargetVisibilityState} from '../combat/visibility';

/** Free actions whose trigger is "you are about to roll initiative". The
 * player chooses them in the start-of-combat prompt; the choices are recorded
 * in the encounter-start evidence as sorted "key:characterId" entries and
 * replayed with the seed. Add a new initiative trigger as a profile here. */
type SheetLike={id:string;name?:string;className?:string;level:number;explorationActivity?:string;feats?:readonly {category?:string;level:number;name:string;extra?:string}[]};
export interface InitiativeFreeActionProfile {
 key:string;
 label:string;
 /** One-line rules summary shown in the prompt. */
 summary:(pc:SheetLike)=>string;
 owns:(pc:SheetLike)=>boolean;
 /** Targeted actions designate one enemy the player picks (by authored enemy
  * index); the entry is then "key:characterId@index". */
 target?:(pc:SheetLike,enemyTraits:readonly string[])=>boolean;
}
const ownsFeat=(pc:SheetLike,name:string,level:number,classes?:readonly string[])=>pc.level>=level&&
 (!classes||classes.includes(pc.className?.trim().toLowerCase()??''))&&
 !!pc.feats?.some(f=>(f.category==='Class'||f.category==='Archetype')&&f.level<=pc.level&&f.name.trim().toLowerCase()===name);
/** Swaggering Initiative (PC2 swashbuckler L4, feats:2ZtPLoLsRNyDBB6V): +2
 * circumstance bonus to your initiative roll; if you are the first to act,
 * you gain panache. (Its free Interact to draw a weapon is not modeled:
 * weapons start in hand on this board.) */
export const SWAGGERING_INITIATIVE='swaggering-initiative';
/** Scout's Warning (PC1 ranger/rogue L4): when you roll Perception, Stealth or
 * Survival for initiative, each ally gains a +1 circumstance bonus to
 * initiative, +2 if you are using the Scout exploration activity. */
export const SCOUTS_WARNING='scouts-warning';
/** Favored Prey (PC1 ranger L4, feats:oGu9AtUAx0SpRXy8): when you roll
 * initiative and can see an enemy of your chosen category (the feat's choice,
 * recorded on the feat), Hunt Prey as a free action designating it. */
export const FAVORED_PREY='favored-prey';
const favoredPreyTraits=(pc:SheetLike)=>{const extra=pc.feats?.find(f=>f.category==='Class'&&f.name.trim().toLowerCase()==='favored prey')?.extra;return extra&&Object.hasOwn(FAVORED_PREY_OPTIONS,extra)?FAVORED_PREY_OPTIONS[extra]:undefined;};
export const INITIATIVE_FREE_ACTIONS:readonly InitiativeFreeActionProfile[]=[
 {key:FAVORED_PREY,label:'Favored Prey',owns:pc=>ownsFeat(pc,'favored prey',4,['ranger'])&&!!favoredPreyTraits(pc),
  target:(pc,traits)=>!!favoredPreyTraits(pc)?.some(t=>traits.some(x=>x.trim().toLowerCase()===t)),
  summary:pc=>'Hunt Prey as a free action against a visible '+(pc.feats?.find(f=>f.name.trim().toLowerCase()==='favored prey')?.extra??'').toLowerCase()+' enemy.'},
 {key:SWAGGERING_INITIATIVE,label:'Swaggering Initiative',owns:pc=>ownsFeat(pc,'swaggering initiative',4,['swashbuckler']),
  summary:()=>'+2 circumstance bonus to your initiative; panache if you act first.'},
 {key:SCOUTS_WARNING,label:"Scout's Warning",owns:pc=>ownsFeat(pc,"scout's warning",4)&&scoutsWarningStatistic(pc),
  summary:pc=>'Allies gain a +'+(pc.explorationActivity==='Scout'?2:1)+' circumstance bonus to initiative.'},
];
/** The warning needs a Perception, Stealth or Survival initiative roll. */
function scoutsWarningStatistic(pc:SheetLike){
 return pc.explorationActivity!=='Deception Initiative (GM)'&&pc.explorationActivity!=='Solo Dancer Initiative'&&pc.explorationActivity!=='Gladiator Performance Initiative';
}
export const initiativeActionEntry=(key:string,characterId:string,targetIndex?:number)=>key+':'+characterId+(targetIndex===undefined?'':'@'+targetIndex);
/** The authored enemy index a targeted initiative action designated, if chosen. */
export function chosenInitiativeTarget(entries:readonly string[]|undefined,key:string,pc:SheetLike):number|undefined{
 const prefix=key+':'+pc.id+'@',entry=entries?.find(e=>e.startsWith(prefix));
 const idx=entry?Number(entry.slice(prefix.length)):NaN;
 return Number.isSafeInteger(idx)&&idx>=0&&INITIATIVE_FREE_ACTIONS.find(p=>p.key===key)?.owns(pc)?idx:undefined;
}
/** After placement: Favored Prey designates the chosen enemy if it is of the
 * chosen category and the ranger can see it (not hidden or undetected). */
export function applyFavoredPrey(combatants:Combatant[],party:readonly SheetLike[],entries:readonly string[]|undefined,encounter:CombatEncounterData,tileMap:Map<string,GridTile>,lightSources:readonly MapLightSource[],logs:{actorName:string;summary:string;detail:string}[]):Combatant[]{
 const profile=INITIATIVE_FREE_ACTIONS.find(p=>p.key===FAVORED_PREY)!;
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
export function initiativeActionsFor(party:readonly SheetLike[]):{pc:SheetLike;profile:InitiativeFreeActionProfile}[]{
 return party.flatMap(pc=>INITIATIVE_FREE_ACTIONS.filter(p=>p.owns(pc)).map(profile=>({pc,profile})));
}
/** Canonical evidence form: sorted unique entries of owned actions, omitted when empty. */
export function initiativeActionsEvidence(entries:readonly string[]):{initiativeActions?:readonly string[]}{
 const sorted=[...new Set(entries)].sort();
 return sorted.length?{initiativeActions:sorted}:{};
}
export function chosenInitiativeAction(entries:readonly string[]|undefined,key:string,pc:SheetLike):boolean{
 return !!entries?.includes(initiativeActionEntry(key,pc.id))&&!!INITIATIVE_FREE_ACTIONS.find(p=>p.key===key)?.owns(pc);
}
/** Circumstance bonus to this character's own initiative roll from chosen
 * free actions (its own Swaggering Initiative, an ally's Scout's Warning). */
export function chosenInitiativeCircumstance(party:readonly SheetLike[],entries:readonly string[]|undefined,pc:SheetLike):number{
 const own=chosenInitiativeAction(entries,SWAGGERING_INITIATIVE,pc)?2:0;
 const warned=Math.max(0,...party.filter(ally=>ally.id!==pc.id&&chosenInitiativeAction(entries,SCOUTS_WARNING,ally)).map(ally=>ally.explorationActivity==='Scout'?2:1));
 return Math.max(own,warned);
}
/** After ordering: a swaggering swashbuckler who acts first gains panache. */
export function applySwaggeringPanache(combatants:Combatant[],party:readonly SheetLike[],entries:readonly string[]|undefined,logs:{actorName:string;summary:string;detail:string}[]):Combatant[]{
 const first=combatants.find(c=>!c.defeated&&!c.masterCombatantId);
 const pc=first&&first.side==='pc'?party.find(p=>'comb-pc-'+p.id===first.id):undefined;
 if(!first||!pc||!chosenInitiativeAction(entries,SWAGGERING_INITIATIVE,pc))return combatants;
 logs.push({actorName:first.name,summary:'Swaggering Initiative',detail:'First to act: gains panache.'});
 return combatants.map(c=>c.id!==first.id||c.conditions.some(k=>k.name==='Panache'&&!k.durationRounds)?c:{...c,conditions:[...c.conditions.filter(k=>k.name!=='Panache'),{name:'Panache'}]});
}
