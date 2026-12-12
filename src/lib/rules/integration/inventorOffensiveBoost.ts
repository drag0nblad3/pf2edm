import type {CharacterSheet,Combatant,WeaponAttack} from '../../../types/pf2e';
import {characterSourceRevision,classLevelFeatureRequirements} from '../../characterSourceFacts';
import {availableEncounterWeapons} from '../../combatCarriedItems';
import {ownedArmorInnovation,wornArmorInnovationId} from './inventorArmorInnovation';
import {wieldedInnovation} from './inventorInnovation';
import {isPrototypeConstruct,isOwnedConstructInnovation,reviewedConstructWeapon} from './constructCompanion';
import type {RuleElement} from '../core/contracts';

export const OFFENSIVE_BOOST='class-features:F8oXHnu9iNTcpXbJ';
export const offensiveBoostChoices=[
 {value:'cold',label:'Chill (cold)'},{value:'fire',label:'Ignition (fire)'},
 {value:'electricity',label:'Jolt (electricity)'},{value:'bludgeoning',label:'Momentum (bludgeoning)'},
 {value:'slashing',label:'Saws (slashing)'},{value:'piercing',label:'Spike (piercing)'},
 {value:'acid',label:'Vitriol (acid)'}
] as const;
type Owner=Pick<CharacterSheet,'id'|'level'|'className'|'feats'>|Combatant;
export function acquiredOffensiveBoost(a:Owner){
 const req=classLevelFeatureRequirements('Inventor',9)?.find(g=>g.sourceId===OFFENSIVE_BOOST);
 if(!req||a.className!=='Inventor'||a.level<9||('side' in a&&(a.side!=='pc'||a.masterCombatantId)))return;
 const rows=a.feats?.filter(f=>f.id==='class-edge:'+req.classId+':'+req.edge&&f.publishedFeatSourceId===OFFENSIVE_BOOST&&f.level===9&&f.actions==='passive'&&(!f.sourceLink||f.sourceLink.documentId===OFFENSIVE_BOOST&&f.sourceLink.revision===characterSourceRevision))??[];
 return rows.length===1?offensiveBoostChoices.find(o=>o.value===rows[0].extra)?.value:undefined;
}
/** The daily choice binds an actual carried melee weapon, never a name or
 * another copy of the same compendium weapon. Unarmed Strikes need no pick. */
export function offensiveBoostDailyWeapons(pc:CharacterSheet){
 if(!acquiredOffensiveBoost(pc)||!ownedArmorInnovation(pc))return [];
 return availableEncounterWeapons(pc).filter(w=>!w.isRanged&&w.weaponCategory!=='unarmed'&&!w.traits.some(t=>t.toLowerCase()==='unarmed'));
}
export function offensiveBoostRider(attacker:Combatant,weapon:WeaponAttack,state:readonly Combatant[]):RuleElement|undefined{
 if(attacker.side!=='pc'||attacker.defeated||attacker.currentHp<=0)return;
 const owner=isPrototypeConstruct(attacker)?state.find(a=>isOwnedConstructInnovation(state,a,attacker)):attacker;
 if(!owner)return;
 const type=acquiredOffensiveBoost(owner);
 if(!type||attacker.weapons?.filter(w=>w.id===weapon.id).length!==1)return;
 const eligible=owner.id!==attacker.id?reviewedConstructWeapon(attacker,weapon):
   wieldedInnovation(owner)?.id===weapon.id||!!wornArmorInnovationId(owner)&&!weapon.isRanged&&
    (weapon.weaponCategory==='unarmed'||weapon.traits.some(t=>t.toLowerCase()==='unarmed')||owner.daily?.inventorBoostWeaponId===weapon.id);
 if(!eligible)return;
 return {id:JSON.stringify([owner.id,OFFENSIVE_BOOST,attacker.id]),source:{id:OFFENSIVE_BOOST,name:'Offensive Boost',kind:'class',edition:'remaster'},type:'DamageDice',data:{selector:'strike-damage',count:1,sides:6,type,category:'ordinary',criticalOnly:false}};
}
