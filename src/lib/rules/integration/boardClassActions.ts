import type {InfusionPick} from './weaponInfusion';
import {ownsKnownWeaknesses,withStratagemRoll} from './monsterHunter';
import {isFlankedBy} from '../combat/defensiveGeometry';
import {bespellRow,bespellDamageTypes,bespellIssue,bespellStrikesRequest} from './bespellStrikes';
import {CHANNEL_SMITE,channelSmiteDamage,channelSmiteSlots} from './vitalityRiders';
import {strikeIntoManeuverIssue,strikeIntoManeuverRequest} from './strikeIntoManeuver';
import {SLAM_DOWN} from './ordinaryAthleticsActions';
import {RESTORATIVE_STRIKE,restorativeAllies,strikeVariantsOf,strikeVariantIssue,strikeVariantRequest} from './strikeVariants';
import {spellshapeName,spellshapeAction,spellshapeKind,spellshapeCost,ownsSpellshapeChoice} from './spellshapes';
import {curseboundProblem} from '../../oracleClass';
import {applicablePoisons,applyPoisonIssue,applyPoisonRequest,poisonableWeapons,POISON_WEAPON,SIMPLE_POISON,simplePoisonsLeft} from './injuryPoison';
import {personOfInterestReady,personOfInterestRequest,personOfInterestMarked} from './personOfInterest';
import {desperatePrayerReady,desperatePrayerRequest} from './desperatePrayer';
import {evenTheOddsReady,evenTheOddsRequest} from './evenTheOdds';
import {raiseSymbolIssue,raiseSymbolRequest} from './raiseSymbol';
import {isTimberSentinelFeat} from './nativeTimberSentinel';
import {isFreshProduceFeat} from './nativeFreshProduce';
import {isOceansBalmFeat} from './nativeOceansBalm';
import {saveImpulseKinds,saveImpulseDefinition,type SaveImpulseKind} from './kineticistSaveImpulses';
import type {PlayerSaveChoice} from './playerSaveAbilities';
import {applyCombatConditionGrants,settleCombatConditionGrants} from './combatConditionGrants';
import {applyCombatHealing} from './combatHealing';
import {stumblingFeintAvailable} from './monkSkillPrelude';
import {stunningBlowsAvailable} from './stunningBlows';
import {investigationCheckModifier} from './investigatorLead';
import {getTargetVisibilityState} from '../combat/visibility';
import {administerRequest} from './recoveryActions';
import {repelRequest} from './armedDefense';
import {revivifyingMutagenRequest,regurgitateMutagenRequest,regurgitateMutagenIssue} from './revivifyingMutagen';
import {handleAdditionalClassAction} from './boardAdditionalClassActions';
import {ownsSpellshape,type SpellshapeMode} from '../spellcasting/wizardSpellshape';
import {battleMedicineRequest,ownsNativeBattleMedicine} from './nativeBattleMedicine';
import {previewBattleMedicine,planBattleMedicine,settleBattleMedicineUse} from './battleMedicinePlan';
import {createBoardBlast} from './boardElementalBlast';
import {grantCombatTemporaryHp,expireCombatTemporaryHp} from './combatTemporaryHp';
import {exploitRequest} from './thaumaturgeActions';
import {isClassStance,stanceStrikeProblem} from '../../earlyClassFeatures';
import {classStanceRequest} from './classStanceActions';
import {consumeFeintAttackEffects} from './feintAttackEffects';
import {combatActionRestrictions} from './combatConditionProjection';
import {meleeReachFt} from '../combat/sizeEffects';
import {rangedSpellstrikeEligible} from './magusVolatileSpark';
import {isArchetypeSpellstrikeOnly} from './spellCastResources';
import {creatureDistanceFt,withinCreatureReach} from '../combat/gridGeometry';
import {checkCreatureLine} from '../combat/visibility';
import type {Combatant,CombatEncounterData,CombatLogEntry,DamagePacket,DamageComponent,DarknessZone,GridTile,ImportedFeat,MapLightSource,PendingHeroReroll,SpellEntry,TurnWeaponAttempt,WeaponAttack} from '../../../types/pf2e';
import type {PlayerActionKind} from '../../playerRules';
import {devisedForStrike,forensicMedicine,knownKineticElements,consumeGuidance,weaponReady,combineStrikePackets,swashbucklerPrecision,eligibleSpellstrike,monkFlurryWeaponEligible,preciseStrikeWeaponEligible,strikeRangeIncrement,designateRangerPrey,hasRangerMonsterHunter} from '../../playerRules';
import {cannotAct,hasCondition,removeCondition,resolveRolledEffectSave,unseenStateFor} from '../../combatEngine';
import {rollD20,rollFormula,degreeLabel} from '../../pf2eRules';
import {buildCastOptions,type CastOption} from '../../spellcasting';
import {hasActionGrant} from '../imports/actionGrants';
import {shortBattleMedicineImmunity} from '../exploration/medicineFeats';
import {resolveScopedModifier} from '../imports/scopedModifiers';
import {SUDDEN_CHARGE} from './suddenCharge';
import {recordedDragonRageType,hasMomentOfClarity,canQuickTemper,elementalRageChoices,hasBarbarianFeat,canSecondWind,applyRageFatigue,shakeItOffReduction,lowerFrightened,superstitionRageHealing} from '../../playerRules';
import {rageInstinctText,hasDedicationBlast} from './dedicationCombatEffects';
import {heldMeleePair,heldSlicePair} from './pairedHandOwnership';
import {pairedActivityIssues,type PairedActivityId} from './pairedActivities';
import {extravagantParryRequest} from './basicCombatRegistry';
import {finisherRequest,reboundingTossRequest,twoTargetStrikesRequest} from './basicCombatActions';
import {directlyBehind} from './pairedActivities';
import {sleekRepositionAvailable} from './strikeFeatEligibility';
import {CONFIDENT_FINISHER,UNBALANCING_FINISHER,RETREATING_FINISHER} from './swashbucklerFinishers';
import {BLEED_OUT,featSpellProgramReady,featSpellProgramRequest} from './featSpellProgram';
import {pairedActivityRequest,duelingParryRequest,twinParryRequest,exactingStrikeRequest,fighterShieldGripRequest,devotedGuardianRequest,anointAllyRequest,unitedAssaultRequest,combatAssessmentRequest,fighterManeuverStrikeRequest,combatGrabRequest,assistingShotRequest,viciousSwingRequest,intimidatingStrikeRequest,snaggingStrikeRequest,lungeStrikeRequest,pointBlankStanceRequest,huntersAimRequest,goblinSongRequest,catfolkDanceRequest,graspingReachRequest,scamperRequest} from './basicCombatActions';
import {bonMotRequest,fascinatingPerformanceRequest,dirtyTrickRequest,noCauseForAlarmRequest,noCauseForAlarmTargets} from './socialSkillActions';
import {scamperReachableCells} from './ancestryActions';
import {graspingReachWeaponEligible,graspingReachSelection} from '../../ancestryFeatEffects';
import {consumeMonsterHunterReward} from './monsterHunter';
import {recordWeaponAttempt,countsAsWeaponStrike} from './weaponHistory';
import {validateStrike} from './strikeCheck';
import type {GroundGeometry} from './groundMovement';
import type {ActionRequest} from '../core/contracts';
import {DEFAULT_ACTION_LIST_QUERY,type ActionListQuery} from '../../rulesFilter';
import type {BoardMoveMode,ChargePreviewDraft} from './combatTargetingPreview';
import {vfxColorForDamageType,type CombatVfxEvent} from '../../../components/CombatVfxLayer';
import {cellsForCombatant,countFormulaDice} from '../combat/attackVfx';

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
type BlastChoice = {actorId:string;channel:boolean;targetId:string|null;infusion?:InfusionPick};
type RageChoice = {actorId:string;free:boolean};
type MedicineChoice = {actorId:string;targetId:string;feat:ImportedFeat};
type SpellstrikeTarget = {actorId:string;targetId:string;weaponId:string};
export interface BoardClassContext {
  activeCombatant: Combatant | null | undefined;
  blastChoice: BlastChoice | null;
  tryNativeAbility?:(choice:PlayerSaveChoice)=>boolean;
  tryNativeDamageFeat?:(featId:string,targetId:string)=>boolean;
  tryNativeBlast?:(choice:import('./nativeElementalBlast').BlastActionChoice,targetId:string)=>boolean;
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
  applyDamageToCombatant: (id: string, damage: number, type: string, crit?: boolean, source?: string, extra?: {magical?:boolean;attackerId?:string;criticalAttack?:boolean;packets?:DamagePacket[];persistent?:DamageComponent[];physicalAttack?:boolean;strike?:boolean;damageSource?:import('../imports/monsterDamageDefenses').DamageSourceContext}) => number;
  pushLog: PushLog;
  setRageChoice: (choice: RageChoice | null) => void;
  pendingHeroReroll: PendingHeroReroll | null;
  initiateSpellCast: (spell: SpellEntry | CastOption, actionOverride?: 1|2|3, slotRank?:number) => void;
  selectedTarget: Combatant | null | undefined;
  activeActionsRemaining: number;
  boardStrikeGeometry: () => GroundGeometry;
  setChargeDraft: (draft: ChargePreviewDraft | null) => void;
  setMoveMode: (mode: BoardMoveMode) => void;
  spellshapeActive:SpellshapeMode|null;
  setSpellshapeActive:(mode:SpellshapeMode|null)=>void;
  medicineChoice: MedicineChoice | null;
  setMedicineChoice: (choice: MedicineChoice | null) => void;
  healCombatant: (id: string, amount: number) => void;
  storedCombatants: Combatant[];
  dispatchBoardTransaction: (request: ActionRequest, geometry: GroundGeometry) => boolean;
  pilotSequence: {current:number};
  executeStrike: (attacker:Combatant,target:Combatant,weapon:WeaponAttack,options?:StrikeOptions) => boolean;
  round: number;
  /** Campaign elapsed time, when available. */
  nowSeconds?:number;
  setSpellstrikeTarget: (target: SpellstrikeTarget | null) => void;
  setActionQuery: (query: ActionListQuery) => void;
  setActionTab: (tab: 'spells'|'strikes') => void;
  openHuntRecall: (actorId:string,targetId:string)=>void;
  spawnVfx: (fx: Omit<CombatVfxEvent, 'id'>, durationMs?: number) => void;
  /** Player choice dialog (several eligible weapons, squares, ...). */
  startAreaAim:(ability:import('./playerSaveAbilities').AreaAbility)=>void;
  setBoardChoice?:(choice:import('../../../components/useTacticalBoardPresentationState').BoardChoice|null)=>void;
}

/** Existing active class features; prefer resolver transactions when supported. */
const SPELLSHAPE_KEYS:Readonly<Record<string,SpellshapeMode|undefined>>={reach_spell:'reach',widen_spell:'widen',conceal_spell:'conceal',nonlethal_spell:'nonlethal',energy_ablation:'energy-ablation',melodious_spell:'melodious',elemental_defense:'elemental-defense',vampiric_spell:'vampiric-spell',divine_infusion:'divine-infusion',cast_down:'cast-down',snowdrift_spell:'snowdrift',in_tune:'in-tune',restorative_strike:'restorative-strike',tender_ministrations:'tender-ministrations'};
export function createBoardClassActions({ setBoardChoice, startAreaAim, activeCombatant, blastChoice, tryNativeBlast, tryNativeDamageFeat, tryNativeAbility, canPay, combatants, tileMap, setAdjNote, setShowAdjudicate, spendActions, setCombatants, setBlastChoice, encounter, lightSources, darknessZones, applyDamageToCombatant, pushLog, setRageChoice, pendingHeroReroll, initiateSpellCast, selectedTarget, activeActionsRemaining, boardStrikeGeometry, setChargeDraft, setMoveMode, spellshapeActive, setSpellshapeActive, medicineChoice, setMedicineChoice, healCombatant, storedCombatants, dispatchBoardTransaction, pilotSequence, executeStrike, round, nowSeconds, setSpellstrikeTarget, setActionQuery, setActionTab, openHuntRecall, spawnVfx }: BoardClassContext) {
  const castElementalBlast=createBoardBlast({activeCombatant,blastChoice,tryNativeBlast,canPay,combatants,tileMap,setAdjNote,setShowAdjudicate,spendActions,setCombatants,setBlastChoice,encounter,lightSources,darknessZones,applyDamageToCombatant,pushLog,spawnVfx,round});
  const startRage=(mode:'normal'|'spirit'|'dragon'|'giant'|'elemental'='normal',damageType?:string,free=false,secondWind=false)=>{
    const actor=activeCombatant;if(!actor||cannotAct(actor)||hasCondition(actor,'Raging')||hasCondition(actor,'Fatigued')||free&&(!actor.quickTemperAvailable||!canQuickTemper(actor.heavyArmor,actor.conditions))||!free&&!canPay(actor,1))return;
    const instinct=rageInstinctText(actor);
    if(mode==='spirit'&&!/spirit/i.test(instinct)||mode==='dragon'&&(!damageType||damageType!==recordedDragonRageType(instinct))||mode==='giant'||mode==='elemental'&&(!damageType||!elementalRageChoices(actor).includes(damageType))||mode!=='elemental'&&elementalRageChoices(actor).length>0||secondWind&&!canSecondWind(actor))return;
    const rageTemp=(actor.rageTempCooldown??0)>0&&!secondWind?0:Math.max(0,actor.level+(actor.conMod??0));
    const healing=superstitionRageHealing(actor,rageTemp);
    if(!free)spendActions(actor.id,1);
    setCombatants(prev=>{
      const healed=healing>0?applyCombatHealing(prev,actor.id,healing).state:prev;
      return healed.map(c=>{
      if(c.id!==actor.id)return c;
      const raging={name:'Raging' as const,durationRounds:10,expiresAt:'start' as const};
      const accept=rageTemp>0&&rageTemp>=c.tempHp;
      const granted=applyCombatConditionGrants(c,[raging],undefined,undefined,false,nowSeconds);
      const next=accept?{...grantCombatTemporaryHp(granted,rageTemp,'rage:'+c.id,true,{name:raging.name}),rageTempHp:true}:granted;
      return {...next,quickTemperAvailable:false,rageDamageMode:mode,rageDamageType:damageType,rageSecondWind:secondWind,superstitionHealCooldown:healing>0?100:c.superstitionHealCooldown};
      });
    });
    setRageChoice(null);pushLog({actorName:actor.name,side:'pc',action:free?'Quick-Tempered':'Rage',detail:'Rage: '+mode+'; '+rageTemp+' temporary HP.'+(healing?' Superstitious Resilience heals '+healing+' HP.':'')});
  };
  const handleClassFeat = (feat: ImportedFeat,chosenMedicineDC?:number,useMedicineAssurance=false) => {
    if(pendingHeroReroll)return;
    if (!activeCombatant || activeCombatant.side !== 'pc') return;
    const key = feat.combatActionKey;
    if(cannotAct(activeCombatant))return;
    if(isTimberSentinelFeat(feat)){
      if(!canPay(activeCombatant,2))return;
      startAreaAim({kind:'timber-sentinel'});
      return;
    }
    if(isFreshProduceFeat(feat)){
      const recipient=selectedTarget??activeCombatant;
      if(!canPay(activeCombatant,1)||!tryNativeAbility?.({kind:'fresh-produce',targetId:recipient.id})){setAdjNote('Fresh Produce requires an active wood aura, free hand and an ally in the aura.');setShowAdjudicate(true);}
      return;
    }
    if(isOceansBalmFeat(feat)){
      const recipient=selectedTarget??activeCombatant;
      if(!canPay(activeCombatant,1)||!tryNativeAbility?.({kind:'oceans-balm',targetId:recipient.id})){setAdjNote('Ocean’s Balm requires a willing living creature within touch range, active aura and a free hand.');setShowAdjudicate(true);}
      return;
    }
    const impulseKinds=saveImpulseKinds(feat);
    if(impulseKinds.length){
      if(!canPay(activeCombatant,impulseKinds.includes('scorching-column')?3:2)||!activeCombatant.kineticAuraActive){setAdjNote(feat.name+' needs an active kinetic aura and enough actions.');setShowAdjudicate(true);return;}
      const clock={encounterId:encounter.id,round},labels:Partial<Record<SaveImpulseKind,string>>={'tidal-hands':'One 30-foot cone','tidal-hands-split':'Two separate 15-foot cones','shard-strike-shards':'A 15-foot cone of shards','shard-strike-spines':'A 30-foot line of spines','tumbling-lumber':'Second row of logs to the right','tumbling-lumber-left':'Second row of logs to the left'};
      const aimWith=(kind:SaveImpulseKind)=>{
        const metals=kind.startsWith('shard-strike-')?(['acid','electricity','piercing'] as const).filter(metalType=>!!saveImpulseDefinition(activeCombatant,clock,{kind,metalType})):[];
        if(!metals.length||!setBoardChoice){startAreaAim({kind});return;}
        setBoardChoice({title:'Retaliate with metal?',options:[...metals.map(m=>({label:'Yes, '+m+' damage'})),{label:'No'}],onPick:i=>startAreaAim({kind,...(metals[i]?{metalType:metals[i]}:{})})});
      };
      if(impulseKinds.length>1)setBoardChoice?.({title:feat.name,options:impulseKinds.map(k=>({label:labels[k]??k})),onPick:i=>aimWith(impulseKinds[i])});
      else aimWith(impulseKinds[0]);
      return;
    }
    if(handleAdditionalClassAction(feat,activeCombatant,{boardStrikeGeometry,selectedTarget,encounter,tileMap,lightSources,darknessZones,storedCombatants,setCombatants,pushLog,round,dispatchBoardTransaction,pilotSequence,setBoardChoice,startAreaAim}))return;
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
    if(key==='bleed_out'){
      if(selectedTarget&&selectedTarget.side!==activeCombatant.side&&!selectedTarget.defeated&&featSpellProgramReady(activeCombatant,BLEED_OUT))
        dispatchBoardTransaction(featSpellProgramRequest('board:bleed-out:'+(++pilotSequence.current),activeCombatant.id,BLEED_OUT,selectedTarget.id),boardStrikeGeometry());
      return;
    }
    if(key==='desperate_prayer'){
      if(desperatePrayerReady(activeCombatant,boardStrikeGeometry().strike?.turnOwnerId))
        dispatchBoardTransaction(desperatePrayerRequest('board:desperate-prayer:'+(++pilotSequence.current),activeCombatant.id),boardStrikeGeometry());
      return;
    }
    // Restorative Strike heals first (chosen like a spellshape below), then makes its Strike.
    const variants=strikeVariantsOf(feat).filter(v=>v.id!==RESTORATIVE_STRIKE||hasCondition(activeCombatant,'Restorative Strike'));
    if(variants.length){const playVariant=(variant:(typeof variants)[number])=>{
      const turnOwnerId=boardStrikeGeometry().strike?.turnOwnerId;
      const weapons=selectedTarget&&canPay(activeCombatant,variant.cost)?activeCombatant.weapons.filter(w=>!strikeVariantIssue(variant.id,activeCombatant,selectedTarget,w,'ordinary',turnOwnerId)&&validateStrike(activeCombatant,selectedTarget,w,combatants,tileMap,variant.cost,false).allowed):[];
      const go=(w:WeaponAttack,ally?:string,slot?:string)=>{if(selectedTarget)dispatchBoardTransaction(strikeVariantRequest('board:strike-variant:'+(++pilotSequence.current),activeCombatant.id,variant.id,selectedTarget.id,w.id,ally,slot),boardStrikeGeometry());};
      const strike=(w:WeaponAttack)=>{
        if(variant.id===CHANNEL_SMITE){
          const slots=channelSmiteSlots(activeCombatant);
          if(slots.length===1||!setBoardChoice)go(w,undefined,slots[0].key);
          else setBoardChoice({title:variant.source.name,text:'Which spell do you expend? It is spent even if the Strike misses.',options:slots.map(s=>({label:(s.spell==='heal'?'Heal':'Harm')+', rank '+s.rank+(selectedTarget&&!channelSmiteDamage(activeCombatant,selectedTarget,s.key).length?' (does not hurt '+selectedTarget.name+')':'')})),onPick:i=>go(w,undefined,slots[i].key)});
          return;
        }
        const allies=variant.id===RESTORATIVE_STRIKE&&selectedTarget?restorativeAllies(combatants,activeCombatant,selectedTarget):[];
        if(!allies.length||!setBoardChoice){go(w);return;}
        setBoardChoice({title:variant.source.name,text:'If the Strike hits, who else regains the same Hit Points?',options:[...allies.map(a=>({label:a.name+' ('+a.currentHp+'/'+a.maxHp+' HP)'})),{label:'No one'}],onPick:i=>go(w,allies[i]?.id)});
      };
      if(!weapons.length){setAdjNote(variant.source.name+': '+(selectedTarget?activeCombatant.weapons.map(w=>strikeVariantIssue(variant.id,activeCombatant,selectedTarget,w,'ordinary',turnOwnerId)).find(Boolean)??'no weapon can make this Strike now':'select a target first')+'.');setShowAdjudicate(true);}
      else if(weapons.length===1||!setBoardChoice)strike(weapons[0]);
      else setBoardChoice({title:variant.source.name,text:'Choose the weapon for this Strike.',options:weapons.map(w=>({label:w.name})),onPick:i=>strike(weapons[i])});
      };
      if(variants.length===1||!setBoardChoice)playVariant(variants[0]);
      else setBoardChoice({title:feat.name,options:variants.map(v=>({label:v.version??v.source.name})),onPick:i=>playVariant(variants[i])});
      return;
    }
    const bespell=bespellRow(feat.name);
    if(bespell){
      const turnOwnerId=boardStrikeGeometry().strike?.turnOwnerId,types=bespellDamageTypes(activeCombatant,bespell);
      const weapons=activeCombatant.weapons.filter(w=>!bespellIssue(activeCombatant,w.id,types[0],turnOwnerId,bespell));
      if(!weapons.length){setAdjNote(bespell.source.name+': '+(bespellIssue(activeCombatant,activeCombatant.weapons[0]?.id,types[0],turnOwnerId,bespell)??'no weapon available')+'.');setShowAdjudicate(true);return;}
      const go=(w:WeaponAttack,type:string)=>dispatchBoardTransaction(bespellStrikesRequest('board:bespell:'+(++pilotSequence.current),activeCombatant.id,w.id,type,bespell),boardStrikeGeometry());
      const pickType=(w:WeaponAttack)=>types.length===1||!setBoardChoice?go(w,types[0]):setBoardChoice({title:bespell.source.name,text:'Choose the damage type.',options:types.map(t=>({label:t})),onPick:i=>go(w,types[i])});
      if(weapons.length===1||!setBoardChoice)pickType(weapons[0]);
      else setBoardChoice({title:bespell.source.name,text:'Choose the weapon or unarmed attack.',options:weapons.map(w=>({label:w.name})),onPick:i=>pickType(weapons[i])});
      return;
    }
    if(key==='raise_symbol'){
      if(!raiseSymbolIssue(activeCombatant)&&canPay(activeCombatant,1))
        dispatchBoardTransaction(raiseSymbolRequest('board:raise-symbol:'+(++pilotSequence.current),activeCombatant.id),boardStrikeGeometry());
      return;
    }
    if(key==='even_the_odds'){
      if(evenTheOddsReady(activeCombatant,boardStrikeGeometry().strike?.turnOwnerId))
        dispatchBoardTransaction(evenTheOddsRequest('board:even-the-odds:'+(++pilotSequence.current),activeCombatant.id),boardStrikeGeometry());
      return;
    }
    if(key==='person_of_interest'){
      if(selectedTarget&&personOfInterestReady(combatants,activeCombatant,selectedTarget,tileMap)&&canPay(activeCombatant,1))
        dispatchBoardTransaction(personOfInterestRequest('board:person-of-interest:'+(++pilotSequence.current),activeCombatant.id,selectedTarget.id),boardStrikeGeometry());
      return;
    }
    if(key==='anoint_ally'){
      if(selectedTarget&&selectedTarget.id!==activeCombatant.id&&selectedTarget.side===activeCombatant.side&&!selectedTarget.defeated&&canPay(activeCombatant,1))
        dispatchBoardTransaction(anointAllyRequest('board:anoint-ally:'+(++pilotSequence.current),activeCombatant.id,selectedTarget.id),boardStrikeGeometry());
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
      setCombatants(prev=>settleCombatConditionGrants(prev,activeCombatant.id,[{name:'Moment of Clarity',durationRounds:1,expiresAt:'end'}],undefined,false,nowSeconds));
      pushLog({actorName:activeCombatant.name,side:'pc',action:'Moment of Clarity',detail:'Concentrate actions permitted until the end of this turn.'});
      return;
    }
    if(key==='extravagant_parry'){
      if(canPay(activeCombatant,1))dispatchBoardTransaction(extravagantParryRequest('board:extravagant-parry:'+(++pilotSequence.current),activeCombatant.id),boardStrikeGeometry());
      return;
    }
    if(key==='twin_parry'){
      if(canPay(activeCombatant,1))dispatchBoardTransaction(twinParryRequest('board:twin-parry:'+(++pilotSequence.current),activeCombatant.id),boardStrikeGeometry());
      return;
    }
    if(key==='administer_ambient_magic'){
      if(canPay(activeCombatant,1))dispatchBoardTransaction(administerRequest('board:pulse:'+(++pilotSequence.current),activeCombatant.id),boardStrikeGeometry());
      return;
    }
    if(key==='regurgitate_mutagen'){
      const g=boardStrikeGeometry(),spitAt=selectedTarget&&!selectedTarget.defeated?selectedTarget:undefined;
      const issue=spitAt?g.strike?regurgitateMutagenIssue(storedCombatants,activeCombatant.id,[spitAt.id],g.strike):'Requires encounter geometry':'Select a creature within 30 feet';
      if(issue||!spitAt){pushLog({actorName:activeCombatant.name,side:'pc',action:feat.name,detail:issue??''});return;}
      if(canPay(activeCombatant,1))dispatchBoardTransaction(regurgitateMutagenRequest('board:regurgitate:'+(++pilotSequence.current),activeCombatant.id,spitAt.id),g);
      return;
    }
    if(key==='revivifying_mutagen'){
      if(canPay(activeCombatant,1))dispatchBoardTransaction(revivifyingMutagenRequest('board:revivify:'+(++pilotSequence.current),activeCombatant.id),boardStrikeGeometry());
      return;
    }
    if(key==='repel_ambient_magic'){
      if(canPay(activeCombatant,1))dispatchBoardTransaction(repelRequest('board:repel:'+(++pilotSequence.current),activeCombatant.id),boardStrikeGeometry());
      return;
    }
    if(key==='dueling_parry'){
      if(canPay(activeCombatant,1))dispatchBoardTransaction(duelingParryRequest('board:parry:'+(++pilotSequence.current),activeCombatant.id),boardStrikeGeometry());
      return;
    }
    if(key==='grasping_reach'){
      const weapon=activeCombatant.weapons.find(w=>w.id===graspingReachSelection(activeCombatant))??activeCombatant.weapons.find(w=>graspingReachWeaponEligible(activeCombatant,w));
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
    if(key==='spellstrike'&&activeCombatant.spellstrikeSpent){if(isArchetypeSpellstrikeOnly(activeCombatant)){pushLog({actorName:activeCombatant.name,side:'pc',action:'Recharge Spellstrike',detail:'Archetype Spellstrike can only be recharged as a 1-minute activity.'});return;}if(activeActionsRemaining<1)return;spendActions(activeCombatant.id,1);setCombatants(prev=>prev.map(c=>c.id===activeCombatant.id?{...c,spellstrikeSpent:false}:c));pushLog({actorName:activeCombatant.name,side:'pc',action:'Recharge Spellstrike',detail:'Spellstrike is ready again.'});return;}
    const target = selectedTarget && selectedTarget.side === 'enemy' && !selectedTarget.defeated ? selectedTarget : null;
    const meleeWpn = activeCombatant.weapons.find((w) => !w.isRanged&&weaponReady(activeCombatant,w));
    const rangedWpn = activeCombatant.weapons.find((w) => w.isRanged && w.reload === 0&&weaponReady(activeCombatant,w));

    if(key==='no_cause_for_alarm'){
      const g=boardStrikeGeometry();
      const ids=g.strike?noCauseForAlarmTargets(combatants,activeCombatant,g.strike):[];
      if(ids.length&&canPay(activeCombatant,3))dispatchBoardTransaction(noCauseForAlarmRequest('board:no-cause-for-alarm:'+(++pilotSequence.current),activeCombatant.id,ids),g);
      else pushLog({actorName:activeCombatant.name,side:'pc',action:'No Cause for Alarm',detail:'Requires three actions and eligible frightened creatures within 10 feet.'});
      return;
    }
    if(key==='fascinating_performance'){
      if(target&&canPay(activeCombatant,1))dispatchBoardTransaction(fascinatingPerformanceRequest('board:fascinating-performance:'+(++pilotSequence.current),activeCombatant.id,[target.id]),boardStrikeGeometry());
      else pushLog({actorName:activeCombatant.name,side:'pc',action:'Fascinating Performance',detail:'Select an observing enemy.'});
      return;
    }
    if(key==='dirty_trick'){
      if(target&&canPay(activeCombatant,1))dispatchBoardTransaction(dirtyTrickRequest('board:dirty-trick:'+(++pilotSequence.current),activeCombatant.id,target.id),boardStrikeGeometry());
      else pushLog({actorName:activeCombatant.name,side:'pc',action:'Dirty Trick',detail:'Choose an opponent within hand reach.'});
      return;
    }
    if(key==='bon_mot'){
      if(target&&canPay(activeCombatant,1))dispatchBoardTransaction(bonMotRequest('board:bon-mot:'+(++pilotSequence.current),activeCombatant.id,target.id),boardStrikeGeometry());
      else pushLog({actorName:activeCombatant.name,side:'pc',action:'Bon Mot',detail:'Select an enemy within 30 feet.'});
      return;
    }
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
     if(key==='double_shot'||key==='quick_reversal'||key==='swipe'||key==='impaling_finisher'){
       const activity=key==='double_shot'?'double-shot' as const:key==='swipe'?'swipe' as const:key==='impaling_finisher'?'impaling-finisher' as const:'quick-reversal' as const,impaling=activity==='impaling-finisher',cost=impaling||activity==='quick-reversal'?1:2;
       const fits=(w:WeaponAttack)=>activity==='double-shot'?w.isRanged&&w.reload===0:!w.isRanged&&(!impaling||['bludgeoning','piercing'].includes(w.damageType.toLowerCase())&&preciseStrikeWeaponEligible(activeCombatant,w,5));
       const reachable=(w:WeaponAttack,t:Combatant)=>!t.defeated&&t.side!==activeCombatant.side&&validateStrike(activeCombatant,t,w,combatants,tileMap,cost,false).allowed&&(activity!=='quick-reversal'||isFlankedBy(activeCombatant,t,combatants));
       const weapons=target?activeCombatant.weapons.filter(w=>fits(w)&&reachable(w,target)):[];
       if(!target||!weapons.length||!canPay(activeCombatant,cost)||(impaling?!hasCondition(activeCombatant,'Panache')||activeCombatant.finisherUsed:activeCombatant.flourishUsed)){pushLog({actorName:activeCombatant.name,side:'pc',action:feat.name,detail:impaling?'Requires panache, a bludgeoning or piercing Precise Strike weapon, an adjacent foe and an action.':activity==='double-shot'?'Requires a reload 0 ranged weapon, a target in range, two actions and an unused flourish.':activity==='swipe'?'Requires a melee weapon, an enemy in reach, two actions and an unused flourish.':'Requires a prior attack this turn, two enemies flanking you, a melee weapon and an unused flourish.'});return;}
       const second=(w:WeaponAttack)=>{
         const others=combatants.filter(c=>c.id!==target.id&&(impaling?!c.defeated&&c.side!==activeCombatant.side&&directlyBehind(activeCombatant,target,c):reachable(w,c))&&(activity!=='swipe'||creatureDistanceFt(c,target)<=5));
         const go=(other:Combatant)=>dispatchBoardTransaction(twoTargetStrikesRequest('board:'+activity+':'+(++pilotSequence.current),activity,activeCombatant.id,[target.id,other.id],w.id),boardStrikeGeometry());
         if(!others.length){pushLog({actorName:activeCombatant.name,side:'pc',action:feat.name,detail:'No second enemy can be targeted.'});return;}
         if(others.length===1||!setBoardChoice)go(others[0]);
         else setBoardChoice({title:feat.name,text:'Choose the second target.',options:others.map(o=>({label:o.name})),onPick:i=>go(others[i])});
       };
       if(weapons.length===1||!setBoardChoice)second(weapons[0]);
       else setBoardChoice({title:feat.name,text:'Choose the weapon for both Strikes.',options:weapons.map(w=>({label:w.name})),onPick:i=>second(weapons[i])});
       return;
     }
     if(key==='rebounding_toss'){
       const weapon=target&&activeCombatant.weapons.find(w=>w.isRanged&&w.traits.some(t=>/^thrown\b/i.test(t.trim()))&&validateStrike(activeCombatant,target,w,combatants,tileMap,1,false).allowed);
       if(!target||!weapon||!canPay(activeCombatant,2)||activeCombatant.flourishUsed){pushLog({actorName:activeCombatant.name,side:'pc',action:feat.name,detail:'Requires a held thrown weapon, a target in range, two actions and an unused flourish.'});return;}
       // The rebound enemy is asked after the first Strike hits.
       dispatchBoardTransaction(reboundingTossRequest('board:rebounding-toss:'+(++pilotSequence.current),activeCombatant.id,target.id,weapon.id),boardStrikeGeometry());
       return;
     }
     if(key==='sleek_reposition'){
       const weapon=target&&activeCombatant.weapons.find(w=>sleekRepositionAvailable(activeCombatant,w)&&validateStrike(activeCombatant,target,w,combatants,tileMap,1,false).allowed);
       if(target&&weapon&&canPay(activeCombatant,1)){
         // The Reposition square is asked after the hit.
         dispatchBoardTransaction(fighterManeuverStrikeRequest('board:fighter-maneuver:'+(++pilotSequence.current),activeCombatant.id,target.id,weapon.id,'sleek'),boardStrikeGeometry());
       }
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
    if(key==='poison_weapon'){
      const weapons=poisonableWeapons(activeCombatant),simple=simplePoisonsLeft(activeCombatant);
      const poisons=[...(simple?[{id:SIMPLE_POISON,name:'Simple injury poison ('+simple+' left today)'}]:[]),...applicablePoisons(activeCombatant)];
      const apply=(weaponId:string,itemId:string)=>{
        const issue=applyPoisonIssue(activeCombatant,itemId,weaponId,boardStrikeGeometry().strike?.turnOwnerId,POISON_WEAPON);
        if(issue)pushLog({actorName:activeCombatant.name,side:'pc',action:feat.name,detail:issue+'.'});
        else dispatchBoardTransaction(applyPoisonRequest('board:poison-weapon:'+(++pilotSequence.current),activeCombatant.id,itemId,weaponId,POISON_WEAPON),boardStrikeGeometry());
      };
      if(!weapons.length||!poisons.length||!canPay(activeCombatant,1)){pushLog({actorName:activeCombatant.name,side:'pc',action:feat.name,detail:!weapons.length?'Wield a weapon without a poison on it.':!poisons.length?'No injury poison left.':'No action left.'});return;}
      const pairs=weapons.flatMap(w=>poisons.map(p=>({w,p})));
      setBoardChoice?.({title:feat.name,options:pairs.map(({w,p})=>({label:p.name+(weapons.length>1?' on '+w.name:'')})),onPick:i=>apply(pairs[i].w.id,pairs[i].p.id)});
      return;
    }
    const shapeMode=key&&SPELLSHAPE_KEYS[key];
    if(shapeMode||key==='knowledge_of_shapes'){
      // The shape is chosen here and paid with the spell it shapes, so the
      // next action is that Cast a Spell by construction. Choosing it again cancels.
      const choose=(mode:SpellshapeMode)=>{
        const name=spellshapeName(mode),kind=spellshapeKind(mode)!,cost=spellshapeCost(mode);
        const healing=mode==='restorative-strike';
        if(!canPay(activeCombatant,healing?2:1+cost)||!ownsSpellshapeChoice(activeCombatant,mode)||combatActionRestrictions(activeCombatant,spellshapeAction(kind)).length)return;
        const curse=cost||healing?undefined:curseboundProblem(activeCombatant);
        if(curse){pushLog({actorName:activeCombatant.name,side:'pc',action:feat.name,detail:curse+'.'});return;}
        setSpellshapeActive(mode);
        pushLog({actorName:activeCombatant.name,side:'pc',action:healing?name+' (2◆)':cost?name+' (1◆)':feat.name+' (free)',detail:healing?'Cast a 1-action Heal or Harm on yourself, then use Restorative Strike again to make its melee Strike.':cost?'Shapes the next spell you cast; its action is paid with the spell.':name+' shapes the next spell you cast at no action; your cursebound value rises when you cast it.'});
      };
      if(spellshapeActive&&(shapeMode?spellshapeActive===shapeMode:spellshapeActive.endsWith(':known'))){setSpellshapeActive(null);return;}
      if(spellshapeActive)return;
      if(shapeMode){choose(shapeMode);return;}
      // Knowledge of Shapes: the player picks which shape is free.
      const free=['reach:known','widen:known'] as const;
      setBoardChoice?.({title:feat.name,options:free.map(mode=>({label:spellshapeName(mode)})),onPick:i=>choose(free[i])});
      return;
    }
    if (key === 'battle_medicine') {
      if (activeActionsRemaining < 1) return;
      const ally = chosenMedicineDC!==undefined&&medicineChoice?.actorId===activeCombatant.id?combatants.find(c=>c.id===medicineChoice.targetId):selectedTarget && selectedTarget.side === 'pc' ? selectedTarget : activeCombatant;
      if(!ally||ally.defeated||ally.side!=='pc'||!canPay(activeCombatant,1))return;
      const preview=previewBattleMedicine(activeCombatant,ally,tileMap,round,nowSeconds);
      if(!preview.ok){pushLog({actorName:activeCombatant.name,side:'pc',action:feat.name,detail:preview.reason});return;}
      if(chosenMedicineDC===undefined){setMedicineChoice({actorId:activeCombatant.id,targetId:ally.id,feat});return;}
      if(medicineChoice?.actorId!==activeCombatant.id||medicineChoice.targetId!==ally.id||!activeCombatant.feats?.some(f=>f.id===feat.id&&f.combatActionKey==='battle_medicine'))return;
      const geometry=boardStrikeGeometry(),nativeActor=storedCombatants.find(c=>c.id===activeCombatant.id);
      // An admitted native action owns its entire check, reaction, debit and
      // receipt. Never retry a rejected/disrupted transaction via legacy.
      if(geometry.strike&&nativeActor&&ownsNativeBattleMedicine(nativeActor)){
        if(dispatchBoardTransaction(battleMedicineRequest('board:battle-medicine:'+(++pilotSequence.current),activeCombatant.id,ally.id,chosenMedicineDC,useMedicineAssurance),geometry))setMedicineChoice(null);
        return;
      }
      const plan=planBattleMedicine(activeCombatant,ally,tileMap,round,nowSeconds,chosenMedicineDC,useMedicineAssurance,sides=>sides===20?rollD20():rollFormula('1d'+sides).total);
      if(!plan.ok)return;
      const {check,tier,heal,hurt,medicIncrease,medicOverride}=plan;
      const deg=check.degree;
      setMedicineChoice(null);
      spendActions(activeCombatant.id,1);
      if(!useMedicineAssurance)setCombatants(prev=>prev.map(c=>c.id===activeCombatant.id?{...c,conditions:consumeGuidance(c.conditions)}:c));
      if(heal>0)healCombatant(ally.id,heal);
      if(hurt>0)applyDamageToCombatant(ally.id,hurt,'untyped',false,'Battle Medicine');
      setCombatants(prev=>prev.map(c=>c.id===activeCombatant.id?settleBattleMedicineUse(c,ally,plan,round,nowSeconds):c));
      pushLog({
        actorName: activeCombatant.name,
        side: 'pc',
        action: 'Battle Medicine (1◆)',
        detail: `Medicine ${check.total}${useMedicineAssurance?' (Assurance)':''} vs DC ${tier.dc} → ${degreeLabel(deg)}${heal > 0 ? ` (+${heal} HP to ${ally.name})` : ''}${hurt > 0 ? ` (${ally.name} takes ${hurt} damage)` : ''}${medicIncrease > 0 && heal > 0 ? ` (includes +${medicIncrease} from Medic after circumstance stacking)` : ''}. ${medicOverride ? 'Medic Dedication ignored their immunity.' : `${ally.name} is immune to this medic's Battle Medicine for ${shortBattleMedicineImmunity(ally)||forensicMedicine(activeCombatant)?'1 hour':'a day'}.`}`,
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
    if(activeCombatant.finisherUsed&&['vicious_swing','double_slice','slam_down','intimidating_strike','hunted_shot','flurry_of_blows','confident_finisher','unbalancing_finisher','retreating_finisher','spellstrike'].includes(key??'')){pushLog({actorName:activeCombatant.name,side:'pc',action:feat.name,detail:'No further attack actions after a finisher.'});return;}
    const markFlourish=()=>setCombatants(prev=>prev.map(c=>c.id===activeCombatant.id?{...c,flourishUsed:true}:c));
    const combined=(label:string,weapons:WeaponAttack[],cost:number,sameMAP=false,precisionOnce=false)=>{
      if(!canPay(activeCombatant,cost)||weapons.length!==2)return false;
      const activity=label.toLowerCase().replace(/ /g,'-') as PairedActivityId;
      const geometry=boardStrikeGeometry();
      if(geometry.strike&&!pairedActivityIssues(storedCombatants,activity,activeCombatant.id,target.id,weapons.map(w=>w.id),geometry.strike).length){
        const stun=activity==='flurry-of-blows'&&stunningBlowsAvailable(activeCombatant)&&window.confirm('Attempt Stunning Blows if either Strike deals damage?');
        const feint=activity==='flurry-of-blows'&&stumblingFeintAvailable(activeCombatant)&&window.confirm('Use Stumbling Feint before the first Strike?');
        return dispatchBoardTransaction(pairedActivityRequest('board:activity:'+(++pilotSequence.current),activity,activeCombatant.id,target.id,weapons.map(w=>w.id),stun,feint),geometry);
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
      const weapons=heldMeleePair(activeCombatant);
      const geometry=boardStrikeGeometry();
      const issues=geometry.strike?pairedActivityIssues(storedCombatants,'twin-feint',activeCombatant.id,target.id,weapons.map(w=>w.id),geometry.strike):['Missing Strike geometry'];
      if(issues.length){pushLog({actorName:activeCombatant.name,side:'pc',action:'Twin Feint unavailable',detail:issues.join('; ')});return;}
      dispatchBoardTransaction(pairedActivityRequest('board:twin-feint:'+(++pilotSequence.current),'twin-feint',activeCombatant.id,target.id,weapons.map(w=>w.id)),geometry);
    } else if (key === 'double_slice' && activeActionsRemaining >= 2) {
      const melee = heldSlicePair(activeCombatant);
      if (melee.length < 2) {
        pushLog({ actorName: activeCombatant.name, side: 'pc', action: 'Double Slice', detail: 'Requires a qualifying weapon in each hand.' });
        return;
      }
      combined('Double Slice',melee.slice(0,2),2,true,true);
    } else if (key === 'slam_down') {
      const geometry=boardStrikeGeometry(),why=(w:WeaponAttack)=>strikeIntoManeuverIssue(storedCombatants,activeCombatant.id,SLAM_DOWN,target.id,w.id,geometry.strike);
      const weapons=canPay(activeCombatant,2)?activeCombatant.weapons.filter(w=>!why(w)):[];
      if(!weapons.length){setAdjNote('Slam Down: '+(canPay(activeCombatant,2)?activeCombatant.weapons.filter(w=>!w.isRanged).map(why).find(Boolean)??'it needs a melee weapon':'it takes 2 actions')+'.');setShowAdjudicate(true);return;}
      const options=weapons.flatMap(w=>[{label:w.name+', then Trip if it deals damage',w,attempt:true},{label:w.name+' without the Trip',w,attempt:false}]);
      const go=(o:(typeof options)[number])=>dispatchBoardTransaction(strikeIntoManeuverRequest('board:slam-down:'+(++pilotSequence.current),activeCombatant.id,SLAM_DOWN,target.id,o.w.id,o.attempt),geometry);
      if(!setBoardChoice)go(options[0]);
      else setBoardChoice({title:'Slam Down',text:'The Trip uses the same multiple attack penalty as the Strike. A critical failure knocks you prone.',options:options.map(o=>({label:o.label})),onPick:n=>go(options[n])});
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
      const melee = heldMeleePair(activeCombatant);
      if (!hasActionGrant(activeCombatant,'activity:twin-takedown')||melee.length < 2 || target.id !== activeCombatant.huntedPreyId) { pushLog({ actorName: activeCombatant.name, side: 'pc', action: feat.name, detail: 'Requires two melee weapons and your hunted prey.' }); return; }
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
    } else if ((key === 'confident_finisher' || key === 'unbalancing_finisher' || key === 'retreating_finisher') && activeActionsRemaining >= 1) {
      // Native finisher Strike: precision dice, failure effect, panache spent and attack lock in the engine.
      const distance=creatureDistanceFt(activeCombatant,target);
      const finisherWeapon=activeCombatant.weapons.find(w=>preciseStrikeWeaponEligible(activeCombatant,w,distance)&&(key==='confident_finisher'||!w.isRanged)&&validateStrike(activeCombatant,target,w,combatants,tileMap,1,false).allowed);
      if(!hasCondition(activeCombatant,'Panache')||!finisherWeapon){pushLog({actorName:activeCombatant.name,side:'pc',action:feat.name,detail:'Requires Panache and a ready agile or finesse melee attack, or eligible Flying Blade attack within its first increment.'});return;}
      // Retreating Finisher asks for its Step square after a failure.
      dispatchBoardTransaction(finisherRequest('board:finisher:'+(++pilotSequence.current),activeCombatant.id,key==='confident_finisher'?CONFIDENT_FINISHER:key==='unbalancing_finisher'?UNBALANCING_FINISHER:RETREATING_FINISHER,target.id,finisherWeapon.id),boardStrikeGeometry());
    } else if (key === 'spellstrike' && activeActionsRemaining >= 2) {
      if(!buildCastOptions(activeCombatant).some(eligibleSpellstrike)){pushLog({actorName:activeCombatant.name,side:'pc',action:'Spellstrike',detail:'No eligible spell attack available.'});return;}
      const eligible=(w:WeaponAttack)=>validateStrike(activeCombatant,target,w,combatants,tileMap,2,false).allowed;
      const weapon=activeCombatant.weapons.find(w=>rangedSpellstrikeEligible(activeCombatant,target,w,tileMap)&&eligible(w))??activeCombatant.weapons.find(w=>!w.isRanged&&eligible(w));
      if(!weapon)return;
      setSpellstrikeTarget({actorId:activeCombatant.id,targetId:target.id,weaponId:weapon.id});
      setActionQuery(DEFAULT_ACTION_LIST_QUERY);setActionTab('spells');
    } else if (key === 'devise_stratagem') {
      const cost=investigationCheckModifier(activeCombatant,target.id)>0||personOfInterestMarked(activeCombatant,target)?0:1;
      if(boardStrikeGeometry().strike?.turnOwnerId!==activeCombatant.id||activeCombatant.devisedRound===round||activeActionsRemaining<cost||!canPay(activeCombatant,cost)||combatActionRestrictions(activeCombatant,{id:'devise-stratagem',traits:['concentrate']}).length)return;
      if(checkCreatureLine(activeCombatant,target,tileMap).blocked||getTargetVisibilityState(activeCombatant,target,encounter,tileMap,lightSources,darknessZones).state==='hidden')return;
      if(cost)spendActions(activeCombatant.id, cost);
      if(ownsKnownWeaknesses(activeCombatant)){
        // The Recall Knowledge check comes first; closing its dialog rolls the d20.
        setCombatants(prev=>prev.map(c=>c.id===activeCombatant.id?{...c,devisedRound:round,combatAssessmentOffer:{id:'known-weaknesses:'+target.id+':'+round,targetId:target.id,bonus:0,stratagem:true}}:c));
        pushLog({actorName:activeCombatant.name,side:'pc',action:cost?'Devise a Stratagem (1◆)':'Devise a Stratagem (Free · Investigation)',detail:'Known Weaknesses: attempt to Recall Knowledge about '+target.name+' first.'});
        return;
      }
      const preRoll = rollD20();
      setCombatants((prev) => prev.map((c) => (c.id === activeCombatant.id ? withStratagemRoll(c,target.id,preRoll,round) : c)));
      pushLog({ actorName: activeCombatant.name, side: 'pc', action: cost?'Devise a Stratagem (1◆)':'Devise a Stratagem (Free · Investigation)', detail: `Pre-rolled d20 = ${preRoll} for your next Strike against ${target.name}!` });
    } else if (key === 'exploit_vulnerability' && activeActionsRemaining >= 1) {
      dispatchBoardTransaction(exploitRequest('board:exploit:'+(++pilotSequence.current),activeCombatant.id,target.id),boardStrikeGeometry());
    } else if (key === 'custom_active' && feat.customRule) {
      if(tryNativeDamageFeat?.(feat.id,target.id))return;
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
        setCombatants(prev=>settleCombatConditionGrants(prev,target.id,[{name:cr.conditionName!,value:cr.conditionValue??1}],undefined,false,nowSeconds));
      }
      pushLog({ actorName: activeCombatant.name, side: 'pc', action: feat.name, detail: cr.notes });
    }
  };
  return { castElementalBlast, startRage, handleClassFeat };
}
