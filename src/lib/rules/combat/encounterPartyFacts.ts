import {projectWeaponInnovation} from '../integration/inventorInnovation';
import {apparitionAuthority} from '../integration/animistAttunementAuthority';
import {projectArcaneBondItem} from '../spellcasting/wizardArcaneBond';
import {projectCommanderBanner} from '../integration/commanderBanner';
import {grantGuardianInitiativeReactions} from '../integration/guardianReactionTime';
import {settleInitiativeDeed} from '../integration/gunslingerInitiativeDeeds';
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
 return pc.daily||!(pc.className==='Alchemist'||pc.feats.some(f=>f.name==='Alchemist Dedication'))?pc:{...pc,daily:ensureDailyResources(pc)};
}

/** Actual initiative boundary, after initiative order is finalized. */
export function settleClassInitiative(combatants:Combatant[],geometry:GroundGeometry,logs:{actorName:string;summary:string;detail:string}[]){
 const ordered=combatants.map(actor=>grantGuardianInitiativeReactions(actor,geometry.encounter.id));
 return ordered.map(actor=>{
  const deed=settleInitiativeDeed(ordered,actor,geometry);
  if(!deed)return actor;
  logs.push({actorName:actor.name,summary:deed.name,detail:'Free initiative draw: '+deed.weapon});
  return deed.actor;
 });
}

export const classEquipmentFacts=(pc:CharacterSheet)=>({weaponInnovation:projectWeaponInnovation(pc),arcaneBondItem:projectArcaneBondItem(pc),commanderBanner:projectCommanderBanner(pc),animistApparitions:apparitionAuthority(pc)?.ids.slice()});
