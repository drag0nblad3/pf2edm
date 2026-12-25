import type {WeaponAttack} from '../types/pf2e';
import {CLEAR_MISFIRE} from '../lib/rules/combat/loadedShot';
import {ALCHEMICAL_SHOT,RISKY_RELOAD,isFirearm,pourableBombs} from '../lib/rules/integration/weaponMisfire';
import {gunGambleRequest} from '../lib/rules/integration/basicCombatActions';
import {quickDrawIssues} from '../lib/rules/integration/quickDraw';
import {planEquipmentAction} from '../lib/rules/integration/equipmentActions';
import {ownsPublishedFeat} from '../lib/rules/imports/ownedRuleAdmission';
import type {TacticalBoardViewContext} from './TacticalCombatBoard';

const button='px-2 min-h-[44px] rounded border border-[#D4A24C]/60 text-xs disabled:opacity-40';
/** Clearing a misfire, and the gunslinger feats that risk one. */
export function GunGambleControls({context,weapon}:{context:TacticalBoardViewContext;weapon:WeaponAttack}){
  const {activeCombatant:actor,selectedTarget,storedCombatants,canPay,boardStrikeGeometry,dispatchBoardTransaction,dispatchEquipment,pilotSequence}=context;
  if(!actor)return null;
  if(weapon.jammed)return <button type="button" className={button} title="The weapon misfired: it cannot fire or be reloaded until this is done."
    disabled={!canPay(actor,1)||planEquipmentAction(storedCombatants,actor.id,CLEAR_MISFIRE,{kind:'weapon',weaponId:weapon.id},boardStrikeGeometry()).route!=='resolver'}
    onClick={()=>dispatchEquipment(actor,CLEAR_MISFIRE,{kind:'weapon',weaponId:weapon.id})}>Clear misfire (1◆)</button>;
  const gamble=(id:typeof RISKY_RELOAD|typeof ALCHEMICAL_SHOT,label:string,cost:number,bombId?:string)=>{
    const issue=selectedTarget?quickDrawIssues(storedCombatants,actor.id,selectedTarget.id,weapon.id,boardStrikeGeometry(),id,undefined,bombId)[0]:'Select a target';
    return <button key={id+(bombId??'')} type="button" className={button} title={issue??'A miss makes the weapon misfire.'} disabled={!!issue||!canPay(actor,cost)}
      onClick={()=>selectedTarget&&dispatchBoardTransaction(gunGambleRequest('board:gun-gamble:'+(++pilotSequence.current),actor.id,id,selectedTarget.id,weapon.id,bombId),boardStrikeGeometry())}>{label} ({cost}◆)</button>;
  };
  return <>
    {isFirearm(weapon)&&weapon.reload===1&&weapon.loaded===false&&ownsPublishedFeat(actor,RISKY_RELOAD)&&gamble(RISKY_RELOAD,'Risky Reload',1)}
    {weapon.isRanged&&['firearm','crossbow'].includes(weapon.group)&&weapon.loaded!==false&&ownsPublishedFeat(actor,ALCHEMICAL_SHOT)&&
      pourableBombs(actor).map(b=>gamble(ALCHEMICAL_SHOT,'Alchemical Shot: '+b.name,2,b.id))}
  </>;
}
