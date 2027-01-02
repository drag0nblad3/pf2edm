import {ownedChainSpecialization} from '../progression/armorSpecialization';
import {deificWeaponIds} from '../progression/deificWeapon';
import {hasAlchemicalSciences} from '../../alchemistClass';
import {projectWeaponInnovation} from '../integration/inventorInnovation';
import {apparitionAuthority} from '../integration/animistAttunementAuthority';
import {projectArcaneBondItem} from '../spellcasting/wizardArcaneBond';
import {projectCommanderBanner} from '../integration/commanderBanner';
import {grantGuardianInitiativeReactions} from '../integration/guardianReactionTime';
import {grantGunslingerOpeningMove} from '../integration/gunslingerOpeningMove';
import {chosenInitiativeOption} from '../integration/initiativeFreeActions';
import {grantSpringTheTrap,settleInitiativeDeed} from '../integration/gunslingerInitiativeDeeds';
import {settleInitiativeSpark,ownedBodyIkons,empoweredBodyIkon} from '../integration/exemplarSpark';
import type {GroundGeometry} from '../integration/groundMovement';
import type {Combatant} from '../../../types/pf2e';
import {ownsPeerless} from '../imports/exemplarEpithet';
import { ensureDailyResources } from '../../dailyResources';
import {classCriticalRules,classSourceFacts} from '../../characterSourceFacts';
import {computeProfAtLevel,getClassProgressionProfile,clampProfRank} from '../../pf2eClassProgression';
import type { CharacterSheet, ProficiencyRank } from '../../../types/pf2e';

/** Preserve explicit standalone PC vitality, not ambiguous legacy zero-HP
 * sheets or the yet-unbound shared eidolon pool. */
export function explicitlyDowned(pc:CharacterSheet):boolean{
 return pc.currentHp===0&&!!pc.persistentConditions?.some(c=>c.name==='Dying'||c.name==='Unconscious'||c.name==='Dead');
}

/** Weapon/attack proficiency rank by class progression (remaster class tables). */
export function attackProfRankFor(className: string, level: number): ProficiencyRank {
  const source=classSourceFacts(className);
  if(!source)return 0;
  const profile=getClassProgressionProfile(source.name);
  // Legacy actor-level statistic, not a per-weapon attack proficiency.
  const starting=clampProfRank(2*Math.max(source.attacks.simple,source.attacks.martial,source.attacks.unarmed));
  const bumps=source.name==='Summoner'||source.name==='Kineticist'?[11]:profile.weaponBumpLevels;
  return computeProfAtLevel(starting,bumps,level);
}

/** Availability of direct acquired source rules, not unconditional permission
 * to apply an effect to any weapon or target. */
export function hasCritSpecializationFor(pc: Pick<CharacterSheet, 'id' | 'className' | 'level' | 'subclass' | 'feats' | 'specials'>): boolean {
  return classCriticalRules(pc.className,pc.level).length>0||ownsPeerless(pc);
}

/** Initialize alchemy resources only when daily preparations are absent. */
export function initializeDailyAlchemy(pc:CharacterSheet):CharacterSheet{
 return (pc.daily&&!hasAlchemicalSciences(pc)||pc.daily?.vials||!(pc.className==='Alchemist'||hasAlchemicalSciences(pc)||pc.feats.some(f=>f.name==='Alchemist Dedication')))?pc:{...pc,daily:ensureDailyResources(pc)};
}

import {wornArmorCategories,verifiedWornArmorClassBasis} from '../../inventoryArmor';
export function encounterArmorFacts(pc:CharacterSheet){
 const categories=wornArmorCategories(pc);
 return {heavyArmor:categories.includes('heavy'),wearingArmor:categories.some(a=>a!=='unarmored'),wornArmorCategory:categories.length===1?categories[0]:undefined,armorClassBasis:verifiedWornArmorClassBasis(pc),chainSpecializationReduction:ownedChainSpecialization(pc)};
}

import {commanderSquadmates,hasWornCommanderBanner,WORN_BANNER_OPTION} from '../../commanderTactics';
export function encounterPartyDailyResources(pc:CharacterSheet,party:readonly CharacterSheet[]):CharacterSheet{
 if(pc.className==='Commander'){
  const d=ensureDailyResources(pc);
  const ids=commanderSquadmates(pc,party,d);
  return {...pc,daily:{...d,squadmateIds:ids,commanderSquadmateIds:ids}};
 }
 return initializeDailyAlchemy(pc);
}
export function encounterPlayerSpecials(pc:CharacterSheet){
 return [...(pc.specials??[]).filter(s=>s!==WORN_BANNER_OPTION),...(hasWornCommanderBanner(pc)?[WORN_BANNER_OPTION]:[])];
}

import {selectedWandType,type ImplementKind} from '../integration/thaumaturge';
import {validSecondImplement} from '../integration/implementActivitySwap';
/** Project the source-reviewed implement selection into the encounter. */
export function encounterImplementFacts(pc:CharacterSheet,kind:ImplementKind|undefined){
 const wand=kind==='wand'?selectedWandType([pc.subclass??'',...(pc.specials??[])]):undefined;
 return {thaumaturgeImplement:kind,thaumaturgeFirstImplement:kind,thaumaturgeFirstWandType:wand,thaumaturgeWandType:wand,
 secondImplement:kind&&validSecondImplement(pc,pc.secondImplement)&&pc.secondImplement.kind!==kind?pc.secondImplement:undefined};
}

/** Actual initiative boundary, after initiative order is finalized. */
export function settleClassInitiative(combatants:Combatant[],geometry:GroundGeometry,logs:{actorName:string;summary:string;detail:string}[],party:readonly CharacterSheet[]=[],initiativeActions:readonly string[]=[]){
 const ordered=combatants.map(actor=>grantSpringTheTrap(grantGunslingerOpeningMove(grantGuardianInitiativeReactions(actor,geometry.encounter.id))));
 return ordered.map(actor=>{
  // Default automated initiative policy: empower the first acquired body
  // ikon if the spark is in the soul. Preserve any existing active ikon.
  // A free action the player chose comes before it: one trigger allows one.
  const pc=party.find(p=>'comb-pc-'+p.id===actor.id),choice=pc&&chosenInitiativeOption(initiativeActions,pc);
  const first=!choice&&!empoweredBodyIkon(actor)?ownedBodyIkons(actor)[0]:undefined;
  if(first?.publishedFeatSourceId){
   const shifted=settleInitiativeSpark(actor,geometry.encounter.id,first.publishedFeatSourceId);
   if(shifted){
    logs.push({actorName:actor.name,summary:'Shift Immanence',detail:'Free initiative shift: '+first.name+' (default acquired ikon).'});
    return shifted;
   }
  }
  const deed=settleInitiativeDeed(ordered,actor,geometry,choice);
  if(!deed)return actor;
  if('issue' in deed){logs.push({actorName:actor.name,summary:deed.name,detail:'Not used: '+deed.issue});return actor;}
  logs.push({actorName:actor.name,summary:deed.name,detail:'Free initiative draw: '+deed.weapon});
  return deed.actor;
 });
}

export const classEquipmentFacts=(pc:CharacterSheet)=>({deificWeaponIds:deificWeaponIds(pc),weaponInnovation:projectWeaponInnovation(pc),arcaneBondItem:projectArcaneBondItem(pc),commanderBanner:projectCommanderBanner(pc),animistApparitions:apparitionAuthority(pc)?.ids.slice()});
