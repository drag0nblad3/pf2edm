import {ownsPublishedFeat} from './rules/imports/ownedRuleAdmission';
import {ownedRuleDarkvision,ownedRuleLowLight} from './rules/imports/ownedSenseRules';
import {hasLiveDarkvision} from './rules/integration/liveCompiledEffects';
import {ownedFixedAncestrySource} from './ancestryAcquisition';
import {ownsReviewedClassFeat} from './rules/imports/reviewedClassFeatOwnership';
import {nocturnalDarkvision} from './rules/combat/levelSixClassFeats';
import {timedConsumableDarkvision,timedConsumableAllAroundVision} from './rules/integration/timedConsumableEffects';
import type {Combatant, ConditionInstance, WeaponAttack, DegreeOfSuccess} from '../types/pf2e';
import {resistanceActorOptions} from './rules/imports/inheritedResistance';
import {acquiredClassFeat,type ClassFeatActor} from './playerClassFeatOwnership';
export function furyRageDamage(level:number,agile:boolean,fury:boolean):number{
 const damage=fury?(level>=15?13:level>=7?7:3):2;return agile?Math.floor(damage/2):damage;
}
export function rageDamageProfile(level:number,instinct:string,agile:boolean,mode:NonNullable<Combatant['rageDamageMode']>='normal',type?:string,witnessedCaster=false){
 const s=instinct.toLowerCase();let damage=2,damageType:string|undefined;
 if(s.includes('fury'))damage=level>=15?13:level>=7?7:3;
 else if(s.includes('superstition'))damage=witnessedCaster?(level>=15?16:level>=7?8:4):(level>=15?13:level>=7?7:3);
 else if(s.includes('spirit')&&mode==='spirit'){damage=level>=15?13:level>=7?7:3;damageType='spirit';}
 else if(s.includes('dragon')&&mode==='dragon'&&type){damage=level>=15?16:level>=7?8:4;damageType=type;}
 else if(s.includes('giant')&&mode==='giant'){damage=level>=15?18:level>=7?10:6;}
 else if(s.includes('elemental')&&mode==='elemental'&&type){damage=level>=15?12:level>=7?6:4;damageType=type;}
 else if(s.includes('ligneous')&&mode==='wooden'){damage=level>=15?18:level>=7?10:6;}
 else if(s.includes('decay')&&mode==='rotting'){damage=level>=15?18:level>=7?10:6;damageType='poison';}
 return {damage:agile?Math.floor(damage/2):damage,damageType};
}
/** Raging Intimidation (feats:XseJI9XhKNtZN8pv, Player Core 2).
 * The rage trait on Demoralize comes from this acquired class feat, while
 * the Intimidating Glare grant additionally requires trained Intimidation. */
export function hasRagingIntimidation(actor:Pick<Combatant,'className'|'level'|'feats'>&Partial<Pick<Combatant,'side'|'masterCombatantId'>>):boolean{
 return ownsReviewedClassFeat({...actor,side:actor.side??'pc'},{source:'feats:XseJI9XhKNtZN8pv',name:'Raging Intimidation',className:'barbarian',level:1},true);
}
export function ragingIntimidationGrantsGlare(actor:Pick<Combatant,'className'|'level'|'feats'|'skillRanks'>):boolean{
 return hasRagingIntimidation(actor)&&(actor.skillRanks?.intimidation??0)>=2;
}
/** Moment of Clarity is an activated, turn-limited exception, not a passive grant. */
export function hasMomentOfClarity(actor:Pick<Combatant,'conditions'>):boolean{
 return (actor.conditions??[]).some(c=>c.name==='Moment of Clarity');
}
export function canConcentrateWhileRaging(actor:Pick<Combatant,'conditions'>,traits:readonly string[],actionId:string):boolean{
 const normalized=traits.map(t=>t.trim().toLowerCase());
 return !(actor.conditions??[]).some(c=>c.name==='Raging')||!normalized.includes('concentrate')||
  normalized.includes('rage')||actionId==='seek'||hasMomentOfClarity(actor);
}
export function canDemoralizeWhileRaging(actor:Pick<Combatant,'conditions'|'className'|'level'|'feats'>):boolean{
 return canConcentrateWhileRaging(actor,['concentrate',...(hasRagingIntimidation(actor)?['rage']:[])],'demoralize');
}
/** Player Core 2 dragon breath table. Require a specific recorded dragon. */
const dragonBreaths:Record<string,string>={"adamantine":"bludgeoning","barrage":"force","bog":"acid","brine":"bludgeoning","cinder":"fire","cloud":"electricity","crystal":"piercing","conspirator":"poison","coral":"bludgeoning","delight":"spirit","despair":"sonic","diabolic":"fire","empyreal":"spirit","executor":"sonic","forest":"piercing","fortune":"force","horned":"poison","magma":"fire","mirage":"mental","mocking":"bludgeoning","oath":"spirit","omen":"mental","phase":"force","requiem":"spirit","resurrection":"void","rime":"cold","rune":"fire","sage":"mental","stormcrown":"electricity","time":"force","sea":"bludgeoning","sky":"electricity","sovereign":"mental","umbral":"void","underworld":"fire","vizier":"fire","vorpal":"void","wailing":"sonic","whisper":"mental","wish":"mental","black":"acid","blue":"electricity","brass":"fire","bronze":"electricity","copper":"acid","gold":"fire","green":"poison","silver":"cold","red":"fire","white":"cold"};
export function recordedDragonRageType(instinct:string):string|undefined{
 const explicit=instinct.match(/dragon instinct\s*\(\s*([a-z]+)\s*\)/i);
 if(explicit)return dragonBreaths[explicit[1].toLowerCase()];
 const named=instinct.trim().match(/^([a-z]+) dragon instinct$/i);
 return named?dragonBreaths[named[1].toLowerCase()]:undefined;
}
export function demoralizeHasIntimidatingGlare(actor:Pick<Combatant,'className'|'level'|'feats'|'skillRanks'>):boolean{
 return ragingIntimidationGrantsGlare(actor)||!!actor.feats?.some(f=>f.name.trim().toLowerCase()==='intimidating glare'&&f.level<=actor.level);
}
export function hasBarbarianFeat(actor:ClassFeatActor,name:string,level=1):boolean{
 return acquiredClassFeat(actor,'barbarian',name.toLowerCase(),level);
}
const elementalRageTypes:Record<string,readonly string[]>={air:['electricity','slashing'],earth:['bludgeoning','piercing'],fire:['fire'],metal:['piercing','slashing'],water:['bludgeoning','cold'],wood:['bludgeoning','piercing']};
/** Exact recorded element and damage choice. */
export function recordedElementalRageType(instinct:string):string|undefined{
 const m=instinct.match(/elemental instinct\s*\(\s*(air|earth|fire|metal|water|wood)(?:\s*[,–-]\s*([a-z]+))?\s*\)/i);
 if(!m)return;
 const types=elementalRageTypes[m[1].toLowerCase()],chosen=m[2]?.toLowerCase();
 return chosen?types.includes(chosen)?chosen:undefined:types.length===1?types[0]:undefined;
}
export function elementalEvolutionOptions(instinct:string):string[]{
 const primary=recordedElementalRageType(instinct);
 const element=instinct.match(/elemental instinct\s*\(\s*([a-z]+)/i)?.[1].toLowerCase();
 if(!primary||!element||!elementalRageTypes[element])return [];
 const added:Record<string,string>={air:'cold',earth:'poison',fire:'cold',metal:'electricity',water:'acid',wood:'poison'};
 return [...new Set([...elementalRageTypes[element],added[element]])].filter(t=>t!==primary);
}
export function elementalRageChoices(actor:ClassFeatActor&Pick<Combatant,'playerSubclass'|'playerSpecials'>):string[]{
 const instinct=[actor.playerSubclass,...(actor.playerSpecials??[])].join(' ');
 const primary=recordedElementalRageType(instinct);
 if(!primary)return [];
 const extra=hasBarbarianFeat(actor,'elemental evolution',2)?actor.feats?.find(f=>f.name.toLowerCase()==='elemental evolution'&&f.category==='Class'&&f.level<=actor.level)?.extra?.trim().toLowerCase():undefined;
 return extra&&elementalEvolutionOptions(instinct).includes(extra)?[primary,extra]:[primary];
}
export function elementalRageConceals(actor:Pick<Combatant,'conditions'|'side'|'className'|'rageDamageMode'>):boolean{
 return actor.side==='pc'&&actor.className?.toLowerCase()==='barbarian'&&actor.rageDamageMode==='elemental'&&actor.conditions.some(c=>c.name==='Raging');
}
type VisionOwner=ClassFeatActor&Pick<Combatant,'conditions'|'vision'>&Partial<Pick<Combatant,'id'|'compiledEffects'|'sourceCharacterId'|'masterCombatantId'|'playerAncestry'|'playerHeritage'>>;
/** Permanent, source-owned ancestry vision is independent of Rage and temporary effects. */
function ownedAncestryDarkvision(actor:VisionOwner):boolean{
 if(actor.side!=='pc'||actor.masterCombatantId||!actor.sourceCharacterId||!actor.playerHeritage)return false;
 const rows=[{ancestry:'samsaran',feat:'Elucidating Vision',sourceId:'feats:mAhmb9CkYe0J2bCD'},{ancestry:'tripkee',feat:'Nocturnal Tripkee',sourceId:'feats:BNIAfaJPNCWKs3FN'},{ancestry:'jotunborn',feat:"Jotun's Eyes",sourceId:'feats:RDRNtaFEq9p6KzEO'}];
 return rows.some(row=>{
  if(actor.playerAncestry?.trim().toLowerCase()!==row.ancestry)return false;
  const root=ownedFixedAncestrySource(actor.feats??[],actor.level,row,'7d3884d3ef447afbb4434ec4d0802cceaa615ac7');
  return !!root&&(row.ancestry!=='tripkee'||root.level===1);
 });
}
export const VISUAL_FIDELITY='feats:lkl5QaDb1mlSD7SC';
export function visualFidelity(actor:VisionOwner):boolean{
 return actor.className?.toLowerCase()==='inventor'&&actor.level>=6&&ownsPublishedFeat({...actor,id:actor.id??'',side:actor.side??'pc',level:actor.level},VISUAL_FIDELITY);
}
export function effectiveRageVision(actor:VisionOwner):Combatant['vision']{
 return visualFidelity(actor)||ownedAncestryDarkvision(actor)||ownedRuleDarkvision({...actor,id:actor.id??''})||nocturnalDarkvision(actor)||timedConsumableDarkvision(actor.conditions)||hasLiveDarkvision(actor)||actor.conditions.some(c=>c.name==='Raging')&&hasBarbarianFeat(actor,'acute vision')?'darkvision':(timedConsumableAllAroundVision(actor.conditions)||ownedRuleLowLight({...actor,id:actor.id??''}))&&actor.vision!=='darkvision'?'low-light':actor.vision;
}
export function furiousFinishBonus(actor:ClassFeatActor&Pick<Combatant,'conditions'>):number{
 const rage=actor.conditions.find(c=>c.name==='Raging');
 return rage&&hasBarbarianFeat(actor,'furious finish',2)?Math.max(0,Math.min(10,rage.durationRounds??0)):0;
}
/** Spirit Rage transfers the ghost touch property to the attack, not the inventory. */
export function spiritRageGhostTouch(actor:Pick<Combatant,'conditions'>&Partial<Pick<Combatant,'side'|'className'|'rageDamageMode'|'playerSubclass'|'playerSpecials'>>,weapon:WeaponAttack):boolean{
 return actor.side==='pc'&&actor.className?.toLowerCase()==='barbarian'&&actor.rageDamageMode==='spirit'&&
  /spirit instinct/i.test([actor.playerSubclass,...(actor.playerSpecials??[])].join(' '))&&
  actor.conditions.some(c=>c.name==='Raging')&&!weapon.isRanged;
}
/** The damage benefit is bound to the selected larger weapon, not to Rage alone. */
export function titanMaulerWeapon(actor:Pick<Combatant,'side'|'className'|'playerSubclass'|'playerSpecials'>,weapon:WeaponAttack):boolean{
 return actor.side==='pc'&&actor.className?.toLowerCase()==='barbarian'&&
  /giant instinct/i.test([actor.playerSubclass,...(actor.playerSpecials??[])].join(' '))&&weapon.titanMaulerOversized===true;
}
export function superstitionInstinct(actor:Partial<Pick<Combatant,'side'|'className'|'playerSubclass'|'playerSpecials'>>):boolean{
 return actor.side==='pc'&&actor.className?.toLowerCase()==='barbarian'&&/superstition instinct/i.test([actor.playerSubclass,...(actor.playerSpecials??[])].join(' '));
}
export function witnessedSpellcaster(actor:Pick<Combatant,'witnessedSpellcasters'>,targetId:string,round:number):boolean{
 const witnessed=actor.witnessedSpellcasters?.[targetId];
 return typeof witnessed==='number'&&Number.isFinite(witnessed)&&round>=witnessed&&round-witnessed<600;
}
export function recordSuperstitionWitness(actor:Combatant,casterId:string,round:number,observed:boolean):Combatant{
 if(!superstitionInstinct(actor)||!observed||actor.id===casterId||actor.defeated||actor.conditions.some(c=>c.name==='Unconscious'||c.name==='Dying'))return actor;
 return {...actor,witnessedSpellcasters:{...(actor.witnessedSpellcasters??{}),[casterId]:round}};
}
export function superstitionRageHealing(actor:Pick<Combatant,'tempHp'|'superstitionHealCooldown'>&Partial<Pick<Combatant,'side'|'className'|'playerSubclass'|'playerSpecials'>>,rageTemp:number):number{
 return superstitionInstinct(actor)&&rageTemp>0&&rageTemp>=actor.tempHp&&(actor.superstitionHealCooldown??0)===0?rageTemp:0;
}
/** Only actual effect saves, not passive DCs, gain these status bonuses. */
export function barbarianEffectSaveBonus(actor:ClassFeatActor&Pick<Combatant,'conditions'|'playerSubclass'|'playerSpecials'>,traits:readonly string[]|undefined,spell=false):number{
 if(!resistanceActorOptions(actor).activeOptions.includes('self:effect:rage'))return 0;
 const known=(traits??[]).map(t=>t.trim().toLowerCase());
 if(superstitionInstinct(actor)&&(spell||known.some(t=>['magical','arcane','divine','occult','primal'].includes(t))))return 2;
 // Draconic Arrogance is inherited from its owned FlatModifier by the shared save collector.
 return 0;
}
const adrenalineRushSource={source:'feats:BBj6jrdyff7QOgjH',name:'Adrenaline Rush',className:'barbarian',level:1};
export function ownsAdrenalineRush(actor:ClassFeatActor):boolean{
 return ownsReviewedClassFeat(actor,adrenalineRushSource,true);
}
export function adrenalineRushCapacity(actor:ClassFeatActor&Pick<Combatant,'conditions'>):number{
 return ownsAdrenalineRush(actor)&&actor.conditions.some(c=>c.name==='Raging')?2:0;
}
export function adrenalineRushBonus(actor:ClassFeatActor&Pick<Combatant,'conditions'>,skill:string,action:string|undefined):number{
 return skill==='athletics'&&['escape','force-open','force-open-pry','lift-heavy-object'].includes(action??'')&&adrenalineRushCapacity(actor)>0?1:0;
}
export function shakeItOffReduction(degree:DegreeOfSuccess):number{
 return degree==='criticalSuccess'?3:degree==='success'?2:degree==='failure'?1:0;
}
export const rageFatigueSource='barbarian:rage-fatigue';
export function applyRageFatigue(conditions:ConditionInstance[]):ConditionInstance[]{
 return conditions.some(c=>c.name==='Fatigued')?conditions:[...conditions,{name:'Fatigued',sourceId:rageFatigueSource}];
}
export function recoverRageFatigue(conditions:ConditionInstance[],awakeFatigue:boolean):ConditionInstance[]{
 return conditions.flatMap(c=>c.name==='Fatigued'&&c.sourceId===rageFatigueSource?(awakeFatigue?[{name:'Fatigued' as const}]:[]):[c]);
}
export function canSecondWind(actor:ClassFeatActor&Pick<Combatant,'rageTempCooldown'|'conditions'>):boolean{
 return hasBarbarianFeat(actor,'second wind',2)&&(actor.rageTempCooldown??0)>0&&!actor.conditions.some(c=>c.name==='Raging'||c.name==='Fatigued');
}
export function canQuickTemper(heavyArmor:boolean|undefined,conditions:readonly ConditionInstance[]){return heavyArmor===false&&!conditions.some(c=>['Encumbered','Fatigued','Raging','Unconscious','Dying','Paralyzed'].includes(c.name));}
