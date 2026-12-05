import {grantCombatTemporaryHp,expireCombatTemporaryHp} from './combatTemporaryHp';
import { exploitRequest } from './thaumaturgeActions';
import { isClassStance, stanceStrikeProblem } from '../../earlyClassFeatures';
import { classStanceRequest } from './classStanceActions';
import {consumeFeintAttackEffects} from './feintAttackEffects';
import { combatActionRestrictions } from './combatConditionProjection';
import { meleeReachFt } from '../combat/sizeEffects';
import { creatureDistanceFt, withinCreatureReach } from '../combat/gridGeometry';
import { checkCreatureLine } from '../combat/visibility';
import type { Combatant, CombatEncounterData, CombatLogEntry, DamagePacket, DamageComponent, DarknessZone, GridTile, ImportedFeat, MapLightSource, PendingHeroReroll, SpellEntry, TurnWeaponAttempt, WeaponAttack } from '../../../types/pf2e';
import type { BlastElement, PlayerActionKind } from '../../playerRules';
import { devisedForStrike, forensicMedicine, forensicMedicineHealing, knownKineticElements, blastElements, blastDamageDice, consumeGuidance, guidanceBonus, weaponReady, medicineChoices, combineStrikePackets, canDualWield, swashbucklerPrecision, eligibleSpellstrike, monkFlurryWeaponEligible, preciseStrikeWeaponEligible, strikeRangeIncrement, designateRangerPrey, hasRangerMonsterHunter } from '../../playerRules';
import { cannotAct, hasCondition, getPf2eDistanceFt3D, checkLineAndCover, getTargetVisibilityState, statusPenalty, statusBonus, getEffectiveAC, addOrUpdateCondition, resolveCombatSkillCheck, removeCondition, resolveRolledEffectSave, unseenStateFor } from '../../combatEngine';
import { rollD20, rollFormula, computeMAP, evaluateDegreeOfSuccess, degreeLabel, getLevelDC } from '../../pf2eRules';
import { buildCastOptions, type CastOption } from '../../spellcasting';
import { hasActionGrant } from '../imports/actionGrants';
import { assuranceResult, medicineHealingBonus, treatWoundsDegree, battleMedicineImmune, recordBattleMedicineImmunity, shortBattleMedicineImmunity } from '../exploration/medicineFeats';
import { resolveScopedModifier } from '../imports/scopedModifiers';
import { SUDDEN_CHARGE } from './suddenCharge';
import { recordedDragonRageType, hasMomentOfClarity, canQuickTemper, elementalRageChoices, hasBarbarianFeat, canSecondWind, applyRageFatigue, shakeItOffReduction, lowerFrightened, superstitionRageHealing } from '../../playerRules';
import { medicHealingBonus, medicImmunityOverrideAvailable, spendMedicImmunityOverride, rageInstinctText, hasDedicationBlast, impulseAttackModifier, elementalBlastDice } from './dedicationCombatEffects';
import { pairedActivityIssues, type PairedActivityId } from './pairedActivities';
import { pairedActivityRequest, duelingParryRequest, twinParryRequest, exactingStrikeRequest, fighterShieldGripRequest, devotedGuardianRequest, unitedAssaultRequest, combatAssessmentRequest, fighterManeuverStrikeRequest, combatGrabRequest, assistingShotRequest, viciousSwingRequest, intimidatingStrikeRequest, snaggingStrikeRequest, lungeStrikeRequest, pointBlankStanceRequest, huntersAimRequest, goblinSongRequest, catfolkDanceRequest, graspingReachRequest, scamperRequest } from './basicCombatActions';
import { scamperReachableCells } from './ancestryActions';
import { graspingReachWeaponEligible } from '../../ancestryFeatEffects';
import {consumeMonsterHunterReward,monsterHunterCandidates} from './monsterHunter';
import { recordWeaponAttempt, countsAsWeaponStrike } from './weaponHistory';
import { validateStrike } from './strikeCheck';
import type { GroundGeometry } from './groundMovement';
import type { ActionRequest } from '../core/contracts';
import { DEFAULT_ACTION_LIST_QUERY, type ActionListQuery } from '../../rulesFilter';
import type { BoardMoveMode, ChargePreviewDraft } from './combatTargetingPreview';
import { vfxColorForDamageType, type CombatVfxEvent } from '../../../components/CombatVfxLayer';
import { cellsForCombatant, countFormulaDice, effectiveVfxDiceCount } from '../combat/attackVfx';

type CombatantUpdater = (update: (prev: Combatant[]) => Combatant[]) => void;
type PushLog = (entry: Omit<CombatLogEntry, 'id' | 'round'>) => void;
type SpendActions = (actorId: string, cost: number, addAttacks?: number, kind?: PlayerActionKind, preserveSpellshape?: boolean) => void;
type StrikeOptions = {
      actionCost?: number;
      extraDice?: number;
      furiousFinish?:boolean;
      mapOverride?: number;
      mapIncrement?: number;
      bonusPrecisionDice?: number;
      halfPrecisionOnFail?: boolean;
      autoTripOnHit?: boolean;
      frightenOnHit?: boolean;
      extraSpellDamage?: { formula: string; type: string; persistent?:DamageComponent };
      /** Flat modifier to this attack roll (e.g. Double Slice's -2 on a non-agile second weapon). */
      attackBonusMod?: number;
      skipHeroPrompt?: boolean;
      labelOverride?: string;
      collectDamage?: (packets:DamagePacket[],persistent:DamageComponent[],crit:boolean)=>void;
      basicStrike?: boolean;
      dodgeDecision?:boolean;
      historyAttemptId?:string;
      onWeaponAttempt?:(attempt:TurnWeaponAttempt)=>void;
      onAttackRoll?:()=>void;
    };
type BlastChoice = {actorId:string;channel:boolean;targetId:string|null};
type RageChoice = {actorId:string;free:boolean};
type MedicineChoice = {actorId:string;targetId:string;feat:ImportedFeat};
type SpellstrikeTarget = {actorId:string;targetId:string;weaponId:string};
interface BoardClassContext {
  activeCombatant: Combatant | null | undefined;
  blastChoice: BlastChoice | null;
  canPay: (actor: Combatant, cost: number, kind?: PlayerActionKind) => boolean;
  combatants: Combatant[];
  tileMap: Map<string, GridTile>;
  setAdjNote: (note: string) => void;
  setShowAdjudicate: (show: boolean) => void;
  spendActions: SpendActions;
  setCombatants: CombatantUpdater;
  setBlastChoice: (choice: BlastChoice | null) => void;
  encounter: CombatEncounterData;
  lightSources: MapLightSource[];
  darknessZones: DarknessZone[];
  applyDamageToCombatant: (id: string, damage: number, type: string, crit?: boolean, source?: string, extra?: {magical?:boolean;attackerId?:string;criticalAttack?:boolean;packets?:DamagePacket[];persistent?:DamageComponent[];physicalAttack?:boolean;strike?:boolean}) => number;
  pushLog: PushLog;
  setRageChoice: (choice: RageChoice | null) => void;
  pendingHeroReroll: PendingHeroReroll | null;
  initiateSpellCast: (spell: SpellEntry | CastOption, actionOverride?: 1|2|3, slotRank?:number) => void;
  selectedTarget: Combatant | null | undefined;
  activeActionsRemaining: number;
  boardStrikeGeometry: () => GroundGeometry;
  setChargeDraft: (draft: ChargePreviewDraft | null) => void;
  setMoveMode: (mode: BoardMoveMode) => void;
  reachSpellActive: boolean;
  setReachSpellActive: (active: boolean) => void;
  widenSpellActive:boolean;
  setWidenSpellActive:(active:boolean)=>void;
  medicineChoice: MedicineChoice | null;
  setMedicineChoice: (choice: MedicineChoice | null) => void;
  healCombatant: (id: string, amount: number) => void;
  storedCombatants: Combatant[];
  dispatchBoardTransaction: (request: ActionRequest, geometry: GroundGeometry) => boolean;
  pilotSequence: {current:number};
  executeStrike: (attacker:Combatant,target:Combatant,weapon:WeaponAttack,options?:StrikeOptions) => boolean;
  round: number;
  setSpellstrikeTarget: (target: SpellstrikeTarget | null) => void;
  setActionQuery: (query: ActionListQuery) => void;
  setActionTab: (tab: 'spells'|'strikes') => void;
  openHuntRecall: (actorId:string,targetId:string)=>void;
  spawnVfx: (fx: Omit<CombatVfxEvent, 'id'>, durationMs?: number) => void;
}

/** Existing active class features; prefer resolver transactions when supported. */
export function createBoardClassActions({ activeCombatant, blastChoice, canPay, combatants, tileMap, setAdjNote, setShowAdjudicate, spendActions, setCombatants, setBlastChoice, encounter, lightSources, darknessZones, applyDamageToCombatant, pushLog, setRageChoice, pendingHeroReroll, initiateSpellCast, selectedTarget, activeActionsRemaining, boardStrikeGeometry, setChargeDraft, setMoveMode, reachSpellActive, setReachSpellActive, widenSpellActive, setWidenSpellActive, medicineChoice, setMedicineChoice, healCombatant, storedCombatants, dispatchBoardTransaction, pilotSequence, executeStrike, round, setSpellstrikeTarget, setActionQuery, setActionTab, openHuntRecall, spawnVfx }: BoardClassContext) {
  const castElementalBlast=(element:BlastElement,type:string,mode:'melee'|'ranged',cost:1|2)=>{
    if(!activeCombatant||blastChoice?.actorId!==activeCombatant.id||activeCombatant.finisherUsed||cannotAct(activeCombatant)||hasCondition(activeCombatant,'Restrained')||activeCombatant.freeHands===0||!canPay(activeCombatant,cost))return;
    const a=activeCombatant,target=combatants.find(c=>c.id===blastChoice.targetId&&!c.defeated),profile=blastElements[element];
    if(!target||!(profile.types as readonly string[]).includes(type)||!knownKineticElements([a.playerSubclass??'',...(a.playerSpecials??[])]).includes(element)||blastChoice.channel&&cost!==1||!blastChoice.channel&&!a.kineticAuraActive)return;
    const range=mode==='melee'?5:profile.range;
    if(getPf2eDistanceFt3D(a.x,a.y,a.zFt,target.x,target.y,target.zFt)>range||checkLineAndCover(a.x,a.y,target.x,target.y,tileMap).blocked)return;
    const impulseMod=impulseAttackModifier(a);
    if(impulseMod===undefined){setAdjNote('Kineticist class DC is missing. Check the imported build.');setShowAdjudicate(true);return;}
    spendActions(a.id,cost,1);
    setCombatants(prev=>prev.map(c=>c.id===a.id?{...c,kineticAuraActive:true,conditions:consumeGuidance(c.conditions.filter(k=>k.name!=='Hidden'&&k.name!=='Undetected'))}:c));setBlastChoice(null);
    const visibility=getTargetVisibilityState(a,target,encounter,tileMap,lightSources,darknessZones);
    if(visibility.flatCheckDC&&rollD20()<visibility.flatCheckDC){pushLog({actorName:a.name,side:'pc',action:'Elemental Blast',detail:'Failed targeting flat check.'});return;}
    const nat=rollD20(),mod=impulseMod+computeMAP(a.attacksThisTurn,[])-statusPenalty(a,'attack-spell')+statusBonus(a,'attack')+guidanceBonus(a.conditions,statusBonus(a,'attack'))+(monsterHunterCandidates(a,'Monster Hunter',target.id)[0]?.value??0);
    const ac=getEffectiveAC(target,a,combatants,tileMap,{ranged:mode==='ranged'}).ac,deg=evaluateDegreeOfSuccess(nat,nat+mod,ac);
    setCombatants(prev=>prev.map(c=>c.id===a.id?{...c,conditions:consumeMonsterHunterReward(c.conditions,'Monster Hunter',target.id)}:c.id===target.id?{...c,conditions:consumeMonsterHunterReward(c.conditions,'Monster Warden',a.id)}:c));
    const hit=deg==='success'||deg==='criticalSuccess';
    const blastDice=elementalBlastDice(a,blastDamageDice);
    const damage=hit?Math.max(1,rollFormula(blastDice+'d'+profile.die).total+(mode==='melee'?(a.playerAttributes?.str??0):0)+Math.max(statusBonus(a,'damage'),cost===2?(a.conMod??0):0))*(deg==='criticalSuccess'?2:1):0;
    if(damage){
      const blastCol=vfxColorForDamageType(type);
      spawnVfx({kind:'damage_icons',fromX:a.x,fromY:a.y,toX:target.x,toY:target.y,color:blastCol.primary,secondaryColor:blastCol.secondary,damageType:type,affectedCells:cellsForCombatant(target),isCrit:deg==='criticalSuccess',diceCount:effectiveVfxDiceCount(blastDice,deg==='criticalSuccess')},deg==='criticalSuccess'?860:760);
      applyDamageToCombatant(target.id,damage,type,deg==='criticalSuccess','Elemental Blast',{magical:true,attackerId:a.id,criticalAttack:deg==='criticalSuccess'});
    }
    pushLog({actorName:a.name,side:'pc',action:'Elemental Blast ('+element+', '+mode+')',detail:degreeLabel(deg)+(damage?' — '+damage+' '+type:'')+(blastChoice.channel?' · Channel Elements activated.':''),degree:deg});
  };
  const startRage=(mode:'normal'|'spirit'|'dragon'|'giant'|'elemental'='normal',damageType?:string,free=false,secondWind=false)=>{
    const actor=activeCombatant;if(!actor||cannotAct(actor)||hasCondition(actor,'Raging')||hasCondition(actor,'Fatigued')||free&&(!actor.quickTemperAvailable||!canQuickTemper(actor.heavyArmor,actor.conditions))||!free&&!canPay(actor,1))return;
    const instinct=rageInstinctText(actor);
    if(mode==='spirit'&&!/spirit/i.test(instinct)||mode==='dragon'&&(!damageType||damageType!==recordedDragonRageType(instinct))||mode==='giant'||mode==='elemental'&&(!damageType||!elementalRageChoices(actor).includes(damageType))||mode!=='elemental'&&elementalRageChoices(actor).length>0||secondWind&&!canSecondWind(actor))return;
    const rageTemp=(actor.rageTempCooldown??0)>0&&!secondWind?0:Math.max(0,actor.level+(actor.conMod??0));
    const healing=superstitionRageHealing(actor,rageTemp);
    if(!free)spendActions(actor.id,1);
    setCombatants(prev=>prev.map(c=>{
      if(c.id!==actor.id)return c;
      const raging={name:'Raging' as const,durationRounds:10,expiresAt:'start' as const};
      const accept=rageTemp>0&&rageTemp>=c.tempHp;
      const next=accept?{...grantCombatTemporaryHp(c,rageTemp,'rage:'+c.id,true,{name:raging.name}),rageTempHp:true}:c;
      return {...next,quickTemperAvailable:false,rageDamageMode:mode,rageDamageType:damageType,rageSecondWind:secondWind,currentHp:Math.min(c.maxHp,c.currentHp+healing),superstitionHealCooldown:healing>0?100:c.superstitionHealCooldown,conditions:addOrUpdateCondition(c.conditions,raging)};
    }));
    setRageChoice(null);pushLog({actorName:actor.name,side:'pc',action:free?'Quick-Tempered':'Rage',detail:'Rage: '+mode+'; '+rageTemp+' temporary HP.'+(healing?' Superstitious Resilience heals '+healing+' HP.':'')});
  };
  const handleClassFeat = (feat: ImportedFeat,chosenMedicineDC?:number,useMedicineAssurance=false) => {
    if(pendingHeroReroll)return;
    if (!activeCombatant || activeCombatant.side !== 'pc') return;
    const key = feat.combatActionKey;
    if(cannotAct(activeCombatant))return;
    if(key==='champion_aura'){
      if(activeCombatant.className?.toLowerCase()!=='champion'||!canPay(activeCombatant,1)||combatActionRestrictions(activeCombatant,{id:'champion:aura',traits:['concentrate']}).length)return;
      const suppressed=!activeCombatant.championAuraSuppressed;
      spendActions(activeCombatant.id,1);
      setCombatants(prev=>prev.map(c=>c.id===activeCombatant.id?{...c,championAuraSuppressed:suppressed}:c));
      pushLog({actorName:activeCombatant.name,side:'pc',action:"Champion's Aura",detail:suppressed?'Aura suppressed.':'Aura resumed (15 feet).'});
      return;
    }
    if(key==='devoted_guardian'){
      if(selectedTarget&&selectedTarget.id!==activeCombatant.id&&selectedTarget.side!=='enemy'&&!selectedTarget.defeated&&canPay(activeCombatant,1))
        dispatchBoardTransaction(devotedGuardianRequest('board:devoted-guardian:'+(++pilotSequence.current),activeCombatant.id,selectedTarget.id),boardStrikeGeometry());
      return;
    }
    if(key==='lightning_swap'){setActionTab('strikes');return;}
    if(key==='everstand_stance'||key==='agile_shield_grip'){
       if(canPay(activeCombatant,1))dispatchBoardTransaction(fighterShieldGripRequest('board:shield-grip:'+(++pilotSequence.current),activeCombatant.id,key==='everstand_stance'),boardStrikeGeometry());
       return;
     }
     if(key==='point_blank_stance'){
      if(canPay(activeCombatant,1))dispatchBoardTransaction(pointBlankStanceRequest('board:point-blank:'+(++pilotSequence.current),activeCombatant.id),boardStrikeGeometry());
      return;
    }
    if(key==='shake_it_off'){
      if(!hasBarbarianFeat(activeCombatant,'shake it off',2)||!hasCondition(activeCombatant,'Raging')||!canPay(activeCombatant,1))return;
      const sickened=activeCombatant.conditions.find(c=>c.name==='Sickened');
      if(sickened&&(!Number.isSafeInteger(sickened.spellDC)||sickened.spellDC!<=0)){
        setAdjNote('Shake it Off requires the DC of the effect that caused Sickened. Resolve this using its original DC; no action has been charged.');setShowAdjudicate(true);return;
      }
      spendActions(activeCombatant.id,1);
      const save=sickened?resolveRolledEffectSave(activeCombatant,'fortitude',rollD20(),sickened.spellDC!):undefined;
      const reduction=save?shakeItOffReduction(save.degree):0;
      setCombatants(prev=>prev.map(c=>c.id===activeCombatant.id?{...c,conditions:lowerFrightened(c.conditions).flatMap(k=>k.name!=='Sickened'?[k]:(k.value??1)>reduction?[{...k,value:(k.value??1)-reduction}]:[])}:c));
      pushLog({actorName:activeCombatant.name,side:'pc',action:'Shake it Off',detail:'Reduce Frightened by 1.'+(save?' Fortitude '+degreeLabel(save.degree)+'; reduce Sickened by '+reduction+'.':'')});
      return;
    }
    if(key==='moment_of_clarity'){
      if(activeCombatant.className?.toLowerCase()!=='barbarian'||!activeCombatant.feats?.some(f=>f.category==='Class'&&f.name.trim().toLowerCase()==='moment of clarity'&&f.level<=activeCombatant.level)||!hasCondition(activeCombatant,'Raging')||hasMomentOfClarity(activeCombatant)||!canPay(activeCombatant,1))return;
      spendActions(activeCombatant.id,1);
      setCombatants(prev=>prev.map(c=>c.id===activeCombatant.id?{...c,conditions:addOrUpdateCondition(c.conditions,{name:'Moment of Clarity',durationRounds:1,expiresAt:'end'})}:c));
      pushLog({actorName:activeCombatant.name,side:'pc',action:'Moment of Clarity',detail:'Concentrate actions permitted until the end of this turn.'});
      return;
    }
    if(key==='twin_parry'){
      if(canPay(activeCombatant,1))dispatchBoardTransaction(twinParryRequest('board:twin-parry:'+(++pilotSequence.current),activeCombatant.id),boardStrikeGeometry());
      return;
    }
    if(key==='dueling_parry'){
      if(canPay(activeCombatant,1))dispatchBoardTransaction(duelingParryRequest('board:parry:'+(++pilotSequence.current),activeCombatant.id),boardStrikeGeometry());
      return;
    }
    if(key==='grasping_reach'){
      const weapon=activeCombatant.weapons.find(w=>w.id===activeCombatant.graspingReachWeaponId)??activeCombatant.weapons.find(w=>graspingReachWeaponEligible(activeCombatant,w));
      if(weapon&&canPay(activeCombatant,1))dispatchBoardTransaction(graspingReachRequest('board:grasping-reach:'+(++pilotSequence.current),activeCombatant.id,weapon.id),boardStrikeGeometry());
      else pushLog({actorName:activeCombatant.name,side:'pc',action:'Grasping Reach',detail:'Requires a wielded two-handed melee weapon (d6+) without reach.'});
      return;
    }
    if(key==='scamper'){
      if(!canPay(activeCombatant,1))return;
      const cells=[...scamperReachableCells(activeCombatant,encounter,tileMap,combatants).entries()].map(([k,cell])=>{
        const [x,y]=k.split(',').map(Number);
        return {x,y,cost:cell.cost};
      });
      const enemies=combatants.filter(c=>c.side==='enemy'&&!c.defeated);
      const best=cells.sort((a,b)=>{
        const distA=Math.min(...enemies.map(e=>creatureDistanceFt({...activeCombatant,x:a.x,y:a.y},e)));
        const distB=Math.min(...enemies.map(e=>creatureDistanceFt({...activeCombatant,x:b.x,y:b.y},e)));
        return distB-distA||a.cost-b.cost;
      })[0];
      if(best)dispatchBoardTransaction(scamperRequest('board:scamper:'+(++pilotSequence.current),activeCombatant.id,best.x,best.y),boardStrikeGeometry());
      else pushLog({actorName:activeCombatant.name,side:'pc',action:'Scamper',detail:'Must start adjacent to an enemy and have a reachable space not adjacent to any enemy.'});
      return;
    }
    if(key==='lay_on_hands'){
      const opt=buildCastOptions(activeCombatant).find(o=>o.spell.name.toLowerCase()==='lay on hands');
      if(opt)initiateSpellCast(opt);else {setAdjNote('Lay on Hands is not in the focus spell list. Check the imported character.');setShowAdjudicate(true);}return;
    }
    if(key==='elemental_blast'){
      if(activeCombatant.className?.toLowerCase()!=='kineticist'&&!hasDedicationBlast(activeCombatant)){setAdjNote(feat.name+': '+(feat.rulesText??feat.summary));setShowAdjudicate(true);return;}
      const elements=knownKineticElements([activeCombatant.playerSubclass??'',...(activeCombatant.playerSpecials??[])]);
      if(!elements.length){setAdjNote('Choose or record your kinetic elements in the character build before using Elemental Blast. No element was reliably identified.');setShowAdjudicate(true);return;}
      const target=selectedTarget?.side==='enemy'&&!selectedTarget.defeated?selectedTarget:null;
      setBlastChoice({actorId:activeCombatant.id,channel:!activeCombatant.kineticAuraActive,targetId:target?.id??null});return;
    }
    if(key==='spellstrike'&&activeCombatant.spellstrikeSpent){if(activeActionsRemaining<1)return;spendActions(activeCombatant.id,1);setCombatants(prev=>prev.map(c=>c.id===activeCombatant.id?{...c,spellstrikeSpent:false}:c));pushLog({actorName:activeCombatant.name,side:'pc',action:'Recharge Spellstrike',detail:'Spellstrike is ready again.'});return;}
    const target = selectedTarget && selectedTarget.side === 'enemy' && !selectedTarget.defeated ? selectedTarget : null;
    const meleeWpn = activeCombatant.weapons.find((w) => !w.isRanged&&weaponReady(activeCombatant,w));
    const rangedWpn = activeCombatant.weapons.find((w) => w.isRanged && w.reload === 0&&weaponReady(activeCombatant,w));

    if(key==='goblin_song'){
      if(target&&canPay(activeCombatant,1))dispatchBoardTransaction(goblinSongRequest('board:goblin-song:'+(++pilotSequence.current),activeCombatant.id,[target.id]),boardStrikeGeometry());
      else pushLog({actorName:activeCombatant.name,side:'pc',action:'Goblin Song',detail:'Select an enemy within 30 feet.'});
      return;
    }
    if(key==='catfolk_dance'){
      if(target&&canPay(activeCombatant,1))dispatchBoardTransaction(catfolkDanceRequest('board:catfolk-dance:'+(++pilotSequence.current),activeCombatant.id,target.id),boardStrikeGeometry());
      else pushLog({actorName:activeCombatant.name,side:'pc',action:'Catfolk Dance',detail:'Select an adjacent enemy.'});
      return;
    }
    if(key==='hunters_aim'){
      const weapon=target&&activeCombatant.weapons.find(w=>w.isRanged&&weaponReady(activeCombatant,w)&&validateStrike(activeCombatant,target,w,combatants,tileMap,2,false).allowed);
      if(target&&weapon&&canPay(activeCombatant,2)&&target.id===activeCombatant.huntedPreyId)
        dispatchBoardTransaction(huntersAimRequest('board:hunters-aim:'+(++pilotSequence.current),activeCombatant.id,target.id,weapon.id),boardStrikeGeometry());
      else {setAdjNote("Hunter's Aim needs two actions, a ready ranged weapon and your hunted prey.");setShowAdjudicate(true);}
      return;
    }
    if(key==='furious_finish'){
      if(!target||!hasCondition(activeCombatant,'Raging')||!hasBarbarianFeat(activeCombatant,'furious finish',2)||!canPay(activeCombatant,1))return;
      const weapon=activeCombatant.weapons.find(w=>validateStrike(activeCombatant,target,w,combatants,tileMap,1,false).allowed);
      if(!weapon)return;
      if(executeStrike(activeCombatant,target,weapon,{actionCost:1,furiousFinish:true,skipHeroPrompt:true,labelOverride:'Furious Finish'})){
        setCombatants(prev=>prev.map(c=>c.id===activeCombatant.id?{...expireCombatTemporaryHp(c,'rage:'+c.id),rageTempHp:false,rageTempCooldown:10,rageSecondWind:false,conditions:applyRageFatigue(removeCondition(removeCondition(c.conditions,'Raging'),'Moment of Clarity'))}:c));
        pushLog({actorName:activeCombatant.name,side:'pc',action:'Furious Finish',detail:'Rage ends; Fatigued until 10 minutes of rest.'});
      }
      return;
    }
    if(key==='lunge_strike'){
      const weapon=target&&activeCombatant.weapons.find(w=>!w.isRanged&&!w.traits.some(t=>t.toLowerCase()==='unarmed')&&validateStrike(activeCombatant,target,w,combatants,tileMap,1,false,5).allowed);
      if(target&&weapon&&canPay(activeCombatant,1))
        dispatchBoardTransaction(lungeStrikeRequest('board:lunge:'+(++pilotSequence.current),activeCombatant.id,target.id,weapon.id),boardStrikeGeometry());
      return;
    }
    if(key==='snagging_strike'){
      const weapon=target&&activeCombatant.weapons.find(w=>validateStrike(activeCombatant,target,w,combatants,tileMap,1,false).allowed);
      if(target&&weapon&&canPay(activeCombatant,1))
        dispatchBoardTransaction(snaggingStrikeRequest('board:snagging:'+(++pilotSequence.current),activeCombatant.id,target.id,weapon.id),boardStrikeGeometry());
      return;
    }
    if(key==='united_assault'){
       const weapon=target&&activeCombatant.weapons.find(w=>validateStrike(activeCombatant,target,w,combatants,tileMap,1,false).allowed);
       if(target&&weapon&&canPay(activeCombatant,1)&&!activeCombatant.flourishUsed)
         dispatchBoardTransaction(unitedAssaultRequest('board:united-assault:'+(++pilotSequence.current),activeCombatant.id,target.id,weapon.id),boardStrikeGeometry());
       return;
     }
     if(key==='combat_assessment'){
       const weapon=target&&activeCombatant.weapons.find(w=>!w.isRanged&&validateStrike(activeCombatant,target,w,combatants,tileMap,1,false).allowed);
       if(target&&weapon&&canPay(activeCombatant,1))
         dispatchBoardTransaction(combatAssessmentRequest('board:assessment:'+(++pilotSequence.current),activeCombatant.id,target.id,weapon.id),boardStrikeGeometry());
       return;
     }
     if(key==='brutish_shove'||key==='dragging_strike'){
       const weapon=target&&activeCombatant.weapons.find(w=>!w.isRanged&&(key!=='brutish_shove'||activeCombatant.heldWeaponHands?.[w.id]===2)&&validateStrike(activeCombatant,target,w,combatants,tileMap,1,false).allowed);
       if(target&&weapon&&canPay(activeCombatant,1)&&activeCombatant.attacksThisTurn>0)
         dispatchBoardTransaction(fighterManeuverStrikeRequest('board:fighter-maneuver:'+(++pilotSequence.current),activeCombatant.id,target.id,weapon.id,key==='brutish_shove'?'brutish':'dragging'),boardStrikeGeometry());
       return;
     }
     if(key==='combat_grab'){
       const weapon=target&&activeCombatant.weapons.find(w=>!w.isRanged&&validateStrike(activeCombatant,target,w,combatants,tileMap,1,false).allowed);
       if(target&&weapon&&canPay(activeCombatant,1)&&activeCombatant.attacksThisTurn>0)
         dispatchBoardTransaction(combatGrabRequest('board:combat-grab:'+(++pilotSequence.current),activeCombatant.id,target.id,weapon.id),boardStrikeGeometry());
       return;
     }
     if(key==='assisting_shot'){
       const weapon=target&&activeCombatant.weapons.find(w=>w.isRanged&&validateStrike(activeCombatant,target,w,combatants,tileMap,1,false).allowed);
       if(target&&weapon&&canPay(activeCombatant,1)&&activeCombatant.attacksThisTurn>0)
         dispatchBoardTransaction(assistingShotRequest('board:assisting:'+(++pilotSequence.current),activeCombatant.id,target.id,weapon.id),boardStrikeGeometry());
       return;
     }
     if(key==='exacting_strike'){
      const weapon=meleeWpn??activeCombatant.weapons.find(w=>w.isRanged&&weaponReady(activeCombatant,w));
      if(target&&weapon&&canPay(activeCombatant,1)&&activeCombatant.attacksThisTurn>0)
        dispatchBoardTransaction(exactingStrikeRequest('board:exacting:'+(++pilotSequence.current),activeCombatant.id,target.id,weapon.id),boardStrikeGeometry());
      return;
    }
    if (key === 'sudden_charge') {
      if (!canPay(activeCombatant,2)||activeCombatant.flourishUsed||!hasActionGrant(activeCombatant,SUDDEN_CHARGE)||!boardStrikeGeometry().strike) return;
      setChargeDraft({actorId:activeCombatant.id});
      setMoveMode('sudden_charge');
      return;
    }
    if(key==='rage'){
      if(cannotAct(activeCombatant)||hasCondition(activeCombatant,'Raging')||hasCondition(activeCombatant,'Fatigued')||!activeCombatant.quickTemperAvailable&&!canPay(activeCombatant,1))return;
      const instinct=rageInstinctText(activeCombatant).toLowerCase();
      if(instinct.includes('spirit')||recordedDragonRageType(instinct)||canSecondWind(activeCombatant)||elementalRageChoices(activeCombatant).length>1)setRageChoice({actorId:activeCombatant.id,free:!!activeCombatant.quickTemperAvailable});
      else {const element=elementalRageChoices(activeCombatant)[0];startRage(element?'elemental':'normal',element,!!activeCombatant.quickTemperAvailable);}
      return;
    }
    if(key==='class_stance'){
      // Monk stances and Arcane Cascade: 1 action, stance trait, mutually exclusive, until the encounter ends.
      const stance=feat.name;
      if(!isClassStance(stance)||!canPay(activeCombatant,1))return;
      dispatchBoardTransaction(classStanceRequest('board:class-stance:'+(++pilotSequence.current),activeCombatant.id,stance),boardStrikeGeometry());
      return;
    }
    if (key === 'reach_spell') {
      if (activeActionsRemaining < 1||reachSpellActive||widenSpellActive||!canPay(activeCombatant,1)) return;
      spendActions(activeCombatant.id, 1,0,'ordinary',true);
      setReachSpellActive(true);
      pushLog({ actorName: activeCombatant.name, side: 'pc', action: 'Reach Spell (1◆)', detail: 'Next spell this turn gains +30 ft range.' });
      return;
    }
    if(key==='widen_spell'){
      if(activeActionsRemaining<1||reachSpellActive||widenSpellActive||!canPay(activeCombatant,1)||
        !activeCombatant.feats?.some(f=>f.name==='Widen Spell'&&f.level<=activeCombatant.level))return;
      spendActions(activeCombatant.id,1,0,'ordinary',true);
      setWidenSpellActive(true);
      pushLog({actorName:activeCombatant.name,side:'pc',action:'Widen Spell (1◆)',detail:'Your next instantaneous burst, cone or line has an enlarged area.'});
      return;
    }
    if (key === 'battle_medicine') {
      if (activeActionsRemaining < 1) return;
      const ally = chosenMedicineDC!==undefined&&medicineChoice?.actorId===activeCombatant.id?combatants.find(c=>c.id===medicineChoice.targetId):selectedTarget && selectedTarget.side === 'pc' ? selectedTarget : activeCombatant;
      if(!ally)return;
      const rank=activeCombatant.skillRanks?.medicine??0;
      const tiers=medicineChoices(rank);
      if(!tiers.length){pushLog({actorName:activeCombatant.name,side:'pc',action:feat.name,detail:'Battle Medicine requires trained Medicine.'});return;}
      if (ally.id !== activeCombatant.id && getPf2eDistanceFt3D(activeCombatant.x, activeCombatant.y, activeCombatant.zFt, ally.x, ally.y, ally.zFt) > 5) {
        pushLog({ actorName: activeCombatant.name, side: 'pc', action: 'Battle Medicine', detail: `${ally.name} must be adjacent (or yourself).` });
        return;
      }
      const medicOverride = battleMedicineImmune(activeCombatant,ally.id,round) && medicImmunityOverrideAvailable(activeCombatant);
      if (battleMedicineImmune(activeCombatant,ally.id,round) && !medicOverride) {
        pushLog({ actorName: activeCombatant.name, side: 'pc', action: 'Battle Medicine', detail: `${ally.name} is still immune to your Battle Medicine.` });
        return;
      }
      if(chosenMedicineDC===undefined){setMedicineChoice({actorId:activeCombatant.id,targetId:ally.id,feat});return;}
      if(medicineChoice?.actorId!==activeCombatant.id||medicineChoice.targetId!==ally.id||!activeCombatant.feats?.some(f=>f.id===feat.id&&f.combatActionKey==='battle_medicine'))return;
      const tier=tiers.find(t=>t.dc===chosenMedicineDC);if(!tier)return;
      const fixed=useMedicineAssurance?assuranceResult(activeCombatant,'medicine',activeCombatant.level,rank):undefined;
      if(useMedicineAssurance&&fixed===undefined)return;
      setMedicineChoice(null);
      spendActions(activeCombatant.id, 1);
      // Assurance ignores all ability, item, status and circumstance modifiers.
      // It does not consume Guidance because its bonus is not used.
      const med = useMedicineAssurance?0:resolveCombatSkillCheck(activeCombatant,'medicine',[{source:'guidance',type:'status',value:guidanceBonus(activeCombatant.conditions)}]).total;
      if(!useMedicineAssurance)setCombatants(prev=>prev.map(c=>c.id===activeCombatant.id?{...c,conditions:consumeGuidance(c.conditions)}:c));
      const check=treatWoundsDegree(useMedicineAssurance?'assurance':'normal',med,tier.dc,useMedicineAssurance?undefined:rollD20(),fixed);
      const deg=check.degree;
      const medicBonus = medicHealingBonus(activeCombatant, tier.dc);
      const heal = forensicMedicineHealing(activeCombatant,
        deg === 'criticalSuccess' ? rollFormula('4d8').total + tier.bonus + medicBonus : deg === 'success' ? rollFormula('2d8').total + tier.bonus + medicBonus : 0)+medicineHealingBonus(ally,deg);
      if (heal > 0) healCombatant(ally.id, heal);
      let hurt = 0;
      if (deg === 'criticalFailure') {
        hurt = rollFormula('1d8').total;
        applyDamageToCombatant(ally.id, hurt, 'untyped', false, 'Battle Medicine');
      }
      setCombatants((prev) =>
        prev.map((c) =>
          c.id === activeCombatant.id
            ? medicOverride
              ? spendMedicImmunityOverride(c)
              : { ...c, ...recordBattleMedicineImmunity(c,ally,round) }
            : c
        )
      );
      pushLog({
        actorName: activeCombatant.name,
        side: 'pc',
        action: 'Battle Medicine (1◆)',
        detail: `Medicine ${check.total}${useMedicineAssurance?' (Assurance)':''} vs DC ${tier.dc} → ${degreeLabel(deg)}${heal > 0 ? ` (+${heal} HP to ${ally.name})` : ''}${hurt > 0 ? ` (${ally.name} takes ${hurt} damage)` : ''}${medicBonus && heal > 0 ? ` (includes +${medicBonus} Medic)` : ''}. ${medicOverride ? 'Medic Dedication ignored their immunity.' : `${ally.name} is immune to this medic's Battle Medicine for ${shortBattleMedicineImmunity(ally)||forensicMedicine(activeCombatant)?'1 hour':'a day'}.`}`,
        degree: deg,
      });
      return;
    }

    if (key === 'custom_active' && feat.customRule?.rollType === 'none' && !feat.customRule.damageFormula && !feat.customRule.conditionName) {
      const cost = feat.customRule.actions;
      if (typeof cost === 'number') { if (!canPay(activeCombatant,cost)) return; spendActions(activeCombatant.id,cost); }
      pushLog({ actorName: activeCombatant.name, side: 'pc', action: feat.name, detail: 'Manual adjudication: '+(feat.rulesText ?? feat.customRule.notes) });
      setAdjNote(feat.name+': '+(feat.rulesText ?? feat.customRule.notes));
      setShowAdjudicate(true);
      return;
    }
    if (!target) {
      pushLog({ actorName: activeCombatant.name, side: 'pc', action: feat.name, detail: 'Tap an enemy token on the Flip-Mat first.' });
      return;
    }

    const flourish=['hunted_shot','flurry_of_blows','vicious_swing','slam_down'].includes(key??'')||(feat.traits??[]).includes('flourish');
    if(flourish&&activeCombatant.flourishUsed){pushLog({actorName:activeCombatant.name,side:'pc',action:feat.name,detail:'Only one flourish per turn.'});return;}
    if(activeCombatant.finisherUsed&&['vicious_swing','double_slice','slam_down','intimidating_strike','hunted_shot','flurry_of_blows','confident_finisher','spellstrike'].includes(key??'')){pushLog({actorName:activeCombatant.name,side:'pc',action:feat.name,detail:'No further attack actions after a finisher.'});return;}
    const markFlourish=()=>setCombatants(prev=>prev.map(c=>c.id===activeCombatant.id?{...c,flourishUsed:true}:c));
    const combined=(label:string,weapons:WeaponAttack[],cost:number,sameMAP=false,precisionOnce=false)=>{
      if(!canPay(activeCombatant,cost)||weapons.length!==2)return false;
      const activity=label.toLowerCase().replace(/ /g,'-') as PairedActivityId;
      const geometry=boardStrikeGeometry();
      if(geometry.strike&&!pairedActivityIssues(storedCombatants,activity,activeCombatant.id,target.id,weapons.map(w=>w.id),geometry.strike).length){
        return dispatchBoardTransaction(pairedActivityRequest('board:activity:'+(++pilotSequence.current),activity,activeCombatant.id,target.id,weapons.map(w=>w.id)),geometry);
      }
      const dist=creatureDistanceFt(activeCombatant,target);
      if(weapons.some(w=>!weaponReady(activeCombatant,w)||(w.isRanged?dist>(strikeRangeIncrement(activeCombatant,w)??60)*6:!withinCreatureReach(activeCombatant,target,meleeReachFt(activeCombatant,w)))||w.reload>0&&w.loaded===false))return false;
      const scoped=sameMAP?resolveScopedModifier(activeCombatant,'double-slice-second',weapons[1]):undefined;
      if(scoped&&(scoped.provenance==='unsupported'||scoped.provenance==='not-granted'))return false;
      const hits:DamagePacket[][]=[],persistent:DamageComponent[]=[];let crit=false,allCrit=true;
      const collectDamage=(ps:DamagePacket[],pd:DamageComponent[],c:boolean)=>{hits.push(ps);persistent.push(...pd);crit||=c;allCrit&&=c;};
      let firstAttempt:TurnWeaponAttempt|undefined,firstRolled=false;
      const first=executeStrike(activeCombatant,target,weapons[0],{actionCost:cost,skipHeroPrompt:true,collectDamage,onWeaponAttempt:attempt=>{firstAttempt=attempt;},onAttackRoll:()=>{firstRolled=true;},labelOverride:label+' (1st)'});
      if(!first)return false;
      const secondActor={...consumeFeintAttackEffects(activeCombatant,target.id,!weapons[0].isRanged),lastWeaponStrikeRound:countsAsWeaponStrike(weapons[0])?round:activeCombatant.lastWeaponStrikeRound,weaponAttemptsThisTurn:firstAttempt?recordWeaponAttempt(activeCombatant,firstAttempt):activeCombatant.weaponAttemptsThisTurn,conditions:firstRolled?consumeMonsterHunterReward(consumeGuidance(removeCondition(activeCombatant.conditions,'Sure Strike')),'Monster Hunter',target.id):removeCondition(activeCombatant.conditions,'Sure Strike'),devisedRoll:devisedForStrike(activeCombatant,target.id,weapons[0])!==undefined?null:activeCombatant.devisedRoll,devisedTargetId:devisedForStrike(activeCombatant,target.id,weapons[0])!==undefined?undefined:activeCombatant.devisedTargetId,hunterHitRound:hits.length?round:activeCombatant.hunterHitRound,hunterHits:hits.length?(activeCombatant.hunterHitRound===round?(activeCombatant.hunterHits??0):0)+1:activeCombatant.hunterHits};
      executeStrike(secondActor,firstRolled?{...target,conditions:consumeMonsterHunterReward(target.conditions,'Monster Warden',activeCombatant.id)}:target,weapons[1],{actionCost:0,mapOverride:activeCombatant.attacksThisTurn+(sameMAP?0:1),attackBonusMod:scoped?.total??0,skipHeroPrompt:true,collectDamage,labelOverride:label+' (2nd)'});
      if(hits.length){const packets=combineStrikePackets(hits,precisionOnce);applyDamageToCombatant(target.id,packets.reduce((n,p)=>n+p.amount,0),weapons[0].damageType,crit,label,{packets,persistent,attackerId:activeCombatant.id,physicalAttack:true,strike:true,criticalAttack:allCrit});}
      if(label!=='Double Slice')markFlourish();
      return true;
    };
    if (key === 'vicious_swing' && canPay(activeCombatant,2) && meleeWpn) {
      dispatchBoardTransaction(viciousSwingRequest('board:vicious:'+(++pilotSequence.current),activeCombatant.id,target.id,meleeWpn.id),boardStrikeGeometry());
    } else if (key === 'twin_feint') {
      if(!canPay(activeCombatant,2))return;
      const weapons=activeCombatant.weapons.filter(w=>canDualWield(w)&&weaponReady(activeCombatant,w)&&activeCombatant.heldWeaponHands?.[w.id]===1).slice(0,2);
      const geometry=boardStrikeGeometry();
      const issues=geometry.strike?pairedActivityIssues(storedCombatants,'twin-feint',activeCombatant.id,target.id,weapons.map(w=>w.id),geometry.strike):['Missing Strike geometry'];
      if(issues.length){pushLog({actorName:activeCombatant.name,side:'pc',action:'Twin Feint unavailable',detail:issues.join('; ')});return;}
      dispatchBoardTransaction(pairedActivityRequest('board:twin-feint:'+(++pilotSequence.current),'twin-feint',activeCombatant.id,target.id,weapons.map(w=>w.id)),geometry);
    } else if (key === 'double_slice' && activeActionsRemaining >= 2 && meleeWpn) {
      // Double Slice: one Strike with each of two melee weapons, both at the current MAP; -2 on the second unless it is agile.
      const melee = activeCombatant.weapons.filter(w=>canDualWield(w)&&weaponReady(activeCombatant,w));
      if (melee.length < 2) {
        pushLog({ actorName: activeCombatant.name, side: 'pc', action: 'Double Slice', detail: 'Requires a melee weapon in each hand.' });
        return;
      }
      combined('Double Slice',melee.slice(0,2),2,true,true);
    } else if (key === 'slam_down' && activeActionsRemaining >= 2 && meleeWpn) {
      if(executeStrike(activeCombatant, target, meleeWpn, { actionCost: 2, autoTripOnHit: true, labelOverride: 'Slam Down' })&&flourish)markFlourish();
    } else if (key === 'intimidating_strike' && canPay(activeCombatant,2) && meleeWpn) {
      dispatchBoardTransaction(intimidatingStrikeRequest('board:intimidating:'+(++pilotSequence.current),activeCombatant.id,target.id,meleeWpn.id),boardStrikeGeometry());
    } else if (key === 'hunt_prey' && activeActionsRemaining >= 1) {
      if(activeCombatant.className?.trim().toLowerCase()!=='ranger'||!canPay(activeCombatant,1))return;
      if(hasCondition(activeCombatant,'Raging')){pushLog({actorName:activeCombatant.name,side:'pc',action:'Hunt Prey',detail:'Concentrate actions require a valid exception while raging.'});return;}
      // Hidden targets can still be heard. Do not use a guessed square or
      // omniscient board knowledge as proof of perception; tracking is manual.
      if(unseenStateFor(target,activeCombatant)==='undetected'||checkCreatureLine(activeCombatant,target,tileMap).blocked){
        setAdjNote('Hunt Prey requires seeing, hearing, or tracking the creature. Establish that prerequisite before designating this prey.');
        setShowAdjudicate(true);return;
      }
      spendActions(activeCombatant.id, 1);
      setCombatants(prev=>designateRangerPrey(prev,activeCombatant.id,target.id));
      pushLog({ actorName: activeCombatant.name, side: 'pc', action: 'Hunt Prey (1◆)', detail: `Designated ${target.name} as Hunted Prey!` });
      if(hasRangerMonsterHunter(activeCombatant))openHuntRecall(activeCombatant.id,target.id);
    } else if (key === 'hunted_shot' && activeActionsRemaining >= 1 && feat.name.toLowerCase() === 'twin takedown') {
      const melee = activeCombatant.weapons.filter(w=>canDualWield(w)&&weaponReady(activeCombatant,w)&&activeCombatant.heldWeaponHands?.[w.id]===1);
      if (!hasActionGrant(activeCombatant,'activity:twin-takedown')||activeCombatant.shieldHeld||melee.length < 2 || target.id !== activeCombatant.huntedPreyId) { pushLog({ actorName: activeCombatant.name, side: 'pc', action: feat.name, detail: 'Requires two melee weapons and your hunted prey.' }); return; }
      combined('Twin Takedown',melee.slice(0,2),1);
    } else if (key === 'hunted_shot' && activeActionsRemaining >= 1 && rangedWpn) {
      if (!hasActionGrant(activeCombatant,'activity:hunted-shot')||target.id !== activeCombatant.huntedPreyId) { pushLog({ actorName: activeCombatant.name, side: 'pc', action: feat.name, detail: 'Select your hunted prey.' }); return; }
      if(rangedWpn.reload!==0)return;
      combined('Hunted Shot',[rangedWpn,rangedWpn],1);
    } else if (key === 'flurry_of_blows' && activeActionsRemaining >= 1) {
      const flurryOptions=activeCombatant.weapons.filter(w=>monkFlurryWeaponEligible(activeCombatant,w)&&weaponReady(activeCombatant,w)&&!stanceStrikeProblem(activeCombatant,w));
      const unarmed=flurryOptions.find(w=>w.requiresStance)??flurryOptions[0];
      if(!unarmed){pushLog({actorName:activeCombatant.name,side:'pc',action:feat.name,detail:'Requires an unarmed attack or eligible Monastic Weaponry.'});return;}
      combined('Flurry of Blows',[unarmed,unarmed],1);
    } else if (key === 'confident_finisher' && activeActionsRemaining >= 1) {
      const distance=creatureDistanceFt(activeCombatant,target);
      const finisherWeapon=activeCombatant.weapons.find(w=>preciseStrikeWeaponEligible(activeCombatant,w,distance)&&validateStrike(activeCombatant,target,w,combatants,tileMap,1,false).allowed);
      if(!hasCondition(activeCombatant,'Panache')||!finisherWeapon){pushLog({actorName:activeCombatant.name,side:'pc',action:feat.name,detail:'Requires Panache and a ready agile or finesse melee attack, or eligible Flying Blade attack within its first increment.'});return;}
      if(executeStrike(activeCombatant,target,finisherWeapon,{actionCost:1,bonusPrecisionDice:swashbucklerPrecision(activeCombatant.level,true),halfPrecisionOnFail:true,labelOverride:'Confident Finisher'}))setCombatants(prev=>prev.map(c=>c.id===activeCombatant.id?{...c,finisherUsed:true,conditions:removeCondition(c.conditions,'Panache')}:c));
    } else if (key === 'spellstrike' && activeActionsRemaining >= 2 && meleeWpn) {
      if(!buildCastOptions(activeCombatant).some(eligibleSpellstrike)){pushLog({actorName:activeCombatant.name,side:'pc',action:'Spellstrike',detail:'No eligible spell attack available.'});return;}
      if(!withinCreatureReach(activeCombatant,target,meleeReachFt(activeCombatant,meleeWpn))||checkCreatureLine(activeCombatant,target,tileMap,meleeReachFt(activeCombatant,meleeWpn),true).blocked)return;
      setSpellstrikeTarget({actorId:activeCombatant.id,targetId:target.id,weaponId:meleeWpn.id});
      setActionQuery(DEFAULT_ACTION_LIST_QUERY);setActionTab('spells');
    } else if (key === 'devise_stratagem' && activeActionsRemaining >= 1) {
      if(activeCombatant.devisedRound===round||!canPay(activeCombatant,1))return;
      if(checkLineAndCover(activeCombatant.x,activeCombatant.y,target.x,target.y,tileMap).blocked)return;
      const preRoll = rollD20();
      spendActions(activeCombatant.id, 1);
      setCombatants((prev) => prev.map((c) => (c.id === activeCombatant.id ? { ...c, devisedRoll: preRoll,devisedTargetId:target.id,devisedThisTurn:true,devisedRound:round,stratagemMode:activeCombatant.className?.toLowerCase()==='investigator'?'pending':'attack',stratagemUseInt:true } : c)));
      pushLog({ actorName: activeCombatant.name, side: 'pc', action: 'Devise a Stratagem (1◆)', detail: `Pre-rolled d20 = ${preRoll} for your next Strike against ${target.name}!` });
    } else if (key === 'exploit_vulnerability' && activeActionsRemaining >= 1) {
      dispatchBoardTransaction(exploitRequest('board:exploit:'+(++pilotSequence.current),activeCombatant.id,target.id),boardStrikeGeometry());
    } else if (key === 'custom_active' && feat.customRule) {
      const cr = feat.customRule;
      const cost = typeof cr.actions === 'number' ? cr.actions : 0;
      if (!canPay(activeCombatant,cost)) return;
      spendActions(activeCombatant.id, cost);
      if (cr.damageFormula) {
        const dmg = rollFormula(cr.damageFormula).total;
        const dmgType = cr.damageType ?? 'force';
        const col = vfxColorForDamageType(dmgType);
        spawnVfx({kind:'damage_icons',fromX:activeCombatant.x,fromY:activeCombatant.y,toX:target.x,toY:target.y,color:col.primary,secondaryColor:col.secondary,damageType:dmgType,affectedCells:cellsForCombatant(target),diceCount:Math.max(1,countFormulaDice(cr.damageFormula))},760);
        applyDamageToCombatant(target.id, dmg, dmgType, false, feat.name);
      }
      if (cr.conditionName) {
        setCombatants((prev) =>
          prev.map((c) =>
            c.id === target.id ? { ...c, conditions: addOrUpdateCondition(c.conditions, { name: cr.conditionName!, value: cr.conditionValue ?? 1 }) } : c
          )
        );
      }
      pushLog({ actorName: activeCombatant.name, side: 'pc', action: feat.name, detail: cr.notes });
    }
  };
  return { castElementalBlast, startRage, handleClassFeat };
}
