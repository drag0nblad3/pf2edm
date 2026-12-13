import type {CharacterSheet,Combatant} from '../types/pf2e';
import {ownedFixedAncestrySource} from './ancestryAcquisition';
import {matchesAncestryFeat} from './ancestryFeatSlots';
import type {NumericModifier} from './rules/resolution/modifiers';
const revision='7d3884d3ef447afbb4434ec4d0802cceaa615ac7';
const bindings=[
 {
  "feat": "Voice of the Elements",
  "sourceId": "feats:2m94GSxJIkQZ5Xnt",
  "trait": "dragonblood",
  "minimumLevel": 5,
  "skill": "diplomacy",
  "actions": [
   "make-impression"
  ],
  "targets": [
   "elemental"
  ],
  "value": 1
 },
 {
  "feat": "Animal Elocutionist",
  "sourceId": "feats:evwCimenReYvcruj",
  "trait": "gnome",
  "minimumLevel": 1,
  "skill": "diplomacy",
  "actions": [
   "make-impression"
  ],
  "targets": [
   "animal"
  ],
  "value": 1
 },
 {
  "feat": "Animal Speaker",
  "sourceId": "feats:z0Bwy7lxU3DIugpo",
  "trait": "sprite",
  "minimumLevel": 5,
  "skill": "diplomacy",
  "actions": [
   "make-impression"
  ],
  "targets": [
   "animal"
  ],
  "value": 1
 },
 {
  "feat": "Animal Soul Siblings",
  "sourceId": "feats:3omfgwa6waDNj0Eg",
  "trait": "reincarnated",
  "minimumLevel": 5,
  "skill": "diplomacy",
  "actions": [
   "gather-information"
  ],
  "targets": [
   "animal"
  ],
  "value": 1
 },
 {
  "feat": "Creative Prodigy",
  "sourceId": "feats:3J0NxeHcA1h9eToK",
  "trait": "nephilim",
  "minimumLevel": 1,
  "skill": "performance",
  "actions": [
   "make-impression"
  ],
  "targets": [],
  "value": 1
 },
 {
  "feat": "You're So Cute!",
  "sourceId": "feats:z5meCd4ZidBAPtUt",
  "trait": "awakened-animal",
  "minimumLevel": 1,
  "skill": "performance",
  "actions": [
   "make-impression"
  ],
  "targets": [
   "humanoid"
  ],
  "value": 1
 },
 {
  "feat": "Political Acumen",
  "sourceId": "feats:h3h6QWv1m3MOpx66",
  "trait": "elf",
  "minimumLevel": 1,
  "skill": "perception",
  "actions": [
   "sense-motive"
  ],
  "targets": [
   "elf"
  ],
  "value": 2
 }
] as const;
type Owner=Pick<CharacterSheet,'ancestry'|'heritage'|'level'|'feats'>;
/** Context is provided by the actual check owner. Missing target identity
 * cannot be replaced by a creature name or the check's narrative. */
export function ancestrySocialModifiers(actor:Owner,skill:string,action:string|undefined,traits?:readonly string[]):NumericModifier[]{
 if(!action)return [];
 const target=new Set(traits?.map(t=>t.trim().toLowerCase())??[]);
 return bindings.flatMap(row=>{
  if(row.skill!==skill||!(row.actions as readonly string[]).includes(action)||
     row.targets.length&&!(row.targets as readonly string[]).some(t=>target.has(t))||
     !matchesAncestryFeat([row.trait],actor.ancestry,actor.heritage)||
     (ownedFixedAncestrySource(actor.feats,actor.level,row,revision)?.level??0)<row.minimumLevel)return [];
  if(row.feat==='Creative Prodigy'&&!ownedFixedAncestrySource(actor.feats,actor.level,{feat:'Proteankin',sourceId:'feats:gNFPwTHDygxdf9pw'},revision))return [];
  return [{source:row.sourceId,type:'circumstance' as const,value:row.value}];
 });
}
export function combatAncestrySocialModifiers(actor:Combatant,skill:string,action:string|undefined,traits?:readonly string[]){
 if(actor.side!=='pc'||actor.masterCombatantId||!actor.sourceCharacterId||!actor.playerAncestry||!actor.playerHeritage)return [];
 return ancestrySocialModifiers({ancestry:actor.playerAncestry,heritage:actor.playerHeritage,level:actor.level,feats:actor.feats??[]},skill,action,traits);
}
