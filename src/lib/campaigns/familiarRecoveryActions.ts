import type {SessionRecoveryContext} from './sessionRecovery';
import type {CharacterSheet} from '../../types/pf2e';
import {projectCompanionVitality} from './companionVitality';
import {rollFormula} from '../pf2eRules';
import {familiarMedicDice,restorativeFamiliarDice,familiarFocusAvailable} from '../dailyResources';
import {playSfx} from '../sfx';

type Context=Pick<SessionRecoveryContext,'partyCompanionHp'|'partyDaily'|'partyFocus'|'restClock'|'setPartyHp'|'setPartyDaily'|'setPartyFocus'|'setRecoveryLog'|'setRestClock'>&{eligible:CharacterSheet[]};
export function createFamiliarRecoveryActions({eligible,partyCompanionHp,partyDaily,partyFocus,restClock,setPartyHp,setPartyDaily,setPartyFocus,setRecoveryLog,setRestClock}:Context){
  // Between encounters the familiar can join its master before spending both actions.
  const restored=new Set<string>();
  const handleRestorativeFamiliar=(id:string,medic=false)=>{
    const use=medic?'familiarMedicUsed':'restorativeFamiliarUsed',key=id+':'+use;
    const pc=eligible.find(p=>p.id===id);
    if(!pc||restored.has(key))return;
    const dice=(medic?familiarMedicDice:restorativeFamiliarDice)(projectCompanionVitality(pc,partyCompanionHp?.[id]),partyDaily[id]);
    if(!dice)return;
    const amount=rollFormula(`${dice}d8`).total;
    restored.add(key);
    setPartyHp(prev=>({...prev,[id]:Math.min(pc.maxHp,(prev[id]??pc.currentHp)+amount)}));
    setPartyDaily(prev=>({...prev,[id]:{...(prev[id]??pc.daily),[use]:true}}));
    const line=`${pc.name} recovers ${Math.min(pc.maxHp-pc.currentHp,amount)} HP from ${medic?'Medic':'Restorative Familiar'} (${dice}d8).`;
    setRecoveryLog(prev=>[line,...prev.slice(0,12)]);
    playSfx('heal');
  };

  /** Familiar Focus: once per day the familiar restores 1 Focus Point. */
  const handleFamiliarFocus = (pc: CharacterSheet) => {
    if(!eligible.some(p=>p.id===pc.id)||!familiarFocusAvailable(projectCompanionVitality(pc,partyCompanionHp?.[pc.id]),partyDaily[pc.id],restClock.day)||(partyFocus[pc.id]??pc.focusPointsMax)>=pc.focusPointsMax)return;
    setPartyFocus((prev) => ({ ...prev, [pc.id]: Math.min(pc.focusPointsMax, (prev[pc.id] ?? pc.focusPointsMax) + 1) }));
    setPartyDaily((prev) => ({ ...prev, [pc.id]: { ...prev[pc.id], familiarFocusDay: restClock.day } }));
    const line = `${pc.name}'s familiar uses Familiar Focus: +1 Focus Point.`;
    setRestClock((c) => ({ ...c, log: [{ at: c.totalMinutes, day: c.day, kind: 'note' as const, text: line }, ...c.log].slice(0, 40) }));
    setRecoveryLog((prev) => [line, ...prev.slice(0, 12)]);
  };

  return {handleRestorativeFamiliar,handleFamiliarFocus};
}
