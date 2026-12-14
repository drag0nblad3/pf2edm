import {ADVENTURERS_KIT_NAME,isKitComponentLabel} from '../../../campaigns/adventurersKit';
import type { AttributeKey, CharacterSheet, ImportedFeat, WeaponAttack } from '../../../../types/pf2e';
import {lookupCompendiumSpell} from '../../../../lib/pf2eRulesCompendium';
import { ALL_SKILLS } from '../../../../lib/pf2eRules';
import { classifyImportedFeat, resolveSpellEntry } from '../../../../lib/pf2eCompendium';
import { rescaleCompanionToLevel } from '../../../../lib/pf2eCompanions';
import {bindAuthoredScroll,scrollAcquisition} from '../../../../lib/rules/spellcasting/scrollCasting';
import { matchLootToConsumable } from '../../../outfitterCatalog';
import { objectItemSupply } from '../../../../lib/rules/integration/transformedObjectItems';

// Numeric facts and selections from Paizo's Remastered level-one pregen sheets
// (2023 Player Core / 2024 Player Core 2), not reverse-scaled level-two stats.
// Talia is a campaign-original summoner; she has no published pregen sheet.
type Stat = [number,number,number,number,number,number];
type Strike = [string,WeaponAttack['group'],number,number,number,string,string[],number?,number?];
type Profile = {
  attr: Stat; defenses: [number,number,number,number,number,number]; heritage:string; background:string;
  trained: string; lores:string[]; feats: [ImportedFeat['category'],string,string?][]; gear:string[];
  strikes: Strike[]; languages:string[]; subclass?:string; key?:AttributeKey; vision?:CharacterSheet['vision'];
  speed?:number; shield?:CharacterSheet['shield']; spells?:[string[],string[],number]; focus?:[string[],number];
  supplies?:[string,number][]; specials:string[]; keepCompanions?:boolean; sanctification?:CharacterSheet['sanctification'];
};
const bow = (atk:number):Strike => ['Shortbow','bow',atk,6,0,'piercing',['Deadly d10'],60,0];
const crossbow = (atk:number):Strike => ['Crossbow','crossbow',atk,8,0,'piercing',[],120,1];
const staff:Strike = ['Staff','club',3,4,0,'bludgeoning',['Two-Hand d8']];
const dagger = (atk:number,damage=0):Strike => ['Dagger','knife',atk,4,damage,'piercing',['Agile','Finesse','Versatile S']];
const shield = (name:string,acBonus:number,hardness:number,maxHp:number) => ({name,acBonus,hardness,maxHp,currentHp:maxHp});
const commonGear = ['Backpack',ADVENTURERS_KIT_NAME,'Torch (×5)'];
const profiles: Record<string,Profile> = {
  valeros: {
    attr:[4,2,2,1,0,0], defenses:[20,18,5,7,7,3], heritage:'Skilled Human',background:'Farmhand',
    trained:'acrobatics athletics crafting diplomacy intimidation occultism',lores:['Farming Lore','Warfare Lore'],
    feats:[['Ancestry','Natural Ambition'],['Class','Double Slice'],['Class','Reactive Shield'],['Feature','Shield Block'],['Skill','Assurance (Athletics)'],['Feature','Reactive Strike']],
    strikes:[['Longsword','sword',9,8,4,'slashing',['Versatile P']],['Shield Boss','shield',9,6,4,'bludgeoning',['Attached to Shield']],bow(7)],
    shield:shield('Wooden Shield',2,3,12), gear:['Breastplate','Longsword','Wooden Shield','Shield Boss','Shortbow','Arrows (×20)','Mug'],
    supplies:[['Minor Healing Potion',1]],languages:['Common','Goblin','Kelish'],specials:['Expert Martial Weapons'],
  },
  kyra: {
    attr:[2,1,0,0,4,2], defenses:[16,16,7,3,4,9], heritage:'Versatile Human',background:'Acolyte',subclass:'Cloistered Cleric',sanctification:'Holy',
    trained:'athletics diplomacy medicine performance religion',lores:['Scribing Lore'],
    feats:[['Ancestry','Haughty Obstinacy'],['Class','Domain Initiate','Fire'],['General','Armor Proficiency'],['Skill','Student of the Canon']],
    strikes:[['Scimitar','sword',5,6,2,'slashing',['Forceful','Sweep']],['Sling','sling',4,6,1,'bludgeoning',['Propulsive'],50,1]],
    gear:['Chain Shirt','Healer’s Toolkit','Wooden Religious Symbol','Scimitar','Sling','Sling Bullets (×10)'],
    supplies:[['Minor Healing Potion',1]],languages:['Common','Kelish'],specials:['Remastered Divine Font (4× Heal)','Holy Sanctification','Deity: Sarenrae'],
    spells:[['Daze','Divine Lance','Guidance','Light','Stabilize'],['Bless','Sanctuary','Heal'],2],focus:[['Fire Ray'],1],
  },
  ezren: {
    attr:[0,2,2,4,1,0],defenses:[16,15,4,5,5,6],heritage:'Skilled Human',background:'Merchant',subclass:'School of Unified Magical Theory',
    trained:'acrobatics arcana crafting diplomacy nature occultism religion society survival',lores:['Mercantile Lore'],
    feats:[['Ancestry','Cooperative Nature'],['Class','Reach Spell'],['Class','Widen Spell'],['Skill','Bargain Hunter']],
    strikes:[staff],gear:['Explorer’s Clothing','Staff','Spellbook','Wayfinder','Grappling Hook','Writing Set'],
    supplies:[['Minor Elixir of Life',2],['Scroll of Grim Tendrils (Rank 1)',1],['Marvelous Miniature (Ladder)',1]],languages:['Common','Draconic','Dwarven','Halfling','Sakvroth','Varisian'],
    specials:['Drain Bonded Item','Unified Magical Theory'],spells:[['Caustic Blast','Detect Magic','Electric Arc','Light','Shield'],['Breathe Fire','Force Barrage'],2],focus:[['Hand of the Apprentice'],1],
  },
  merisiel: {
    attr:[1,4,1,0,2,1],defenses:[15,18,7,4,9,7],heritage:'Whisper Elf',background:'Criminal',vision:'low-light',speed:30,
    trained:'acrobatics athletics crafting deception intimidation medicine society stealth survival thievery',lores:['Underworld Lore'],
    feats:[['Ancestry','Forlorn'],['Class','Trap Finder'],['Skill','Cat Fall'],['Skill','Experienced Smuggler'],['Feature','Surprise Attack']],
    strikes:[['Rapier','sword',7,6,4,'piercing',['Deadly d8','Disarm','Finesse']],dagger(7,4),['Thrown Dagger','knife',7,4,1,'piercing',['Agile','Thrown 10 ft','Versatile S'],10],bow(7)],
    gear:['Leather Armor','Thieves’ Toolkit','Caltrops','Dagger (×9)','Rapier','Shortbow','Arrows (×10)','Crowbar','Grappling Hook','Hammer','Piton (×5)'],
    languages:['Common','Elven'],specials:['Sneak Attack (1d6)','Thief Racket (DEX to Damage)','Low-Light Vision'],
  },
  harsk: {
    attr:[3,3,2,0,2,-1],defenses:[22,18,7,7,8,5],heritage:'Strong-Blooded Dwarf',background:'Scout',speed:20,
    trained:'acrobatics athletics crafting intimidation nature stealth survival',lores:['Forest Lore'],
    feats:[['Ancestry','Dwarven Weapon Familiarity'],['Class','Monster Hunter'],['Skill','Forager'],['Feature','Hunt Prey']],
    strikes:[['Heavy Crossbow','crossbow',6,10,0,'piercing',[],120,2],['Dwarven Waraxe','axe',6,8,3,'slashing',['Dwarf','Sweep','Two-Hand d12']],['Clan Dagger','knife',6,4,3,'piercing',['Agile','Dwarf','Parry','Versatile B']],['Hatchet','axe',6,6,3,'slashing',['Agile','Sweep','Thrown 10 ft']]],
    gear:['Studded Leather','Heavy Crossbow','Bolts (×20)','Dwarven Waraxe','Clan Dagger','Hatchet','Grappling Hook','Repair Toolkit'],
    languages:['Common','Dwarven'],specials:['Flurry Edge','Darkvision','Poison Resistance 1'],
  },
  amiri: {
    attr:[4,2,2,0,0,1],defenses:[22,18,5,7,5,5],heritage:'Versatile Human',background:'Hunter',
    trained:'acrobatics athletics intimidation nature survival',lores:['Tanning Lore'],
    feats:[['Ancestry','Natural Ambition'],['Class','Raging Intimidation'],['Class','Sudden Charge'],['General','Diehard'],['Skill','Intimidating Glare'],['Skill','Survey Wildlife'],['Feature','Quick-Tempered'],['Feature','Rage']],
    strikes:[['Large Bastard Sword','sword',7,8,4,'slashing',['Two-Hand d12']],['Javelin','spear',5,6,4,'piercing',['Thrown 30 ft'],30]],
    gear:['Hide Armor','Large Bastard Sword','Javelin (×4)','Grappling Hook'],supplies:[['Minor Elixir of Life',2]],
    languages:['Common','Hallit'],specials:['Giant Instinct (+6 Rage Damage)','Titan Mauler'],
  },
  seelah: {
    attr:[3,1,2,0,0,3],defenses:[20,17,3,7,4,5],heritage:'Skilled Human',background:'Street Urchin',sanctification:'Holy',
    trained:'athletics crafting diplomacy intimidation religion society stealth thievery',lores:['Absalom Lore'],
    feats:[['Ancestry','Natural Skill'],['Class','Nimble Reprisal'],['Feature','Shield Block'],['Skill','Pickpocket'],['Feature','Retributive Strike'],['Feature','Lay on Hands']],
    strikes:[['Longsword','sword',6,8,3,'slashing',['Holy','Versatile P']],['Shortbow','bow',4,6,0,'piercing',['Deadly d10','Holy'],60]],
    shield:shield('Steel Shield',2,5,20),gear:['Scale Mail','Longsword','Shortbow','Arrows (×20)','Steel Shield','Repair Toolkit','Thieves’ Toolkit'],
    supplies:[['Minor Elixir of Life',1]],languages:['Common','Osiriani'],specials:['Champion’s Reaction (Retributive Strike)','Holy Sanctification'],focus:[['Lay on Hands'],1],
  },
  lem: {
    attr:[-1,3,1,1,1,4],defenses:[15,17,6,4,6,6],heritage:'Gutsy Halfling',background:'Entertainer',
    trained:'acrobatics deception diplomacy occultism performance society stealth thievery',lores:['Theater Lore'],
    feats:[['Ancestry','Halfling Luck'],['Class','Lingering Composition'],['Skill','Fascinating Performance']],
    strikes:[['Shortsword','sword',6,6,-1,'piercing',['Agile','Finesse','Versatile S']],bow(6)],
    gear:['Padded Armor','Flute','Shortbow','Arrows (×20)','Shortsword','Thieves’ Toolkit'],supplies:[['Lesser Dread Ampoule',1]],
    languages:['Common','Diabolic','Halfling'],specials:['Courageous Anthem','Maestro Muse','Keen Eyes'],
    spells:[['Daze','Figment','Light','Prestidigitation','Telekinetic Projectile'],['Charm','Fear','Soothe'],2],focus:[['Counter Performance','Courageous Anthem','Lingering Composition'],2],
  },
  lini: {
    attr:[-1,2,2,0,4,2],defenses:[18,16,7,5,5,9],heritage:'Sensate Gnome',background:'Herbalist',
    trained:'athletics diplomacy nature stealth survival',lores:['Forest Lore','Herbalism Lore'],
    feats:[['Ancestry','Gnome Obsession'],['Class','Animal Companion'],['Skill','Additional Lore (Forest Lore)'],['Skill','Assurance (Forest Lore)'],['Skill','Natural Medicine'],['Feature','Shield Block']],
    strikes:[['Sickle','knife',5,4,-1,'slashing',['Agile','Finesse','Trip']],['Sling','sling',5,6,-1,'bludgeoning',['Propulsive'],50,1]],
    shield:shield('Buckler',1,3,6),gear:['Padded Armor','Buckler','Healer’s Toolkit','Sickle','Sling','Sling Bullets (×10)'],
    supplies:[['Lesser Antidote',1],['Minor Healing Potion',1]],languages:['Common','Fey','Gnomish','Wildsong'],
    specials:['Animal Companion (Droogami)','Voice of Nature','Scent 30 ft (imprecise)'],spells:[['Detect Magic','Electric Arc','Ignition','Stabilize','Tangle Vine'],['Heal','Runic Body'],2],focus:[['Heal Animal'],1],keepCompanions:true,
  },
  seoni: {
    attr:[0,2,1,1,1,4],defenses:[15,15,4,4,5,6],heritage:'Skilled Human',background:'Nomad',
    trained:'arcana crafting deception diplomacy intimidation society survival',lores:['Hills Lore'],
    feats:[['Ancestry','Adapted Cantrip'],['Skill','Assurance (Survival)'],['Feature','Bloodline'],['Feature','Bloodline Spells'],['Feature','Sorcerous Potency']],
    strikes:[staff,crossbow(5)],gear:['Explorer’s Clothing','Crossbow','Bolts (×10)','Staff','Writing Set'],
    supplies:[['Lesser Antidote',1],['Minor Elixir of Life',3]],languages:['Common','Draconic','Varisian'],specials:['Imperial Bloodline Magic','Sorcerous Potency'],
    spells:[['Caustic Blast','Detect Magic','Forbidding Ward','Frostbite','Shield'],['Dizzying Colors','Force Barrage','Grim Tendrils'],3],focus:[['Ancestral Memories'],1],
  },
  sajan: {
    attr:[2,4,1,0,2,0],defenses:[19,19,5,6,9,7],heritage:'Versatile Human',background:'Martial Disciple',subclass:'Tiger Stance',key:'dex',
    trained:'acrobatics athletics diplomacy religion stealth',lores:['Warfare Lore'],
    feats:[['Ancestry','Natural Ambition'],['Class','Qi Spells'],['Class','Tiger Stance'],['General','Weapon Proficiency'],['Skill','Cat Fall'],['Feature','Flurry of Blows'],['Feature','Powerful Fist']],
    strikes:[['Temple Sword','sword',5,8,2,'slashing',['Monk','Trip']],['Tiger Claw','brawling',7,8,2,'slashing',['Agile','Finesse','Nonlethal','Unarmed']],['Fist','brawling',7,6,2,'bludgeoning',['Agile','Finesse','Nonlethal','Unarmed']],['Dart','dart',7,4,2,'piercing',['Agile','Thrown 20 ft'],20]],
    gear:['Explorer’s Clothing','Temple Sword','Dart (×8)','Grappling Hook','Crowbar'],supplies:[['Lesser Bottled Lightning',2],['Minor Elixir of Life',2]],
    languages:['Common','Vudrani'],specials:['Flurry of Blows','Expert Unarmored Defense'],focus:[['Qi Rush'],1],
  },
  fumbus: {
    attr:[0,3,1,4,0,1],defenses:[15,17,3,6,8,3],heritage:'Charhide Goblin',background:'Pathfinder Hopeful',
    trained:'acrobatics athletics crafting diplomacy medicine society stealth survival thievery',lores:['Cooking Lore','Pathfinder Society Lore'],
    feats:[['Ancestry','Goblin Weapon Familiarity'],['Class','Quick Bomber'],['Skill','Additional Lore (Cooking Lore)'],['Feature','Alchemical Crafting'],['Feature','Formula Book']],
    strikes:[['Dogslicer','sword',6,6,0,'slashing',['Agile','Backstabber','Finesse','Goblin']]],
    gear:['Leather Armor','Alchemist’s Toolkit','Dogslicer','Thieves’ Toolkit','Formula Book','Hooded Lantern','Oil (×8)','Repair Toolkit'],
    supplies:[['Lesser Acid Flask',2],["Lesser Alchemist's Fire",4],['Lesser Cheetah’s Elixir',1],['Minor Elixir of Life',2]],
    languages:['Common','Draconic','Goblin','Jotun','Orcish','Osiriani'],specials:['Bomber Field (Selective Splash)','Darkvision','Fire Resistance 1'],
  },
  feiya: {
    attr:[0,2,1,4,2,0],defenses:[15,15,5,4,5,7],heritage:'Versatile Human',background:'Cultist',subclass:'The Resentment (Occult)',
    trained:'arcana crafting medicine nature occultism religion stealth survival thievery',lores:['Witch Cult Lore'],
    feats:[['Ancestry','Natural Ambition'],['Class','Cackle'],['Skill','Oddity Identification'],['Skill','Schooled in Secrets'],['Feature','Familiar']],
    strikes:[staff,dagger(5),crossbow(5)],gear:['Crossbow','Bolts (×10)','Dagger','Healer’s Toolkit','Staff'],supplies:[['Scroll of Pet Cache',1]],
    languages:['Aklo','Common','Goblin','Jotun','Skald','Tien'],specials:['Fox Familiar (Daji)','The Resentment'],
    spells:[['Detect Magic','Forbidding Ward','Light','Shield','Telekinetic Projectile'],['Enfeeble','Soothe'],2],focus:[['Cackle','Evil Eye','Phase Familiar'],2],keepCompanions:true,
  },
  talia: {
    attr:[0,2,2,1,0,4],defenses:[21,15,3,7,5,5],heritage:'Versatile Human',background:'Emissary',
    trained:'arcana deception diplomacy intimidation occultism society',lores:['Absalom Lore','Dragon Lore'],
    feats:[['Ancestry','Haughty Obstinacy'],['General','Toughness'],['Skill','Multilingual'],['Feature','Act Together']],
    strikes:[['Sling','sling',5,6,0,'bludgeoning',['Propulsive'],50,1]],gear:['Explorer’s Clothing','Sling','Sling Bullets (×10)'],
    languages:['Common','Draconic','Dwarven','Elven','Goblin'],specials:['Dragon Eidolon (Aurex)','Shared HP Pool','Act Together (Tandem)'],
    spells:[['Electric Arc','Shield','Detect Magic','Light','Telekinetic Projectile'],['Force Barrage','Breathe Fire'],1],focus:[['Evolution Surge','Boost Eidolon'],1],keepCompanions:true,
  },
};
function makeStrike(id:string,index:number,s:Strike):WeaponAttack {
  const [name,group,attackBonus,damageDie,damageBonus,damageType,traits,range,reload=0] = s;
  return {id:id+'-strike-'+index,name,group,attackBonus,damageDie,damageBonus,damageType,damageDice:1,
    potency:0,striking:0,propertyRunes:[],isRanged:range!==undefined,rangeIncrementFt:range,reachFt:5,reload,loaded:true,traits,
    ...(name==='Large Bastard Sword'?{titanMaulerOversized:true as const}:{}),
    ...(name==='Tiger Claw'?{requiresStance:'Tiger Stance',critPersistentDamage:{formula:'1d4',type:'bleed'}}:{})};
}
/** Keep the authored exact identity of decorated specials the level-one
 * build still lists. Dropping it made the census treat "Sneak Attack (1d6)"
 * as unidentified instead of the Sneak Attack class feature it labels. */
function retainedSpecialSourceIds(original:CharacterSheet,specials:readonly string[]):CharacterSheet['specialSourceIds']{
  const kept=Object.entries(original.specialSourceIds??{}).filter(([label])=>specials.includes(label));
  return kept.length?Object.fromEntries(kept):undefined;
}
/** A pregen scroll that names its spell and rank binds to the pinned generic
 * scroll record of that rank, like catalog scrolls; anything else stays a label. */
function pinnedScroll(name:string,id:string){
  const inscription=name.match(/^Scroll of (.+) \(Rank ([1-3])\)$/);
  if(!inscription)return null;
  const scroll=bindAuthoredScroll({id,name,category:'scroll',quantity:1,usedThisSession:0},inscription[1],Number(inscription[2]));
  return scroll.scrollSpell?scroll:null;
}
/** Published profile retained as a migration reference, not native runtime authority. */
export function openingIconicProfile(id:string){return profiles[id.replace(/^iconic-/,'')];}
export function levelOneIconic(original:CharacterSheet):CharacterSheet {
  const p=profiles[original.id.replace(/^iconic-/,'')];
  if(!p)throw new Error('Missing level-one iconic profile: '+original.id);
  const [str,dex,con,int,wis,cha]=p.attr,attributes={str,dex,con,int,wis,cha};
  const [maxHp,ac,perception,fortitude,reflex,will]=p.defenses;
  const trained=new Set(p.trained.split(' '));
  const skills=Object.fromEntries(ALL_SKILLS.map(s=>{
    const rank=trained.has(s.key)?2:0;
    return [s.key,{modifier:attributes[s.ability]+(rank?3:0),profRank:rank}];
  })) as CharacterSheet['skills'];
  // A level-one General feat on these pregens is the Versatile Human heritage
  // feat; record that slot so slot-gated grants (Armor Proficiency) apply.
  const feats=p.feats.map(([category,name,extra])=>{
    const feat=classifyImportedFeat(name,category,1,extra);
    return category==='General'&&p.heritage==='Versatile Human'&&p.feats.filter(([c])=>c==='General').length===1?{...feat,slot:'Versatile Human'}:feat;
  });
  const sc=original.spellcasters[0];
  const spellcasters=p.spells&&sc?[{...sc,attackBonus:7,spellDC:17,slotsMax:{1:p.spells[2]},slotsUsed:{1:0},preparedSlots:undefined,preparedCantrips:undefined,
    spells:[...p.spells[0].map(n=>resolveSpellEntry(n,0,sc.tradition,1)),...p.spells[1].map(n=>resolveSpellEntry(n,1,sc.tradition,1))]}]:[];
  const consumables=(p.supplies??[]).flatMap(([name,quantity],i)=>{
    const item=matchLootToConsumable(name,original.id+'-l1-'+i)??pinnedScroll(name,original.id+'-l1-'+i)??objectItemSupply(name,original.id+'-l1-'+i,quantity);
    if(item)return [{...item,quantity,usedThisSession:0}];
    // The authored rank is explicit; do not infer ranks from bare labels.
    const inscription=/^Scroll of (.+) \(Rank ([1-3])\)$/.exec(name);
    if(inscription&&scrollAcquisition(inscription[1],Number(inscription[2])))return [bindAuthoredScroll({id:original.id+'-l1-'+i,name,category:'scroll',quantity,usedThisSession:0,effectNote:''},inscription[1],Number(inscription[2]))];
    return [];
  });
  const equipment=[...commonGear,...p.gear.filter(g=>!isKitComponentLabel(g)),...(p.supplies??[]).map(([name,qty])=>qty===1?name:name+' (×'+qty+')')];
  const has=(name:string)=>p.feats.some(([,n])=>n===name);
  return {...original,level:1,xp:0,pendingLevelUp:false,attributes,maxHp,currentHp:maxHp,ac,perception,classDC:17,
    saves:{fortitude,reflex,will},skills,lores:p.lores.map(name=>({name,modifier:int+3,profRank:2})),heritage:p.heritage,background:p.background,
    subclass:p.subclass??original.subclass,sanctification:p.sanctification,keyAbility:p.key??original.keyAbility,vision:p.vision??original.vision,speedFt:p.speed??25,
    weapons:p.strikes.map((s,i)=>makeStrike(original.id,i,s)),shield:p.shield,feats,specials:p.specials,
    equipment,equipmentSourceIds:undefined,specialSourceIds:retainedSpecialSourceIds(original,p.specials),inventory:undefined,consumables,languages:p.languages,
    wizardThesis: original.id==='iconic-ezren'?'Experimental Spellshaping':undefined,
    spellcasters,focusPointsMax:p.focus?.[1]??0,focusPointsCurrent:p.focus?.[1]??0,
    focusSpells:(p.focus?.[0]??[]).map(n=>resolveSpellEntry(n,lookupCompendiumSpell(n)?.t.includes('cantrip')?0:1,'focus',1,true)),
    hasReactiveStrike:has('Reactive Strike'),hasShieldBlock:has('Shield Block'),hasNimbleDodge:false,hasBattleMedicine:false,hasBravery:false,hasCatFall:has('Cat Fall'),
    companions:p.keepCompanions?original.companions?.map(c=>rescaleCompanionToLevel(c,1,maxHp,ac)):undefined,
  };
}
