import type {SessionRecoveryContext} from './sessionRecovery';
import type {CharacterSheet} from '../../types/pf2e';
import {projectCompanionVitality} from './companionVitality';
import {rollFormula} from '../pf2eRules';
import {fruitDice,pickRipeFruit,sheetHasRipeFruit} from '../ancestryDailyFruit';
import {familiarMedicDice,restorativeFamiliarDice,familiarFocusAvailable,sheetVoidHealing} from '../dailyResources';
import {playSfx} from '../sfx';

export const canEatFruit=(pc:CharacterSheet,hp:number)=>hp>0&&hp<pc.maxHp&&!sheetVoidHealing(pc)&&!pc.ancestryTraits?.some(t=>['construct','undead'].includes(t.toLowerCase()));
export const ripeFruitOwner=(party:readonly CharacterSheet[],daily:SessionRecoveryContext['partyDaily'])=>party.find(p=>sheetHasRipeFruit(p,daily[p.id]));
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

  /** Someone who can live on fruit eats what ripened on a party member today. */
  const eaten=new Set<string>();
  const handleLeshyFruit=(eaterId:string)=>{
    const eater=eligible.find(p=>p.id===eaterId),leshy=ripeFruitOwner(eligible.filter(p=>!eaten.has(p.id)),partyDaily);
    if(!eater||!leshy||!canEatFruit(eater,eater.currentHp))return;
    const amount=rollFormula(`${fruitDice(leshy.level)}d8`).total;
    eaten.add(leshy.id);
    setPartyHp(prev=>({...prev,[eaterId]:Math.min(eater.maxHp,(prev[eaterId]??eater.currentHp)+amount)}));
    setPartyDaily(prev=>({...prev,[leshy.id]:pickRipeFruit(prev[leshy.id]??leshy.daily,leshy.level)}));
    const line=`${eater.name} eats ${leshy.id===eaterId?'their':leshy.name+"'s"} fruit and recovers ${Math.min(eater.maxHp-eater.currentHp,amount)} HP (${fruitDice(leshy.level)}d8).`;
    setRecoveryLog(prev=>[line,...prev.slice(0,12)]);
    playSfx('heal');
  };

  return {handleRestorativeFamiliar,handleFamiliarFocus,handleLeshyFruit};
}
