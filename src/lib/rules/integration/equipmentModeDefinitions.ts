import type {WeaponAttack} from '../../../types/pf2e';
import type {ActionDefinition,EffectDefinition,Predicate,RuleContext} from '../core/contracts';
import {matchesPredicate} from '../core/predicates';
import {resolveWeaponDice,type WeaponDiceOverride} from '../resolution/weaponDamage';
/** Leaf declaration identities; do not depend on the gameplay module graph. */
export const EVERSTAND_STANCE='feat:everstand-stance';
export const AGILE_SHIELD_GRIP_SOURCE='feats:dFQj6gLrbQi7APiA';
export const GRASPING_REACH_SOURCE='feats:weYZzyMmlCIC2TZt';
export const EQUIPMENT_MODE_EFFECT='equipment.mode-toggle';
export type EquipmentModeSelection='self'|'weapon';
/** Reviewed admission and selection shape, not a feat-specific executor.
 * Option encoding is stable across activation, projection and reconciliation. */
type EquipmentModeActionProfile={readonly actionId:string;readonly actionName:string;readonly effectSuffix:string;readonly actionTraits:readonly string[];readonly actionCost:1};
export type WeaponModeProfile=EquipmentModeActionProfile&{
 readonly sourceId:string;readonly selection:'weapon';readonly optionPrefix:string;
 readonly ancestry:string;readonly requiredHands:1|2;readonly ranged:boolean;
 readonly minimumDie:number;readonly maximumReachFeet:number;readonly excludedTraits:readonly string[];
};
export type SelfModeProfile=EquipmentModeActionProfile&{
 readonly sourceId:string;readonly selection:'self';readonly option:string;readonly value:string;
 readonly categories:readonly ('Class'|'Archetype')[];
 readonly blockedConditions:readonly string[];readonly incompatibleStances:readonly string[];
 readonly intactShield:boolean;readonly shieldAttachment:boolean;
 readonly constructConfiguration?:true;
};
export type EquipmentModeProfile=WeaponModeProfile|SelfModeProfile;
export const GRASPING_REACH_MODE:WeaponModeProfile={
 actionId:'feat:grasping-reach',actionName:'Grasping Reach',effectSuffix:':effect',actionTraits:['manipulate'],actionCost:1,
 sourceId:GRASPING_REACH_SOURCE,selection:'weapon',optionPrefix:'equipment:weapon-mode:',
 ancestry:'leshy',requiredHands:2,ranged:false,minimumDie:6,maximumReachFeet:5,excludedTraits:['reach']
};
export const AGILE_SHIELD_MODE:SelfModeProfile={
 actionId:'feat:agile-shield-grip',actionName:'Agile Shield Grip',effectSuffix:':activate',actionTraits:[],actionCost:1,
 sourceId:AGILE_SHIELD_GRIP_SOURCE,selection:'self',option:'equipment:shield-mode:agile',value:'agile',
 categories:['Class','Archetype'],blockedConditions:['Dying','Unconscious','Paralyzed','Petrified'],
 incompatibleStances:[EVERSTAND_STANCE],intactShield:true,shieldAttachment:true
};
export const TURRET_MODE:SelfModeProfile={
 actionId:'class:construct-turret',actionName:'Turret Configuration',effectSuffix:':toggle',actionTraits:['manipulate'],actionCost:1,
 sourceId:'class-features:78HIjRbGoONMpF31',selection:'self',option:'construct:mode:turret',value:'turret',
 categories:['Class'],blockedConditions:['Dying','Unconscious','Paralyzed','Petrified'],
 incompatibleStances:[],intactShield:false,shieldAttachment:false,constructConfiguration:true
};
const modeProfiles:readonly EquipmentModeProfile[]=[GRASPING_REACH_MODE,AGILE_SHIELD_MODE,TURRET_MODE];
export function equipmentModeProfile(sourceId:string):EquipmentModeProfile|undefined{
 return modeProfiles.find(p=>p.sourceId===sourceId);
}
export function equipmentModeEffect(id:string,selection:EquipmentModeSelection):EffectDefinition{
 return {id,type:EQUIPMENT_MODE_EFFECT,data:{selection}};
}
/** Materialize the reviewed profile through the ordinary action registry.
 * Action and effect IDs remain stable; this is not a second execution path. */
export function equipmentModeAction(profile:EquipmentModeProfile):ActionDefinition{
 const id=profile.actionId;
 return {id,source:{id:profile.sourceId,kind:profile.selection==='self'&&profile.constructConfiguration?'class':'feat',name:profile.actionName},automation:'automated',
  traits:{action:profile.actionTraits.map(id=>({id}))},costs:[{id:id+':action',resource:'actions',amount:profile.actionCost}],
  target:{kind:'self',min:0,max:0},effects:[equipmentModeEffect(id+profile.effectSuffix,profile.selection)]};
}

/** Shared reviewed projection declarations. Base-mode changes precede
 * grip/weapon-trait processing; contextual steps follow it at damage time.
 * Only trusted adapters can authorize an acquired source or active stance. */
export const SHIELD_WARFARE_SOURCE='feats:ixB3oIqCxKwW0VzG';
export const TITAN_SLINGER_SOURCE='feats:50CRpoP5XS1MVbu8';
export type WeaponAdjustment={
 dieStep?:'upgrade'|'downgrade';
 reachFloorFeet?:number;
 baseDieStep?:'upgrade'|'downgrade';
 baseDieFaces?:4|6|8|10|12;
 addTraits?:readonly string[];
};
export type OwnedWeaponAdjustment=WeaponAdjustment&{sourceId:string};
type Authority={kind:'ancestry';ancestry:string}|{kind:'class';className:string;level:number}|{kind:'equipment-mode'}|{kind:'stance'};
type WeaponAdjustmentRule=OwnedWeaponAdjustment&{authority:Authority;predicate:Predicate};
const rules:readonly WeaponAdjustmentRule[]=[
 {sourceId:'class-features:tmTlnyVxo6zPqJvh',authority:{kind:'class',className:'Exemplar',level:1},dieStep:'upgrade',predicate:{all:[{fact:'weapon.category',equals:'simple'},{fact:'weapon.held',equals:true}]}},
 {sourceId:TITAN_SLINGER_SOURCE,authority:{kind:'ancestry',ancestry:'halfling'},dieStep:'upgrade',predicate:{all:[
  {fact:'weapon.group',equals:'sling'},
  {any:['Large','Huge','Gargantuan'].map(size=>({fact:'target.size',equals:size}))}
 ]}},
 {sourceId:GRASPING_REACH_SOURCE,authority:{kind:'ancestry',ancestry:'leshy'},dieStep:'downgrade',reachFloorFeet:10,
  predicate:{option:'weapon:mode:'+GRASPING_REACH_SOURCE}},
 {sourceId:AGILE_SHIELD_GRIP_SOURCE,authority:{kind:'equipment-mode'},baseDieFaces:4,addTraits:['agile'],
  predicate:{all:[{fact:'weapon.shieldAttachment',equals:true},{option:'weapon:mode:'+AGILE_SHIELD_GRIP_SOURCE}]}},
 {sourceId:SHIELD_WARFARE_SOURCE,authority:{kind:'class',className:'Guardian',level:1},baseDieStep:'upgrade',
  predicate:{fact:'weapon.shieldWarfareEligible',equals:true}},
 // Preserve the existing stance authority; acquisition/stance admission is
 // not changed by this projection migration.
 {sourceId:EVERSTAND_STANCE,authority:{kind:'stance'},baseDieStep:'upgrade',
  predicate:{all:[{fact:'weapon.shieldAttachment',equals:true},{option:'stance:'+EVERSTAND_STANCE}]}},
];
export function collectWeaponAdjustmentRows(context:RuleContext,authorize:(sourceId:string,authority:Authority)=>boolean):OwnedWeaponAdjustment[]{
 return rules.filter(row=>authorize(row.sourceId,row.authority)&&matchesPredicate(row.predicate,context))
  .map(({authority,predicate,...adjustment})=>adjustment);
}
/** Pure copy projection; neither equipment records nor their trait arrays
 * are modified. Contextual die steps remain separate, so they cannot be
 * applied once here and a second time during Strike damage. */
export function projectWeaponBase(weapon:WeaponAttack,rows:readonly OwnedWeaponAdjustment[]):WeaponAttack{
 const overrides:WeaponDiceOverride[]=rows.flatMap(row=>{
  const changes:WeaponDiceOverride[]=[];
  if(row.baseDieStep)changes.push({id:row.sourceId+'/base-step',priority:0,mode:row.baseDieStep});
  if(row.baseDieFaces)changes.push({id:row.sourceId+'/base-faces',priority:0,mode:'faces',value:row.baseDieFaces});
  return changes;
 });
 const traits=[...weapon.traits],seen=new Set(traits.map(t=>t.trim().toLowerCase()));
 for(const row of rows)for(const trait of row.addTraits??[]){
  const key=trait.trim().toLowerCase();
  if(!seen.has(key)){seen.add(key);traits.push(trait);}
 }
 if(!overrides.length&&traits.length===weapon.traits.length)return weapon;
 const damageDie=overrides.length?resolveWeaponDice({count:weapon.damageDice,faces:weapon.damageDie},false,overrides).faces:weapon.damageDie;
 return {...weapon,damageDie,traits};
}
