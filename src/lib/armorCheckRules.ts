import {ownsLowLevelSource} from './rules/exploration/lowLevelSkillFeats';
import {ownedArmorInnovation} from './rules/integration/inventorArmorInnovation';
import type {CharacterSheet,SkillKey} from '../types/pf2e';
import {ensureCharacterInventory,normItemName,stripItemRunes} from './inventorySynthesis';
import {lookupEquipment} from './equipmentCompendium';
import {lookupCompendiumFeat} from './pf2eRulesCompendium';
import type {NumericModifier} from './rules/resolution/modifiers';

export interface ArmorCheckProfile {
 sourceId:string; grantedItemId?:string; wearerSanctification?:'holy'|'unholy'; strength:number; checkPenalty:number; speedPenalty:number;
 flexible:boolean; noisy:boolean; bulwark?:true; hindering?:true;
 /** Source-owned Armored Stealth, projected only for a trained worn suit. */
 armoredStealthRank?:4|6|8;
}
/** Native builder and fresh iconic sheets store unpenalized skill and ancestry
 * Speed baselines. Imported totals can already contain armor penalties. */
export function nativeArmorCheckProfile(pc:CharacterSheet):ArmorCheckProfile|undefined{
 if(pc.source!=='builder'&&!(pc.source==='iconic'&&(pc.level===1||pc.armorPotency!==undefined)))return;
 if(!Array.isArray(pc.weapons)||!Array.isArray(pc.consumables)||!Array.isArray(pc.equipment))return;
 const worn=ensureCharacterInventory(pc).filter(i=>i.category==='armor'&&i.carryState==='worn'&&i.quantity>0);
 if(worn.length!==1||worn[0].quantity!==1)return;
 const item=worn[0],source=item.equipmentSourceId?lookupEquipment(item.equipmentSourceId):undefined;
 if(!source||source.type!=='armor'||!['ORC','OGL'].includes(source.license)||
    normItemName(source.n)!==normItemName(stripItemRunes(item.name))||
    !['light','medium','heavy'].includes(source.category??''))return;
 const {checkPenalty,speedPenalty,strength}=source.stats;
 if(typeof checkPenalty!=='number'||!Number.isSafeInteger(checkPenalty)||checkPenalty>0||
    typeof speedPenalty!=='number'||!Number.isSafeInteger(speedPenalty)||speedPenalty>0||
    typeof strength!=='number'||!Number.isSafeInteger(strength))return;
 const armorCategory=source.category as 'light'|'medium'|'heavy';
 const armorRank=pc.sheetDetails?.proficiencies?.armor?.[armorCategory];
 const stealthRank=pc.skills?.stealth?.profRank;
 const armoredStealthRank=(armorRank===2||armorRank===4||armorRank===6||armorRank===8)&&
  (stealthRank===4||stealthRank===6||stealthRank===8)&&ownsLowLevelSource(pc,'feats:lB9MVGCJr7aJQuIH',2,'Skill')?stealthRank:undefined;
 const granted=ownedArmorInnovation(pc)?.id===item.id;
 const sanctification=pc.sanctification==='Holy'?'holy' as const:pc.sanctification==='Unholy'?'unholy' as const:undefined;
 return {sourceId:source.id,...(granted?{grantedItemId:item.id,...(sanctification?{wearerSanctification:sanctification}:{})}:{}),strength,checkPenalty,speedPenalty,flexible:source.t.includes('flexible'),noisy:source.t.includes('noisy'),...(armoredStealthRank!==undefined?{armoredStealthRank}:{}),...(source.t.includes('bulwark')?{bulwark:true as const}:{}),...(source.t.includes('hindering')?{hindering:true as const}:{})};
}
export function armorSkillCandidates(profile:ArmorCheckProfile|undefined,strength:number|undefined,skill:SkillKey|'lore',ignoreStrength=false):NumericModifier[]{
 if(!profile||strength===undefined||!Number.isFinite(strength)||!['athletics','acrobatics','stealth','thievery'].includes(skill))return [];
 if(profile.flexible&&(skill==='acrobatics'||skill==='athletics'))return [];
 const stealthRank=skill==='stealth'&&[4,6,8].includes(profile.armoredStealthRank??0)?profile.armoredStealthRank:undefined;
 // Noisy armor loses only the noisy exception; it does not receive the
 // non-noisy numerical reduction. All other skills use the ordinary rule.
 const noisy=profile.noisy&&skill==='stealth'&&stealthRank===undefined;
 const ordinary=!ignoreStrength&&strength>=profile.strength&&!noisy?0:profile.checkPenalty;
 const penalty=stealthRank!==undefined&&!profile.noisy?Math.min(0,ordinary+stealthRank/2-1):ordinary;
 return penalty?[{source:profile.sourceId+':check-penalty',type:'untyped',value:penalty}]:[];
}
export function nativeArmorSpeed(pc:CharacterSheet,profile=nativeArmorCheckProfile(pc)):number{
 if(!profile||!Number.isFinite(pc.attributes?.str))return pc.speedFt;
 const penalty=pc.attributes.str>=profile.strength?Math.min(0,profile.speedPenalty+5):profile.speedPenalty;
 // Unburdened Iron ignores the entire armor Speed reduction. Its separate
 // relief for one other speed penalty belongs to the movement modifier stack.
 const iron=lookupCompendiumFeat('Unburdened Iron');
 const owns=!!iron?.sourceId&&pc.feats?.some(f=>f.publishedFeatSourceId===iron.sourceId&&f.name===iron.n&&f.category==='Ancestry'&&f.level<=pc.level);
 // Hindering is separate from the ordinary armor Speed penalty and is not
 // removed by meeting the Strength requirement or ignoring that penalty.
 const ordinary=pc.speedFt+(owns?0:penalty);
 return profile.hindering&&pc.speedFt>0?Math.max(5,ordinary-5):Math.max(0,ordinary);
}

/** Bulwark substitutes +3 for Dexterity, not an additional +3 bonus.
 * Only a rolled Reflex save against an explicitly damaging effect qualifies. */
export function armorSaveCandidates(profile:ArmorCheckProfile|undefined,dex:number|undefined,save:string,damaging:boolean):NumericModifier[]{
 if(!profile?.bulwark||save!=='reflex'||!damaging||dex===undefined||!Number.isFinite(dex))return [];
 return [{source:profile.sourceId+':bulwark',type:'untyped',value:3-dex}];
}
