import {requiresPrimitiveTeleportDestination} from '../../compendium/primitiveSpellDisplay';
import {bringsAnother,visibleTeleportSquares} from './nativePrimitiveTeleport';
import {deliverySpellEligible,deliveryPlacementChoices,ownsExpansiveSpellstrike,type DeliveryPlacement} from './weaponDeliveredSave';
import {spellAreaShape} from './spellTargeting';
import {requiresPrimitiveCasterWeaponChoice} from '../../compendium/primitiveSpellDisplay';
import {casterWeaponChoices} from './weaponStrikeProgram';
import {reviewedAtomicDirectSaveSource} from '../../pf2eRulesCompendium';
import {primitiveSpellRow} from './primitiveSpellProfile';
import {relayPoint,spellRelayAllies,warpSquares} from './warpSpace';
import {FORCE_FLING,isForceFling,forceFlingChoices} from './magusForceFling';
import {settleDevastatingSpellstrikeSplash} from './magusFollowups';
import {dieRollerFromRandom} from '../resolution/checks';
import {THUNDEROUS_STRIKE,isThunderousStrike,thunderousStrikeChoices} from './magusThunderousStrike';
import {isSpinningStaff,spinningStaffChoices,spinningStaffRequest} from './magusSpinningStaff';
import {isInnerUpheaval,innerUpheavalChoiceRequest} from './monkInnerUpheaval';
import type {ActionRequest} from '../core/contracts';
import {DIMENSIONAL_ASSAULT,isDimensionalAssault,planDimensionalAssault} from './magusDimensionalAssault';
import type {StrikeGeometry} from './atomicStrike';
import {isShieldingStrike,planShieldingStrike} from './magusShieldingStrike';
import {isForceFang} from './magusForceFang';
import {isShootingStar,shootingStarWeapon} from './magusShootingStar';
import {validateStrike} from './strikeCheck';
import {ammunitionTracked,playerAmmunitionIssue} from './playerAmmunition';
import {spellCastingIssue} from './spellDisruption';
import {isBoomingBlast,planBoomingBlast,boomingBlastSaves,applyBoomingBlastFear} from './magusBoomingBlast';
import {rollSpellDisruption} from './spellDisruption';
import type { CombatEncounterData, Combatant, CombatLogEntry, ConditionName, DamageComponent, GridTile, SpellEntry, WeaponAttack } from '../../../types/pf2e';
import type { PlayerActionKind } from '../../playerRules';
import {volatileSparkSpellstrike,rangedSpellstrikeEligible} from './magusVolatileSpark';
import { eligibleSpellstrike, withinSpellAura, baneAffected } from '../../playerRules';
import {spellEffectImmunity} from './spellDisruption';
import {planSustainDebit,eligibleAuraSustain,planAuraSustain,expandedAuraRadius,auraSustainBenefitAvailable} from './combatSustain';
import {planAuraCackle} from './witchHexEffects';
import {openWitchPatronTrigger} from './witchPatronEffects';
import {hasReviewedWispImmunity} from './wispSpellImmunity';
import type { CastOption } from '../../spellcasting';
import {primitiveCastChoices,requiresPrimitiveCastChoice,requiresPrimitiveSecondaryRecipient} from '../../compendium/primitiveSpellDisplay';
import {attackResponseSpellOf,reactionSpellOf} from '../../compendium/reactionSpells';
import { planCastResources, type CastSelection } from './spellCastResources';
import { resolveCastVariant, availableCastCosts } from './spellCastVariants';
import { getPf2eDistanceFt3D, checkLineAndCover, getEffectiveSave } from '../../combatEngine';
import { rollD20, evaluateDegreeOfSuccess, degreeLabel } from '../../pf2eRules';
import type { BoardMoveMode } from './combatTargetingPreview';

type CombatantUpdater = (update: (prev: Combatant[]) => Combatant[]) => void;
type PushLog = (entry: Omit<CombatLogEntry, 'id' | 'round'>) => void;
type SpendActions = (actorId: string, cost: number, addAttacks?: number, kind?: PlayerActionKind, preserveSpellshape?: boolean) => void;
type Point = { x: number; y: number };
type CanPay = (actor: Combatant, cost: number, kind?: PlayerActionKind) => boolean;
type SpellstrikeTarget = { actorId: string; targetId: string; weaponId: string;mode?:'swipe'|'expanded';secondTargetId?:string };

interface BoardSpellEntryContext {
  activeCombatant: Combatant | null | undefined;
  selectedTarget: Combatant | null | undefined;
  strikeGeometry?:()=>StrikeGeometry|undefined;
  tryNativeForceFling?:(request:ActionRequest)=>boolean;
  tryNativeThunderousStrike?:(request:ActionRequest)=>boolean;
  dispatchSpinningStaff?:(request:ActionRequest)=>boolean;
  nextSpinningStaffId?:()=>string;
  tryNativeForceFang?: (selection:CastSelection,targetId:string)=>boolean;
  encounter:CombatEncounterData;
  tileMap:Map<string,GridTile>;
  spendActions:SpendActions;
  combatants: Combatant[];
  spellstrikeTarget: SpellstrikeTarget | null;
  activeActionsRemaining: number;
  executeStrike: (attacker: Combatant, target: Combatant, weapon: WeaponAttack, options: {
    actionCost: number; mapIncrement: number; firearmSpellstrike?:boolean; rangedSpellstrike?:boolean; boomingBlast?:boolean; shootingStar?:boolean; shieldingStrike?:CastSelection; dimensionalAssault?:CastSelection; extraSpellDamage?: { formula: string; type: string; persistent?: DamageComponent }; labelOverride: string;
  }) => boolean;
  setCombatants: CombatantUpdater;
  setSpellstrikeTarget: (target: SpellstrikeTarget | null) => void;
  pushLog: PushLog;
  canPay: CanPay;
  castChoiceRef: { current: CastSelection | null };
  executeSpellCast: (spell: SpellEntry, cost: 1 | 2 | 3, target: Combatant | null, tile: Point | null) => void;
  setAdjNote: (note: string) => void;
  setShowAdjudicate: (show: boolean) => void;
  setPendingSpellCast: (pending: { spell: SpellEntry; actionCost: 1 | 2 | 3 } | null) => void;
  setSpellHoverTile: (tile: Point | null) => void;
  setMoveMode: (mode: BoardMoveMode) => void;
  setRunicTargetId: (id: string | null) => void;
  setMultiSpellTargetIds: (ids: string[]) => void;
  focusActionAndReturn: (points: Point[], holdMs?: number) => void;
  /** Has the player pick one square on a small map. */
  setBoardChoice?: (choice:{title:string;options:readonly import('./boardMapChoice').MapChoiceOption[];onPick:(index:number)=>void})=>void;
  /** A spellshape changes this cast. */
  shaped?: boolean;
  pickSquare?: (title: string, group: string, squares: readonly Point[], onPick: (square: Point) => void) => void;
}

/** Resolve the selected casting option before entering target selection or execution. */
export function initiateBoardSpellCast({ shaped, activeCombatant, selectedTarget, strikeGeometry, tryNativeForceFling, tryNativeThunderousStrike, dispatchSpinningStaff, nextSpinningStaffId, tryNativeForceFang, encounter, tileMap, spendActions, combatants, spellstrikeTarget, activeActionsRemaining, executeStrike, setCombatants, setSpellstrikeTarget, pushLog, canPay, castChoiceRef, executeSpellCast, setAdjNote, setShowAdjudicate, setPendingSpellCast, setSpellHoverTile, setMoveMode, setRunicTargetId, setMultiSpellTargetIds, focusActionAndReturn, pickSquare,setBoardChoice }: BoardSpellEntryContext,
    spellOrOption: SpellEntry | CastOption,
    actionOverride?: 1 | 2 | 3,
    slotRank?: number,
    programChoice?:string
  ): void {
    if (!activeCombatant || activeCombatant.side !== 'pc') return;
    const requestedOption:CastOption|null='kind' in spellOrOption&&'spell' in spellOrOption?spellOrOption:null;
    const selection=requestedOption?{actorId:activeCombatant.id,optionKey:requestedOption.key,rank:slotRank??requestedOption.defaultRank??requestedOption.spell.rank,...(programChoice!==undefined?{programChoice}:{})}:null;
    const plan=selection?planCastResources({...activeCombatant,castScene:combatants},selection):null;
    if(plan&&!plan.ok){if(plan.reason==='relinquished-control')pushLog({actorName:activeCombatant.name,side:'pc',action:'Relinquish Control',detail:'Your apparition only casts its own spells.'});else if(plan.reason==='dedicated-apparition')pushLog({actorName:activeCombatant.name,side:'pc',action:requestedOption!.spell.name,detail:'This apparition is dedicated to an expanded spell until that spell ends.'});return;}
    const option=plan?.ok?plan.option:null;
    const rank=selection?.rank;
    let spell:SpellEntry=plan?.ok?plan.spell:spellOrOption as SpellEntry;
    if(spell.publishedSpellSourceId==='spells:Yph1UqZU8vMc9bJG'){
      pushLog({actorName:activeCombatant.name,side:'pc',action:spell.name,detail:'Use the Entreat Spirit skill selector above the command deck; it verifies the bonded creature and pays resources atomically.'});return;
    }
    if(reactionSpellOf(spell.publishedSpellSourceId)||attackResponseSpellOf(spell.publishedSpellSourceId)){
      pushLog({actorName:activeCombatant.name,side:'pc',action:spell.name,detail:'This spell is a reaction. The game asks you when its trigger happens.'});return;
    }
    // A restricted point must pass the authoritative option/debit path.
    if(activeCombatant.daily?.graveFocusRestricted&&!selection&&spell.isFocus&&!spell.isCantrip)return;
    // Thrall cantrips use dedicated native owned-token controls.
    if(spell.publishedSpellSourceId==='spells:1JaRoJvlf8EPvnnD'||spell.publishedSpellSourceId==='spells:NWDTNTpfPEc821pu'||spell.publishedSpellSourceId==='spells:4kQMFyRKj5Gv13zl'||spell.publishedSpellSourceId==='spells:cg1l2AxBenLU6JFE'||spell.publishedSpellSourceId==='spells:4JXxqBXigKECcpTm'||spell.publishedSpellSourceId==='spells:fgmxDC2PH2TEYGKG'||spell.publishedSpellSourceId==='spells:tFWa3ouvMC5Zz3P0')return;
    if(isForceFling(spell)){
      if(spellstrikeTarget||!selection||!selectedTarget||!tryNativeForceFling||!nextSpinningStaffId||actionOverride!==undefined&&actionOverride!==1||!canPay(activeCombatant,1))return;
      const g=strikeGeometry?.(),choice=g&&forceFlingChoices(activeCombatant,selectedTarget,g).find(c=>c.key===selection.programChoice);
      if(!choice){pushLog({actorName:activeCombatant.name,side:'pc',action:spell.name,detail:'Choose an eligible one-handed melee weapon and enemy within 15 feet.'});return;}
      tryNativeForceFling({id:nextSpinningStaffId().replace('spinning-staff','force-fling'),actorId:activeCombatant.id,actionId:FORCE_FLING,targetIds:[selectedTarget.id],choices:{optionKey:selection.optionKey,rank:selection.rank,weaponId:choice.key}});
      return;
    }
    if(isThunderousStrike(spell)){
      if(spellstrikeTarget||!selection||!selectedTarget||!tryNativeThunderousStrike||!nextSpinningStaffId||actionOverride!==undefined&&actionOverride!==1||!canPay(activeCombatant,1))return;
      const g=strikeGeometry?.(),choice=g&&thunderousStrikeChoices(activeCombatant,selectedTarget,combatants,g).find(c=>c.key===selection.programChoice);
      if(!choice){pushLog({actorName:activeCombatant.name,side:'pc',action:spell.name,detail:'Choose a cone containing the selected melee target and wield a weapon in two hands.'});return;}
      tryNativeThunderousStrike({id:nextSpinningStaffId().replace('spinning-staff','thunderous-strike'),actorId:activeCombatant.id,actionId:THUNDEROUS_STRIKE,targetIds:[selectedTarget.id],choices:{optionKey:selection.optionKey,rank:selection.rank,weaponId:choice.weaponId,aimX:choice.x,aimY:choice.y}});
      return;
    }
    if(isInnerUpheaval(spell)){
      if(spellstrikeTarget||!selection||!selectedTarget||!dispatchSpinningStaff||!nextSpinningStaffId||actionOverride!==undefined&&actionOverride!==1||!canPay(activeCombatant,1))return;
      const request=innerUpheavalChoiceRequest(nextSpinningStaffId().replace('spinning-staff','inner-upheaval'),selection,selectedTarget.id,selection.programChoice);
      if(!request){pushLog({actorName:activeCombatant.name,side:'pc',action:'Inner Upheaval',detail:'Choose an unarmed Strike or Flurry and a damage type against the selected foe.'});return;}
      dispatchSpinningStaff(request);
      return;
    }
    if(isSpinningStaff(spell)){
      if(spellstrikeTarget||!selection||!selectedTarget||!dispatchSpinningStaff||!nextSpinningStaffId||actionOverride!==undefined&&actionOverride!==1||!canPay(activeCombatant,1))return;
      const g=strikeGeometry?.(),choice=g&&spinningStaffChoices(activeCombatant,selectedTarget,combatants,g).find(c=>c.key===selection.programChoice);
      if(!choice){pushLog({actorName:activeCombatant.name,side:'pc',action:'Spinning Staff',detail:'Select two distinct foes within reach of the same wielded staff.'});return;}
      dispatchSpinningStaff(spinningStaffRequest(nextSpinningStaffId(),selection,selectedTarget.id,choice.key,choice.weaponId));
      return;
    }
    if(isDimensionalAssault(spell)){
      if(spellstrikeTarget||!selection||!selectedTarget||actionOverride!==undefined&&actionOverride!==1||!canPay(activeCombatant,1))return;
      const g=strikeGeometry?.(),assault=g&&planDimensionalAssault(activeCombatant,selectedTarget,selection,combatants,g);
      if(!assault){pushLog({actorName:activeCombatant.name,side:'pc',action:'Dimensional Assault',detail:'Choose a visible, legal arrival square within melee reach of your selected foe.'});return;}
      if(tryNativeForceFling&&nextSpinningStaffId)tryNativeForceFling({id:nextSpinningStaffId().replace('spinning-staff','dimensional-assault'),actorId:activeCombatant.id,actionId:DIMENSIONAL_ASSAULT,targetIds:[selectedTarget.id],choices:{optionKey:selection.optionKey,rank:selection.rank,weaponId:assault.weapon.id,programChoice:selection.programChoice!}});
      return;
    }
    if(isShieldingStrike(spell)){
      if(spellstrikeTarget||!selection||!selectedTarget||actionOverride!==undefined&&actionOverride!==1||!canPay(activeCombatant,1))return;
      const shield=planShieldingStrike(activeCombatant,selectedTarget,selection,combatants,tileMap);
      if(!shield){pushLog({actorName:activeCombatant.name,side:'pc',action:'Shielding Strike',detail:'Choose an available shield and a legal melee target.'});return;}
      executeStrike(activeCombatant,selectedTarget,shield.weapon,{actionCost:1,mapIncrement:1,shieldingStrike:selection,labelOverride:'Shielding Strike'});
      return;
    }
    if(isForceFang(spell)){
      if(spellstrikeTarget||!selection||!selectedTarget||actionOverride!==undefined&&actionOverride!==1)return;
      if(!tryNativeForceFang?.(selection,selectedTarget.id))pushLog({actorName:activeCombatant.name,side:'pc',action:'Force Fang',detail:'Requires an eligible target and native cast authority.'});
      return;
    }
    if(isShootingStar(spell)){
      if(spellstrikeTarget||!plan?.ok||plan.option.kind!=='focus'||!selectedTarget||selectedTarget.defeated||selectedTarget.mergedFamiliar||selectedTarget.side===activeCombatant.side||actionOverride!==undefined&&actionOverride!==1||!canPay(activeCombatant,1))return;
      const cast={...spell,traits:['concentrate','focus','magus'],actions:1 as const};
      if(spellCastingIssue(activeCombatant,cast,tileMap))return;
      const weapon=activeCombatant.weapons.find(w=>shootingStarWeapon(activeCombatant,w)&&!playerAmmunitionIssue(activeCombatant,w,ammunitionTracked(encounter))&&validateStrike(activeCombatant,selectedTarget,w,combatants,tileMap,1,false).allowed);
      if(!weapon){pushLog({actorName:activeCombatant.name,side:'pc',action:'Shooting Star',detail:'Requires a legal ranged Strike with a ready ranged or thrown weapon.'});return;}
      if(!rollSpellDisruption(activeCombatant,cast,()=>rollD20()).success){
        spendActions(activeCombatant.id,1);setCombatants(prev=>prev.map(c=>c.id===activeCombatant.id?{...c,...plan.resources,spellstrikeSpent:activeCombatant.spellstrikeSpent}:c));
        pushLog({actorName:activeCombatant.name,side:'pc',action:'Shooting Star',detail:'Cast disrupted.'});return;
      }
      if(executeStrike(activeCombatant,selectedTarget,weapon,{actionCost:1,mapIncrement:1,shootingStar:true,labelOverride:'Shooting Star'}))setCombatants(prev=>prev.map(c=>c.id===activeCombatant.id?{...c,...plan.resources}:c));
      return;
    }
    if(isBoomingBlast(spell)){
      if(spellstrikeTarget||!selection||!selectedTarget)return;
      const blast=planBoomingBlast(activeCombatant,selectedTarget,selection,combatants,encounter,tileMap,actionOverride);
      if(!blast){pushLog({actorName:activeCombatant.name,side:'pc',action:'Booming Blast',detail:'Requires a legal firearm target, loaded firearm and available focus and actions.'});return;}
      const disruption=rollSpellDisruption(activeCombatant,blast.spell,()=>rollD20());
      if(!disruption.success){
        spendActions(activeCombatant.id,blast.cost);
        setCombatants(prev=>prev.map(c=>c.id===activeCombatant.id?{...c,...blast.resources,spellstrikeSpent:activeCombatant.spellstrikeSpent}:c));
        pushLog({actorName:activeCombatant.name,side:'pc',action:'Booming Blast',detail:'Cast disrupted.'});return;
      }
      if(!executeStrike(activeCombatant,selectedTarget,blast.weapon,{actionCost:blast.cost,mapIncrement:1,boomingBlast:true,labelOverride:'Booming Blast'}))return;
      const results=boomingBlastSaves(activeCombatant,blast.spell,blast.dc,combatants,encounter,tileMap,()=>rollD20());
      setCombatants(prev=>applyBoomingBlastFear(prev.map(c=>c.id===activeCombatant.id?{...c,...blast.resources}:c),activeCombatant.id,results));
      for(const result of results)pushLog({actorName:activeCombatant.name,side:'pc',action:'Booming Blast',detail:result.name+' — '+(result.degree?degreeLabel(result.degree):'Immune')+(result.value?' (Frightened '+result.value+')':''),degree:result.degree});
      return;
    }
    if(!spellstrikeTarget?.mode&&(requiresPrimitiveCastChoice(spell)?!selection||!primitiveCastChoices(spell,activeCombatant.level)?.some(c=>c.key===programChoice):requiresPrimitiveSecondaryRecipient(spell)?!selection||!programChoice:requiresPrimitiveCasterWeaponChoice(spell)?!selection||!casterWeaponChoices(activeCombatant,spell).some(c=>c.key===programChoice):programChoice!==undefined))return;
    if(spellstrikeTarget?.actorId===activeCombatant.id&&spellstrikeTarget.mode){
      const actor=activeCombatant,mode=spellstrikeTarget.mode,g=strikeGeometry?.(),targetIds=[spellstrikeTarget.targetId,...(spellstrikeTarget.secondTargetId?[spellstrikeTarget.secondTargetId]:[])];
      if(!g||!selection||!option||!selection.optionKey||!deliverySpellEligible({...option,spell},actor,mode)||!dispatchSpinningStaff||!nextSpinningStaffId||!setBoardChoice)return;
      const send=(spellTarget?:string,placement?:DeliveryPlacement)=>{
        if(dispatchSpinningStaff({id:nextSpinningStaffId().replace('spinning-staff',mode==='swipe'?'spell-swipe':'expanded-spellstrike'),actorId:actor.id,actionId:mode==='swipe'?'activity:spell-swipe':'activity:expanded-spellstrike',targetIds,choices:{weaponIds:targetIds.map(()=>spellstrikeTarget.weaponId),optionKey:selection.optionKey,rank:selection.rank,...(spellTarget?{spellTarget}:{}),...(placement?{placement:{...placement}}:{})}}))setSpellstrikeTarget(null);
      };
      const area=spellAreaShape(spell);
      const placements=area&&ownsExpansiveSpellstrike(actor)?targetIds.flatMap(id=>deliveryPlacementChoices(combatants,actor,spell,id,g)):[];
      if(mode==='expanded'||placements.length){
        const options=placements.map(p=>({label:combatants.find(t=>t.id===p.anchorId)?.name+' • aim '+(p.aimX+1)+', '+(p.aimY+1)+(p.originX!==undefined?' from '+(p.originX+1)+', '+(p.originY!+1):''),square:{x:p.aimX,y:p.aimY,group:'Expansive Spellstrike'}}));
        if(mode==='swipe')options.push({label:'Spell Swipe: affect only the struck foes'} as typeof options[number]);
        if(!options.length)return;
        setBoardChoice({title:'Choose '+spell.name+' area',options,onPick:i=>i===placements.length&&mode==='swipe'?send():placements[i]&&send(undefined,placements[i])});return;
      }
      if(area||spell.targetType==='multiEnemy'){send();return;}
      setBoardChoice({title:'Choose the foe receiving '+spell.name,options:targetIds.map(id=>({label:combatants.find(t=>t.id===id)?.name??id})),onPick:i=>targetIds[i]&&send(targetIds[i])});return;
    }
    if(spellstrikeTarget?.actorId===activeCombatant.id){
      const target=combatants.find(c=>c.id===spellstrikeTarget.targetId&&!c.mergedFamiliar&&!c.defeated);
      const weapon=activeCombatant.weapons.find(w=>w.id===spellstrikeTarget.weaponId);
      if(!option||!eligibleSpellstrike(option)||!target||!weapon||activeCombatant.spellstrikeSpent||activeActionsRemaining<2)return;
      if(weapon.isRanged&&!rangedSpellstrikeEligible(activeCombatant,target,weapon,tileMap))return;
      const rankUsed=rank??spell.rank;
      if(option.ranks.length&&!option.ranks.some(r=>r.rank===rankUsed&&r.free>0))return;
      const immune=spellEffectImmunity(target,spell,activeCombatant).length>0;
      if(!executeStrike(activeCombatant,target,weapon,{actionCost:2,mapIncrement:2,...(weapon.isRanged?volatileSparkSpellstrike(activeCombatant,target,weapon,tileMap)?{firearmSpellstrike:true}:{rangedSpellstrike:true}:{}),extraSpellDamage:immune?undefined:{formula:!weapon.isRanged&&spell.name.toLowerCase()==='ignition'?spell.damageFormula!.replace(/d4/g,'d6'):spell.damageFormula!,type:spell.damageType??'force',persistent:spell.persistentDamage?{...spell.persistentDamage,formula:!weapon.isRanged&&spell.name.toLowerCase()==='ignition'?spell.persistentDamage.formula.replace(/d4/g,'d6'):spell.persistentDamage.formula}:undefined},labelOverride:'Spellstrike ('+spell.name+')'}))return;
      setCombatants(prev=>{
        const updated=prev.map(c=>c.id===activeCombatant.id?{...c,...(plan?.ok?plan.resources:{}),spellstrikeSpent:true}:c);
        if(!immune&&spell.damageFormula)return settleDevastatingSpellstrikeSplash(updated,activeCombatant.id,target.id,spell.damageType??'force',dieRollerFromRandom({next:Math.random}));
        return updated;
      });
      if(immune)pushLog({actorName:activeCombatant.name,side:'pc',action:spell.name,detail:target.name+' is immune to the spell component; weapon Strike resolves normally.'});
      setSpellstrikeTarget(null);return;
    }
    // Choose a reviewed variant at the actual cast rank, never a default
    // action count for a missing/invalid explicit table.
    if(spell.castVariants!==undefined){
      if(actionOverride===undefined)return;
      const variant=resolveCastVariant(spell,actionOverride,activeCombatant.level);
      if(!variant.ok){pushLog({actorName:activeCombatant.name,side:'pc',action:spell.name,detail:variant.reason});return;}
      spell=variant.spell;
    }
    if(spell.manualOnly&&spell.actions==='variable'&&actionOverride!==undefined){
      if(!canPay(activeCombatant,actionOverride))return;
      // Numeric selection for a manual variable spell is an explicit player decision.
      castChoiceRef.current=selection;
      setMoveMode('none');setRunicTargetId(null);setMultiSpellTargetIds([]);setSpellHoverTile(null);setPendingSpellCast({spell,actionCost:actionOverride});return;
    }
    if (spell.manualOnly && typeof spell.actions !== 'number') {
      pushLog({ actorName: activeCombatant.name, side: 'pc', action: spell.name, detail: 'Manual rule: '+spell.description+' Resolve the casting time or trigger at the table.' });
      setAdjNote(spell.name+': '+spell.description);
      setShowAdjudicate(true);
      return;
    }
    const cost = (actionOverride ?? (typeof spell.actions === 'number' ? spell.actions : 2)) as 1 | 2 | 3;
    if (!canPay(activeCombatant,cost,'cast-a-spell')) return;
    if(!availableCastCosts(spell,activeCombatant.level).includes(cost))return;

    if (spell.isFocus && !spell.isCantrip && !spell.sustainedRepeat && (activeCombatant.focusPointsCurrent ?? 0) <= 0) return;
    if (option && (option.kind === 'prepared' || option.kind === 'spontaneous')) {
      const choice = option.ranks.find((r) => r.rank === rank);
      if (!choice || choice.free <= 0) return;
    }
    castChoiceRef.current = selection;

    if(requiresPrimitiveTeleportDestination(spell)){
      const g=strikeGeometry?.(),pending=castChoiceRef.current;
      const squares=g?visibleTeleportSquares(activeCombatant,combatants,g,spell.rangeFt):[];
      if(!pickSquare||!pending||!squares.length){pushLog({actorName:activeCombatant.name,side:'pc',action:spell.name,detail:'No legal visible teleport destination.'});return;}
      pickSquare(spell.name+(bringsAnother(activeCombatant,combatants)?': the spell will be lost, because another creature would come along':': choose an unoccupied visible square'),'Teleport',squares,p=>{
        castChoiceRef.current={...pending,programChoice:p.x+','+p.y};
        setMoveMode('none');setRunicTargetId(null);setMultiSpellTargetIds([]);setSpellHoverTile(null);
        setPendingSpellCast({spell,actionCost:cost});
      });
      return;
    }
    const lower = spell.name.toLowerCase();
    const isImmediateNoTarget =
      spell.manualOnly || spell.targetType === 'self' ||
      spell.targetType === 'emanation' ||
      (['heal','harm'].includes(lower) && cost === 3) ||
      (Boolean(spell.lightEffect) && typeof spell.lightEffect === 'object') ||
      lower.includes('eidolon');

    if (isImmediateNoTarget) {
      setMoveMode('none');setRunicTargetId(null);setMultiSpellTargetIds([]);
      setSpellHoverTile(null);
      setPendingSpellCast({spell,actionCost:cost});
      return;
    }

    setMoveMode('none');
    setRunicTargetId(null);setMultiSpellTargetIds([]);
    setSpellHoverTile(null);
    // Warp Space: the player picks the square first, then targets from there.
    if(spell.warpSpace){
      const caster=activeCombatant,squares=warpSquares(caster,{encounter,tileMap}),pending=castChoiceRef.current;
      if(!pickSquare||!pending||!squares.length){pushLog({actorName:caster.name,side:'pc',action:'Warp Space',detail:'No square within 30 feet that you can see.'});return;}
      pickSquare('Warp Space: where '+spell.name+' comes from','Warp',squares,from=>{
        castChoiceRef.current={...pending,warpFrom:{x:from.x,y:from.y}};
        setPendingSpellCast({ spell, actionCost: cost });
      });
      return;
    }
    // Spell Relay: an ally with the feat may be the spell's point of origin. Its player says so here.
    const relaying=castChoiceRef.current,relayAllies=relaying&&setBoardChoice&&!shaped&&(primitiveSpellRow(spell,activeCombatant,cost,relaying.programChoice)||reviewedAtomicDirectSaveSource(spell,activeCombatant.level))?spellRelayAllies(combatants,activeCombatant,spell,{encounter,tileMap}):[];
    if(relaying&&setBoardChoice&&relayAllies.length){
      setBoardChoice({title:'Spell Relay: where '+spell.name+' comes from',options:[{label:'Your own space'},...relayAllies.map(a=>({label:a.name+"'s space (their reaction)"}))],onPick:i=>{
        const ally=relayAllies[i-1];
        if(ally)castChoiceRef.current={...relaying,warpFrom:relayPoint(ally)};
        setPendingSpellCast({spell,actionCost:cost});
      }});
      return;
    }
    setPendingSpellCast({ spell, actionCost: cost });

    // Smoothly zoom/pan if needed so the caster & closest potential targets are clearly visible
    const isAlly =
      !spell.summonSubtype &&
      spell.lightEffect !== 'darkness' &&
      spell.targetType !== 'aoeBurst' &&
      spell.targetType !== 'aoeLine' &&
      spell.targetType !== 'aoeCone' &&
      (lower === 'heal' || Boolean(spell.healFormula) || spell.targetType === 'singleAlly');
    const cands = combatants.filter((c) => !c.mergedFamiliar&&!c.defeated && (spell.anyCreature ? true : isAlly ? (c.side==='enemy')===(activeCombatant.side==='enemy') : (c.side==='enemy')!==(activeCombatant.side==='enemy')));
    if (cands.length > 0) {
      focusActionAndReturn(
        [{ x: activeCombatant.x, y: activeCombatant.y }, ...cands.slice(0, 3).map((c) => ({ x: c.x, y: c.y }))],
        1200
      );
    }
  }

interface BoardAuraContext {
  combatants: Combatant[];
  turnOwnerId?:string;
  tileMap: Map<string, GridTile>;
  pushLog: PushLog;
  round: number;
  canPay: CanPay;
  spendActions: SpendActions;
  setCombatants: CombatantUpdater;
}

/** Preserve legacy aura save and sustain behavior in a shared action adapter. */
export function createBoardAuraActions({ combatants, turnOwnerId, tileMap, pushLog, round, setCombatants }: BoardAuraContext) {
  const rollBaneSaves=(caster:Combatant,radius:number,dc:number,previous:string[])=>{
    const results=combatants.filter(c=>(c.side==='enemy')!==(caster.side==='enemy')&&!c.mergedFamiliar&&!c.defeated&&!previous.includes(c.id)&&!hasReviewedWispImmunity(c)&&!c.immunities?.includes('mental')&&withinSpellAura(radius,getPf2eDistanceFt3D(caster.x,caster.y,caster.zFt,c.x,c.y,c.zFt),checkLineAndCover(caster.x,caster.y,c.x,c.y,tileMap).blocked)).map(c=>{
      const nat=rollD20(),deg=evaluateDegreeOfSuccess(nat,nat+getEffectiveSave(c,'will'),dc);
      pushLog({actorName:caster.name,side:'pc',action:'Bane',detail:c.name+' — '+degreeLabel(deg),degree:deg});return {id:c.id,failed:deg==='failure'||deg==='criticalFailure'};
    });return baneAffected(previous,results);
  };
  const eligibleAura=(caster:Combatant,name:ConditionName)=>eligibleAuraSustain(caster,name,round);
  const canSustainAura=(caster:Combatant,name:ConditionName)=>!!turnOwnerId&&!!eligibleAura(caster,name)&&!!planSustainDebit(combatants,caster.id,turnOwnerId);
  const sustainAura=(caster:Combatant,name:ConditionName)=>{
    const aura=eligibleAura(caster,name);
    if(!aura||!turnOwnerId||!canSustainAura(caster,name))return;
    const expands=auraSustainBenefitAvailable(aura,round);
    const radius=expands?expandedAuraRadius(aura):aura.auraRadiusFt!;
    const affected=expands&&aura.auraSustain!.save==='will'?rollBaneSaves(caster,radius,aura.spellDC!,aura.affectedIds??[]):aura.affectedIds;
    setCombatants(prev=>{
      const live=prev.find(c=>c.id===caster.id),selected=live&&eligibleAura(live,name);
      if(!selected||JSON.stringify(selected)!==JSON.stringify(aura))return prev;
      return planAuraSustain(prev,caster.id,turnOwnerId,name,round,affected)??prev;
    });
    pushLog({actorName:caster.name,side:'pc',action:'Sustain '+name.replace(' Aura',''),detail:expands?'Aura expands to '+radius+' ft.':'Aura duration renewed.'});
  };
  const cackleAura=(caster:Combatant,name:ConditionName,natural:number)=>{
    const aura=eligibleAura(caster,name);
    if(!aura||!turnOwnerId)return;
    // Preflight without rolling any aura saves. A disrupted cast never grants the benefit.
    const preview=planAuraCackle(combatants,caster.id,turnOwnerId,name,round,natural,aura.affectedIds??[]);
    if(!preview)return;
    const expands=auraSustainBenefitAvailable(aura,round);
    const radius=expands?expandedAuraRadius(aura):aura.auraRadiusFt!;
    const affected=!preview.disrupted&&expands&&aura.auraSustain!.save==='will'?rollBaneSaves(caster,radius,aura.spellDC!,aura.affectedIds??[]):aura.affectedIds??[];
    setCombatants(prev=>{
      const live=prev.find(c=>c.id===caster.id),selected=live&&eligibleAura(live,name);
      if(!selected||JSON.stringify(selected)!==JSON.stringify(aura))return prev;
      const result=planAuraCackle(prev,caster.id,turnOwnerId,name,round,natural,affected);
      return result?result.disrupted?result.state:openWitchPatronTrigger(result.state,caster.id,round):prev;
    });
    pushLog({actorName:caster.name,side:'pc',action:'Cackle',detail:preview.disrupted?'Hex disrupted; Focus Point spent.':expands?'Aura expands to '+radius+' ft.':'Aura duration renewed.'});
  };
  return { rollBaneSaves, sustainAura,canSustainAura,cackleAura };
}
