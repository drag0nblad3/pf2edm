import exemplars from '../data/characterBuilder/draconicExemplars.json';
import {ancestryIdentity} from './ancestryFeatSlots';
import {ownedNaturalAttackChoices,ownedFixedAncestrySource} from './ancestryAcquisition';
import type {ImportedFeat,Combatant} from '../types/pf2e';
// Source: heritages:cbbXIV4QBred4lM5 / rule:0. Exact selected values only.
export const DRACONIC_EXEMPLARS=exemplars;
export interface VersatileChoices {exemplar?:string;resistance?:string;draconicAspect?:string;bestialManifestation?:string;inherentAnimal?:string;elfAtavism?:string;morphicDamage?:string;automatonArmament?:string;firstWorldArmaments?:string;iruxiArmaments?:string;sublimeMobility?:'climb'|'swim';foxfireDamage?:'fire'|'electricity';livingWeapon?:string;madeForCombat?:string}
export const ELF_ATAVISM_OPTIONS=['Cavern Elf','Arctic Elf','Desert Elf','Seer Elf','Whisper Elf'] as const;
export const VERSATILE_ATTACKS={
 'Draconic Aspect':[{name:'Claw',die:4,type:'slashing',traits:['agile','finesse','unarmed']},{name:'Jaws',die:6,type:'piercing',traits:['forceful','unarmed']},{name:'Tail',die:6,type:'bludgeoning',traits:['sweep','trip','unarmed']}],
 'Bestial Manifestation':[{name:'Claw',die:4,type:'slashing',traits:['agile','finesse','unarmed','versatile p']},{name:'Hoof',die:6,type:'bludgeoning',traits:['finesse','unarmed']},{name:'Jaws',die:6,type:'piercing',traits:['finesse','unarmed']},{name:'Tail',die:4,type:'bludgeoning',traits:['agile','finesse','unarmed']}]
} as const;
const owned=(feats:readonly ImportedFeat[],name:string)=>feats.some(f=>f.category==='Ancestry'&&!!f.slot&&f.name.toLowerCase()===name.toLowerCase());
export function allowedExemplars(feats:readonly ImportedFeat[]){
 const traditions=['arcane','divine','occult','primal'].filter(t=>owned(feats,t+' Dragonblood'));
 const speeds=[['Aqueous Dragonblood','swim'],['Summiting Dragonblood','climb'],['Terra Dragonblood','burrow']].filter(([f])=>owned(feats,f)).map(([,s])=>s);
 return DRACONIC_EXEMPLARS.filter(e=>traditions.every(t=>e.tradition===t)&&speeds.every(s=>e.speed===s));
}
export function draconicResistanceOptions(exemplar?:string){
 const e=DRACONIC_EXEMPLARS.find(x=>x.dragon===exemplar);
 return !e?[]:['bludgeoning','piercing','slashing'].includes(e.damageType)?['acid','cold','fire','electricity','sonic']:[e.damageType];
}
export function resolveVersatileChoices(heritage:string,feats:readonly ImportedFeat[],choices?:VersatileChoices){
 const h=ancestryIdentity(heritage),out:VersatileChoices={},issues:string[]=[];
 if(h==='dragonblood'){
  const needsExemplar=owned(feats,'Draconic Resistance')||owned(feats,'Breath of the Dragon (Dragonblood)');
  const e=allowedExemplars(feats).find(x=>x.dragon===choices?.exemplar);
  if(e)out.exemplar=e.dragon;else if(needsExemplar||choices?.exemplar)issues.push('Choose an eligible draconic exemplar.');
  if(owned(feats,'Draconic Resistance')&&e){const options=draconicResistanceOptions(e.dragon),pick=options.length===1?options[0]:choices?.resistance;
   if(pick&&options.includes(pick))out.resistance=pick;else issues.push('Choose the draconic resistance damage type.');}
  if(owned(feats,'Draconic Aspect')){const attack=VERSATILE_ATTACKS['Draconic Aspect'].find(x=>x.name===choices?.draconicAspect);if(attack)out.draconicAspect=attack.name;else issues.push('Choose the Draconic Aspect attack.');}
 }
 if(h==='nephilim'&&owned(feats,'Bestial Manifestation')){const attack=VERSATILE_ATTACKS['Bestial Manifestation'].find(x=>x.name===choices?.bestialManifestation);if(attack)out.bestialManifestation=attack.name;else issues.push('Choose the Bestial Manifestation attack.');}
 if(h==='nephilim'&&ownedFixedAncestrySource(feats,20,{feat:'Sublime Mobility',sourceId:'feats:95DHxSO4TOP8W7qM'},'7d3884d3ef447afbb4434ec4d0802cceaa615ac7')){
  if(choices?.sublimeMobility==='climb'||choices?.sublimeMobility==='swim')out.sublimeMobility=choices.sublimeMobility;
  else issues.push('Choose the Sublime Mobility speed.');
 }
 if(h!=='frozen wind kitsune'&&ownedFixedAncestrySource(feats,20,{feat:'Foxfire',sourceId:'feats:qCV04rZMty2TJBrX'},'7d3884d3ef447afbb4434ec4d0802cceaa615ac7')){
  if(choices?.foxfireDamage==='fire'||choices?.foxfireDamage==='electricity')out.foxfireDamage=choices.foxfireDamage;
  else issues.push('Choose the Foxfire damage type.');
 }
 if(h==='aiuvarin'&&owned(feats,'Elf Atavism')){
  const heritage=ELF_ATAVISM_OPTIONS.find(x=>x===choices?.elfAtavism);
  if(heritage)out.elfAtavism=heritage;else if(choices?.elfAtavism==='manual')out.elfAtavism='manual';else issues.push('Choose an Elf Atavism heritage or manual adjudication.');
 }
 if(h==='beastkin'){
  const animal=choices?.inherentAnimal?.trim().replace(/\s+/g,' ');
  if(animal&&animal.length<=80)out.inherentAnimal=animal;else issues.push('Choose the Beastkin inherent animal.');
 }
 for(const row of ownedNaturalAttackChoices(feats,20)){
  if(row.heritage&&row.heritage!==h)continue;
  const pick=row.options.find(o=>o.name===choices?.[row.key]);
  if(pick)out[row.key]=pick.name;else issues.push('Choose the '+row.feat+' attack.');
 }
 if(h==='born of item'&&ownedFixedAncestrySource(feats,20,{feat:'Morphic Strike',sourceId:'feats:6lMKIvO6McMW0FBJ'},'7d3884d3ef447afbb4434ec4d0802cceaa615ac7')){
  if(choices?.morphicDamage==='bludgeoning'||choices?.morphicDamage==='slashing')out.morphicDamage=choices.morphicDamage;
  else issues.push('Choose the Morphic Strike damage type.');
 }
 return {choices:out,issues};
}
export function draconicResistance(heritage:string,feats:readonly ImportedFeat[],choices:VersatileChoices|undefined,level:number,originTraits?:readonly string[]){
 if(!Number.isSafeInteger(level)||level<1||level>20)return undefined;
 const resolved=resolveVersatileChoices(heritage,feats,choices);
 const type=resolved.choices.resistance;if(!type)return undefined;
 const dragon=originTraits?.includes('dragon')===true;
 return {type,value:Math.max(1,Math.floor(level/2))*(dragon?2:1)};
}
export function actorDraconicResistance(actor:Combatant,source?:Combatant){
 if(actor.side!=='pc'||actor.masterCombatantId||!actor.sourceCharacterId||!actor.playerHeritage)return undefined;
 return draconicResistance(actor.playerHeritage,actor.feats??[],actor.versatileChoices,actor.level,source?.traits);
}

export function elfAtavismHeritage(heritage:string,feats:readonly ImportedFeat[],choices?:VersatileChoices){
 const choice=resolveVersatileChoices(heritage,feats,choices).choices.elfAtavism;
 return ELF_ATAVISM_OPTIONS.find(x=>x===choice);
}
