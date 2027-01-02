import {scarecrowDamage} from './bellflowerCrop';
import {naturesPrecisionDice} from './beastmasterFeats';
import {equipmentInterferenceModifiers} from './combatConditionModifiers';
import {ownedTearingBleed} from '../../weaponEquipmentFacts';
import {runningModifiers} from '../imports/liveEffectRules';
import {isUnarmedAttack} from '../combat/borrowedTraining';
import {canReceiveVitalDamage} from '../../spellEffects';
import {strategicReposeChosen} from '../combat/classFeatPassives';
import {crackShotPrecision} from '../combat/loadedShot';
import {weaponHitDamage} from '../effects/weaponDamage';
import {ownedStrikeDice,ownedStrikeDamageModifiers,ownedTraitWeapon} from '../imports/ownedStrikeRules';
import {affixedDamageModifiers} from './affixedWeaponActivation';
import {attackRetaliationModifiers} from './monsterDamageHistory';
import {aquaticPredatorDamage} from './publishedDamagePassives';
import {emblazonedEnergyDamage,emblazonedWeaponDamage} from './emblazonArmament';
import {propertyRunePersistent,propertyRuneExtraDamage} from './propertyRuneRiders';
import {lookupWeaponPropertyRune,weaponRuneGrants} from './propertyRuneCatalog';
import {rushingGoatDamage,type PreviousMovementEvidence} from './previousActionEvidence';
import {volatileSparkSpellDefense} from './magusVolatileSpark';
import {eidolonStrikeRider} from './eidolonFeatures';
import {strikeTargetMarks} from './strikeTargetMarks';
import {archetypePreciseStrike,backstabberPrecision,bountyHunterPrecision} from './archetypePrecision';
import {ownedArchetypeGrant} from '../imports/archetypeGrants';
import {creatureSizeRank} from '../combat/gridGeometry';
import {inSpiritTrance} from './spiritTrance';
import {commonerMobModifiers,elementalResonanceModifiers,maulerDamageModifiers,publishedEnemyStrikeDamage} from './lowLevelMonsterPassives';
import {monsterDamageHistoryModifiers} from './monsterDamageHistory';
import {sereneSpellDamageFormula} from './sereneMutagenRules';
import {energyWeaponDamage} from './energyMutagenRules';
import {timedConsumableStoneFist,timedConsumableStrikeDamageModifiers} from './timedConsumableEffects';
import {innovationWeaponDieStep} from './inventorInnovation';
import {overdriveStrikeDamage} from './inventorOverdrive';
import {collectClassStrikeFlats} from '../imports/weaponGroupPrecision';
import {twofoldTineIntensified} from './magusTwofoldTine';
import {powderPunchDamage,arcaneCascadeStrikeDamage,floodedRiverAttack} from '../../earlyClassFeatures';
import {submergedWaterFootprint} from '../combat/waterMovement';
import {pointBlankDamage} from './fighterStances';
import {championStrikeSpiritDamage} from '../progression/champion';
import {oathOfTheSlayerDamage} from '../combat/championOaths';
import {implementsEmpowerment} from './thaumaturge';
import {constantStrikeDice} from '../imports/creatureConstants';
import {sizeMeleeDamageBonus} from '../combat/sizeEffects';
import {creatureDistanceFt,isNear} from '../combat/gridGeometry';
import {liveWeaponTraitProfile,gravityWeaponDamage} from './weaponHistory';
import {burnItAlchemicalFireBonus,applyBurnItPersistentFire} from '../../ancestryFeatEffects';
import {collectOwnedWeaponSteps} from './weaponStepRules';
import {ancestryCriticalPersistent} from '../../ancestryRangedStrikes';
import {kinHunterDamageModifiers} from './ancestryRecallRewards';
import {bristleDamage,quietusDamage,ancestryTargetDamage,ancestryMeleeCriticalPersistent,avengeInGloryDamageModifiers,celebrationModifiers,fiendWorshipperBonusDamage,elementalAssaultDamage} from '../../ancestryCombatPassives';
import {collectStrikeDamageRiders,settleStrikeDamageRiders,ownedWeaponGroupPrecision} from '../imports/strikeDamageRiders';
import {inheritedStrikeDamage} from '../imports/strikeFeatModifiers';
import {stackModifiers} from '../resolution/modifiers';
import {publishedKickbackModifiers} from '../imports/publishedKickback';
import {dockhandSwigModifiers,targetScopedRollModifiers} from './combatConditionModifiers';
import type {Combatant,WeaponAttack,DamagePacket,DamageComponent,ConditionName,GridTile} from '../../../types/pf2e';
import {hasCondition,statusBonus,statusPenalty} from '../../combatEngine';
import {countAlliesWithMeleeReach} from './meleeReach';
import {formAttacker,formModifiers} from './battleFormState';
import {rogueSneakAttackWeaponEligible,sneakAttackProfile} from './sneakAttack';
import {direWolfRootId,DIRE_WOLF_JAWS_ID} from './packAnimals';
import {monsterStrikeRiders} from '../../monsterRules';
import {rollFormula} from '../../pf2eRules';
import {hasCriticalHitImmunity,supportedAdditionalDamage} from '../../damagePackets';
import {effectiveShieldWeapon,rageDamageProfile,strategicDice,swashbucklerPrecision,rangerPrecisionDice,rangerPreyActive,rageAppliesToWeapon,preciseStrikeWeaponEligible,furiousFinishBonus,titanMaulerWeapon,witnessedSpellcaster} from '../../playerRules';
import {rageInstinctText} from './dedicationCombatEffects';
import type {NumericModifier} from '../resolution/modifiers';
import type {ActivatedStrikeDamage} from '../effects/compiledTalismans';
import {doubledDamageFormula} from '../resolution/damageFormula';
import type {DamageDiceAlteration} from '../resolution/damageAlterations';
import {boundedCriticalDamageReduction,resolveWeaponDice,type WeaponDiceOverride} from '../resolution/weaponDamage';
import {checkedDie,type DieRoller} from '../resolution/checks';
import {countFormulaDice} from '../combat/attackVfx';

function kaijuOathDamage(actor:Combatant,target:Combatant,weapon:WeaponAttack){
 if(!actor.size||!target.size||creatureSizeRank(target.size)-creatureSizeRank(actor.size)<2||
    !ownedArchetypeGrant(actor,'kaijuOath'))return [];
 const ability=weapon.attackAttribute&&actor.playerAttributes?.[weapon.attackAttribute];
 const rank=ability===undefined?0:weapon.attackBonus-actor.level-ability-(weapon.potency??0);
 return [{source:'Kaiju Defense Oath',type:'circumstance' as const,value:rank===6||rank===8?6:4}];
}
export interface StrikeDamageOptions {
 combination?:boolean;
 previousMovementEvidence?:PreviousMovementEvidence;
 tileMap?:Map<string,GridTile>;
 /** Encounter clock for source-owned automatic first-hit limits. */
 encounterId?:string;
 /** Live source owner just before this settled hit consumes its allowance. */
 constantStrikeOwner?:Combatant;
 /** Trusted, action-local, exact rider-term changes only; never stored on an actor. */
 riderAlterations?:readonly DamageDiceAlteration[];
 /** Trusted action-local base weapon dice overrides; never mutate equipment. */
 diceOverrides?:readonly WeaponDiceOverride[];
 furiousFinish?:boolean;
 baseDamageAdjustment?:number; extraDice?:number; gorillaPound?:boolean; statusDamageBonus?:number; mapOverride?:number; bonusPrecisionDice?:number; weaponHistoryTurnId?:string;
 firearmSpellstrike?:boolean;
 extraSpellDamage?:{formula:string;type:string;persistent?:DamageComponent;label?:string};
 /** Damage a free activation adds to this hit, as its entry publishes it. */
 activatedDamage?:readonly ActivatedStrikeDamage[];
 /** Typed bonuses and penalties to damage that the action itself states. */
 damageModifiers?:readonly NumericModifier[];
 /** The current owner at the actual damage roll, after check-triggered reactions.
  * Earlier check snapshots still own other pre-roll modifiers. */
 damageRollOwner?:Combatant;
 /** The target can't see the attacker, as this Strike was made. */
 attackerUnseen?:boolean;
 /** Actual action-local lethality; default is the weapon's published trait. */
 nonlethal?:boolean;
}
/** Preserve the board's damage rules, returning a plan rather than mutating
 * combatants or applying damage. Critical specialization and defensive
 * reactions are separate execution phases. All rolls are injected. */
export function planStrikeDamage(attacker:Combatant,target:Combatant,weapon:WeaponAttack,combatants:readonly Combatant[],
 round:number,isCrit:boolean,isOffGuard:boolean,useInt:boolean,options:StrikeDamageOptions|undefined,die:DieRoller){
 const owner=attacker;
 attacker=formAttacker(attacker,weapon);
 weapon=ownedTraitWeapon(attacker,effectiveShieldWeapon(attacker,weapon),isOffGuard);
 if(floodedRiverAttack(attacker,weapon)){
  const traits=weapon.traits.filter(t=>t.trim().toLowerCase()!=='forceful');
  weapon={...weapon,traits:options?.tileMap&&submergedWaterFootprint(attacker,options.tileMap)?[...traits,'Forceful']:traits};
 }
 const traitsLower=weapon.traits.map(t=>t.toLowerCase());
 // Preserve critical outcome, extra critical-only dice and specialization.
 // Remove only doubling of immediate damage (pinned Foundry critImmuneTotal).
 const criticalImmune=isCrit&&hasCriticalHitImmunity(target);
 const immediateMultiplier=isCrit&&!criticalImmune?2:1;
 const roll=(sides:number)=>checkedDie(die,sides);
 const formula=(value:string)=>rollFormula(value,roll);
 let hunterUpdate:{hunterHitRound:number;hunterHits:number}|undefined;
    const profile=liveWeaponTraitProfile(attacker,weapon,target.id,options?.weaponHistoryTurnId);
    // Grip is explicit; no shield absence or spare-hand inference. Imported
    // base damage remains authoritative when a legacy save has no grip data.
    const fatalDie=isCrit?profile.fatalDie:undefined;
    const deadlyDie=isCrit?profile.deadly?.sides:undefined;
    const diceOverrides:WeaponDiceOverride[]=[...(options?.diceOverrides??[]),...collectOwnedWeaponSteps(attacker,target,weapon),...innovationWeaponDieStep(attacker,weapon)];
    const baseProfile=resolveWeaponDice({count:weapon.damageDice,faces:timedConsumableStoneFist(attacker.conditions,weapon)?Math.max(6,profile.normalDie):profile.normalDie},isCrit,diceOverrides);
    const dieSides=fatalDie??baseProfile.faces;
    const totalDice = baseProfile.count + (options?.extraDice ?? 0);
    let baseDiceCount = totalDice;
    let critExtraDiceCount = 0;
    const isAgile = traitsLower.includes('agile');
    const isThrown = traitsLower.some((t) => t.startsWith('thrown'));
    const history=profile.history;

    let diceRolled = 0;
    for (let i = 0; i < baseProfile.count; i++) diceRolled += dieSides===1?1:roll(dieSides);
    let baseDmg = weapon.damageBonus + diceRolled + (options?.baseDamageAdjustment??0);
    for (let i = baseProfile.count; i < totalDice; i++) baseDmg += dieSides===1?1:roll(dieSides);

    // Status modifiers: Courageous (+1 status) and Enfeebled (status penalty to Str-based damage).
    const boost=hasCondition(attacker,'Boosted')&&weapon.traits.some(t=>t.toLowerCase()==='unarmed')?Math.min(8,weapon.damageDice*2):0;
    const dmgStatusBonus = Math.max(statusBonus(attacker, 'damage'),boost,weapon.isRanged?0:sizeMeleeDamageBonus(attacker));
    const dmgStatusPen = !weapon.isRanged || isThrown || traitsLower.includes('propulsive') ? statusPenalty(attacker, 'damage-str') : 0;
    const inherited=inheritedStrikeDamage(attacker,target,weapon);
    const overdrive=overdriveStrikeDamage(attacker,combatants);
    const mount=attacker.mountedOnId&&!weapon.isRanged&&(attacker.lastRideFt??0)>=10?
      combatants.find(c=>c.id===attacker.mountedOnId&&c.mountedRiderId===attacker.id&&!c.defeated):undefined;
    const joust=mount&&traitsLower.some(t=>/^jousting(?:[- ]|$)/.test(t))?1:0;
    const support=mount?.supportBenefitActive&&mount.supportEffectKey==='horse_charge_bonus'?2:0;
    const damageModifiers=stackModifiers(formModifiers(attacker,[
      ...((joust+support)?[{source:support?'Horse Support':'Jousting',type:'circumstance' as const,value:(joust+support)*baseProfile.count}]:[]),
      ...(options?.combination?kaijuOathDamage(attacker,target,weapon):[]),
      {source:'Overdrive',type:'untyped',value:overdrive.base},
      ...publishedKickbackModifiers(attacker,weapon).damage,
      ...monsterDamageHistoryModifiers(attacker,target),
      ...affixedDamageModifiers(attacker,weapon.id,target.id),
      ...attackRetaliationModifiers(options?.damageRollOwner??attacker,weapon,target.id),
      ...maulerDamageModifiers(attacker,target),
      ...commonerMobModifiers(attacker,combatants,'damage'),
      ...elementalResonanceModifiers(attacker,combatants,weapon.traits,options?.tileMap),
      ...avengeInGloryDamageModifiers(attacker),
      ...celebrationModifiers(attacker),
      ...bristleDamage(attacker,weapon),
      ...timedConsumableStrikeDamageModifiers(attacker.conditions,weapon.damageDice),
      ...targetScopedRollModifiers(attacker,'damage',target.id),
      {source:'damage:status-bonus',type:'status',value:dmgStatusBonus},
       ...(options?.statusDamageBonus?[{source:'activity:damage-status-bonus',type:'status' as const,value:options.statusDamageBonus}]:[]),
      {source:'Gravity Weapon',type:'status',value:gravityWeaponDamage(attacker,weapon,round)},
      {source:'feats:7RFjTTzznsdPcaYB',type:'status',value:emblazonedWeaponDamage(attacker,weapon)},
      {source:'feat:Burn It! (alchemical fire)',type:'status',value:burnItAlchemicalFireBonus(attacker,weapon,weapon.sourceItemLevel)},
      {source:'damage:status-penalty',type:'status',value:-dmgStatusPen},
      {source:'feat:furious-finish',type:'circumstance',value:options?.furiousFinish?furiousFinishBonus(attacker):0},
      {source:'feat:scarecrow',type:'circumstance',value:scarecrowDamage(combatants,attacker,target,weapon.damageDice)},
      {source:'weapon:forceful',type:'circumstance',value:history.forceful?Math.min(2,history.sameWeaponAttempts)*weapon.damageDice:0},
      {source:'weapon:twin',type:'circumstance',value:history.twin?weapon.damageDice:0},
      ...rushingGoatDamage(attacker,weapon,options?.previousMovementEvidence),
      {source:'feats:nRjyyDulHnP5OewA',type:'circumstance',value:options?.gorillaPound?3*Math.max(0,...target.conditions.filter(c=>c.name==='Frightened').map(c=>c.value??1)):0},
      {source:'feat:point-blank-stance',type:'circumstance',value:pointBlankDamage(attacker,target,weapon)},
      ...inherited.candidates,
      /** A form keeps the bonuses of the creature's own feats that may adjust it. */...ownedStrikeDamageModifiers(owner,weapon,target.traits),...runningModifiers(owner,isUnarmedAttack(weapon)?'unarmed-damage':'weapon-damage'),
      ...equipmentInterferenceModifiers(owner,weapon.id,'damage'),
      ...(options?.damageModifiers??[]),
      ...ancestryTargetDamage(attacker,target,baseProfile.count),...kinHunterDamageModifiers(attacker,target,baseProfile.count),
      ...(!weapon.isRanged?dockhandSwigModifiers(attacker,'melee-damage'):[]),
    ]));
    baseDmg += damageModifiers.total;
    const classFlats=collectClassStrikeFlats(attacker,weapon);
    baseDmg+=classFlats.filter(m=>m.type==='base').reduce((sum,m)=>sum+m.amount,0);
    const empowerment=implementsEmpowerment(attacker,weapon);
    baseDmg+=empowerment;
    // Rage: +2 on melee Strikes, halved for agile attacks.
    const rageProfile=attacker.side==='pc'&&hasCondition(attacker,'Raging')&&rageAppliesToWeapon(attacker,weapon)?rageDamageProfile(attacker.level,rageInstinctText(attacker),isAgile,titanMaulerWeapon(attacker,weapon)?'giant':attacker.rageDamageMode==='giant'?'normal':attacker.rageDamageMode,attacker.rageDamageType,witnessedSpellcaster(attacker,target.id,round)):undefined;
    if(rageProfile&&!rageProfile.damageType)baseDmg+=weapon.bestialRageAttack&&attacker.level>=7?(isAgile?Math.floor((attacker.level>=15?12:5)/2):attacker.level>=15?12:5):rageProfile.damage;
    else if(attacker.side!=='pc'&&hasCondition(attacker,'Raging')&&!weapon.isRanged)baseDmg+=isAgile?1:2;
    // Forceful participates in the same typed stack, based on this weapon's attempts.

    // Precision damage (doubled on a crit; ignored by precision-immune targets).
    const groupPrecision=ownedWeaponGroupPrecision(attacker,weapon,roll);
    let precisionDmg=groupPrecision.amount;
    const enemyRider=publishedEnemyStrikeDamage(attacker,weapon,target,isCrit,isOffGuard);
    if(enemyRider?.category==='precision'){baseDiceCount+=countFormulaDice(enemyRider.formula);precisionDmg+=formula(enemyRider.formula).total;}
    baseDiceCount+=groupPrecision.dice;
    const sneakWeaponOk = rogueSneakAttackWeaponEligible(attacker,weapon,profile.normalDie);
    const sneak=sneakAttackProfile(attacker);
    const sneakDealt=sneak.count > 0 && isOffGuard && sneakWeaponOk;
    for(const d of options?.activatedDamage??[])if(d.category==='precision'&&(d.requires!=='sneak-attack'||sneakDealt)){
      baseDiceCount+=countFormulaDice(d.formula!);
      precisionDmg+=formula(d.formula!).total;
    }
    if (sneakDealt) {
      baseDiceCount += sneak.count;
      precisionDmg += formula(`${sneak.count}d${sneak.sides}`).total;
    }
    // Strategic Repose: this precision damage is vitality instead.
    let reposed=0;
    if(useInt){
      const sDice = strategicDice(attacker.level);
      baseDiceCount += sDice;
      const amount=formula(`${sDice}d6`).total;
      if(strategicReposeChosen(attacker))reposed=amount;else precisionDmg+=amount;
    }
    if(!options?.bonusPrecisionDice){
      precisionDmg+=preciseStrikeWeaponEligible(attacker,weapon,creatureDistanceFt(attacker,target))?swashbucklerPrecision(attacker.level):archetypePreciseStrike(attacker,weapon);
    }
    if(attacker.rangerEdge==='precision'&&rangerPreyActive(attacker,target.id)){
      const hits=attacker.hunterHitRound===round?(attacker.hunterHits??0):0;const dice=rangerPrecisionDice(attacker.level,hits);
      if(dice){baseDiceCount+=dice;precisionDmg+=formula(`${dice}d8`).total;}
      hunterUpdate={hunterHitRound:round,hunterHits:hits+1};
    }
    if (options?.bonusPrecisionDice) {
      baseDiceCount += options.bonusPrecisionDice;
      precisionDmg += formula(`${options.bonusPrecisionDice}d6`).total;
    }
    for(const m of strikeTargetMarks(attacker,target,combatants)){baseDiceCount+=countFormulaDice(m.formula);precisionDmg+=formula(m.formula).total;}
    const crackShot=crackShotPrecision(attacker,weapon,isOffGuard);
    precisionDmg+=(crackShot?.amount??0)+(crackShot?.replacesBackstabber?0:backstabberPrecision(attacker,weapon,isOffGuard));
    const pounce=naturesPrecisionDice(combatants,attacker,weapon,isOffGuard);
    if(pounce){baseDiceCount+=pounce;precisionDmg+=formula(pounce+'d4').total;}
    const bounty=bountyHunterPrecision(attacker,target,weapon,isOffGuard,options?.nonlethal);
    if(bounty){baseDiceCount+=bounty;precisionDmg+=formula('1d4').total;}
    for(const rider of monsterStrikeRiders(attacker)){
      // Preserve the detached Dire Wolf weapon safeguard. Linked Pack Attack is resolved once by monsterStrikeRiders.
      if(rider.predicate==='pack'&&weapon.id===DIRE_WOLF_JAWS_ID&&attacker.monsterSaveRoot?.parentId!==direWolfRootId)continue;
      const eligible=rider.predicate==='off-guard'?isOffGuard:countAlliesWithMeleeReach(attacker,target,combatants,options?.tileMap)>=2;
      if(!eligible)continue;
      baseDiceCount += countFormulaDice(rider.formula);
      const amount=formula(rider.formula).total;
      if(rider.category==='precision')precisionDmg+=amount;
      else baseDmg+=amount;
    }
    // A creature's own constant dice: precision and more of the same damage join
    // the Strike, and any other type is its own packet.
    const constantDice=constantStrikeDice(options?.constantStrikeOwner??attacker,weapon,target,isOffGuard,options?.encounterId?{encounterId:options.encounterId,round}:undefined,{state:combatants,tiles:options?.tileMap});
    for(const d of constantDice){
      if(d.category==='persistent'||!d.weapon)continue;
      baseDiceCount+=d.count;
      const amount=formula(`${d.count}d${d.sides}`).total;
      if(d.category==='precision')precisionDmg+=amount;
      else baseDmg+=amount;
    }
    const aquaticPredator=aquaticPredatorDamage(attacker,weapon,options?.tileMap);
    if(aquaticPredator){baseDiceCount+=countFormulaDice(aquaticPredator);baseDmg+=formula(aquaticPredator).total;}
    // Only the actually doubled non-precision primary damage authorizes a
    // reduction here. Preserve independent precision and critical-only dice.
    const chainCut=target.wearingArmor&&target.chainSpecializationReduction?boundedCriticalDamageReduction(baseDmg,immediateMultiplier,target.chainSpecializationReduction):0;
    baseDmg += precisionDmg;
    if (isCrit) {
      baseDmg = baseDmg * immediateMultiplier - chainCut;
      precisionDmg *= immediateMultiplier;
      if (fatalDie) { critExtraDiceCount += 1; baseDmg += roll(fatalDie); }
      // Deadly: 1 die, 2 with greater striking, 3 with major striking.
      if (deadlyDie) {
        const deadlyCount = weapon.damageDice >= 4 ? 3 : weapon.damageDice >= 3 ? 2 : 1;
        critExtraDiceCount += deadlyCount;
        for (let i = 0; i < deadlyCount; i++) baseDmg += roll(deadlyDie);
      }
    }
    // Thaumaturge personal antithesis: weakness to this thaumaturge's Strikes.
    // Exploited weaknesses are resolved after the attack, not multiplied by critical hits.

    // Property Runes + Boost Eidolon + Animal Companion Support Benefits
    let runeBonus = 0;
    const extraPackets: DamagePacket[] = [];
    // Packets printed on the weapon itself share the Strike's whole-event
    // traits (magical, holy, unholy); other extra packets have their own source.
    let weaponComponentPackets=0;
     const energy=energyWeaponDamage(attacker,weapon);
     if(energy)extraPackets.push({amount:formula(energy.formula).total*immediateMultiplier,type:energy.type});
     const emblazon=emblazonedEnergyDamage(attacker,weapon);
     if(emblazon){baseDiceCount+=1;extraPackets.push({amount:formula(emblazon.formula).total*immediateMultiplier,type:emblazon.type});}
     const fiendBonus=fiendWorshipperBonusDamage(attacker,target);
     if(fiendBonus)extraPackets.push({amount:fiendBonus.amount*immediateMultiplier,type:fiendBonus.type});
     const elemAssault=elementalAssaultDamage(attacker);
     if(elemAssault){baseDiceCount+=1;extraPackets.push({amount:formula(elemAssault.formula).total*immediateMultiplier,type:elemAssault.type});}
    if(overdrive.fire)extraPackets.push({amount:overdrive.fire*immediateMultiplier,type:'fire'});
    const persistentOnHit: DamageComponent[] = propertyRunePersistent(weapon,target,isCrit);
    const tearing=ownedTearingBleed(attacker,weapon);
    if(tearing)persistentOnHit.push({formula:String(tearing*immediateMultiplier),type:'bleed',category:'persistent'});
    if(attacker.mountedOnId && combatants.some(c=>c.id===attacker.mountedOnId &&
      c.mountedRiderId===attacker.id && c.supportBenefitActive && c.supportEffectKey==='antelope_bleed' &&
      !c.defeated && isNear(c,target,5))){
      persistentOnHit.push({formula:'1d6',type:'bleed',category:'persistent'});
    }
    for(const d of constantDice){
      if(d.category==='persistent')persistentOnHit.push({formula:`${d.count}d${d.sides}`,type:d.type,category:'persistent'});
      else if(!d.weapon){baseDiceCount+=d.count;extraPackets.push({amount:formula(`${d.count}d${d.sides}`).total*immediateMultiplier,type:d.type});}
    }
    for(const d of options?.activatedDamage??[])if(d.category==='ordinary'){
      // More damage of the same Strike: the weapon's own source facts still cover the hit.
      baseDiceCount+=countFormulaDice(d.formula!);
      const amount=formula(d.formula!).total*immediateMultiplier;
      extraPackets.push({amount,type:d.damageType!,...(d.trait?{tags:[d.trait]}:{})});weaponComponentPackets++;
    }
    if(enemyRider?.category==='persistent')persistentOnHit.push({formula:enemyRider.formula,type:enemyRider.type,category:'persistent',...('stanchDC' in enemyRider&&enemyRider.stanchDC?{counteractTarget:{kind:'nonspell' as const,level:attacker.level,dc:enemyRider.stanchDC}}:{})});
    if(enemyRider?.category==='packet'){baseDiceCount+=countFormulaDice(enemyRider.formula);extraPackets.push({amount:formula(enemyRider.formula).total*immediateMultiplier,type:enemyRider.type});}
    if(reposed&&canReceiveVitalDamage('vitality',target)){extraPackets.push({amount:reposed*immediateMultiplier,type:'vitality',precision:reposed*immediateMultiplier});weaponComponentPackets++;}
    if(rageProfile?.damageType&&rageProfile.damage)extraPackets.push({amount:rageProfile.damage*immediateMultiplier,type:rageProfile.damageType});
    const ordinaryCascade=arcaneCascadeStrikeDamage(attacker,weapon,isOffGuard);
    const cascade=ordinaryCascade&&twofoldTineIntensified(attacker,weapon,options?.weaponHistoryTurnId)?{...ordinaryCascade,amount:ordinaryCascade.amount*2}:ordinaryCascade;
    if(cascade){extraPackets.push({amount:cascade.amount*immediateMultiplier,type:cascade.type});weaponComponentPackets++;}
    const quietus=quietusDamage(attacker,weapon.potency??0),quietusType=quietus?(['void','vitality'] as const).find(t=>canReceiveVitalDamage(t,target)):undefined;
    if(quietusType){extraPackets.push({amount:quietus*immediateMultiplier,type:quietusType});weaponComponentPackets++;}
    const powder=powderPunchDamage(attacker,weapon,options?.weaponHistoryTurnId);
    if(powder){extraPackets.push({amount:powder*immediateMultiplier,type:'fire'});weaponComponentPackets++;}
    const intrinsicPersistent=isCrit?ancestryCriticalPersistent(attacker,weapon,baseProfile.count)??weapon.critPersistentDamage:undefined;
    for(const d of options?.activatedDamage??[])if(d.category==='persistent'&&(d.requires!=='sneak-attack'||sneakDealt)){
      const published=d.formula??String(baseProfile.count*(isCrit?d.perWeaponDieOnCritical??2*d.perWeaponDie!:d.perWeaponDie!)),amount=isCrit&&d.formula?doubledDamageFormula(published):published;
      if(amount)persistentOnHit.push({formula:amount,type:d.damageType!,category:'persistent'});
    }
    if(intrinsicPersistent)persistentOnHit.push({...intrinsicPersistent,category:'persistent'});
    if(isCrit)persistentOnHit.push(...ancestryMeleeCriticalPersistent(attacker,weapon,baseProfile.count,!(options?.nonlethal??traitsLower.includes('nonlethal'))));
    const inheritedRiders=collectStrikeDamageRiders(attacker,target,weapon,combatants,{critical:isCrit,offGuard:isOffGuard,tileMap:options?.tileMap});
    const riders=settleStrikeDamageRiders([...inheritedRiders.riders,...ownedStrikeDice(attacker,target,weapon,dieSides).filter(d=>isCrit||!d.criticalOnly)],isCrit,roll,weapon.damageType,criticalImmune,options?.riderAlterations);
    baseDmg+=riders.precision;
    precisionDmg+=riders.precision;
    extraPackets.push(...riders.packets);
    persistentOnHit.push(...riders.persistent);
    const runeNotes: string[] = [...riders.notes,...(chainCut?['Chain armor critical damage reduction −'+chainCut]:[])];
    for(const contribution of classFlats){
      const amount=contribution.amount*immediateMultiplier;
      if(contribution.type!=='base')extraPackets.push({amount,type:contribution.type});
      runeNotes.push('+'+amount+' '+contribution.source);
    }
    if(empowerment)runeNotes.push(`+${empowerment} Implements’ Empowerment${immediateMultiplier===2?' (doubled on critical hit)':''}`);
    if(cascade)runeNotes.push(`+${cascade.amount*immediateMultiplier} ${cascade.type} (Arcane Cascade)`);
    if(powder)runeNotes.push(`+${powder*immediateMultiplier} fire (Powder Punch Stance)`);
    if(intrinsicPersistent)runeNotes.push(`${intrinsicPersistent.formula} persistent ${intrinsicPersistent.type}`);
    if(!weapon.isRanged&&inSpiritTrance(attacker)){
      extraPackets.push({amount:immediateMultiplier,type:'spirit'});
      runeNotes.push('Spirit Trance');
    }
    const championSpirit=championStrikeSpiritDamage(attacker,target.id);
    if(championSpirit){extraPackets.push({amount:championSpirit*immediateMultiplier,type:'spirit'});runeNotes.push('Champion reaction spirit damage');}
    const oathSpirit=oathOfTheSlayerDamage(attacker,target);
    if(oathSpirit){extraPackets.push({amount:oathSpirit*immediateMultiplier,type:'spirit'});runeNotes.push('Oath of the Slayer');}
    for(const d of supportedAdditionalDamage([...weapon.damageDice===0?[{formula:'0',type:weapon.damageType}]:[],...weapon.damageComponents??[]])) {
      if(d.category==='persistent') {
        const persistentFormula=isCrit?doubledDamageFormula(d.formula):d.formula;
        if(persistentFormula)persistentOnHit.push({...d,formula:persistentFormula});
        continue;
      }
      baseDiceCount += countFormulaDice(d.formula);
      const amount=formula(d.formula).total*immediateMultiplier;
      extraPackets.push({amount,type:d.type,precision:d.category==='precision'?amount:0});
      if(!d.category)weaponComponentPackets++;
      runeNotes.push(`+${amount} ${d.type}${d.category==='precision'?' precision':''}`);
    }
    for(const d of weaponHitDamage(attacker,weapon,{critical:isCrit,unseen:options?.attackerUnseen===true})){
      if(d.doubles)baseDiceCount+=countFormulaDice(d.formula);else critExtraDiceCount+=countFormulaDice(d.formula);
      const amount=formula(d.formula).total*(d.doubles?immediateMultiplier:1);
      if(d.type===weapon.damageType)baseDmg+=amount;
      else{extraPackets.push({amount,type:d.type});weaponComponentPackets++;}
      runeNotes.push(`+${amount} ${d.type} (${weapon.name})`);
    }
    if(boost)runeNotes.push(`Boost Eidolon status bonus ${boost}`);
    let propertyRunePackets = 0;
    let shockArcDamage = 0;
    for (const rune of weapon.propertyRunes) {
      const spec = lookupWeaponPropertyRune(rune.name);
      for (const {formula: dmgFormula, type: dmgType} of propertyRuneExtraDamage(rune, weapon, target)) {
        baseDiceCount += countFormulaDice(dmgFormula);
        const rDmg = formula(dmgFormula).total * immediateMultiplier;
        // More of the weapon's own damage is part of that damage, not a second source.
        if (dmgType === weapon.damageType) baseDmg += rDmg;
        else { extraPackets.push({amount:rDmg,type:dmgType}); propertyRunePackets++; }
        if (isCrit && spec?.shockArc) shockArcDamage += rDmg;
        runeNotes.push(`+${rDmg} ${dmgType}`);
      }
    }

    // Active Animal Companion Support Benefit triggers on Master's Strike!
    const activeSupporters =
      attacker.side === 'pc' && !attacker.masterCombatantId
        ? combatants.filter(
            (c) =>
              c.masterCombatantId === attacker.id &&
              c.companionKind === 'animal_companion' &&
              !c.defeated &&
              c.supportBenefitActive
          )
        : [];
    const supportConditionsToApply: Array<{ name: ConditionName; durationRounds?: number; damageFormula?: string; damageType?: string; label: string }> = [];
    for (const sup of activeSupporters) {
      const key = sup.supportEffectKey;
      if (key === 'bear_bonus_damage') {
        const isDrake = sup.subtitle.toLowerCase().includes('drake');
        baseDiceCount += 1;
        const supDmg = formula(isDrake ? '1d4' : '1d8').total * immediateMultiplier;
        extraPackets.push({amount:supDmg,type:isDrake?'fire':'slashing'});
        runeNotes.push(`+${supDmg} ${isDrake ? 'fire' : 'slashing'} (${sup.name} Support)`);
      } else if (key === 'badger_rage_damage') {
        baseDiceCount += 1;
        const supDmg = formula('1d4').total * immediateMultiplier;
        extraPackets.push({amount:supDmg,type:'piercing'});
        runeNotes.push(`+${supDmg} piercing (${sup.name} Support)`);
      } else if (key === 'wolf_offguard' || key === 'cat_offguard') {
        supportConditionsToApply.push({ name: 'Off-Guard', durationRounds: 1, label: `${sup.name} Support → Off-Guard` });
      } else if (key === 'bird_dazzle_bleed') {
        supportConditionsToApply.push({ name: 'Dazzled', durationRounds: 1, label: `${sup.name} Support → Dazzled` });
        supportConditionsToApply.push({
          name: 'Persistent Damage',
          damageFormula: '1d4',
          damageType: 'bleed',
          label: '1d4 bleed',
        });
      }
    }

    // Spellstrike bonus spell damage
    let spellExtra = 0;
    if (options?.extraSpellDamage) {
      baseDiceCount += countFormulaDice(options.extraSpellDamage.formula);
      spellExtra = formula(sereneSpellDamageFormula(attacker.conditions,options.extraSpellDamage.formula)).total * immediateMultiplier;
      const alternative=options.firearmSpellstrike?volatileSparkSpellDefense(attacker,target,weapon,options.tileMap):undefined;
      extraPackets.push({amount:spellExtra,type:options.extraSpellDamage.type,...(alternative?{defenseAlternative:alternative}:{})});
      if(isCrit&&options.extraSpellDamage.persistent)persistentOnHit.push({...options.extraSpellDamage.persistent,formula:sereneSpellDamageFormula(attacker.conditions,options.extraSpellDamage.persistent.formula)});
      runeNotes.push(`+${spellExtra} ${options.extraSpellDamage.type} (${options.extraSpellDamage.label??'Spellstrike'})`);
    }

    const rolledDiceCount = Math.max(1, baseDiceCount * immediateMultiplier + critExtraDiceCount);

 // Only this same-Strike rider may share parent Strike sanctification and lethality.
 const nature=eidolonStrikeRider(attacker,weapon,target),hallowed=(nature?.amount??0)*immediateMultiplier;
 const cascadeOnly=!!cascade&&extraPackets.length===1&&!runeBonus&&!persistentOnHit.length&&!supportConditionsToApply.length;
 const hallowedOnly=hallowed>0&&extraPackets.length===0&&!runeBonus&&!persistentOnHit.length&&!supportConditionsToApply.length;
 // A reviewed enemy rider's dice are part of the same Strike and share its damage source.
 const enemyRiderOnly=(enemyRider?.category==='packet'||constantDice.some(d=>d.category==='ordinary'&&!d.weapon))&&!hallowed&&extraPackets.length===weaponComponentPackets+1&&!runeBonus&&!supportConditionsToApply.length;
 if(nature){extraPackets.push({type:nature.type,amount:hallowed});runeNotes.push('+'+hallowed+' '+nature.type+' ('+nature.label+')');}
 const persistentWithAncestry=weaponRuneGrants(weapon,'merciful')?[]:applyBurnItPersistentFire(attacker,persistentOnHit);
 return {baseDmg,precisionDmg,diceRolled,rolledDiceCount,criticalImmune,runeBonus,extraPackets,weaponComponentPackets,propertyRunePackets,shockArcDamage,cascadeOnly,hallowedOnly,enemyRiderOnly,persistentOnHit:persistentWithAncestry,runeNotes,supportConditionsToApply,hunterUpdate,modifierTrace:damageModifiers.trace,weaponDiceOverrideIds:baseProfile.appliedIds,damageAlterationTrace:riders.alterationTrace,modifierIssues:[...inherited.issues,...inheritedRiders.issues]};
}
