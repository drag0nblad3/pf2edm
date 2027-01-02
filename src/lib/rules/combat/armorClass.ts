import {nextAttackAcPenalty} from './nextAttack';
import {animalSkinAC} from './levelSixClassFeats';
import {fixedAreaACModifiers} from './classFeatPassives';
import {runningSpellRank} from '../imports/liveEffectRules';
import {RIVER} from '../integration/sustainedGifts';
import {formModifiers} from '../integration/battleFormState';
import {coatingWard} from '../effects/compiledCoatings';
import {combatRollFacts,combatRollSnapshot} from '../integration/combatRuntimeContext';
import {equipmentUsable,equipmentPatched,type EquipmentDurability} from '../resolution/equipmentDurability';
import {animalShieldCover} from '../integration/animalShield';
import {legchairCover} from './mountSupport';
import {ridingFeat} from '../integration/mountedCombat';
import {studentWaterCover,aquaticOffGuard} from './waterMovement';
import {metalAuraACModifiers} from '../integration/kineticistAuraJunctions';
import {earthJunctionAC} from '../integration/kineticistJunctions';
import {lavaShellAC} from '../integration/impulseActions';
import {DIVERTING_VORTEX,hasScopedEffect} from '../effects/sourceScopedEffects';
import type {Combatant,GridTile} from '../../../types/pf2e';
import {actorVerifiedArmorClassBasis,coatedArmorModifiers,stagedEquipmentArmorClass} from '../integration/stagedEquipmentModifiers';
import {timedConsumableBombCoverReduction} from '../integration/timedConsumableEffects';
import {wornBombs} from '../imports/wornBombs';
import {lookupEquipment,isPublishedBomb} from '../../equipmentCompendium';
import {constructSpellDefense} from '../integration/constructCompanion';
import {innovationArmorSpellDefense} from '../integration/inventorArmorInnovation';
import {livingFortificationAC} from '../integration/gunslingerInitiativeDeeds';
import {scopedClassModifiers} from '../imports/scopedClassRules';
import {wornArmorClass} from '../imports/wornSaveModifiers';
import {weaponParryAC} from '../traits/weaponParry';
import type {CompiledEffectClockContext} from '../effects/compiledEffects';
import {isOffGuardAgainst,creatureCoverBonus} from './defensiveGeometry';
import {shootingStarTrailActive,shootingStarCover} from '../integration/magusShootingStar';
import {ownsStarlitSpan} from '../integration/magusVolatileSpark';
import {activeClassStance,stanceAcModifiers,stanceStatusAC} from '../../earlyClassFeatures';
import {clockworkDefenseAC} from '../integration/clockworkSoldier';
import {avowedInsightDefenseModifiers} from '../integration/ancestryRecallRewards';
import {monsterHunterCandidates} from '../integration/monsterHunter';
import {duelingParryBonus,twinParryBonus,extravagantParryBonus,outwitAgainst,raisedShieldACBonus,shieldTakeCoverAC} from '../../playerRules';
import {checkCreatureLine} from './visibility';
import {spiritShieldProtection,greaterSecurityProtects} from './spiritShields';
import {compiledGuards} from '../imports/compiledCreatureStrikes';
import {liveArmorChanges,liveCompiledModifiers} from '../integration/liveCompiledEffects';
import {stackModifiers,type NumericModifierAdjustment,type NumericModifier} from '../resolution/modifiers';
import {combatConditionCandidates} from '../integration/combatConditionModifiers';
import {ownedCombatFlatModifiers} from '../imports/runtimeModifiers';
import {hasCondition,conditionWithinSourceReach} from './conditionState';
import {ownedCheckModifiers,spatialCreatureCheckModifiers} from '../imports/ownedCheckRules';
import {trapFinderModifiers} from './trapFinderModifiers';
import {stalkedOffGuard} from '../integration/rangerTerrain';
import {publishedTerrainAdvantageOffGuard} from '../integration/publishedTerrainAdvantage';
import {coveringStanceAcBonusLeaf as coveringStanceAcBonus,spellParryBonusLeaf as spellParryBonus,esotericWardenBonusLeaf as esotericWardenBonus,defendSummonerAcBonusLeaf as defendSummonerAcBonus} from '../integration/priorityClassDefenses';
import {formationTraining,traditionalResistances,twitchyHazardDefenseModifiers,webWalkerAcModifiers} from '../../ancestryCombatPassives';
import {oracleCurseACModifiers} from '../../oracleClass';

/** "This bonus increases to +3 against physical ranged attacks", while the guard is up. */
function guardAgainstRanged(target:Combatant,weapon?:import('../../../types/pf2e').WeaponAttack):NumericModifier[]{
 // Diverting Vortex: any ranged weapon, but only physical unarmed attacks.
 if(hasScopedEffect(target.sourceScopedEffects??[],{ownerId:target.id,targetId:target.id,sourceId:DIVERTING_VORTEX,option:'vortex'})&&
  !(weapon&&(weapon.weaponCategory==='unarmed'||weapon.traits.some(t=>t.toLowerCase()==='unarmed'))&&!['bludgeoning','piercing','slashing'].includes(weapon.damageType)))return [{source:'Diverting Vortex',type:'status',value:1}];
 const guard=target.side==='enemy'&&target.compiledEffects?compiledGuards.get(target.monsterSaveRoot?.parentId??''):undefined;
 return guard?.acAgainstRanged&&target.compiledEffects!.groups.some(g=>g.sourceId===guard.sourceId)?[{source:guard.name,type:'circumstance',value:guard.acAgainstRanged}]:[];
}
export function getEffectiveAC(
  target: Combatant,
  attacker: Combatant | null,
  allCombatants: Combatant[],
  tileMap: Map<string, GridTile>,
  opts?: { strikeWeapon?:import('../../../types/pf2e').WeaponAttack; spell?:boolean; ranged?: boolean; area?: boolean; extraCircumstanceAC?:number; activityOffGuard?:boolean; movementReaction?:boolean; reactionOrFreeAction?:boolean; trapAttack?:boolean; ignoreLesserCover?:boolean;/** Bullseye: lesser and standard cover do nothing, and greater cover counts as standard. */reducesCover?:boolean; ignoreLesserCoverActorId?:string; shootingStar?:boolean; bombSourceId?:string; effectClock?:CompiledEffectClockContext; effectTraits?:readonly string[]; extraModifiers?:readonly NumericModifier[]; modifierAdjustments?:readonly NumericModifierAdjustment[] }
) {
  const {offGuard,flanked}=isOffGuardAgainst(target,attacker,allCombatants,opts?.ranged===false&&!opts?.area,opts?.strikeWeapon);
  const isOffGuard=offGuard||opts?.activityOffGuard===true||aquaticOffGuard(target,tileMap)||
    (!!attacker&&!opts?.area&&!opts?.trapAttack&&(publishedTerrainAdvantageOffGuard(attacker,target,tileMap)||stalkedOffGuard(attacker,target)));
  const worn=wornArmorClass(target,{flanked,movementReaction:opts?.movementReaction,originTraits:attacker?.traits,effectTraits:opts?.effectTraits});
  // An item bonus from a spell competes with the armor's, so it needs the parts of this Armor Class.
  const live=liveArmorChanges(target,opts?.effectClock),known=live&&actorVerifiedArmorClassBasis(target);
  // Geometry and legacy effect adapters contribute candidates; C owns the
  // sign-specific typed stacking. Do not count inherited Off-Guard twice.
  const candidates:NumericModifier[]=[
    ...constructSpellDefense(target,opts?.spell===true),...innovationArmorSpellDefense(target,opts?.spell===true),
    ...scopedClassModifiers(target,'ac',{ranged:opts?.area?undefined:opts?.ranged,originTraits:attacker?.traits}),
    ...oracleCurseACModifiers(target,Boolean(opts?.movementReaction||opts?.reactionOrFreeAction)),
    ...worn.candidates,...animalSkinAC(target),...coatedArmorModifiers(target),{source:'Item Coating (ward)',type:'circumstance',value:coatingWard(target.conditions)?.ac??0},...livingFortificationAC(target),...earthJunctionAC(target),...lavaShellAC(target),...metalAuraACModifiers(target,allCombatants,tileMap),...fixedAreaACModifiers(target,allCombatants,tileMap),
    ...(target.side==='enemy'?ownedCheckModifiers(target,{kind:'ac',statistic:'ac',originTraits:opts?.trapAttack===true?[...(attacker?.traits??[]),'trap']:attacker?.traits,effectTraits:opts?.trapAttack===true?['trap']:opts?.effectTraits}):[]),
    ...spatialCreatureCheckModifiers(target,{kind:'ac',statistic:'ac'},allCombatants,(a,b)=>!checkCreatureLine(a,b,tileMap).blocked),
    ...combatConditionCandidates(target,'ac',undefined,attacker?.id).filter(m=>m.source!=='off-guard'),
    ...liveCompiledModifiers(target,'ac',undefined,opts?.effectClock).filter(m=>m.type!=='item'||!!known),
    ...(opts?.ranged&&!opts.spell&&!opts.area?guardAgainstRanged(target,opts.strikeWeapon):[]),
    ...(attacker&&!opts?.area?nextAttackAcPenalty(target,attacker,allCombatants,opts?.ranged===false,opts?.strikeWeapon):[]),
    {source:'Current Spell',type:'circumstance',value:opts?.ranged&&!opts.area&&target.conditions.some(c=>c.applicationId==='feats:ajesR7y0jWzqjAgc')?2:0},
    // Lesser cover against ranged attacks, spells among them.
    {source:'River Carving Mountains (lesser cover)',type:'circumstance',value:opts?.ranged&&!opts.area&&!opts.ignoreLesserCover&&runningSpellRank(target,RIVER)!==undefined?1:0},
    ...(!opts?.area?monsterHunterCandidates(target,'Monster Warden',attacker?.id):[]),
    ...(!opts?.area&&attacker?avowedInsightDefenseModifiers(target,attacker):[]),
    ...trapFinderModifiers(target,opts?.trapAttack&&!opts?.area),
    ...formationTraining(target,allCombatants),
    {source:'Shields of the Spirit',type:'status',value:spiritShieldProtection(target,allCombatants,tileMap)?1:0},
    ...twitchyHazardDefenseModifiers(target,opts?.trapAttack===true||attacker?.traits?.some(t=>['hazard','trap'].includes(t.toLowerCase()))),
    ...webWalkerAcModifiers(target,opts?.effectTraits??attacker?.traits),
    ...traditionalResistances(target,opts?.effectTraits),
    {source:'Reinforced',type:'status',value:hasCondition(target,'Reinforced')?1:0},
    {source:'Magic Hide',type:'status',value:hasCondition(target,'Magic Hide')?1:0},
    {source:'Familiar of Balanced Luck',type:'status',value:hasCondition(target,'Familiar Luck Bonus')?1:0},
    {source:'Familiar of Balanced Luck penalty',type:'status',value:hasCondition(target,'Familiar Luck Penalty')?-1:0},
    {source:flanked?'Off-Guard (Flanked)':'Off-Guard',type:'circumstance',value:isOffGuard?-2:0},
    {source:'Defensive reaction',type:'circumstance',value:opts?.extraCircumstanceAC??0},
    {source:'Scamper',type:'circumstance',value:hasCondition(target,'Scamper')?2:0},
    ...weaponParryAC(target),
    {source:'Dueling Parry',type:'circumstance',value:duelingParryBonus(target)},
    {source:'Twin Parry',type:'circumstance',value:twinParryBonus(target)},
    {source:'Extravagant Parry',type:'circumstance',value:extravagantParryBonus(target)},
    {source:'Spell Parry',type:'circumstance',value:spellParryBonus(target)},
    {source:'Esoteric Warden',type:'status',value:esotericWardenBonus(target,attacker?.id,'ac')},
    {source:'Defend Summoner',type:'circumstance',value:defendSummonerAcBonus(allCombatants,target)},
    ...target.conditions.filter(c=>c.name==='Devoted Guardian'&&conditionWithinSourceReach(target,c,allCombatants)).map(c=>({source:'Devoted Guardian',type:'circumstance' as const,value:c.value===2?2:1})),
    {source:'Calculate Threats',type:'circumstance',value:hasCondition(target,'Calculate Threats')?2:0},
    {source:'Outwit',type:'circumstance',value:!opts?.area&&outwitAgainst(target,attacker?.id)?1:0},
    {source:'Activate Defenses',type:'circumstance',value:clockworkDefenseAC(target,allCombatants)},
    // Mountain Stance (+4 item, Dex cap +0) and Crane Stance (+1 circumstance).
    {source:'Stance (item AC, Dex cap)',type:'untyped',value:target.side==='pc'?stanceAcModifiers(target).item:0},
    {source:'Stance',type:'circumstance',value:target.side==='pc'?stanceAcModifiers(target).circumstance:0},
    {source:'Mountain Stronghold',type:'circumstance',value:hasCondition(target,'Mountain Stronghold')?2:0},
    {source:'Hydraulic Deflection',type:'circumstance',value:hasCondition(target,'Hydraulic Deflection')?1:0},
    {source:'Ceremony of Protection',type:'circumstance',value:hasCondition(target,'Ceremony of Protection')?1:0},
    {source:"Clan's Edge Parry",type:'circumstance',value:hasCondition(target,"Clan's Edge Parry")?1:0},
    ...(!opts?.area&&attacker?target.conditions.filter(c=>c.name==='Dance of the Mousedeer'&&c.vsId===attacker.id).map(c=>({source:'Dance of the Mousedeer',type:'circumstance' as const,value:c.value===4?4:2})):[]),
    {source:'Rain of Embers Stance',type:'status',value:target.side==='pc'?stanceStatusAC(target):0},
  ];
  const rider=allCombatants.find(c=>c.id===target.mountedRiderId&&c.mountedOnId===target.id);
  if(rider&&ridingFeat(rider,'Mounted Shield')&&rider.shield&&rider.shieldHeld!==false&&!isShieldBroken(rider.shield)&&hasCondition(rider,'Shield Raised'))
    candidates.push({source:'Mounted Shield',type:'circumstance',value:raisedShieldACBonus(rider)});
  for(const owner of allCombatants)
    if(greaterSecurityProtects(owner,target)&&owner.shield&&owner.shieldHeld!==false&&!isShieldBroken(owner.shield)&&hasCondition(owner,'Shield Raised'))
      candidates.push({source:'Greater Security',type:'circumstance',value:raisedShieldACBonus(owner)});
  const shield=target.shield;
  if(hasCondition(target,'Shield Raised')&&shield&&target.shieldHeld!==false&&!isShieldBroken(shield))
    {candidates.push({source:'Raised shield',type:'circumstance',value:Math.max(raisedShieldACBonus(target),shieldTakeCoverAC(target))});
    if(equipmentPatched(shield))candidates.push({source:'Shoddy shield',type:'item',value:-2});}
  else if(hasCondition(target,'Shield Raised')&&!shield)
    candidates.push({source:'Legacy shield spell',type:'circumstance',value:1});
  if(hasCondition(target,'Magic Shield'))candidates.push({source:'Magic Shield',type:'circumstance',value:1});

  // Cover: lesser (+1, a creature in the way), standard (+2, cover terrain), greater (+4, Take Cover behind standard)
  let coverBonus = Math.max(animalShieldCover(target,allCombatants),coveringStanceAcBonus(allCombatants,target));
  if (attacker) {
    const los = checkCreatureLine(attacker,target,tileMap);
    coverBonus = Math.max(coverBonus,los.coverBonus);
    coverBonus=Math.max(coverBonus,creatureCoverBonus(attacker,target,allCombatants,opts?.ranged===true&&ownsStarlitSpan(attacker)&&activeClassStance(attacker)==='Arcane Cascade',opts?.ignoreLesserCoverActorId),studentWaterCover(target,attacker,tileMap));
  }
  if(attacker && !opts?.area && legchairCover(allCombatants,target.id)){
    coverBonus=Math.max(coverBonus,1);
  }
  if (hasCondition(target, 'Taking Cover')) {
    if (coverBonus >= 2) coverBonus = 4;
    else if (hasCondition(target, 'Prone') && opts?.ranged) coverBonus = 4;
    else coverBonus = Math.max(coverBonus, 2);
  }
  if(attacker&&!opts?.area&&(opts?.shootingStar||shootingStarTrailActive(allCombatants,target.id)))coverBonus=shootingStarCover(coverBonus);
  if(opts?.ignoreLesserCover&&coverBonus===1)coverBonus=0;
  if(opts?.reducesCover)coverBonus=coverBonus>=4?2:0;
  if(attacker&&opts?.ranged&&!opts.area&&opts.bombSourceId){
    const bomb=lookupEquipment(opts.bombSourceId);
    if(isPublishedBomb(bomb)&&bomb.t.includes('alchemical')){
      // Evaluate lesser cover before any separate Bomber's Eye reduction.
      // Standard/greater cover is not reclassified as lesser by that elixir.
      if(coverBonus===1&&wornBombs(attacker,opts.bombSourceId).ignoresLesserCover)coverBonus=0;
      coverBonus=Math.max(0,coverBonus-timedConsumableBombCoverReduction(attacker.conditions));
    }
  }
  const owned=ownedCombatFlatModifiers(target,'ac',{
    raging:hasCondition(target,'Raging'),facts:combatRollFacts(target),
    snapshot:{...combatRollSnapshot(target,attacker,undefined,tileMap),flanked,offGuard:isOffGuard,coverBonus},
  });
  candidates.unshift(...owned.candidates);
  if(coverBonus>0)candidates.push({source:'Cover',type:'circumstance',value:coverBonus});
  const allowed=formModifiers(target,[...candidates,...(opts?.extraModifiers??[])]);
  const composed=target.battleForm?undefined:stagedEquipmentArmorClass(target,allowed,opts?.modifierAdjustments,worn,live);
  const resolved=composed??stackModifiers(allowed,opts?.modifierAdjustments);
  const applied=resolved.trace.filter(t=>t.applied).map(t=>t.modifier);
  const gained=applied.filter(m=>m.type==='circumstance'&&m.value>0).reduce((n,m)=>n+m.value,0);
  // A psi phase bolt sends part of the target's cover or shield out of phase.
  const phased=Math.min(gained,Math.max(0,...target.conditions.filter(c=>c.name==='Phased Cover').map(c=>c.value??1))),circumstanceBonus=gained-phased;
  const baseAC=composed?.base??target.ac;
  const breakdown=[`Base ${baseAC}`,...applied.map(m=>`${m.value>0?'+':''}${m.value} ${m.source}`),...(phased?[`-${phased} Phased Cover`]:[])];
  return {ac:baseAC+resolved.total-phased,isOffGuard,flanked,coverBonus,breakdown,circumstanceBonus,modifierTrace:resolved.trace,modifierAdjustmentTrace:resolved.adjustmentTrace,featIssues:owned.issues};
}

/** Cover bonus to a Reflex save against an area effect originating from (ox, oy). */
export function getAreaCoverBonus(
  target: Combatant,
  ox: number,
  oy: number,
  tileMap: Map<string, GridTile>
): number {
  let cover = Math.max(animalShieldCover(target),checkCreatureLine({x:ox,y:oy},target,tileMap).coverBonus,studentWaterCover(target,{x:ox,y:oy},tileMap));
  if (hasCondition(target, 'Taking Cover')) cover = cover >= 2 ? 4 : Math.max(cover, 2);
  return cover;
}

export function isShieldBroken(shield: EquipmentDurability): boolean {
  return !equipmentUsable(shield);
}

