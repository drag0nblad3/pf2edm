import {resolveVersatileChoices,type VersatileChoices} from '../../versatileHeritageChoices';
import type {CharacterSheet,Combatant} from '../../../types/pf2e';
import {isAncestryDailyUse} from '../../ancestryReactions';
import {ancestryIdentity} from '../../ancestryFeatSlots';
import {equalJson,isJson} from '../core/predicates';
import {validateAbilityResourceState,type AbilityFrequency} from './abilityResources';
export const DRAGONBLOOD_BREATH_KEY='dragonblood:breath';
export const DRAGONBLOOD_BREATH_FREQUENCY:AbilityFrequency={kind:'recharge',clock:'round',delay:{kind:'die',sides:4}};

/** Exact published, unconditional heritage grants in the pinned archive.
 * Direct general-feat acquisition needs its own independently reviewed root. */
const diehardGrants=[
 {ancestry:'human',heritage:'battle trained human (bb)',sourceId:'heritages:d7NC4C19AgkspQQg'},
 {ancestry:'orc',heritage:'hold scarred orc',sourceId:'heritages:MTTU2t7x6TjvUDnE'},
 {ancestry:'catfolk',heritage:'nine lives catfolk',sourceId:'heritages:hOPOyyt7qZXYYCOU'},
 {ancestry:'skeleton',heritage:'sturdy skeleton',sourceId:'heritages:P8Rl3dUsq8AzXLHC'},
] as const;
export type HeritageDiehardAcquisition={characterId:string;sourceId:string;kind:'heritage-diehard';featId?:string};
type AuthorityActor=Pick<Combatant,'id'|'side'|'sourceCharacterId'|'playerAncestry'|'playerHeritage'|'heritageDiehard'|'masterCombatantId'|'feats'|'daily'|'versatileChoices'|'beastkinForm'|'abilityResources'>;
const GRIMSPAWN_SOURCE='feats:nyhQ9xB0rkoAoNbf';
export function projectHeritageDiehard(sheet:Pick<CharacterSheet,'id'|'ancestry'|'heritage'|'level'>&Partial<Pick<CharacterSheet,'feats'>>):HeritageDiehardAcquisition|undefined{
 if(!sheet.id||!Number.isSafeInteger(sheet.level)||sheet.level<1||sheet.level>20)return undefined;
 const grim=ancestryIdentity(sheet.heritage)==='nephilim'?sheet.feats?.find(f=>f.category==='Ancestry'&&f.slot==='Ancestry Feat 1'&&f.name==='Grimspawn'&&f.level===1):undefined;
 if(grim)return {characterId:sheet.id,sourceId:GRIMSPAWN_SOURCE,kind:'heritage-diehard',featId:grim.id};
 const grant=diehardGrants.find(r=>r.ancestry===ancestryIdentity(sheet.ancestry)&&r.heritage===ancestryIdentity(sheet.heritage));
 const sourceId=grant?.sourceId;
 return sourceId?{characterId:sheet.id,sourceId,kind:'heritage-diehard'}:undefined;
}
export function ownsHeritageDiehard(actor:Partial<AuthorityActor>):boolean{
 const claim=actor.heritageDiehard;
 if(actor.side!=='pc'||actor.masterCombatantId||!actor.sourceCharacterId||actor.id!=='comb-pc-'+actor.sourceCharacterId||
   !actor.playerAncestry||!actor.playerHeritage||!claim||claim.characterId!==actor.sourceCharacterId||claim.kind!=='heritage-diehard')return false;
 if(claim.sourceId===GRIMSPAWN_SOURCE)return ancestryIdentity(actor.playerHeritage)==='nephilim'&&!!claim.featId&&!!actor.feats?.some(f=>f.id===claim.featId&&f.name==='Grimspawn'&&f.category==='Ancestry'&&f.slot==='Ancestry Feat 1'&&f.level===1);
 return diehardGrants.some(r=>r.sourceId===claim.sourceId&&r.ancestry===ancestryIdentity(actor.playerAncestry!)&&r.heritage===ancestryIdentity(actor.playerHeritage!));
}
export type AncestryAuthority=ReadonlyMap<string,{characterId:string;ancestry:string;heritage:string;diehard?:HeritageDiehardAcquisition;ancestryFeatKeys:readonly string[];versatileChoices?:VersatileChoices;beastkin?:boolean;breath?:boolean}>;
export function expectedAncestryAuthority(party:readonly CharacterSheet[]):AncestryAuthority{
 return new Map(party.map(p=>['comb-pc-'+p.id,{characterId:p.id,ancestry:p.ancestry,heritage:p.heritage,diehard:projectHeritageDiehard(p),versatileChoices:resolveVersatileChoices(p.heritage,p.feats??[],p.versatileChoices).choices,beastkin:ancestryIdentity(p.heritage)==='beastkin'&&!!resolveVersatileChoices(p.heritage,p.feats??[],p.versatileChoices).choices.inherentAnimal,breath:ancestryIdentity(p.heritage)==='dragonblood'&&!!resolveVersatileChoices(p.heritage,p.feats??[],p.versatileChoices).choices.exemplar&&p.feats?.some(f=>f.category==='Ancestry'&&!!f.slot&&f.name==='Breath of the Dragon (Dragonblood)'&&f.level<=p.level),ancestryFeatKeys:(p.feats??[]).filter(f=>f.category==='Ancestry'&&!!f.slot).map(f=>JSON.stringify([f.name,f.slot,f.level])).sort()}]));
}
export function ancestryAuthorityIssue(actor:AuthorityActor,authority?:AncestryAuthority):string|undefined{
 const expected=authority?.get(actor.id);
 if(actor.abilityResources!==undefined){const issue=validateAbilityResourceState(actor.abilityResources,actor.id);if(issue)return issue;}
 const breath=actor.abilityResources?.entries.find(e=>e.key===DRAGONBLOOD_BREATH_KEY);
 if(!expected){
  if(actor.heritageDiehard!==undefined)return 'Heritage Diehard requires authoritative character acquisition';
  if(actor.beastkinForm!==undefined||breath!==undefined||actor.versatileChoices&&Object.keys(actor.versatileChoices).length)return 'Versatile heritage state requires authoritative character acquisition';
  if(authority&&(actor.playerAncestry!==undefined||actor.playerHeritage!==undefined))return 'Foreign character ancestry identity';
  return;
 }
 if(actor.side!=='pc'||actor.masterCombatantId||actor.sourceCharacterId!==expected.characterId)return 'Foreign ancestry owner';
 // Legacy snapshots can omit ordinary ancestry identity, but cannot omit a
 // reviewed permanent grant, or claim a different identity.
 if(actor.playerAncestry!==undefined&&actor.playerAncestry!==expected.ancestry||actor.playerHeritage!==undefined&&actor.playerHeritage!==expected.heritage)return 'Ancestry identity differs from owning sheet';
 if(Boolean(actor.heritageDiehard)!==Boolean(expected.diehard))return 'Heritage Diehard acquisition differs from owning sheet';
 // Older snapshots may omit unimplemented state. New explicit state may not
 // invent choices, form ownership or a breath cooldown.
 if(actor.versatileChoices!==undefined){
  if(!actor.versatileChoices||typeof actor.versatileChoices!=='object'||Array.isArray(actor.versatileChoices))return 'Malformed versatile choices';
  const pairs=(o:VersatileChoices)=>JSON.stringify(Object.entries(o).sort(([a],[b])=>a.localeCompare(b)));
  if(pairs(actor.versatileChoices)!==pairs(expected.versatileChoices??{}))return 'Versatile choices differ from owning sheet';
 }
 if(actor.beastkinForm!==undefined&&(!expected.beastkin||!['hybrid','humanoid'].includes(actor.beastkinForm)))return 'Invalid Beastkin form';
 if(breath&&(!expected.breath||!isJson(breath.policy)||!isJson(DRAGONBLOOD_BREATH_FREQUENCY)||!equalJson(breath.policy,DRAGONBLOOD_BREATH_FREQUENCY)))return 'Invalid Dragonblood breath cooldown';
 const tracked=new Set(['Halfling Luck',"Cat's Luck",'Orc Ferocity']);
 if(actor.daily?.ancestryUses&&(!Array.isArray(actor.daily.ancestryUses)||new Set(actor.daily.ancestryUses).size!==actor.daily.ancestryUses.length||!actor.daily.ancestryUses.every(isAncestryDailyUse)))return 'Invalid ancestry daily usage';
 if(actor.feats?.some(f=>tracked.has(f.name)&&f.category==='Ancestry'&&!!f.slot&&!expected.ancestryFeatKeys.includes(JSON.stringify([f.name,f.slot,f.level]))))return 'Foreign ancestry ability acquisition';
 if(expected.diehard&&(!ownsHeritageDiehard(actor)||actor.heritageDiehard?.sourceId!==expected.diehard.sourceId||actor.heritageDiehard?.featId!==expected.diehard.featId))return 'Invalid heritage Diehard acquisition';
}
