import type {Combatant} from '../../../types/pf2e';

/** Free actions whose trigger is "you are about to roll initiative". The
 * player chooses them in the start-of-combat prompt; the choices are recorded
 * in the encounter-start evidence as sorted "key:characterId" entries and
 * replayed with the seed. Add a new initiative trigger as a profile here. */
type SheetLike={id:string;name?:string;className?:string;level:number;explorationActivity?:string;feats?:readonly {category?:string;level:number;name:string}[]};
export interface InitiativeFreeActionProfile {
 key:string;
 label:string;
 /** One-line rules summary shown in the prompt. */
 summary:(pc:SheetLike)=>string;
 owns:(pc:SheetLike)=>boolean;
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
export const INITIATIVE_FREE_ACTIONS:readonly InitiativeFreeActionProfile[]=[
 {key:SWAGGERING_INITIATIVE,label:'Swaggering Initiative',owns:pc=>ownsFeat(pc,'swaggering initiative',4,['swashbuckler']),
  summary:()=>'+2 circumstance bonus to your initiative; panache if you act first.'},
 {key:SCOUTS_WARNING,label:"Scout's Warning",owns:pc=>ownsFeat(pc,"scout's warning",4)&&scoutsWarningStatistic(pc),
  summary:pc=>'Allies gain a +'+(pc.explorationActivity==='Scout'?2:1)+' circumstance bonus to initiative.'},
];
/** The warning needs a Perception, Stealth or Survival initiative roll. */
function scoutsWarningStatistic(pc:SheetLike){
 return pc.explorationActivity!=='Deception Initiative (GM)'&&pc.explorationActivity!=='Solo Dancer Initiative'&&pc.explorationActivity!=='Gladiator Performance Initiative';
}
export const initiativeActionEntry=(key:string,characterId:string)=>key+':'+characterId;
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
