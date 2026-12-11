import type {CharacterSheet,ProficiencyRank} from '../types/pf2e';
import type {CompendiumFeat} from './pf2eRulesCompendium';
import type {CharacterFilterContext} from './rulesFilter';
import {classProficiencyFloor} from './characterSourceFacts';
import {classGrantsShieldBlock} from './rules/imports/actionGrants';
import {reviewedActionDedication} from './rules/imports/archetypeGrants';
import {isDniFeat} from './compendium/contentDni';

/** Only for the complete, source-bound action-grant roots. Use explicit
 * recorded ranks first, and native class floors for otherwise missing ranks.
 * Do not infer imported training from a held item or its attack bonus. */
export function actionDedicationContext(pc:CharacterSheet,feat:CompendiumFeat,ctx:CharacterFilterContext):CharacterFilterContext|undefined{
 if(!reviewedActionDedication(feat))return ctx;
 const prof=pc.sheetDetails?.proficiencies;
 const floor=pc.source==='builder'?classProficiencyFloor(pc.className,pc.level,pc.subclass):undefined;
 const rank=(explicit:ProficiencyRank|undefined,key:string)=>explicit??(floor?.[key] as ProficiencyRank|undefined);
 const owned=new Set(ctx.owned);
 if(feat.sourceId==='feats:s6wXcQYmHbew14gC'){
   // The prerequisite is Shield Block itself, not a shield in inventory.
   const shieldBlockId='feats:jM72TjJ965jocBV8';
   const acquired=pc.feats.some(f=>f.name==='Shield Block'&&f.publishedFeatSourceId===shieldBlockId&&f.level<=pc.level&&!isDniFeat(f.name,shieldBlockId));
   if(!acquired&&!classGrantsShieldBlock(pc.className,pc.level))return;
   owned.add('shield block');
 }
 const light=rank(prof?.armor?.light,'light'),simple=rank(prof?.weapons?.simple,'simple');
 return {...ctx,owned,...(light!==undefined?{armorRanks:{...ctx.armorRanks,light}}:{}),...(simple!==undefined?{weaponRanks:{...ctx.weaponRanks,simple}}:{})};
}
