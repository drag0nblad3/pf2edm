import type {CharacterSheet,DailyResources} from '../../types/pf2e';
import {canParticipate} from '../campaigns/challengeChecks';
import {createSessionRecoveryActions} from '../campaigns/sessionRecovery';
import {companionVitality,projectCompanionVitality} from '../campaigns/companionVitality';
import {partyRecoveryToolkit,repairPractitionerEligible} from '../campaigns/recoveryToolkits';
import {DAILY_PREPARATION_MINUTES,advanceMinutes,canTreatWoundsTargets,gameTimeTicks,newRestClock,takeDailyRest,type RestClock} from '../restTracking';
import {advanceElapsedConditions} from '../rules/integration/elapsedConditions';
import {resolveEquipmentReference} from '../equipmentCompendium';
import {canAttemptSkillAction} from '../rules/exploration/skillActionAccess';
import {effectiveExplorationSkillRank} from '../rules/integration/temporaryMutagenSkills';
import {repairMinutes} from '../rules/exploration/repairFeats';
import type {TavernState} from './referee';

export type RecoveryChoice={kind:'treat'|'repair';actor:string;target:string};
export const recoveryClock=(s:TavernState)=>s.restClock??newRestClock();
export const liveSeconds=(s:TavernState)=>gameTimeTicks(recoveryClock(s).totalMinutes)*6;

function settleTime<S extends TavernState>(state:S,clock:RestClock):S{
  const seconds=gameTimeTicks(clock.totalMinutes)*6;
  const party=state.party.map(pc=>pc.persistentConditions?.length
    ?{...pc,persistentConditions:advanceElapsedConditions(pc.persistentConditions,seconds)}:pc);
  // The scene log already owns the player-visible receipts.
  return {...state,party,restClock:{...clock,log:[]}};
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
    if(healing&&(target.currentHp<target.maxHp||target.persistentConditions?.some(c=>c.name==='Wounded'))&&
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
  return choices;
}

// Run the ordinary session handlers synchronously against a single private snapshot.
function cell<T>(value:T){
  return {read:()=>value,set:(update:T|((prev:T)=>T))=>{value=typeof update==='function'?(update as (prev:T)=>T)(value):update;}};
}
export function recoverLive<S extends TavernState>(state:S,choice?:RecoveryChoice):S{
  if(state.finished||state.pendingCheck||state.pendingFight||state.lastRoll||state.interpretationReply)return state;
  if(choice&&!recoveryOptions(state).some(({choice:c})=>c.kind===choice.kind&&c.actor===choice.actor&&c.target===choice.target))return state;
  const party=state.party,clock=cell(recoveryClock(state)),log=cell<string[]>([]);
  const byHero=<T>(get:(p:CharacterSheet)=>T)=>cell<Record<string,T>>(Object.fromEntries(party.map(p=>[p.id,get(p)])));
  const hp=byHero(p=>p.currentHp),focus=byHero(p=>p.focusPointsCurrent),conditions=byHero(p=>p.persistentConditions??[]);
  const daily=cell<Record<string,DailyResources>>(Object.fromEntries(party.flatMap(p=>p.daily?[[p.id,p.daily]]:[])));
  const shields=byHero(p=>p.shield?.currentHp??0),patches=byHero(p=>!!p.shield?.temporaryPatch);
  const companions=cell(companionVitality(party)),casters=byHero(p=>p.spellcasters);
  const actions=createSessionRecoveryActions({
    party,currentNode:{id:'live',type:'exploration',title:'Recovery',location:'',narration:'',hotspots:[],nextNodeId:'',restAvailability:'short_only'},
    restClock:clock.read(),setRestClock:clock.set,campaignNowSeconds:liveSeconds(state),
    partyHp:hp.read(),setPartyHp:hp.set,partyFocus:focus.read(),setPartyFocus:focus.set,
    partyConditions:conditions.read(),setPartyConditions:conditions.set,partyDaily:daily.read(),setPartyDaily:daily.set,
    partyShieldHp:shields.read(),setPartyShieldHp:shields.set,partyShieldPatches:patches.read(),setPartyShieldPatches:patches.set,
    partyCompanionHp:companions.read(),setPartyCompanionHp:companions.set,partyCasters:casters.read(),setPartyCasters:casters.set,
    setRecoveryLog:log.set,shortRestsAtNode:{},setShortRestsAtNode:()=>{},setBattleMedicineImmunity:()=>{},setConfirmDailyRest:()=>{},setDailyPrep:()=>{},
  });
  if(!choice)actions.handleShortRest();
  else{
    const actor=party.find(p=>p.id===choice.actor)!,target=party.find(p=>p.id===choice.target)!;
    if(choice.kind==='treat')actions.handleTreatWounds(actor,target);
    else actions.handleRepairShield(actor,target);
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
