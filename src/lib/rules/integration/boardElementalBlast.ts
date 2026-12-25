import {freeForImpulses} from '../effects/createdArmor';
import {creatureDistanceFt} from '../combat/gridGeometry';
import {blastReachFt,infusionFor} from './weaponInfusion';
import {shootingStarIgnoresConcealment} from './magusShootingStar';
import {extractedImpulseDefense,extractedBlastDamageSource,reconcileExtractElement} from './kineticistExtractElement';
import {availableBlastJunction,blastJunctionDie,settleBlastJunction,criticalBlastPersistent,ownsCriticalBlastJunction,type MetalJunctionType} from './kineticistJunctions';
import {validCriticalBlastChoice,type CriticalBlastChoice} from './nativeElementalBlast';
import type {MovementJunctionChoice} from './kineticistMovementJunctions';
import type {BlastElement} from '../../playerRules';
import {knownKineticElements,blastElements,blastDamageTypes,blastDamageDice,consumeGuidance,guidanceBonus} from '../../playerRules';
import {cannotAct,hasCondition,checkLineAndCover,getTargetVisibilityState,statusPenalty,statusBonus,getEffectiveAC} from '../../combatEngine';
import {rollD20,rollFormula,computeMAP,evaluateDegreeOfSuccess,degreeLabel} from '../../pf2eRules';
import {impulseAttackModifier,elementalBlastDice} from './dedicationCombatEffects';
import {consumeMonsterHunterReward,monsterHunterCandidates} from './monsterHunter';
import {vfxColorForDamageType} from '../../../components/CombatVfxLayer';
import {cellsForCombatant,effectiveVfxDiceCount} from '../combat/attackVfx';
import type {BoardClassContext} from './boardClassActions';
/** Compatibility only for a native preflight rejection. */
export function createBoardBlast({activeCombatant,blastChoice,tryNativeBlast,canPay,combatants,tileMap,setAdjNote,setShowAdjudicate,spendActions,setCombatants,setBlastChoice,encounter,lightSources,darknessZones,applyDamageToCombatant,pushLog,spawnVfx,round}:Pick<BoardClassContext,'activeCombatant'|'blastChoice'|'tryNativeBlast'|'canPay'|'combatants'|'tileMap'|'setAdjNote'|'setShowAdjudicate'|'spendActions'|'setCombatants'|'setBlastChoice'|'encounter'|'lightSources'|'darknessZones'|'applyDamageToCombatant'|'pushLog'|'spawnVfx'|'round'>){
  const castElementalBlast=(element:BlastElement,type:string,mode:'melee'|'ranged',cost:1|2,metalType?:MetalJunctionType,movementJunction?:MovementJunctionChoice,criticalJunction?:CriticalBlastChoice)=>{
    if(!activeCombatant||blastChoice?.actorId!==activeCombatant.id||activeCombatant.finisherUsed||cannotAct(activeCombatant)||hasCondition(activeCombatant,'Restrained')||!freeForImpulses(activeCombatant)||!canPay(activeCombatant,cost))return;
    const a=activeCombatant,target=combatants.find(c=>c.id===blastChoice.targetId&&!c.defeated),profile=blastElements[element];
    if(!target||!blastDamageTypes(a,element).includes(type)||!knownKineticElements([a.playerSubclass??'',...(a.playerSpecials??[])]).includes(element)||blastChoice.channel&&cost!==1||!blastChoice.channel&&!a.kineticAuraActive)return;
    if(criticalJunction!==undefined&&(!ownsCriticalBlastJunction(a,element)||!validCriticalBlastChoice(element,criticalJunction)))return;
    const infusion=infusionFor(blastChoice.infusion,mode);
    if(movementJunction){
      if(tryNativeBlast?.({element,damageType:type,mode,cost,channel:blastChoice.channel,...(infusion?{infusion}:{}),movementJunction,...(criticalJunction?{criticalJunction}:{})},target.id)){setBlastChoice(null);return;}
      setAdjNote('This movement junction needs a supported native movement path and legal Blast target. Choose another destination or use the ordinary Blast.');setShowAdjudicate(true);return;
    }
    const range=blastReachFt(mode,profile.range,infusion);
    if(creatureDistanceFt(a,target)>range||checkLineAndCover(a.x,a.y,target.x,target.y,tileMap).blocked)return;
    const impulseMod=impulseAttackModifier(a);
    if(impulseMod===undefined){setAdjNote('Kineticist class DC is missing. Check the imported build.');setShowAdjudicate(true);return;}
    const clock={encounterId:encounter.id,round},junction=availableBlastJunction(a,element,type,cost,clock,metalType);
    if(metalType!==undefined&&junction!=='metal')return;
    if(tryNativeBlast?.({element,damageType:type,mode,cost,channel:blastChoice.channel,...(infusion?{infusion}:{}),...(metalType?{metalType}:{}),...(criticalJunction?{criticalJunction}:{})},target.id)){setBlastChoice(null);return;}
    if(infusion){setAdjNote('This infused blast needs the native path. Choose another target or the ordinary Blast.');setShowAdjudicate(true);return;}
    if(criticalJunction!=='skip'&&['air','earth','water','wood'].includes(element)&&ownsCriticalBlastJunction(a,element)){setAdjNote('This critical blast junction needs native movement, splash or condition settlement.');setShowAdjudicate(true);return;}
    spendActions(a.id,cost,1);
    setCombatants(prev=>prev.map(c=>c.id===a.id?settleBlastJunction({...reconcileExtractElement(c),kineticAuraActive:true,conditions:consumeGuidance(c.conditions.filter(k=>k.name!=='Hidden'&&k.name!=='Undetected'))},junction,clock,metalType):c));setBlastChoice(null);
    const visibility=getTargetVisibilityState(a,target,encounter,tileMap,lightSources,darknessZones);
    if(visibility.flatCheckDC&&!shootingStarIgnoresConcealment(combatants,target.id,visibility)&&rollD20()<visibility.flatCheckDC){pushLog({actorName:a.name,side:'pc',action:'Elemental Blast',detail:'Failed targeting flat check.'});return;}
    const nat=rollD20(),mod=impulseMod+computeMAP(a.attacksThisTurn,[])-statusPenalty(a,'attack-spell')+statusBonus(a,'attack')+guidanceBonus(a.conditions,statusBonus(a,'attack'))+(monsterHunterCandidates(a,'Monster Hunter',target.id)[0]?.value??0);
    const ac=getEffectiveAC(target,a,combatants,tileMap,{ranged:mode==='ranged',extraModifiers:extractedImpulseDefense(a,target)}).ac,deg=evaluateDegreeOfSuccess(nat,nat+mod,ac);
    setCombatants(prev=>prev.map(c=>c.id===a.id?{...c,conditions:consumeMonsterHunterReward(c.conditions,'Monster Hunter',target.id)}:c.id===target.id?{...c,conditions:consumeMonsterHunterReward(c.conditions,'Monster Warden',a.id)}:c));
    const hit=deg==='success'||deg==='criticalSuccess';
    const blastDice=elementalBlastDice(a,blastDamageDice);
    const damage=hit?Math.max(1,rollFormula(blastDice+'d'+blastJunctionDie(profile.die,junction)).total+(mode==='melee'?(a.playerAttributes?.str??0):0)+Math.max(statusBonus(a,'damage'),cost===2?(a.conMod??0):0))*(deg==='criticalSuccess'?2:1):0;
    if(damage){
      const blastCol=vfxColorForDamageType(type);
      spawnVfx({kind:'damage_icons',fromX:a.x,fromY:a.y,toX:target.x,toY:target.y,color:blastCol.primary,secondaryColor:blastCol.secondary,damageType:type,affectedCells:cellsForCombatant(target),isCrit:deg==='criticalSuccess',diceCount:effectiveVfxDiceCount(blastDice,deg==='criticalSuccess')},deg==='criticalSuccess'?860:760);
      const persistent=criticalJunction==='skip'?undefined:criticalBlastPersistent(a,element,deg,target);
      applyDamageToCombatant(target.id,damage,type,deg==='criticalSuccess','Elemental Blast',{...(persistent?{persistent:[persistent]}:{}),magical:true,attackerId:a.id,criticalAttack:deg==='criticalSuccess',damageSource:{magical:true,ghostTouch:false,...extractedBlastDamageSource(a,target,type),directEffectTraits:[element,'impulse']}});
    }
    pushLog({actorName:a.name,side:'pc',action:'Elemental Blast ('+element+', '+mode+')',detail:degreeLabel(deg)+(damage?' — '+damage+' '+type:'')+(blastChoice.channel?' · Channel Elements activated.':''),degree:deg});
  };
 return castElementalBlast;
}
