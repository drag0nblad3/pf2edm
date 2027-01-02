import {treatedWithoutToolkit} from '../ancestryCombatPassives';
import {agedEffects,checkParty,effectSeconds} from './effects';
import type {CharacterSheet,DailyResources} from '../../types/pf2e';
import {canParticipate} from '../campaigns/challengeChecks';
import {createSessionRecoveryActions} from '../campaigns/sessionRecovery';
import {companionVitality,projectCompanionVitality} from '../campaigns/companionVitality';
import {partyRecoveryToolkit,repairPractitionerEligible} from '../campaigns/recoveryToolkits';
import {FATIGUE_THRESHOLD_MINUTES,isFatiguedFromAwakeTime,DAILY_PREPARATION_MINUTES,advanceMinutes,canTreatWoundsTargets,gameTimeTicks,newRestClock,takeDailyRest,type RestClock} from '../restTracking';
import {advanceElapsedConditions} from '../rules/integration/elapsedConditions';
import {resolveEquipmentReference} from '../equipmentCompendium';
import {canAttemptSkillAction} from '../rules/exploration/skillActionAccess';
import {effectiveExplorationSkillRank} from '../rules/integration/temporaryMutagenSkills';
import {assuranceResult} from '../rules/exploration/medicineFeats';
import {wardMedicCapacity} from '../restTracking';
import {repairAssurance,repairMinutes} from '../rules/exploration/repairFeats';
import {REST_SURROUNDINGS,restSurroundingsFor,sunlightHealing,sunlightImmune,sunlightPatients,type RestSurroundings} from '../campaigns/restHealing';
import type {TavernState} from './referee';

/** 'sun' and 'water' are a shared rest in those surroundings, which only the players can vouch for. */
export type RecoveryChoice={kind:'treat'|'repair'|'sunlight'|RestSurroundings;actor:string;target:string;additional?:string[];assured?:boolean};
export const recoveryClock=(s:TavernState)=>s.restClock??newRestClock();
export const liveSeconds=effectSeconds;

function settleTime<S extends TavernState>(state:S,clock:RestClock):S{
  const seconds=gameTimeTicks(clock.totalMinutes)*6;
  const before=recoveryClock(state);
  const portableEffects=agedEffects(state,seconds,clock.day>before.day);
  const party=state.party.map(pc=>{
    const conditions=advanceElapsedConditions(pc.persistentConditions??[],seconds);
    if(!isFatiguedFromAwakeTime(before,pc.id)&&isFatiguedFromAwakeTime(clock,pc.id)&&!conditions.some(c=>c.name==='Fatigued'))
      conditions.push({name:'Fatigued'});
    return conditions.length||pc.persistentConditions?{...pc,persistentConditions:conditions}:pc;
  });
  // The scene log already owns the player-visible receipts.
  return {...state,party,portableEffects:Object.keys(portableEffects).length?portableEffects:undefined,restClock:{...clock,log:[]}};
}
export function fatigueAhead(run:TavernState,minutes:number){
  const clock=run.restClock;
  return run.party.some(pc=>{
    const awake=clock?.awakeMinutesByPc?.[pc.id]??clock?.minutesSinceDailyPrep??0;
    return awake<FATIGUE_THRESHOLD_MINUTES&&awake+minutes>=FATIGUE_THRESHOLD_MINUTES;
  });
}
export function advanceLiveTime<S extends TavernState>(s:S,minutes:number):S{
  return settleTime(s,advanceMinutes(recoveryClock(s),minutes));
}
export function sleepLive<S extends TavernState>(s:S,fullDay=false):S{
  const before=recoveryClock(s);
  const wakingMinutes=fullDay?1440-(8*60+DAILY_PREPARATION_MINUTES):0;
  return settleTime(s,takeDailyRest(advanceMinutes(before,wakingMinutes),'Daily preparations'));
}

export function recoveryOptions(s:TavernState){
  const clock=recoveryClock(s),healing=partyRecoveryToolkit(s.party,'healing'),repair=partyRecoveryToolkit(s.party,'repair');
  const choices:{choice:RecoveryChoice;label:string}[]=[];
  for(const actor of s.party.filter(canParticipate))for(const target of s.party){
    const ids={actor:actor.id,target:target.id};
    if((healing||treatedWithoutToolkit(target))&&(target.currentHp<target.maxHp||target.persistentConditions?.some(c=>c.name==='Wounded'))&&
      !target.persistentConditions?.some(c=>c.name==='Dead')&&canTreatWoundsTargets(clock,actor,[target.id])){
      choices.push({choice:{kind:'treat',...ids},label:actor.name+' · Treat Wounds on '+target.name+' · 10 min'});
    }
    const shield=target.shield;
    if(shield&&shield.currentHp>0&&shield.currentHp<shield.maxHp&&repairPractitionerEligible(actor,repair)&&
      canAttemptSkillAction(actor,effectiveExplorationSkillRank(actor,'crafting'),0)&&
      (!shield.equipmentSourceId||resolveEquipmentReference(shield.equipmentSourceId,[shield.name],'shield'))){
      choices.push({choice:{kind:'repair',...ids},label:actor.name+' · Repair '+target.name+'’s shield · '+repairMinutes(actor,!!repair)+' min'});
    }
  }
  const awake=s.party.filter(canParticipate);
  for(const where of Object.keys(REST_SURROUNDINGS) as RestSurroundings[]){
    const healed=awake.filter(p=>p.currentHp<p.maxHp&&restSurroundingsFor(p).includes(where));
    if(healed.length)choices.push({choice:{kind:where,actor:healed[0].id,target:healed[0].id},label:'Rest '+REST_SURROUNDINGS[where]+' ('+healed.map(p=>p.name).join(', ')+') · 10 min'});
  }
  for(const actor of awake)for(const target of sunlightPatients(actor,s.party))if(target.currentHp<target.maxHp&&!sunlightImmune(target.daily,liveSeconds(s)))
    choices.push({choice:{kind:'sunlight',actor:actor.id,target:target.id},label:actor.name+' · Sunlight Healing'+(target===actor?'':' on '+target.name)+' ('+sunlightHealing(actor)!.formula+' HP), in direct sunlight · 10 min'});
  return choices;
}

export function recoveryDetails(s:TavernState,choice:RecoveryChoice,options=recoveryOptions(s)){
  const actor=s.party.find(p=>p.id===choice.actor);
  if(!actor||!options.some(({choice:c})=>c.kind===choice.kind&&c.actor===choice.actor&&c.target===choice.target))return;
  const medicine=choice.kind==='treat';
  const fixed=choice.kind!=='treat'&&choice.kind!=='repair'?undefined:medicine?assuranceResult(actor,'medicine',actor.level,effectiveExplorationSkillRank(actor,'medicine')??0):repairAssurance(actor);
  const capacity=medicine?wardMedicCapacity(actor):1;
  const others=capacity>1?s.party.filter(p=>p.id!==choice.target&&options.some(({choice:c})=>
    c.actor===actor.id&&c.kind==='treat'&&c.target===p.id)):[];
  return {fixed,capacity,others};
}

// Run the ordinary session handlers synchronously against a single private snapshot.
function cell<T>(value:T){
  return {read:()=>value,set:(update:T|((prev:T)=>T))=>{value=typeof update==='function'?(update as (prev:T)=>T)(value):update;}};
}
export function recoverLive<S extends TavernState>(state:S,choice?:RecoveryChoice):S{
  if(state.finished||state.pendingCheck||state.pendingFight||state.lastRoll||state.interpretationReply)return state;
  const extra=choice?.additional??[];
  if(choice){
    const info=recoveryDetails(state,choice);
    if(!info||choice.assured&&info.fixed===undefined||!Array.isArray(extra)||extra.length>=info.capacity||
      new Set(extra).size!==extra.length||extra.some(id=>!info.others.some(p=>p.id===id)))return state;
  }
  const party=state.party,clock=cell(recoveryClock(state)),log=cell<string[]>([]);
  const byHero=<T>(get:(p:CharacterSheet)=>T)=>cell<Record<string,T>>(Object.fromEntries(party.map(p=>[p.id,get(p)])));
  const hp=byHero(p=>p.currentHp),focus=byHero(p=>p.focusPointsCurrent),conditions=byHero(p=>p.persistentConditions??[]);
  const daily=cell<Record<string,DailyResources>>(Object.fromEntries(party.flatMap(p=>p.daily?[[p.id,p.daily]]:[])));
  const shields=byHero(p=>p.shield?.currentHp??0),patches=byHero(p=>!!p.shield?.temporaryPatch);
  const companions=cell(companionVitality(party)),casters=byHero(p=>p.spellcasters);
  const actions=createSessionRecoveryActions({
    restSurroundings:choice?.kind==='sun'||choice?.kind==='water'?[choice.kind]:[],
    party:checkParty(state),currentNode:{id:'live',type:'exploration',title:'Recovery',location:'',narration:'',hotspots:[],nextNodeId:'',restAvailability:'short_only'},
    restClock:clock.read(),setRestClock:clock.set,campaignNowSeconds:liveSeconds(state),
    partyHp:hp.read(),setPartyHp:hp.set,partyFocus:focus.read(),setPartyFocus:focus.set,
    partyConditions:conditions.read(),setPartyConditions:conditions.set,partyDaily:daily.read(),setPartyDaily:daily.set,
    partyShieldHp:shields.read(),setPartyShieldHp:shields.set,partyShieldPatches:patches.read(),setPartyShieldPatches:patches.set,
    partyCompanionHp:companions.read(),setPartyCompanionHp:companions.set,partyCasters:casters.read(),setPartyCasters:casters.set,
    setRecoveryLog:log.set,shortRestsAtNode:{},setShortRestsAtNode:()=>{},setBattleMedicineImmunity:()=>{},setConfirmDailyRest:()=>{},setDailyPrep:()=>{},
  });
  if(!choice||choice.kind==='sun'||choice.kind==='water')actions.handleShortRest();
  else{
    const actor=party.find(p=>p.id===choice.actor)!,target=party.find(p=>p.id===choice.target)!;
    if(choice.kind==='sunlight')actions.handleSunlightHealing(actor.id,target.id);
    else if(choice.kind==='treat')actions.handleTreatWounds(actor,target,extra.map(id=>party.find(p=>p.id===id)!),choice.assured?'assurance':'normal');
    else actions.handleRepairShield(actor,target,choice.assured);
  }
  const text=log.read()[0];
  if(!text)return state;
  const minutes=(gameTimeTicks(clock.read().totalMinutes)-gameTimeTicks(recoveryClock(state).totalMinutes))/10;
  const updated=party.map(p=>projectCompanionVitality({...p,currentHp:hp.read()[p.id],focusPointsCurrent:focus.read()[p.id],
    daily:daily.read()[p.id],persistentConditions:conditions.read()[p.id],
    shield:p.shield?{...p.shield,currentHp:shields.read()[p.id],temporaryPatch:patches.read()[p.id]||undefined}:p.shield,
  },companions.read()[p.id],gameTimeTicks(clock.read().totalMinutes)*6));
  return settleTime<S>({...state,party:updated,breakMinutes:(gameTimeTicks(state.breakMinutes??0)+gameTimeTicks(minutes))/10,
    log:[...state.log,{kind:'engine',tone:'plain',text}]},clock.read());
}
