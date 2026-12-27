import type {WeaponAttack} from '../types/pf2e';
import {weaponHeld} from '../lib/playerRules';
import {CLEAR_MISFIRE,SWITCH_FORM} from '../lib/rules/combat/loadedShot';
import {ALCHEMICAL_SHOT,RISKY_RELOAD,isFirearm,pourableBombs} from '../lib/rules/integration/weaponMisfire';
import {gunGambleRequest,touchAndGoRequest} from '../lib/rules/integration/basicCombatActions';
import {quickDrawIssues} from '../lib/rules/integration/quickDraw';
import {planEquipmentAction} from '../lib/rules/integration/equipmentActions';
import {TOUCH_AND_GO,hasTouchAndGo,planRunningReload} from '../lib/rules/integration/runningReload';
import {ownsPublishedFeat} from '../lib/rules/imports/ownedRuleAdmission';
import type {TacticalBoardViewContext} from './TacticalCombatBoard';

const button='px-2 min-h-[44px] rounded border border-[#D4A24C]/60 text-xs disabled:opacity-40';
/** Clearing a misfire, the gunslinger feats that risk one, and the two forms
 * of a combination weapon. */
export function GunGambleControls({context,weapon}:{context:TacticalBoardViewContext;weapon:WeaponAttack}){
  const {activeCombatant:actor,selectedTarget,storedCombatants,canPay,boardStrikeGeometry,dispatchBoardTransaction,dispatchEquipment,pilotSequence,setMoveMode,setReloadMoveChoice}=context;
  if(!actor)return null;
  const equip=(id:typeof SWITCH_FORM,label:string)=><button type="button" className={button}
    disabled={!canPay(actor,1)||planEquipmentAction(storedCombatants,actor.id,id,{kind:'weapon',weaponId:weapon.id},boardStrikeGeometry()).route!=='resolver'}
    onClick={()=>dispatchEquipment(actor,id,{kind:'weapon',weaponId:weapon.id})}>{label} (1◆)</button>;
  const other=weapon.isRanged?'melee':'ranged';
  const touch=(switchForm:boolean)=>{
    const now=planRunningReload(storedCombatants,{actionId:TOUCH_AND_GO,actorId:actor.id,weaponId:weapon.id,mode:'stay',x:actor.x,y:actor.y,switchForm},boardStrikeGeometry());
    const label='Touch and Go'+(switchForm?' to '+other:'');
    return <span key={String(switchForm)} className="flex gap-1">
      <button type="button" className={button} title={now.ok?'Reload without a Step.':now.reason} disabled={!now.ok||!canPay(actor,1)}
        onClick={()=>dispatchBoardTransaction(touchAndGoRequest('board:touch-and-go:'+(++pilotSequence.current),actor.id,weapon.id,switchForm),boardStrikeGeometry())}>{label} (1◆)</button>
      <button type="button" className={button} title="Step toward an enemy first." disabled={!canPay(actor,1)||!boardStrikeGeometry().strike}
        onClick={()=>{setReloadMoveChoice({actorId:actor.id,weaponId:weapon.id,switchForm});setMoveMode('running_reload_step');}}>+ Step</button>
    </span>;
  };
  if(weapon.jammed)return <button type="button" className={button} title="The weapon misfired: it cannot fire or be reloaded until this is done."
    disabled={!canPay(actor,1)||planEquipmentAction(storedCombatants,actor.id,CLEAR_MISFIRE,{kind:'weapon',weaponId:weapon.id},boardStrikeGeometry()).route!=='resolver'}
    onClick={()=>dispatchEquipment(actor,CLEAR_MISFIRE,{kind:'weapon',weaponId:weapon.id})}>Clear misfire (1◆)</button>;
  const gamble=(id:typeof RISKY_RELOAD|typeof ALCHEMICAL_SHOT,label:string,cost:number,bombId?:string)=>{
    const issue=selectedTarget?quickDrawIssues(storedCombatants,actor.id,selectedTarget.id,weapon.id,boardStrikeGeometry(),id,undefined,bombId)[0]:'Select a target';
    return <button key={id+(bombId??'')} type="button" className={button} title={issue??'A miss makes the weapon misfire.'} disabled={!!issue||!canPay(actor,cost)}
      onClick={()=>selectedTarget&&dispatchBoardTransaction(gunGambleRequest('board:gun-gamble:'+(++pilotSequence.current),actor.id,id,selectedTarget.id,weapon.id,bombId),boardStrikeGeometry())}>{label} ({cost}◆)</button>;
  };
  return <>
    {weapon.otherForm&&weaponHeld(actor,weapon)&&equip(SWITCH_FORM,'Change to '+other)}
    {weapon.otherForm&&weaponHeld(actor,weapon)&&hasTouchAndGo(actor)&&[false,true].map(touch)}
    {isFirearm(weapon)&&weapon.reload===1&&weapon.loaded===false&&ownsPublishedFeat(actor,RISKY_RELOAD)&&gamble(RISKY_RELOAD,'Risky Reload',1)}
    {weapon.isRanged&&['firearm','crossbow'].includes(weapon.group)&&weapon.loaded!==false&&ownsPublishedFeat(actor,ALCHEMICAL_SHOT)&&
      pourableBombs(actor).map(b=>gamble(ALCHEMICAL_SHOT,'Alchemical Shot: '+b.name,2,b.id))}
  </>;
}
