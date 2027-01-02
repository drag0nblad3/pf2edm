import exemplars from '../data/characterBuilder/draconicExemplars.json';
import {ancestryIdentity} from './ancestryFeatSlots';
import {ownedNaturalAttackChoices,ownedFixedAncestrySource,DWARF_CLAN_LORE_TABLE,ORC_WARMASK,WARMASK_SOURCES,CONSULT_THE_STARS_SKILLS,NATURAL_MUTAGENS,type DwarfClanKey,type NaturalMutagenKey} from './ancestryAcquisition';
import {heritageAnswer,heritageChoice} from './heritageChoices';
import type {ImportedFeat,Combatant,SkillKey} from '../types/pf2e';
// Source: heritages:cbbXIV4QBred4lM5 / rule:0. Exact selected values only.
export const DRACONIC_EXEMPLARS=exemplars;
export type DongunLoreOption='Engineering Lore'|'Explosive Lore'|'Firearm Lore';
export type HoldMarkEmblem='burning-sun'|'deaths-head'|'defiled-corpse'|'empty-hand';
export interface KoboldBenefactorChoice { shape:'line'|'cone'; damageType:string; save:'fortitude'|'reflex'|'will'; tradition:'arcane'|'divine'|'occult'|'primal' }
export interface VersatileChoices {/** Orc Warmask: the source of its power. */warmask?:keyof typeof WARMASK_SOURCES;/** Chosen of Lamashtu: the other goblin heritage. */lamashtuHeritage?:string;/** Cultural Adaptability: the adopted ancestry and the feat learned from it. */culturalFeat?:{ancestry:string;feat:string};/** Adaptive Adept: a cantrip or 1st-rank spell. */adaptiveAdept?:string;exemplar?:string;resistance?:string;draconicAspect?:string;bestialManifestation?:string;inherentAnimal?:string;elfAtavism?:string;morphicDamage?:string;automatonArmament?:string;ceremonyOfTheEvenedHand?:string;firstWorldArmaments?:string;iruxiArmaments?:string;sublimeMobility?:'climb'|'swim';foxfireDamage?:'fire'|'electricity';livingWeapon?:string;madeForCombat?:string;toothAndClaw?:string;elementalWrathDamage?:'acid'|'cold'|'electricity'|'fire';animalSense?:'darkvision'|'low-light-vision'|'scent';naturalSense?:'darkvision'|'low-light-vision'|'scent'|'tremorsense'|'echolocation';dualbornElements?:readonly ('air'|'earth'|'fire'|'water')[];benefactorDamage?:'acid'|'cold'|'electricity'|'fire'|'sonic'|'poison'|'spirit'|'mental';dongunLores?:readonly DongunLoreOption[];holdMark?:HoldMarkEmblem;clanLore?:DwarfClanKey;freeHeartBackground?:string;adaptedCantrip?:{tradition:'arcane'|'divine'|'occult'|'primal';spell:string;/** The known cantrip a repertoire gives up for it. */replaces?:string};unconventionalWeapon?:string;samsaranWeapons?:readonly string[];dreamingHeirloomLores?:readonly [string,string];naturalMutagen?:NaturalMutagenKey;nativeWaters?:'fresh'|'salt';ancestralLinguisticsLanguage?:string;consultTheStarsSkill?:SkillKey;koboldBreathBenefactor?:KoboldBenefactorChoice;/** Answers to the choices the heritage publishes, joined as a feat's saved choices are. */heritage?:string}
export const ELF_ATAVISM_OPTIONS=['Cavern Elf','Arctic Elf','Desert Elf','Seer Elf','Whisper Elf'] as const;
export const GOBLIN_HERITAGES=['Charhide Goblin','Dokkaebi Goblin','Irongut Goblin','Razortooth Goblin','Snow Goblin','Tailed Goblin','Treedweller Goblin','Unbreakable Goblin'] as const;
/** What Cultural Adaptability can teach: customs and training that work for a body of any ancestry. */
export const CULTURAL_FEATS:Readonly<Record<string,readonly string[]>>={
 Dwarf:['Dwarven Lore','Dwarven Weapon Familiarity'],Elf:['Elven Lore','Elven Weapon Familiarity'],Gnome:['Gnome Weapon Familiarity'],
 Goblin:['Burn It!','Goblin Lore','Goblin Song','Goblin Weapon Familiarity'],Leshy:['Leshy Lore'],Orc:['Orc Lore','Orc Weapon Familiarity'],
};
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
 if(ownedFixedAncestrySource(feats,20,{feat:'Elemental Wrath',sourceId:'feats:yMfZulJcoSomQ6dO'},'7d3884d3ef447afbb4434ec4d0802cceaa615ac7')){
  if(choices?.elementalWrathDamage&&(['acid','cold','electricity','fire'] as const).includes(choices.elementalWrathDamage))out.elementalWrathDamage=choices.elementalWrathDamage;
  else issues.push('Choose the Elemental Wrath energy type.');
 }
 if(h==='beastkin'&&ownedFixedAncestrySource(feats,20,{feat:'Animal Senses',sourceId:'feats:AKrxQ2JuDObM8coY'},'7d3884d3ef447afbb4434ec4d0802cceaa615ac7')){
  if(choices?.animalSense&&(['darkvision','low-light-vision','scent'] as const).includes(choices.animalSense))out.animalSense=choices.animalSense;
  else issues.push('Choose the Animal Senses sense.');
 }
 if(ownedFixedAncestrySource(feats,20,{feat:'Natural Senses',sourceId:'feats:ZTVvk5HgcWbXegZ6'},'7d3884d3ef447afbb4434ec4d0802cceaa615ac7')){
  if(choices?.naturalSense&&(['darkvision','low-light-vision','scent','tremorsense','echolocation'] as const).includes(choices.naturalSense))out.naturalSense=choices.naturalSense;
  else issues.push('Choose the Natural Senses sense.');
 }
 if(h==='suli'&&ownedFixedAncestrySource(feats,20,{feat:'Dualborn',sourceId:'feats:mmYAiK3x0UMcgiNv'},'7d3884d3ef447afbb4434ec4d0802cceaa615ac7')){
  const valid=[...new Set(choices?.dualbornElements??[])].filter((e):e is 'air'|'earth'|'fire'|'water'=>e==='air'||e==='earth'||e==='fire'||e==='water');
  if(valid.length===2)out.dualbornElements=valid;
  else issues.push('Choose two distinct Dualborn elements.');
 }
 if(h==='dragonscaled kobold'&&ownedFixedAncestrySource(feats,20,{feat:"Benefactor's Resistance",sourceId:'feats:DFSeNLLmFyUzprIx'},'7d3884d3ef447afbb4434ec4d0802cceaa615ac7')){
  const allowed=['acid','cold','electricity','fire','sonic','poison','spirit','mental'] as const;
  if(choices?.benefactorDamage&&(allowed as readonly string[]).includes(choices.benefactorDamage))out.benefactorDamage=choices.benefactorDamage;
  else issues.push("Choose the Benefactor's Resistance damage type.");
 }
 if(ownedFixedAncestrySource(feats,20,{feat:'Dongun Education',sourceId:'feats:qvxHGcOUYVG7Tqt4'},'7d3884d3ef447afbb4434ec4d0802cceaa615ac7')){
  const allowed:readonly DongunLoreOption[]=['Engineering Lore','Explosive Lore','Firearm Lore'];
  const valid=[...new Set(choices?.dongunLores??[])].filter((l):l is DongunLoreOption=>allowed.includes(l));
  if(valid.length===2)out.dongunLores=valid;
  else issues.push('Choose two distinct Dongun Education Lore skills.');
 }
 if(ownedFixedAncestrySource(feats,20,{feat:'Hold Mark',sourceId:'feats:aQNsD2t0Tb4vToA4'},'7d3884d3ef447afbb4434ec4d0802cceaa615ac7')){
  const allowed:readonly HoldMarkEmblem[]=['burning-sun','deaths-head','defiled-corpse','empty-hand'];
  if(choices?.holdMark&&allowed.includes(choices.holdMark))out.holdMark=choices.holdMark;
  else issues.push('Choose the Hold Mark emblem.');
 }
 if(ownedFixedAncestrySource(feats,20,ORC_WARMASK,'7d3884d3ef447afbb4434ec4d0802cceaa615ac7')){
  if(choices?.warmask&&Object.hasOwn(WARMASK_SOURCES,choices.warmask))out.warmask=choices.warmask;
  else issues.push('Choose the source of the Orc Warmask.');
 }
 if(ownedFixedAncestrySource(feats,20,{feat:'Clan Lore',sourceId:'feats:AJHMnoK9Xp1DTj4g'},'7d3884d3ef447afbb4434ec4d0802cceaa615ac7')){
  if(choices?.clanLore&&choices.clanLore in DWARF_CLAN_LORE_TABLE)out.clanLore=choices.clanLore;
  else issues.push('Choose a Clan Lore clan.');
 }
 if(ownedFixedAncestrySource(feats,20,{feat:'Free Heart',sourceId:'feats:hTdf9tpuImptkZLM'},'7d3884d3ef447afbb4434ec4d0802cceaa615ac7')){
  const bg=choices?.freeHeartBackground?.trim();
  if(bg)out.freeHeartBackground=bg;else issues.push('Choose a common background for Free Heart.');
 }
 if(ownedFixedAncestrySource(feats,20,{feat:'Adapted Cantrip',sourceId:'feats:X9tKWtQrAcmn26Nv'},'7d3884d3ef447afbb4434ec4d0802cceaa615ac7')){
  const ac=choices?.adaptedCantrip;
  if(ac&&['arcane','divine','occult','primal'].includes(ac.tradition)&&ac.spell?.trim())out.adaptedCantrip={tradition:ac.tradition,spell:ac.spell.trim(),...(ac.replaces?.trim()?{replaces:ac.replaces.trim()}:{})};
  else issues.push('Choose an Adapted Cantrip spell and tradition.');
 }
 if(ownedFixedAncestrySource(feats,20,{feat:'Unconventional Weaponry',sourceId:'feats:49mBVNF4SK6iYdJm'},'7d3884d3ef447afbb4434ec4d0802cceaa615ac7')){
  const w=choices?.unconventionalWeapon?.trim();
  if(w)out.unconventionalWeapon=w;else issues.push('Choose an Unconventional Weaponry weapon.');
 }
 if(ownedFixedAncestrySource(feats,20,{feat:'Samsaran Weapon Memory',sourceId:'feats:5dOAR7OypjgUTz07'},'7d3884d3ef447afbb4434ec4d0802cceaa615ac7')){
  const ws=[...new Set((choices?.samsaranWeapons??[]).map(w=>w.trim()).filter(Boolean))];
  if(ws.length===2)out.samsaranWeapons=ws;else issues.push('Choose two distinct ancestry weapons for Samsaran Weapon Memory.');
 }
 if(ownedFixedAncestrySource(feats,20,{feat:'Inherit the Dreaming Heirloom',sourceId:'feats:YFHZi0Yqv9IMBVfZ'},'7d3884d3ef447afbb4434ec4d0802cceaa615ac7')){
  const lores=choices?.dreamingHeirloomLores;
  if(lores&&lores.length===2&&lores[0].trim()&&lores[1].trim()&&lores[0].trim().toLowerCase()!==lores[1].trim().toLowerCase())out.dreamingHeirloomLores=[lores[0].trim(),lores[1].trim()];
  else issues.push('Choose a profession Lore and an environment Lore for Inherit the Dreaming Heirloom.');
 }
 if(ownedFixedAncestrySource(feats,20,{feat:'Natural Mutagen',sourceId:'feats:UBAARc8Zo3Gzfhul'},'7d3884d3ef447afbb4434ec4d0802cceaa615ac7')){
  if(choices?.naturalMutagen&&choices.naturalMutagen in NATURAL_MUTAGENS)out.naturalMutagen=choices.naturalMutagen;
  else issues.push('Choose a common 1st-level mutagen for Natural Mutagen.');
 }
 if(ownedFixedAncestrySource(feats,20,{feat:'Native Waters',sourceId:'feats:AAYN41WtyMZaLV1N'},'7d3884d3ef447afbb4434ec4d0802cceaa615ac7')){
  if(choices?.nativeWaters==='fresh'||choices?.nativeWaters==='salt')out.nativeWaters=choices.nativeWaters;
  else issues.push('Choose fresh water or salt water for Native Waters.');
 }
 if(ownedFixedAncestrySource(feats,20,{feat:'Ancestral Linguistics',sourceId:'feats:eCWQU16hRLfN1KaX'},'7d3884d3ef447afbb4434ec4d0802cceaa615ac7')&&choices?.ancestralLinguisticsLanguage?.trim()){
  out.ancestralLinguisticsLanguage=choices.ancestralLinguisticsLanguage.trim();
 }
 if(ownedFixedAncestrySource(feats,20,{feat:'Consult the Stars',sourceId:'feats:NySPRgD0FjZY2QGs'},'7d3884d3ef447afbb4434ec4d0802cceaa615ac7')&&choices?.consultTheStarsSkill&&CONSULT_THE_STARS_SKILLS.includes(choices.consultTheStarsSkill)){
  out.consultTheStarsSkill=choices.consultTheStarsSkill;
 }
 if([{feat:'Kobold Breath',sourceId:'feats:PPUNMjRLQYnmwQvF'},{feat:"Benefactor's Strike",sourceId:'feats:9tO7Kovo3Ugy0175'}].some(f=>ownedFixedAncestrySource(feats,20,f,'7d3884d3ef447afbb4434ec4d0802cceaa615ac7'))&&choices?.koboldBreathBenefactor){
  const kb=choices.koboldBreathBenefactor;
  if((kb.shape==='line'||kb.shape==='cone')&&['fortitude','reflex','will'].includes(kb.save)&&['arcane','divine','occult','primal'].includes(kb.tradition)&&kb.damageType?.trim())
    out.koboldBreathBenefactor={...kb,damageType:kb.damageType.trim().toLowerCase()};
 }
 if(ownedFixedAncestrySource(feats,20,{feat:'Chosen of Lamashtu',sourceId:'feats:eVn6hBjNjTB4liKw'},'7d3884d3ef447afbb4434ec4d0802cceaa615ac7')){
  const other=GOBLIN_HERITAGES.find(x=>x===choices?.lamashtuHeritage&&ancestryIdentity(x)!==h);
  if(other)out.lamashtuHeritage=other;else issues.push('Choose another goblin heritage for Chosen of Lamashtu.');
 }
 if(ownedFixedAncestrySource(feats,20,{feat:'Cultural Adaptability',sourceId:'feats:Z56DtGBd3AcZOCeG'},'7d3884d3ef447afbb4434ec4d0802cceaa615ac7')){
  const learned=choices?.culturalFeat;
  if(learned&&Object.hasOwn(CULTURAL_FEATS,learned.ancestry)&&CULTURAL_FEATS[learned.ancestry].includes(learned.feat))out.culturalFeat={ancestry:learned.ancestry,feat:learned.feat};
  else issues.push('Choose an ancestry and its feat for Cultural Adaptability.');
 }
 if(ownedFixedAncestrySource(feats,20,{feat:'Adaptive Adept',sourceId:'feats:DBWfPOYZaupwo3rz'},'7d3884d3ef447afbb4434ec4d0802cceaa615ac7')){
  if(choices?.adaptiveAdept?.trim())out.adaptiveAdept=choices.adaptiveAdept.trim();else issues.push('Choose an Adaptive Adept spell.');
 }
 const own=heritageChoice(undefined,heritage);
 if(own?.options.length){
  const answer=heritageAnswer(undefined,heritage,choices?.heritage);
  if(answer)out.heritage=answer;else issues.push('Choose: '+own.prompt+'.');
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
/** A second heritage that a feat gives: Elf Atavism, or Chosen of Lamashtu. */
export function borrowedHeritage(heritage:string,feats:readonly ImportedFeat[],choices?:VersatileChoices):{ancestry:'Elf'|'Goblin';heritage:string}|undefined{
 const elf=elfAtavismHeritage(heritage,feats,choices);
 if(elf)return {ancestry:'Elf',heritage:elf};
 if(!choices?.lamashtuHeritage)return;
 const goblin=resolveVersatileChoices(heritage,feats,choices).choices.lamashtuHeritage;
 return goblin?{ancestry:'Goblin',heritage:goblin}:undefined;
}
