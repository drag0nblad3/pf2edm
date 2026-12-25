import type {Combatant,SpellEntry,SpellcasterProfile} from '../../../types/pf2e';
import {isPsychicMainCaster} from './psychicCantrips';
import type {EnergyShift} from './spellEnergy';
import {psychicAcquisitionSchedule} from './psychicAcquisition';
import {rulesNameKey} from '../../textKeys';
import {psiCantripName} from '../../compendium/psiForms';

/** The Oscillating Wave's Conservation of Energy: its granted spells and its
 * standard psi cantrips either add energy (fire) or remove it (cold), and the
 * next one must do the opposite until the psychic Refocuses. */
type Owner=Partial<Pick<Combatant,'className'|'playerSubclass'|'level'|'psychicPsyche'>>&{subclass?:string};
const MIND='The Oscillating Wave',STANDARD=['Frostbite','Ignition'];

/** Which way this cast may go, or undefined when the spell is not bound by the rule. */
export function energyShifts(pc:Owner,sc:SpellcasterProfile,spell:SpellEntry):readonly EnergyShift[]|undefined{
 const mind=pc.playerSubclass??pc.subclass??'';
 if(mind!==MIND||!isPsychicMainCaster(pc,sc))return;
 const name=rulesNameKey(psiCantripName(spell.name)),bound=spell.isCantrip?STANDARD:Object.values(psychicAcquisitionSchedule(mind)?.gifts??{});
 if(!bound.some(n=>rulesNameKey(n)===name))return;
 const last=pc.psychicPsyche?.energy;
 return last==='fire'?['cold']:last==='cold'?['fire']:['fire','cold'];
}
/** A ranked spell the conscious mind grants, cast as an occult one whatever list it is on. */
export function isMindGift(pc:Owner&Partial<Pick<Combatant,'spellcasters'>>,spell:SpellEntry):boolean{
 const name=rulesNameKey(spell.name);
 return spell.tradition==='occult'&&!spell.isCantrip&&!spell.isFocus&&Object.values(psychicAcquisitionSchedule(pc.playerSubclass??pc.subclass??'')?.gifts??{}).some(n=>rulesNameKey(n)===name)&&
  !!pc.spellcasters?.some(sc=>isPsychicMainCaster(pc,sc)&&sc.spells.some(s=>rulesNameKey(s.name)===name));
}
