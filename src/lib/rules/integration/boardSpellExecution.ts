import { SeededRandom } from '../core/transactionSupport';
import { canRouteDirectSaveSpell, directSaveSpellRequest, executeDirectSaveSpell } from './atomicSpellSave';
import { compiledEffectSpellRequest, executeCompiledEffectSpell } from './atomicSpellEffect';
import { addOrUpdateCondition, cannotAct, checkLineAndCover, getAreaCoverBonus, findOpenTileNear, getEffectiveAC, getEmanationCells, getPf2eDistanceFt3D, getTargetVisibilityState, getTileElevationFt, hasCondition, removeCondition, tileKey, occupiedSquareKeys } from '../../combatEngine';
import { deduceSaveModFromHiddenSave, mergeBound, updateCombatantsWithEnemyIntel } from '../../enemyIntel';
import { createSummonedMinionCombatant } from '../../pf2eCompanions';
import { calculateFallingDamage, degreeLabel, formatMod, rollD20, rollFormula } from '../../pf2eRules';
import { playSfx } from '../../sfx';
import { basicDamage, vitalSpellMode, rollSpellDamagePackets, scaleSpellAttackPackets } from '../../spellEffects';
import { effectiveSpellRank, resolveSpellAttackRoll, resolveSpellSave, resolveSpellDC } from './spellChecks';
import { validateSpellSaveOutcomes, resolveSpellSaveOutcome, applySpellOutcomeConditions } from './spellSaveOutcomes';
import { validateSpellImmunity, isImmuneToSpell, applySpellSaveImmunity } from './spellImmunity';
import { resolveSpellArea, spellAreaShape, spellAreaTargets, validateSpellPoint } from './spellTargeting';
import { spellActionTraits, rollSpellDisruption, spellEffectImmunity } from './spellDisruption';
import { spellTargetCount, validateSpellTargetCount, resolveSpellTargetSelection } from './spellTargetSelection';
import { forceBarrageProjectiles, planProjectileAllocation, rollAllocatedProjectiles } from './spellAllocation';
import { consumeGuidance, runicWeaponEligible } from '../../playerRules';
import { planCastExecution } from './spellCastResources';
import { availableCastCosts } from './spellCastVariants';
import { vfxColorForDamageType } from '../../../components/CombatVfxLayer';
import type { Dispatch, SetStateAction } from 'react';
import type { Combatant, SpellEntry, MapLightSource, DarknessZone, PendingReaction } from '../../../types/pf2e';
import type { PlayerActionKind } from '../../playerRules';
import type { BoardActionContext } from './boardTacticalSkillActions';
import type { createBoardEffectActions } from './boardEffectActions';
import type { createEnemyDeductionActions } from '../combat/enemyDeductionUpdates';
import type { CombatantSnapshot } from './basicCombatActions';
import type { CastSelection } from './spellCastResources';
import type { GroundGeometry } from './groundMovement';
import type { pendingCombatPrompt } from './combatPrompt';
import type { LegacyTriggerPhase } from './legacyReactiveStrike';
import type { createBoardAuraActions } from './boardSpellEntry';

interface BoardSpellExecutionContext extends BoardActionContext {
  combatantSnapshot: CombatantSnapshot;
  setCombatantSnapshot: Dispatch<SetStateAction<CombatantSnapshot>>;
  pilotSequence: { current: number };
  pilotBusyRef: { current: boolean };
  pilotOwnerRef: { current: string | undefined };
  setPilotError: (error: string) => void;
  resolverPending: ReturnType<typeof pendingCombatPrompt>;
  round: number;
  reachSpellActive: boolean;
  setReachSpellActive: (active: boolean) => void;
  setRunicTargetId: (id: string | null) => void;
  multiSpellTargetIds: string[];
  setMultiSpellTargetIds: Dispatch<SetStateAction<string[]>>;
  lightSources: MapLightSource[];
  setLightSources: Dispatch<SetStateAction<MapLightSource[]>>;
  darknessZones: DarknessZone[];
  setDarknessZones: Dispatch<SetStateAction<DarknessZone[]>>;
  setPendingSpellCast: (pending: { spell: SpellEntry; actionCost: 1 | 2 | 3 } | null) => void;
  castChoiceRef: { current: CastSelection | null };
  setSpellHoverTile: (tile: { x: number; y: number } | null) => void;
  pendingReaction: PendingReaction | null;
  setShowAdjudicate: (show: boolean) => void;
  setAdjNote: (note: string) => void;
  setControlledUnitId: (id: string | null) => void;
  battleOutcome: 'active' | 'victory' | 'defeat';
  turnOwner: Combatant | undefined;
  checkpointBlocked: boolean;
  canPay: (actor: Combatant, cost: number, kind?: PlayerActionKind) => boolean;
  boardStrikeGeometry: () => GroundGeometry;
  recordEnemyAcDeduction: ReturnType<typeof createEnemyDeductionActions>['recordEnemyAcDeduction'];
  healCombatant: ReturnType<typeof createBoardEffectActions>['healCombatant'];
  triggerReactiveStrikes: (actor: Combatant, from: { x: number; y: number; zFt: number }, reason: string, phase: LegacyTriggerPhase, strikeTarget?: Combatant) => void;
  rollBaneSaves: ReturnType<typeof createBoardAuraActions>['rollBaneSaves'];
}

/** Existing spell execution after targeting and resource selection. */
export function createBoardSpellExecution({ tileMap, combatantSnapshot, setCombatantSnapshot, setCombatants, pilotSequence, pilotBusyRef, pilotOwnerRef, setPilotError, resolverPending, combatants, round, reachSpellActive, setReachSpellActive, setRunicTargetId, multiSpellTargetIds, setMultiSpellTargetIds, lightSources, setLightSources, darknessZones, setDarknessZones, focusActionAndReturn, setPendingSpellCast, castChoiceRef, setSpellHoverTile, pendingReaction, pendingHeroReroll, setShowAdjudicate, setAdjNote, setControlledUnitId, battleOutcome, turnOwner, checkpointBlocked, activeCombatant, canPay, pushLog, boardStrikeGeometry, spawnFloat, spawnVfx, showResultBanner, triggerUnitSlide, recordEnemyAcDeduction, applyDamageToCombatant, healCombatant, spendActions, runChecksWithHeroPoints, triggerReactiveStrikes, rollBaneSaves, encounter }: BoardSpellExecutionContext) {
  const executeSpellCast = (
    spell: SpellEntry,
    cost: 1 | 2 | 3,
    chosenTarget?: Combatant | null,
    chosenTile?: { x: number; y: number } | null,
    selection?: {weaponId?:string;targetIds?:readonly string[]}
  ) => {
    if (!activeCombatant || activeCombatant.side !== 'pc') return;
    if(checkpointBlocked||pilotBusyRef.current||resolverPending||pendingReaction||pendingHeroReroll||battleOutcome!=='active')return;
    if (!canPay(activeCombatant,cost)) return;
    const castChoice=castChoiceRef.current;
    const castPlan=castChoice?planCastExecution(activeCombatant,{...castChoice,actionCost:cost}):null;
    if(castPlan&&!castPlan.ok){pushLog({actorName:activeCombatant.name,side:'pc',action:spell.name,detail:'Casting option is no longer available: '+castPlan.reason});return;}
    if(castPlan?.ok){
      if(JSON.stringify(castPlan.spell)!==JSON.stringify(spell)){pushLog({actorName:activeCombatant.name,side:'pc',action:spell.name,detail:'Casting definition changed. Select the spell again.'});return;}
      spell=castPlan.spell;
    }
    if(!availableCastCosts(spell,activeCombatant.level).includes(cost))return;
    const outcomeIssue=validateSpellSaveOutcomes(spell,activeCombatant.level)??validateSpellImmunity(spell);
    if(outcomeIssue){pushLog({actorName:activeCombatant.name,side:'pc',action:spell.name,detail:outcomeIssue+' — manual resolution required.'});return;}
    if(hasCondition(activeCombatant,'Raging')&&spell.traits?.includes('concentrate')&&!spell.traits.includes('rage')&&!activeCombatant.feats?.some(f=>f.name.toLowerCase()==='moment of clarity')){pushLog({actorName:activeCombatant.name,side:'pc',action:spell.name,detail:'Cannot use concentrate spell while raging.'});return;}
    if(activeCombatant.finisherUsed&&(spell.isSpellAttack||spell.traits?.includes('attack')))return;
    if(cannotAct(activeCombatant))return;
    if (hasCondition(activeCombatant, 'Restrained')&&(!spell.traits||spell.traits.includes('manipulate')||spell.traits.includes('attack')||spell.isSpellAttack)) {
      pushLog({
        actorName: activeCombatant.name,
        side: 'pc',
        action: spell.name,
        detail: 'Restrained! Must Escape (1◆) before casting spells.',
      });
      return;
    }

    const sc =
      (castPlan?.ok && castPlan.option.casterIndex >= 0
        ? activeCombatant.spellcasters?.[castPlan.option.casterIndex]
        : undefined) ?? activeCombatant.spellcasters?.[0];
    const spellDC = resolveSpellDC(activeCombatant,sc?.spellDC ?? 10 + activeCombatant.level + 6,sc?.ability).total;
    const spellAtk = sc?.attackBonus ?? activeCombatant.level + 6;
    const lowerSpellName = spell.name.toLowerCase();
    if(lowerSpellName==='heal animal'&&(cost===3||!chosenTarget||!(chosenTarget.companionKind==='animal_companion'||chosenTarget.traits?.includes('animal'))))return;
    if(lowerSpellName.includes('eidolon')&&!combatants.some(c=>c.masterCombatantId===turnOwner?.id&&c.companionKind==='eidolon'&&!c.defeated&&getPf2eDistanceFt3D(activeCombatant.x,activeCombatant.y,activeCombatant.zFt,c.x,c.y,c.zFt)<=spell.rangeFt&&!checkLineAndCover(activeCombatant.x,activeCombatant.y,c.x,c.y,tileMap).blocked))return;
    if(lowerSpellName==='shield'&&hasCondition(activeCombatant,'Shield Spell Immunity')){pushLog({actorName:activeCombatant.name,side:'pc',action:spell.name,detail:'Shield cannot be cast for 10 minutes after blocking.'});return;}
    if(['sure strike','true strike'].includes(lowerSpellName)&&hasCondition(activeCombatant,'Sure Strike Immunity')){pushLog({actorName:activeCombatant.name,side:'pc',action:spell.name,detail:'Temporarily immune to Sure Strike.'});return;}
    if(lowerSpellName==='guidance'&&(!chosenTarget||hasCondition(chosenTarget,'Guidance Immunity'))){pushLog({actorName:activeCombatant.name,side:'pc',action:spell.name,detail:'Choose a creature not temporarily immune to Guidance.'});return;}
    const baseRange =
      (lowerSpellName === 'heal'||lowerSpellName==='harm'||lowerSpellName==='heal animal')
        ? cost === 1
          ? 5
          : 30
        : spell.rangeFt > 0
        ? spell.rangeFt
        : 30;
    const effectiveRange = reachSpellActive&&spell.rangeFt>0?(baseRange===5?30:baseRange+30):baseRange;

    // Directional aim is not a ranged target. For ordinary area spells,
    // validate the actual geometry before spending slots/focus/actions.
    const areaShape=spellAreaShape(spell);
    const ordinaryArea=!!areaShape&&!spell.manualOnly&&!spell.summonSubtype&&!spell.lightEffect&&
      !['heal','harm','lay on hands','bless','bane'].includes(lowerSpellName)&&
      !(spell.targetType==='emanation'&&!spell.saveType&&!spell.damageFormula);
    const preparedArea=ordinaryArea?resolveSpellArea(spell,activeCombatant,chosenTile??chosenTarget??undefined,effectiveRange,encounter,tileMap):undefined;
    if(ordinaryArea&&!preparedArea){
      showResultBanner({actorName:activeCombatant.name,actionName:spell.name,headline:'Invalid Area',detail:'Choose a legal origin or direction within the board.',tone:'info'});
      return;
    }
    if(!ordinaryArea){
      if(chosenTarget&&(!combatants.some(c=>c.id===chosenTarget.id&&!c.defeated&&c.x===chosenTarget.x&&c.y===chosenTarget.y&&c.zFt===chosenTarget.zFt)))return;
      if(!chosenTarget&&!spell.manualOnly&&!spell.lightEffect&&!spell.summonSubtype&&['singleEnemy','multiEnemy'].includes(spell.targetType)&&!(['heal','harm'].includes(lowerSpellName)&&cost===3))return;
      const directional=areaShape==='cone'||areaShape==='line';
      const point=chosenTarget??(!directional?chosenTile:null);
      if(point&&!validateSpellPoint(activeCombatant,point,effectiveRange,encounter,tileMap).ok){
        showResultBanner({actorName:activeCombatant.name,actionName:spell.name,headline:'Invalid Target',detail:'Choose a target within range with clear line of effect.',tone:'info'});
        return;
      }
    }

    if(['heal','harm','lay on hands'].includes(lowerSpellName)&&!(['heal','harm'].includes(lowerSpellName)&&cost===3)){
      if(!chosenTarget||vitalSpellMode(lowerSpellName,chosenTarget,chosenTarget.side===activeCombatant.side)==='none')return;
    }
    const runic=['runic weapon','magic weapon'].includes(lowerSpellName);
    if(runic){
      if(!chosenTarget||chosenTarget.side!=='pc')return;
      if(!selection?.weaponId){setRunicTargetId(chosenTarget.id);return;}
      if(!chosenTarget.weapons.some(w=>w.id===selection.weaponId&&runicWeaponEligible(w)))return;
    }
    const targetCountIssue=validateSpellTargetCount(spell);
    if(targetCountIssue){pushLog({actorName:activeCombatant.name,side:'pc',action:spell.name,detail:targetCountIssue});return;}
    const projectileRule=forceBarrageProjectiles(spell,activeCombatant.level,cost);
    let projectileAllocations:ReturnType<typeof planProjectileAllocation<Combatant>>|undefined;
    if(projectileRule){
      if(selection?.targetIds===undefined){
        if(!chosenTarget)return;
        const nextIds=[...multiSpellTargetIds,chosenTarget.id];
        const partial=planProjectileAllocation(projectileRule,activeCombatant,nextIds,combatants,effectiveRange,encounter,tileMap,true);
        if(partial.ok)setMultiSpellTargetIds(nextIds);
        else pushLog({actorName:activeCombatant.name,side:'pc',action:spell.name,detail:'Invalid shard allocation: '+partial.reason});
        return;
      }
      projectileAllocations=planProjectileAllocation(projectileRule,activeCombatant,selection.targetIds,combatants,effectiveRange,encounter,tileMap);
      if(!projectileAllocations.ok||projectileAllocations.allocations[0]?.target.id!==chosenTarget?.id)return;
    }
    const countRule=spell.manualOnly||projectileRule?undefined:spellTargetCount(spell);
    let selectedTargets:Combatant[]|undefined;
    if(countRule){
      if(selection?.targetIds===undefined){
        if(!chosenTarget)return;
        const nextIds=multiSpellTargetIds.includes(chosenTarget.id)?multiSpellTargetIds.filter(id=>id!==chosenTarget.id):[...multiSpellTargetIds,chosenTarget.id];
        const partial=resolveSpellTargetSelection(activeCombatant,spell,nextIds,combatants,effectiveRange,encounter,tileMap,true);
        if(partial.ok)setMultiSpellTargetIds(nextIds);
        else pushLog({actorName:activeCombatant.name,side:'pc',action:spell.name,detail:'Invalid target selection: '+partial.reason});
        return;
      }
      const confirmed=resolveSpellTargetSelection(activeCombatant,spell,selection.targetIds,combatants,effectiveRange,encounter,tileMap);
      if(!confirmed.ok){pushLog({actorName:activeCombatant.name,side:'pc',action:spell.name,detail:'Invalid target selection: '+confirmed.reason});return;}
      selectedTargets=confirmed.targets;
      if(selectedTargets[0]?.id!==chosenTarget?.id)return;
    }
    // A reviewed effect binding is exclusive. Unsupported circumstances
    // must never execute its legacy spell branch or spend a second time.
    if(spell.compiledEffect!==undefined){
      const geometry=boardStrikeGeometry().strike;
      const recipient=spell.targetType==='self'?activeCombatant:chosenTarget;
      if(!castChoice||!castPlan?.ok||!recipient||!geometry||reachSpellActive||selection?.weaponId||selection?.targetIds){
        pushLog({actorName:activeCombatant.name,side:'pc',action:spell.name,detail:'Reviewed effect cast requires a supported target and casting selection.'});return;
      }
      const request=compiledEffectSpellRequest('board:spell-effect:'+(++pilotSequence.current),{...castChoice,actionCost:cost},recipient.id);
      const expected=combatantSnapshot.revision;
      const result=executeCompiledEffectSpell(combatantSnapshot,request,expected,geometry,new SeededRandom(Math.floor(Math.random()*0x100000000)),spell);
      if(result.status!=='completed'&&result.status!=='disrupted'){
        pushLog({actorName:activeCombatant.name,side:'pc',action:spell.name,detail:result.status==='rejected'?result.issues.map(i=>i.message).join('; '):'Effect cast not committed.'});
        return;
      }
      pilotBusyRef.current=true;pilotOwnerRef.current=turnOwner?.id;setPilotError('');
      setCombatantSnapshot(previous=>previous.revision===expected?result.snapshot:previous);
      castChoiceRef.current=null;setPendingSpellCast(null);setSpellHoverTile(null);setRunicTargetId(null);setMultiSpellTargetIds([]);setReachSpellActive(false);
      return;
    }
    // Classify ownership before any costs, rolls or UI effects. Unsupported
    // spells retain the existing legacy route; a dispatched transaction
    // that rejects never falls back to a second execution.
    if(castChoice&&castPlan?.ok&&chosenTarget&&!reachSpellActive&&!selection?.weaponId&&!selection?.targetIds){
      const geometry=boardStrikeGeometry().strike;
      const request=directSaveSpellRequest('board:spell:'+(pilotSequence.current+1),{...castChoice,actionCost:cost},chosenTarget.id);
      if(geometry&&canRouteDirectSaveSpell(combatantSnapshot,request,geometry,spell)){
        ++pilotSequence.current;
        const expected=combatantSnapshot.revision;
        const result=executeDirectSaveSpell(combatantSnapshot,request,expected,geometry,new SeededRandom(Math.floor(Math.random()*0x100000000)));
        if(result.status!=='completed'&&result.status!=='disrupted'){
          pushLog({actorName:activeCombatant.name,side:'pc',action:spell.name,detail:result.status==='rejected'?result.issues.map(i=>i.message).join('; '):'Cast was not committed.'});
          return;
        }
        pilotBusyRef.current=true;
        pilotOwnerRef.current=turnOwner?.id;
        setPilotError('');
        setCombatantSnapshot(previous=>previous.revision===expected?result.snapshot:previous);
        castChoiceRef.current=null;
        setPendingSpellCast(null);setSpellHoverTile(null);setRunicTargetId(null);setMultiSpellTargetIds([]);
        setReachSpellActive(false);
        return;
      }
    }
    // Clear targeting mode once validated
    setPendingSpellCast(null);
    setSpellHoverTile(null);
    setRunicTargetId(null);setMultiSpellTargetIds([]);

    // Commit the current resource plan. Legacy direct spell entry points
    // retain their compatibility behavior until all callers use option IDs.
    if(castPlan?.ok){
      setCombatants(prev=>prev.map(c=>c.id===activeCombatant.id?{...c,...castPlan.resources}:c));
    }else if(spell.isFocus&&!spell.isCantrip){
      if((activeCombatant.focusPointsCurrent??0)<=0)return;
      setCombatants(prev=>prev.map(c=>c.id===activeCombatant.id?{...c,focusPointsCurrent:Math.max(0,(c.focusPointsCurrent??1)-1)}:c));
    }else if(!spell.isCantrip&&!spell.isInnate&&sc){
      const used=sc.slotsUsed[spell.rank]??0,max=sc.slotsMax[spell.rank]??0;
      if(used>=max)return;
      setCombatants(prev=>prev.map(c=>c.id===activeCombatant.id?{...c,spellcasters:c.spellcasters?.map((s,i)=>i===0?{...s,slotsUsed:{...s.slotsUsed,[spell.rank]:used+1}}:s)}:c));
    }
    castChoiceRef.current = null;

    spendActions(activeCombatant.id, cost,0,'ordinary',true);
    setReachSpellActive(false);

    // Casting a spell reveals a hidden or undetected caster.
    setCombatants((prev) =>
      prev.map((c) =>
        c.id === activeCombatant.id ? { ...c, conditions: c.conditions.filter((k) => k.name !== 'Hidden' && k.name !== 'Undetected') } : c
      )
    );
    // Only manipulate spells provoke Reactive Strike (legacy entries without traits retain prior behavior).
    const isManipulate=spellActionTraits(spell,true).includes('manipulate');
    if(isManipulate)triggerReactiveStrikes(activeCombatant,activeCombatant,'casting '+spell.name,'manipulate');
    const disruption=rollSpellDisruption(activeCombatant,spell,()=>rollD20(),true);
    if(!disruption.success){
      pushLog({actorName:activeCombatant.name,side:'pc',action:spell.name,detail:disruption.sources.join(', ')+': flat check '+(disruption.natural??'automatic failure')+' vs DC '+disruption.dc+' failed; spell lost.'});
      return;
    }

    if (spell.manualOnly) {
      pushLog({ actorName: activeCombatant.name, side: 'pc', action: spell.name, detail: `Manual cast (${cost} actions spent; resources tracked). Apply published effects by adjudication: ${spell.description}` });
      setAdjNote(spell.name+': '+spell.description);
      setShowAdjudicate(true);
      return;
    }
    if(runic&&chosenTarget&&selection?.weaponId){
      const weaponId=selection.weaponId;
      setCombatants(prev=>prev.map(c=>c.id===chosenTarget.id?{...c,conditions:[...c.conditions.filter(k=>!(k.name==='Runic Weapon'&&k.weaponId===weaponId)),{name:'Runic Weapon',weaponId,value:Math.max(1,spell.rank),durationRounds:10,expiresOnId:activeCombatant.id,expiresAt:'start'}]}:c));
      pushLog({actorName:activeCombatant.name,side:'pc',action:spell.name,detail:chosenTarget.name+' — '+chosenTarget.weapons.find(w=>w.id===weaponId)?.name+' empowered for 1 minute.'});return;
    }
    if(lowerSpellName==='guidance'&&chosenTarget){
      setCombatants(prev=>prev.map(c=>c.id===chosenTarget.id?{...c,conditions:addOrUpdateCondition(addOrUpdateCondition(c.conditions,{name:'Guidance',durationRounds:1,expiresOnId:activeCombatant.id,expiresAt:'start'}),{name:'Guidance Immunity',durationRounds:600})}:c));
      pushLog({actorName:activeCombatant.name,side:'pc',action:spell.name,detail:chosenTarget.name+' can arm Guidance for an eligible roll before it expires.'});return;
    }
    if(lowerSpellName==='bane'){
      const affected=rollBaneSaves(activeCombatant,10,spellDC,[]);
      setCombatants(prev=>prev.map(c=>c.id===activeCombatant.id?{...c,conditions:addOrUpdateCondition(c.conditions,{name:'Bane Aura',durationRounds:10,auraRadiusFt:10,spellDC,affectedIds:affected,expiresAt:'start',sustainedRound:round})}:c));
      return;
    }
    if(lowerSpellName==='bless'){
      setCombatants(prev=>prev.map(c=>c.id===activeCombatant.id?{...c,conditions:addOrUpdateCondition(c.conditions,{name:'Bless Aura',durationRounds:10,auraRadiusFt:15,expiresAt:'start',sustainedRound:round})}:c));
      pushLog({actorName:activeCombatant.name,side:'pc',action:spell.name,detail:'15-ft moving aura. Sustain once on subsequent turns to expand 10 ft.'});return;
    }
    if(['sure strike','true strike'].includes(lowerSpellName))setCombatants(prev=>prev.map(c=>c.id===activeCombatant.id?{...c,conditions:addOrUpdateCondition(c.conditions,{name:'Sure Strike Immunity',durationRounds:100})}:c));
    const spellColors = vfxColorForDamageType(spell.damageType);

    // Summon Spells
    if (spell.summonSubtype && turnOwner) {
      const anchor = chosenTile ?? (chosenTarget ? { x: chosenTarget.x, y: chosenTarget.y } : { x: activeCombatant.x, y: activeCombatant.y });
      const openPos = findOpenTileNear(anchor.x, anchor.y, encounter, tileMap, combatants);
      const spawnZ = getTileElevationFt(openPos.x, openPos.y, tileMap);
      const summoned = createSummonedMinionCombatant(
        spell.summonSubtype,
        Math.max(1, spell.rank),
        turnOwner,
        openPos.x,
        openPos.y,
        spawnZ
      );
      setCombatants((prev) => [...prev, summoned]);
      setControlledUnitId(summoned.id);
      spawnVfx(
        {
          kind: 'buff_aura',
          fromX: openPos.x,
          fromY: openPos.y,
          toX: openPos.x,
          toY: openPos.y,
          color: '#A78BFA',
          secondaryColor: '#EDE9FE',
        },
        860
      );
      focusActionAndReturn([{ x: activeCombatant.x, y: activeCombatant.y }, openPos], 950);
      playSfx('heal');
      showResultBanner({
        actorName: activeCombatant.name,
        actionName: `${spell.name} (${cost}◆)`,
        headline: `Summoned ${summoned.name}!`,
        highlightValue: `${summoned.maxHp} HP`,
        detail: `Conjured with 2 immediate Minion actions! Sustain (1◆) on future turns.`,
        tone: 'buff',
      });
      pushLog({
        actorName: activeCombatant.name,
        side: 'pc',
        action: `${spell.name} (${cost}◆)`,
        detail: `Conjured ${summoned.name} (HP ${summoned.maxHp}, AC ${summoned.ac}) with 2 immediate Minion actions! Sustain (1◆) on future turns to keep it manifested.`,
      });
      return;
    }

    // Dynamic Light / Darkness Spells
    if (spell.lightEffect === 'darkness') {
      const tx = chosenTile?.x ?? chosenTarget?.x ?? activeCombatant.x;
      const ty = chosenTile?.y ?? chosenTarget?.y ?? activeCombatant.y;
      setDarknessZones((prev) => [
        ...prev,
        { id: `dz-${Date.now()}`, x: tx, y: ty, radiusFt: spell.areaRadiusFt ?? 20, level: 'dark' },
      ]);
      spawnVfx(
        {
          kind: 'spell_burst',
          fromX: activeCombatant.x,
          fromY: activeCombatant.y,
          toX: tx,
          toY: ty,
          color: '#6366F1',
          secondaryColor: '#C4B5FD',
          radiusFt: spell.areaRadiusFt ?? 20,
        },
        860
      );
      focusActionAndReturn([{ x: activeCombatant.x, y: activeCombatant.y }, { x: tx, y: ty }], 950);
      showResultBanner({
        actorName: activeCombatant.name,
        actionName: spell.name,
        headline: 'Magical Darkness Conjured',
        highlightValue: `${spell.areaRadiusFt ?? 20} ft`,
        detail: `Centered at (${tx}, ${ty}).`,
        tone: 'debuff',
      });
      pushLog({
        actorName: activeCombatant.name,
        side: 'pc',
        action: spell.name,
        detail: `Conjured a ${spell.areaRadiusFt ?? 20}-ft sphere of magical Darkness centered at (${tx}, ${ty})!`,
      });
      return;
    }
    if (spell.lightEffect && typeof spell.lightEffect === 'object') {
      setLightSources((prev) => [
        ...prev.filter((l) => l.attachedToCombatantId !== activeCombatant.id),
        {
          id: `ls-spell-${Date.now()}`,
          x: activeCombatant.x,
          y: activeCombatant.y,
          brightRadiusFt: spell.lightEffect && typeof spell.lightEffect === 'object' ? spell.lightEffect.brightRadiusFt : 20,
          dimRadiusFt: spell.lightEffect && typeof spell.lightEffect === 'object' ? spell.lightEffect.dimRadiusFt : 40,
          label: `${activeCombatant.name}’s Light`,
          attachedToCombatantId: activeCombatant.id,
        },
      ]);
      spawnVfx(
        {
          kind: 'buff_aura',
          fromX: activeCombatant.x,
          fromY: activeCombatant.y,
          toX: activeCombatant.x,
          toY: activeCombatant.y,
          color: '#F5C563',
          secondaryColor: '#FEF9C3',
        },
        820
      );
      playSfx('heal');
      showResultBanner({
        actorName: activeCombatant.name,
        actionName: spell.name,
        headline: 'Light Orb Illuminated',
        highlightValue: '20/40 ft',
        detail: 'Sheds 20 ft bright light and 40 ft dim light around the caster.',
        tone: 'buff',
      });
      pushLog({
        actorName: activeCombatant.name,
        side: 'pc',
        action: spell.name,
        detail: `Created a glowing Light orb (20 ft bright / 40 ft dim) illuminating nearby squares!`,
      });
      return;
    }

    // Vitality and void spells target creature physiology, not team affiliation.
    if(['heal','harm','lay on hands'].includes(lowerSpellName)){
      const rank=Math.max(1,spell.rank),lay=lowerSpellName==='lay on hands',harm=lowerSpellName==='harm';
      const area=!lay&&cost===3;
      const die=!harm&&activeCombatant.feats?.some(f=>f.name.toLowerCase()==='healing hands')?'d10':'d8';
      const base=rollFormula(lay?`${rank}d6`:`${rank}${die}`).total;
      const targets=area?combatants.filter(c=>!c.defeated&&getPf2eDistanceFt3D(activeCombatant.x,activeCombatant.y,activeCombatant.zFt,c.x,c.y,c.zFt)<=30&&!checkLineAndCover(activeCombatant.x,activeCombatant.y,c.x,c.y,tileMap).blocked):chosenTarget?[chosenTarget]:[];
      const notes:string[]=[];
      for(const target of targets){
        const mode=vitalSpellMode(lowerSpellName,target,target.side===activeCombatant.side,area);
        if(mode==='heal'){
          const amount=lay?rank*6:base+(cost===2?rank*8:0);
          healCombatant(target.id,amount);notes.push(target.name+' healed '+amount);
          if(lay&&target.id!==activeCombatant.id)setCombatants(prev=>prev.map(c=>c.id===target.id?{...c,conditions:addOrUpdateCondition(c.conditions,{name:'Lay on Hands AC',value:2,durationRounds:1,expiresOnId:activeCombatant.id,expiresAt:'start'})}:c));
        }else if(mode==='damage'){
          const nat=rollD20(),{degree:deg}=resolveSpellSave(activeCombatant,target,spell,'fortitude',nat,spellDC);
          const amount=basicDamage(base,deg);
          if(amount>0)applyDamageToCombatant(target.id,amount,harm?'void':'vitality',deg==='criticalFailure',spell.name,{magical:true,attackerId:activeCombatant.id});
          if(lay&&['failure','criticalFailure'].includes(deg))setCombatants(prev=>prev.map(c=>c.id===target.id?{...c,conditions:addOrUpdateCondition(c.conditions,{name:'Lay on Hands Penalty',value:2,durationRounds:1,expiresOnId:activeCombatant.id,expiresAt:'start'})}:c));
          notes.push(target.name+' '+degreeLabel(deg)+' ('+amount+' damage)');
        }
      }
      pushLog({actorName:activeCombatant.name,side:'pc',action:spell.name,detail:notes.join(' · ')||'No eligible creatures.'});
      showResultBanner({actorName:activeCombatant.name,actionName:spell.name,headline:spell.name+' resolved',detail:notes.join(' · ')||'No eligible creatures.',tone:'heal'});
      return;
    }

    // Each projectile is allocated before casting; damage combines per target.
    if(projectileRule&&projectileAllocations?.ok){
      const notes:string[]=[];
      const allocations=rollAllocatedProjectiles(projectileRule,projectileAllocations.allocations,f=>rollFormula(f).total);
      focusActionAndReturn([activeCombatant,...allocations.map(a=>a.target)],900);
      for(const {target,count,packet} of allocations){
        const immunity=spellEffectImmunity(target,spell);
        if(immunity.length){notes.push(target.name+': immune');continue;}
        const visibility=getTargetVisibilityState(activeCombatant,target,encounter,tileMap,lightSources,darknessZones);
        if(visibility.flatCheckDC&&rollD20()<visibility.flatCheckDC){notes.push(target.name+': missed (targeting flat check)');continue;}
        spawnVfx({kind:'spell_bolt',fromX:activeCombatant.x,fromY:activeCombatant.y,toX:target.x,toY:target.y,color:'#A78BFA',secondaryColor:'#EDE9FE'},760);
        applyDamageToCombatant(target.id,packet.amount,packet.type,false,spell.name,{packets:[packet],magical:true,attackerId:activeCombatant.id,damageSource:{magical:true,ghostTouch:false}});
        notes.push(target.name+': '+count+' shards ('+packet.amount+' damage)');
      }
      playSfx('hit');
      pushLog({actorName:activeCombatant.name,side:'pc',action:spell.name,detail:notes.join(' · ')});
      showResultBanner({actorName:activeCombatant.name,actionName:spell.name,headline:projectileRule.count+' shards allocated',detail:notes.join(' · '),tone:'hit'});
      return;
    }
    // Legacy single-projectile handlers (including Force Bolt).
    if (lowerSpellName === 'force barrage' || lowerSpellName === 'magic missile'||lowerSpellName==='force bolt') {
      const target =
        chosenTarget && chosenTarget.side === 'enemy' && !chosenTarget.defeated
          ? chosenTarget
          : combatants.find((c) => c.side === 'enemy' && !c.defeated);
      if (!target) return;
      let total = 0;
      for (let i = 0; i < cost; i++) total += rollFormula(spell.damageFormula ?? '1d4+1').total;
      focusActionAndReturn([{ x: activeCombatant.x, y: activeCombatant.y }, { x: target.x, y: target.y }], 900);
      spawnVfx(
        {
          kind: 'spell_bolt',
          fromX: activeCombatant.x,
          fromY: activeCombatant.y,
          toX: target.x,
          toY: target.y,
          color: '#A78BFA',
          secondaryColor: '#EDE9FE',
        },
        760
      );
      playSfx('hit');
      applyDamageToCombatant(target.id, total, 'force', false, spell.name);
      showResultBanner({
        actorName: activeCombatant.name,
        actionName: `${spell.name} (${cost}◆)`,
        headline: `Unerring Force Struck ${target.name}!`,
        highlightValue: `-${total} FORCE`,
        detail: `${cost} shard(s) automatically dealt ${total} force damage.`,
        tone: 'hit',
      });
      pushLog({
        actorName: activeCombatant.name,
        side: 'pc',
        action: `${spell.name} (${cost}◆)`,
        detail: `${cost} unerring force shard(s) struck ${target.name} for ${total} force damage!`,
      });
      return;
    }

    // Healing spells (Soothe, Lay on Hands)
    if (spell.healFormula) {
      const target = chosenTarget && chosenTarget.side === 'pc' ? chosenTarget : activeCombatant;
      const amt = rollFormula(lowerSpellName==='heal animal'&&cost===1?`${effectiveSpellRank(spell,activeCombatant.level)}d8`:spell.healFormula).total;
      focusActionAndReturn([{ x: activeCombatant.x, y: activeCombatant.y }, { x: target.x, y: target.y }], 900);
      healCombatant(target.id, amt);
      if(lowerSpellName==='soothe')setCombatants(prev=>prev.map(c=>c.id===target.id?{...c,conditions:addOrUpdateCondition(c.conditions,{name:'Soothe',value:2,durationRounds:10})}:c));
      showResultBanner({
        actorName: activeCombatant.name,
        actionName: spell.name,
        headline: `Restored ${target.name}`,
        highlightValue: `+${amt} HP`,
        detail: `${spell.name} restored ${amt} HP.`,
        tone: 'heal',
      });
      pushLog({
        actorName: activeCombatant.name,
        side: 'pc',
        action: spell.name,
        detail: `Restored ${amt} HP to ${target.name}.`,
      });
      return;
    }

    // Self / Ally / Friendly Emanation Buff Spells
    if (
      spell.targetType === 'self' ||
      spell.targetType === 'singleAlly' ||
      (spell.targetType === 'emanation' && !spell.saveType && !spell.damageFormula)
    ) {
      if (spell.conditionApplied) {
        const isEidolonSpell = lowerSpellName.includes('eidolon');
        const linkedEidolon = isEidolonSpell
          ? combatants.find((c) => c.masterCombatantId === turnOwner?.id && c.companionKind === 'eidolon' && !c.defeated)
          : undefined;
        const emanationCells =
          spell.targetType === 'emanation'
            ? getEmanationCells(activeCombatant.x, activeCombatant.y, effectiveRange, encounter, tileMap, true, activeCombatant.size)
            : null;
        const targets = linkedEidolon
          ? [linkedEidolon]
          : emanationCells
          ? combatants.filter((c) => c.side === 'pc' && !c.defeated && occupiedSquareKeys(c).some(k=>emanationCells.has(k)))
          : [spell.targetType === 'singleAlly' && chosenTarget?.side === 'pc' ? chosenTarget : activeCombatant];
        const targetIds = new Set(targets.map((t) => t.id));
        setCombatants((prev) =>
          prev.map((c) =>
            targetIds.has(c.id)
              ? { ...c, conditions: addOrUpdateCondition(isEidolonSpell?c.conditions.filter(k=>k.name!=='Boosted'&&k.name!=='Reinforced'):c.conditions, { ...spell.conditionApplied!,...(isEidolonSpell?{expiresOnId:activeCombatant.id,expiresAt:'start' as const}:{}) }) }
              : c
          )
        );
        targets.forEach((t) => {
          spawnVfx(
            {
              kind: 'buff_aura',
              fromX: t.x,
              fromY: t.y,
              toX: t.x,
              toY: t.y,
              color: '#60A5FA',
              secondaryColor: '#DBEAFE',
            },
            800
          );
          spawnFloat(t.x, t.y, spell.conditionApplied!.name.toUpperCase(), 'condition');
        });
        playSfx('heal');
        showResultBanner({
          actorName: activeCombatant.name,
          actionName: spell.name,
          headline: `${spell.conditionApplied.name} Granted`,
          highlightValue: `${targets.length} Ally`,
          detail: `Affected: ${targets.map((t) => t.name).join(', ')}.`,
          tone: 'buff',
        });
        pushLog({
          actorName: activeCombatant.name,
          side: 'pc',
          action: spell.name,
          detail: `Granted ${spell.conditionApplied.name} to ${targets.map((t) => t.name).join(', ')}.`,
        });
      }
      return;
    }

    // Offensive spells use the same validated area as preview.
    const primaryTarget = chosenTarget && chosenTarget.side==='enemy'&&!chosenTarget.defeated
      ?chosenTarget:undefined;
    const originTile=preparedArea?.aim??chosenTile??primaryTarget;
    if(!originTile)return;
    let targets:Combatant[]=primaryTarget?[primaryTarget]:[];
    if(preparedArea){
      targets=spellAreaTargets(preparedArea,combatants,activeCombatant.id);
    }else if(spell.targetType==='multiEnemy'){
      const others=combatants.filter(c=>c.side==='enemy'&&!c.defeated&&c.id!==primaryTarget?.id&&
        validateSpellPoint(activeCombatant,c,effectiveRange,encounter,tileMap).ok);
      targets=selectedTargets??[...targets,...others].slice(0,2);
    }

    focusActionAndReturn([{ x: activeCombatant.x, y: activeCombatant.y }, originTile], 950);

    // Spawn Elemental Spell VFX matching exact AoE shape!
    if (spell.targetType === 'aoeCone') {
      spawnVfx(
        {
          kind: 'spell_cone',
          fromX: activeCombatant.x,
          fromY: activeCombatant.y,
          toX: originTile.x,
          toY: originTile.y,
          color: spellColors.primary,
          secondaryColor: spellColors.secondary,
          radiusFt: spell.areaRadiusFt ?? effectiveRange,
        },
        880
      );
    } else if (spell.targetType === 'aoeBurst' || spell.targetType === 'emanation') {
      const burstOrigin = spell.targetType === 'emanation' ? activeCombatant : originTile;
      spawnVfx(
        {
          kind: 'spell_burst',
          fromX: activeCombatant.x,
          fromY: activeCombatant.y,
          toX: burstOrigin.x,
          toY: burstOrigin.y,
          color: spellColors.primary,
          secondaryColor: spellColors.secondary,
          radiusFt: spell.areaRadiusFt ?? effectiveRange,
        },
        880
      );
    } else if (spell.targetType === 'aoeLine') {
      spawnVfx(
        {
          kind: 'spell_line',
          fromX: activeCombatant.x,
          fromY: activeCombatant.y,
          toX: originTile.x,
          toY: originTile.y,
          color: spellColors.primary,
          secondaryColor: spellColors.secondary,
        },
        820
      );
    } else {
      const vfxTargets = targets.length > 0 ? targets : primaryTarget ? [primaryTarget] : [];
      vfxTargets.forEach((t) => {
        spawnVfx(
          {
            kind: spell.damageFormula ? 'spell_bolt' : 'debuff_pulse',
            fromX: activeCombatant.x,
            fromY: activeCombatant.y,
            toX: t.x,
            toY: t.y,
            color: spell.damageFormula ? spellColors.primary : '#C084FC',
            secondaryColor: spellColors.secondary,
          },
          780
        );
      });
    }

    if (spell.isSpellAttack && primaryTarget) {
      // Spell attacks are attacks: multiple attack penalty, status penalties/bonuses, and concealment flat checks apply.
      const sure=hasCondition(activeCombatant,'Sure Strike');
      spendActions(activeCombatant.id,0,1);
      const immunities=spellEffectImmunity(primaryTarget,spell);
      if(immunities.length){pushLog({actorName:activeCombatant.name,side:'pc',action:spell.name,detail:primaryTarget.name+' immune ('+immunities.join(', ')+').'});return;}
      const spellVis = getTargetVisibilityState(activeCombatant, primaryTarget, encounter, tileMap, lightSources, darknessZones);
      if (spellVis.flatCheckDC > 0 && !sure) {
        const flat = rollD20();
        if (flat < spellVis.flatCheckDC) {
          playSfx('miss');
          spawnFloat(primaryTarget.x, primaryTarget.y, 'MISSED (FLAT)', 'miss');
          pushLog({
            actorName: activeCombatant.name,
            side: 'pc',
            action: spell.name,
            detail: `${spellVis.reason} — flat check ${flat} vs DC ${spellVis.flatCheckDC} failed.`,
            degree: 'failure',
          });
          return;
        }
      }
      const firstNat = sure?Math.max(rollD20(),rollD20()):rollD20();
      const spellCaster = activeCombatant;
      const spellTarget = primaryTarget;
      const { ac } = getEffectiveAC(spellTarget, spellCaster, combatants, tileMap, { ranged: true });
      const attackOf = (n: number) => resolveSpellAttackRoll(spellCaster,spellTarget,spell,spellAtk,n,ac,{onOwnTurn:true,attribute:sc?.ability,ignoreCircumstancePenalties:sure,guidance:true});
      setCombatants(prev=>prev.map(c=>c.id===spellCaster.id?{...c,conditions:consumeGuidance(removeCondition(c.conditions,'Sure Strike'))}:c));
      // Hero Point reroll on a missed spell attack (not with Sure Strike, which is already a fortune effect).
      const finishSpellAttack = (nat: number) => {
      const activeCombatant = spellCaster;
      const primaryTarget = spellTarget;
      const {total:atkMod,rollTotal:total,degree:deg,rawDegree,mapPenalty:spellMap}=attackOf(nat);
      const acNote = recordEnemyAcDeduction(primaryTarget, nat, total, rawDegree, ac);
      if (deg === 'success' || deg === 'criticalSuccess') {
        const packets=scaleSpellAttackPackets(rollSpellDamagePackets(spell,f=>rollFormula(f).total),deg);
        const dmg=packets.reduce((sum,p)=>sum+p.amount,0);
        const persistent=deg==='criticalSuccess'&&spell.persistentDamage?[spell.persistentDamage]:undefined;
        if(dmg>0||persistent)applyDamageToCombatant(primaryTarget.id,dmg,spell.damageType??'force',deg==='criticalSuccess',spell.name,{packets,persistent,magical:true,attackerId:activeCombatant.id,criticalAttack:deg==='criticalSuccess',damageSource:{magical:true,ghostTouch:false}});
        if(lowerSpellName==='hydraulic push'){
          let x=primaryTarget.x,y=primaryTarget.y;
          const dx=Math.sign(x-activeCombatant.x),dy=Math.sign(y-activeCombatant.y);
          for(let i=0;i<(deg==='criticalSuccess'?2:1);i++){
            const nx=x+dx,ny=y+dy;
            if(nx<0||ny<0||nx>=encounter.gridWidth||ny>=encounter.gridHeight||tileMap.get(tileKey(nx,ny))?.terrain==='wall'||combatants.some(c=>c.id!==primaryTarget.id&&!c.defeated&&c.x===nx&&c.y===ny))break;
            x=nx;y=ny;
          }
          if(x!==primaryTarget.x||y!==primaryTarget.y){
            const zFt=getTileElevationFt(x,y,tileMap),drop=primaryTarget.zFt-zFt;
            triggerUnitSlide([primaryTarget.id],primaryTarget.x,primaryTarget.y,x,y,primaryTarget.side);
            setCombatants(prev=>prev.map(c=>c.id===primaryTarget.id?{...c,x,y,zFt,conditions:drop>=5?addOrUpdateCondition(c.conditions,{name:'Prone'}):c.conditions}:c));
            if(drop>=5)applyDamageToCombatant(primaryTarget.id,calculateFallingDamage(drop,primaryTarget.hasCatFall,primaryTarget.skillRanks?.acrobatics??0),'bludgeoning',false,'Hydraulic Push fall');
          }
        }
        playSfx(deg === 'criticalSuccess' ? 'crit' : 'hit');
        showResultBanner({
          actorName: activeCombatant.name,
          actionName: spell.name,
          headline: deg === 'criticalSuccess' ? `CRITICAL SPELL HIT on ${primaryTarget.name}!` : `Spell Hit ${primaryTarget.name}`,
          highlightValue: `-${dmg} ${(spell.damageType ?? 'MAG').slice(0, 4).toUpperCase()}`,
          detail: `Spell attack ${total} (d20=${nat} ${formatMod(atkMod)}${spellMap ? `, MAP ${spellMap}` : ''}) → ${degreeLabel(deg)}!${acNote}`,
          tone: deg === 'criticalSuccess' ? 'crit' : 'hit',
          degree: deg,
        });
        pushLog({
          actorName: activeCombatant.name,
          side: 'pc',
          action: spell.name,
          detail: `Spell attack ${total} → ${degreeLabel(deg)} for ${dmg} ${spell.damageType ?? 'magic'} damage!${acNote}`,
          degree: deg,
        });
      } else {
        playSfx('miss');
        spawnFloat(primaryTarget.x, primaryTarget.y, 'MISS', 'miss');
        showResultBanner({
          actorName: activeCombatant.name,
          actionName: spell.name,
          headline: `Spell Missed ${primaryTarget.name}`,
          highlightValue: `Roll ${total}`,
          detail: `Spell attack rolled ${total} (d20=${nat} ${formatMod(atkMod)}${spellMap ? `, MAP ${spellMap}` : ''}).${acNote}`,
          tone: 'miss',
          degree: deg,
        });
        pushLog({
          actorName: activeCombatant.name,
          side: 'pc',
          action: spell.name,
          detail: `Spell attack ${total} missed.${acNote}`,
          degree: deg,
        });
      }
      };
      if (sure) finishSpellAttack(firstNat);
      else runChecksWithHeroPoints([{ pc: spellCaster, label: `${spell.name} spell attack vs ${spellTarget.name}`, dc: ac, nat: firstNat, totalOf: (n) => attackOf(n).rollTotal, degreeOf: (n) => attackOf(n).degree, apply: finishSpellAttack }]);
      return;
    }

    // Saving Throw Spells
    if (targets.length === 0) {
      showResultBanner({
        actorName: activeCombatant.name,
        actionName: spell.name,
        headline: 'Spell Detonated — No Foes Caught',
        detail: `No hostile targets were inside the area centered at (${originTile.x}, ${originTile.y}).`,
        tone: 'info',
      });
      pushLog({
        actorName: activeCombatant.name,
        side: 'pc',
        action: spell.name,
        detail: `Cast at (${originTile.x}, ${originTile.y}) — no enemies caught in area.`,
      });
      return;
    }

    const summaryParts: string[] = [];
    let totalDamageDealt = 0;
    let hadCritFail = false;
    // Area damage is rolled once and applied to every creature (each saves separately).
    const spellPackets=rollSpellDamagePackets(spell,f=>rollFormula(f).total);
    const isArea = spell.targetType === 'aoeBurst' || spell.targetType === 'aoeCone' || spell.targetType === 'aoeLine' || spell.targetType === 'emanation';
    for (const foe of targets) {
      if(isImmuneToSpell(foe,spell,activeCombatant.id,encounter.id)){summaryParts.push(foe.name+': temporarily immune');continue;}
      const saveKey = spell.saveType ?? 'reflex';
      // Cover between the area's origin and the creature adds to Reflex saves.
      const areaOrigin = preparedArea?.origin ?? activeCombatant;
      const coverBonus = saveKey === 'reflex' && isArea ? getAreaCoverBonus(foe, areaOrigin.x, areaOrigin.y, tileMap) : 0;
      const immunities=spellEffectImmunity(foe,spell);
      if(immunities.length){summaryParts.push(foe.name+': immune ('+immunities.join(', ')+')');continue;}
      // Area effects do not target a concealed/hidden creature individually.
      if(!isArea){
        const visibility=getTargetVisibilityState(activeCombatant,foe,encounter,tileMap,lightSources,darknessZones);
        if(visibility.flatCheckDC&&rollD20()<visibility.flatCheckDC){summaryParts.push(foe.name+': missed (targeting flat check)');continue;}
      }
      const nat = rollD20();
      const {total:saveMod,rawDegree,degree:deg}=resolveSpellSave(activeCombatant,foe,spell,saveKey,nat,spellDC,[{source:'area:cover',type:'circumstance',value:coverBonus}]);
      if (deg === 'criticalFailure') hadCritFail = true;
      if (foe.side === 'enemy') {
        const hiddenBound = deduceSaveModFromHiddenSave(spellDC, rawDegree, saveMod - foe.saves[saveKey]);
        if (hiddenBound.min !== undefined || hiddenBound.max !== undefined) {
          setCombatants((prev) =>
            updateCombatantsWithEnemyIntel(prev, foe.id, (intel) => ({
              ...intel,
              saves: {
                ...intel.saves,
                [saveKey]: mergeBound(intel.saves[saveKey], hiddenBound),
              },
            }))
          );
        }
      }

      const outcome=resolveSpellSaveOutcome(spell,deg,spellPackets,{casterId:activeCombatant.id,casterLevel:activeCombatant.level,targetId:foe.id});
      const dmg=outcome.packets.reduce((sum,p)=>sum+p.amount,0);
      totalDamageDealt+=dmg;
      if(dmg>0||outcome.persistent.length)applyDamageToCombatant(foe.id,dmg,spell.damageType??'force',deg==='criticalFailure',spell.name,{packets:outcome.packets,persistent:outcome.persistent,magical:true,attackerId:activeCombatant.id,damageSource:{magical:true,ghostTouch:false}});
      if(outcome.conditions.length||spell.saveImmunity){
        setCombatants(prev=>prev.map(c=>c.id===foe.id?applySpellSaveImmunity(applySpellOutcomeConditions(c,outcome.conditions),spell,deg,activeCombatant.id,encounter.id):c));
        for(const condition of outcome.conditions)spawnFloat(foe.x,foe.y,condition.name.toUpperCase()+(condition.value===undefined?'':' '+condition.value),'condition');
      }else if(!dmg&&!outcome.persistent.length)spawnFloat(foe.x,foe.y,'RESISTED','miss');
      summaryParts.push(foe.name+': '+degreeLabel(deg)+(spellPackets.length||outcome.persistent.length?' ('+dmg+' dmg)':'')+
        (outcome.conditions.length?' · '+outcome.conditions.map(c=>c.name+(c.value===undefined?'':' '+c.value)).join(', '):''));
    }
    playSfx(hadCritFail ? 'crit' : 'hit');
    showResultBanner({
      actorName: activeCombatant.name,
      actionName: spell.name,
      headline:
        targets.length === 1
          ? `${spell.name} on ${targets[0].name}`
          : `${spell.name} Hit ${targets.length} Foes`,
      highlightValue:
        totalDamageDealt > 0
          ? `-${totalDamageDealt} ${(spell.damageType ?? 'DMG').slice(0, 4).toUpperCase()}`
          : `DC ${spellDC}`,
      detail: `DC ${spellDC} ${spell.saveType ?? 'save'} — ${summaryParts.join(' · ')}.`,
      tone: hadCritFail ? 'crit' : totalDamageDealt > 0 ? 'hit' : 'debuff',
    });
    pushLog({
      actorName: activeCombatant.name,
      side: 'pc',
      action: spell.name,
      detail: `DC ${spellDC} ${spell.saveType ?? 'save'} — ${summaryParts.join(' · ')}.`,
    });
  };
  return { executeSpellCast };
}
