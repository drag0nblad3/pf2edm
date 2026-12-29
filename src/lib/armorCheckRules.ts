import {ownsLowLevelSource} from './rules/exploration/lowLevelSkillFeats';
import {ownedArmorInnovation} from './rules/integration/inventorArmorInnovation';
import {ownsReviewedClassFeat} from './rules/imports/reviewedClassFeatOwnership';
import type {CharacterSheet,SkillKey,Combatant} from '../types/pf2e';
import {ensureCharacterInventory,normItemName,stripItemRunes} from './inventorySynthesis';
import {lookupEquipment} from './equipmentCompendium';
import {lookupCompendiumFeat} from './pf2eRulesCompendium';
import type {NumericModifier} from './rules/resolution/modifiers';

export interface ArmorCheckProfile {
 sourceId:string; grantedItemId?:string; wearerSanctification?:'holy'|'unholy'; strength:number; checkPenalty:number; speedPenalty:number;
 flexible:boolean; noisy:boolean; bulwark?:true; hindering?:true; aquadynamic?:true;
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
 return {sourceId:source.id,...(granted?{grantedItemId:item.id,...(sanctification?{wearerSanctification:sanctification}:{})}:{}),strength,checkPenalty,speedPenalty,flexible:source.t.includes('flexible'),noisy:source.t.includes('noisy'),...(armoredStealthRank!==undefined?{armoredStealthRank}:{}),...(source.t.includes('bulwark')?{bulwark:true as const}:{}),...(source.t.includes('hindering')?{hindering:true as const}:{}),...(source.t.includes('aquadynamic')?{aquadynamic:true as const}:{})};
}
/** Ponderous is a typed initiative penalty even with sufficient Strength.
 * Only a source-owned worn profile authorizes this independent armor rule. */
export function armorInitiativeCandidates(profile:ArmorCheckProfile|undefined,strength:number|undefined):NumericModifier[]{
 if(!profile||strength===undefined||!Number.isFinite(strength))return [];
 const source=lookupEquipment(profile.sourceId);
 if(source?.type!=='armor'||!source.t.includes('ponderous')||source.stats.strength!==profile.strength||source.stats.checkPenalty!==profile.checkPenalty)return [];
 return [{source:source.id+':ponderous',type:'item',value:strength>=profile.strength?-1:Math.min(-1,profile.checkPenalty)}];
}
export function armorSkillCandidates(profile:ArmorCheckProfile|undefined,strength:number|undefined,skill:SkillKey|'lore',ignoreStrength=false,context?:{inWater?:boolean}):NumericModifier[]{
 if(!profile||strength===undefined||!Number.isFinite(strength)||!['athletics','acrobatics','stealth','thievery'].includes(skill))return [];
 if((profile.flexible||profile.aquadynamic&&context?.inWater===true)&&(skill==='acrobatics'||skill==='athletics'))return [];
 const stealthRank=skill==='stealth'&&[4,6,8].includes(profile.armoredStealthRank??0)?profile.armoredStealthRank:undefined;
 // Noisy armor loses only the noisy exception; it does not receive the
 // non-noisy numerical reduction. All other skills use the ordinary rule.
 const noisy=profile.noisy&&skill==='stealth'&&stealthRank===undefined;
 const ordinary=!ignoreStrength&&strength>=profile.strength&&!noisy?0:profile.checkPenalty;
 const penalty=stealthRank!==undefined&&!profile.noisy?Math.min(0,ordinary+stealthRank/2-1):ordinary;
 return penalty?[{source:profile.sourceId+':check-penalty',type:'untyped',value:penalty}]:[];
}
/** Apply the same ordinary and independent armor penalties to any positive
 * unpenalized movement speed. Ignore only the ordinary penalty when authorized. */
export function armorAdjustedBaseSpeed(base:number,profile:ArmorCheckProfile|undefined,strength:number|undefined,ignoreOrdinary=false,ignoreStrengthRelief=false):number{
 if(!profile||strength===undefined||!Number.isFinite(strength)||base<=0)return base;
 const penalty=!ignoreStrengthRelief&&strength>=profile.strength?Math.min(0,profile.speedPenalty+5):profile.speedPenalty;
 return Math.max(5,base+(ignoreOrdinary?0:penalty)-(profile.hindering?5:0));
}
export function nativeArmorSpeed(pc:CharacterSheet,profile=nativeArmorCheckProfile(pc)):number{
 if(!profile||!Number.isFinite(pc.attributes?.str))return pc.speedFt;
 // Unburdened Iron ignores the entire armor Speed reduction. Its separate
 // relief for one other speed penalty belongs to the movement modifier stack.
 const iron=lookupCompendiumFeat('Unburdened Iron');
 const owns=!!iron?.sourceId&&pc.feats?.some(f=>f.publishedFeatSourceId===iron.sourceId&&f.name===iron.n&&f.category==='Ancestry'&&f.level<=pc.level);
 return armorAdjustedBaseSpeed(pc.speedFt,profile,pc.attributes.str,owns);
}

/** Bulwark substitutes +3 for Dexterity, not an additional +3 bonus.
 * Only a rolled Reflex save against an explicitly damaging effect qualifies. */
export function armorSaveCandidates(profile:ArmorCheckProfile|undefined,dex:number|undefined,save:string,damaging:boolean,owner?:Combatant):NumericModifier[]{
 const mighty=!!owner&&ownsReviewedClassFeat(owner,{source:'feats:5TPKikTyN7lrCvzY',name:'Mighty Bulwark',className:'guardian',level:8},true);
 if(!profile?.bulwark||save!=='reflex'||(!damaging&&!mighty)||dex===undefined||!Number.isFinite(dex))return [];
 return [{source:profile.sourceId+':bulwark',type:'untyped',value:(mighty?4:3)-dex}];
}
