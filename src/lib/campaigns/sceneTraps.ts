import type {CharacterSheet,Combatant,ConditionInstance,DegreeOfSuccess,ExplorationHotspot,ExplorationScene,SceneTrap} from '../../types/pf2e';
import type {SavedSessionProgress} from './sessionProgress';
import type {DieRoller} from '../rules/resolution/checks';
import {checkedDie} from '../rules/resolution/checks';
import {resolveRolledEffectSave} from '../rules/combat/statistics';
import {resolveHazardSaveEffect,type HazardArea,type SaveEffectRow} from '../rules/exploration/hazardSaveEffects';
import {rollReviewedFormula} from '../rules/integration/reviewedPrimitiveValues';
import {settleSaveOutcome} from '../rules/integration/saveOutcomeSettlement';
import {settledEncounterVitality} from '../rules/integration/sessionVitality';
import {advanceAffliction,exposeAffliction,type AfflictionDefinition} from '../rules/effects/afflictions';
import {creatureXp,degreeLabel} from '../pf2eRules';
import {hazardEffectClock} from './hazardEffectProjection';
import {trapVictim} from './sideOfficeHazard';

const degrees:readonly DegreeOfSuccess[]=['criticalFailure','failure','success','criticalSuccess'];
const failed=(d:DegreeOfSuccess|'immune')=>d==='failure'||d==='criticalFailure';
const ROUND_SECONDS=6;
/** No course runs longer than a minute without help arriving. */
const COURSE_ROUND_LIMIT=10;

export const isTrapAttempt=(scene:Pick<ExplorationScene,'trap'>,hs:Pick<ExplorationHotspot,'exclusiveGroup'>)=>!!scene.trap&&hs.exclusiveGroup===scene.trap.group;
/** What an attempt at a trap comes to. Only a critical failure sets it off; an
 * ordinary failure leaves it armed and the party free to try again. */
export function trapAttemptOutcome(scene:Pick<ExplorationScene,'trap'>,hs:Pick<ExplorationHotspot,'exclusiveGroup'|'springsTrap'>,degree:DegreeOfSuccess|undefined):'disabled'|'armed'|'sprung'|undefined{
 if(!isTrapAttempt(scene,hs))return;
 if(hs.springsTrap||degree==='criticalFailure')return 'sprung';
 return degree==='failure'?'armed':'disabled';
}
export function sceneTrapXp(trap:SceneTrap,partyLevel:number){
 const xp=creatureXp(trap.level,partyLevel);
 return trap.complex?xp:xp/5;
}
const saveSelectors={fortitude:{selector:'save',attribute:'con'},reflex:{selector:'reflex',attribute:'dex'},will:{selector:'save',attribute:'wis'}} as const;
const rowsFor=(trap:SceneTrap):Record<DegreeOfSuccess,SaveEffectRow>=>{
 const fall=trap.prone?{prone:true as const}:{};
 return trap.basicSave?{criticalFailure:{multiplier:2,...fall},failure:{multiplier:1,...fall},success:{multiplier:.5},criticalSuccess:{multiplier:0}}
  :{criticalFailure:{multiplier:1,...fall},failure:{multiplier:1,...fall},success:{multiplier:0},criticalSuccess:{multiplier:0}};
};
function lastingCondition(trap:SceneTrap,sceneId:string,nowSeconds:number|undefined):ConditionInstance|undefined{
 const l=trap.lasting;
 if(!l||nowSeconds===undefined)return;
 const base={sourceId:'trap:'+sceneId,applicationId:'trap:'+sceneId+':'+nowSeconds,expiresAtSeconds:nowSeconds+l.minutes*60,persistsAcrossEncounters:true as const};
 if(l.clumsy)return {name:'Clumsy',value:l.clumsy,note:l.name,...base};
 return {name:'Item Effect',note:l.name,...base,
  ...(l.saveStatusPenalty?{checkModifiers:[{kind:'check',...saveSelectors[l.saveStatusPenalty.save],type:'status',value:-l.saveStatusPenalty.value}]}:{}),
  ...(l.weakness?{grantsWeakness:l.weakness}:{})};
}
export interface SprungTrapVictim{pcId:string;name:string;degree:DegreeOfSuccess|'immune';hpLost:number;rounds:number;lasting?:string}
export interface SprungTrap{
 hp:Record<string,number>;conditions:Record<string,ConditionInstance[]>;victims:SprungTrapVictim[];
}
/** Play a sprung trap out on everyone it catches: the save, the damage with the
 * character's own defenses, and whatever repeats or lingers. */
export function springSceneTrap(scene:Pick<ExplorationScene,'id'|'trap'>,progress:SavedSessionProgress,party:readonly CharacterSheet[],openerId:string,roll:DieRoller,chooseReaction?:HazardArea['chooseReaction']):SprungTrap|undefined{
 const trap=scene.trap;
 if(!trap)return;
 const caught=party.filter(pc=>trap.catches==='party'||pc.id===openerId).flatMap(pc=>{
  const nowSeconds=hazardEffectClock(pc,progress.restClock),actor=trapVictim(progress,pc,nowSeconds);
  return actor?[{pc,nowSeconds,actor}]:[];
 });
 const magical=trap.traits.includes('magical'),sourceId='trap:'+scene.id;
 let actors:Combatant[]=caught.map(c=>c.actor);
 const seen=new Map<string,DegreeOfSuccess|'immune'>(),rounds=new Map<string,number>();
 const find=(id:string)=>actors.find(a=>a.id===id)!;
 const save=(target:Combatant,nowSeconds:number|undefined)=>resolveRolledEffectSave(target,trap.save,checkedDie(roll,20),trap.dc,trap.traits,[],trap.traits,{damaging:!!trap.course,magical,effectClock:{nowSeconds}}).degree;
 if(trap.damage?.length){
  const [first,...rest]=trap.damage;
  // One explosion rolls its damage once, however many it catches.
  const result=resolveHazardSaveEffect({sourceId,originTraits:trap.traits,save:trap.save,dc:trap.dc,formula:first.formula,damageType:first.type,
   ...(rest.length?{extraPackets:rest}:{}),traits:trap.traits,magical,rows:rowsFor(trap)},actors,
   {recipients:actors.map(a=>({actorId:a.id,coverBonus:0 as const})),allRecipientsAndResponsesAuthorized:true,nowSeconds:caught[0]?.nowSeconds,...(chooseReaction?{chooseReaction}:{})},sourceId,roll);
  if(!result)throw Error('Unplayable trap: '+trap.name);
  actors=result.state;
  for(const o of result.outcomes)seen.set(o.actorId,o.degree);
 }else for(const {pc,actor,nowSeconds} of caught){
  let degree=save(actor,nowSeconds);
  if(trap.openerMisfortune&&pc.id===openerId){
   const again=save(actor,nowSeconds);
   if(degrees.indexOf(again)<degrees.indexOf(degree))degree=again;
  }
  seen.set(actor.id,degree);
 }
 if(trap.course){
  const {stages,maximumRounds}=trap.course;
  const definition:AfflictionDefinition={id:sourceId,kind:trap.traits.includes('poison')?'poison':'other',
   ...(maximumRounds?{maximumSeconds:maximumRounds*ROUND_SECONDS}:{}),stages:stages.map(()=>({intervalSeconds:ROUND_SECONDS,effectIds:[]}))};
  for(const {actor,nowSeconds} of caught){
   const first=seen.get(actor.id)!;
   if(first==='immune')continue;
   let step=exposeAffliction(definition,sourceId+':'+actor.id,0,first),count=0;
   while(step.state&&count<COURSE_ROUND_LIMIT&&find(actor.id).currentHp>0){
    // The stage repeats its damage every round, whether or not it changed.
    const packets=stages[step.state.stage-1].map(p=>({type:p.type,amount:rollReviewedFormula(p.formula,roll)}));
    actors=settleSaveOutcome(actors,{packets,conditions:[],persistent:[]},{originKind:'environment',originId:sourceId,applicationId:sourceId+':'+actor.id+':'+count,
     targetId:actor.id,turnOwnerId:actor.id,nowSeconds,fallbackDamageType:packets[0].type,criticalDamage:false,magical,
     damageSource:{magical,ghostTouch:false,directEffectTraits:trap.traits}},roll).state;
    count++;
    if(count===maximumRounds||find(actor.id).currentHp<=0)break;
    step=advanceAffliction(definition,step.state,count*ROUND_SECONDS,save(find(actor.id),nowSeconds));
   }
   rounds.set(actor.id,count);
  }
 }
 const hp:SprungTrap['hp']={},conditions:SprungTrap['conditions']={},victims:SprungTrapVictim[]=[];
 for(const {pc,actor,nowSeconds} of caught){
  const after=find(actor.id),degree=seen.get(actor.id)!,vitality=settledEncounterVitality(after);
  hp[pc.id]=vitality.hp;
  // The trap is behind them once it is over, so whoever can stand has stood up.
  const kept=after.currentHp>0&&!after.defeated?structuredClone(after.conditions).filter(c=>c.name!=='Prone'||actor.conditions.some(p=>p.name==='Prone'))
   :[...actor.conditions.filter(c=>!vitality.conditions.some(k=>k.name===c.name)),...vitality.conditions];
  const lasting=failed(degree)?lastingCondition(trap,scene.id,nowSeconds):undefined;
  conditions[pc.id]=lasting?[...kept.filter(c=>c.sourceId!==lasting.sourceId),lasting]:kept;
  victims.push({pcId:pc.id,name:pc.name,degree,hpLost:Math.max(0,actor.currentHp-vitality.hp),rounds:rounds.get(actor.id)??0,...(lasting?{lasting:trap.lasting!.name}:{})});
 }
 return {hp,conditions,victims};
}
/** The price of failing an option that carries one, whatever else the failure still yields. */
export function springFailureTrap(sceneId:string,hs:Pick<ExplorationHotspot,'id'|'failureTrap'>,degree:DegreeOfSuccess|undefined,...rest:[SavedSessionProgress,readonly CharacterSheet[],string,DieRoller,HazardArea['chooseReaction']?]):SprungTrap|undefined{
 if(!hs.failureTrap||!degree||!failed(degree))return;
 return springSceneTrap({id:sceneId+':'+hs.id,trap:{...hs.failureTrap,group:hs.id}},...rest);
}
/** One sentence a character, in the order the party stands. */
export function describeSprungTrap(trap:Pick<SceneTrap,'name'|'save'|'dc'|'lasting'>,sprung:SprungTrap):string{
 const save=trap.save[0].toUpperCase()+trap.save.slice(1);
 return `${trap.name} (${save} DC ${trap.dc}). `+sprung.victims.map(v=>{
  if(v.degree==='immune')return `${v.name} is immune.`;
  const cost=[v.hpLost?`loses ${v.hpLost} HP${v.rounds>1?` over ${v.rounds} rounds`:''}`:'is unharmed',...(v.lasting?[`suffers ${v.lasting}`]:[]),...(sprung.hp[v.pcId]<=0?['goes down']:[])];
  return `${v.name}: ${degreeLabel(v.degree)}, ${cost.join(', ')}.`;
 }).join(' ');
}
