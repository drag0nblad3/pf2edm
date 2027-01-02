import type {ImportedFeat,SkillKey,ProficiencyRank,WeaponGroup,ConsumableItem} from '../types/pf2e';
import {ALL_SKILLS} from './pf2eRules';
import {normalizeRulesName} from './pf2eRulesCompendium';
import fixedLoreCatalog from '../data/compendium/ancestry-fixed-lore-grants.json';
import {isDniFeat} from './compendium/contentDni';
import {publishedSkillValueChoices} from './rules/imports/ownedValueChoices';
import {BUILDER_BACKGROUNDS,resolveBuilderBackground} from '../data/characterBuilder/backgrounds';

/** Native builder grants require an assigned ancestry acquisition. No source
 * approval is inferred from a display name on an arbitrary imported sheet. */
export const hasNativeAncestryFeat=(feats:readonly ImportedFeat[],name:string)=>
  feats.some(f=>f.category==='Ancestry'&&!!f.slot&&normalizeRulesName(f.name)===normalizeRulesName(name));
/** A player-defined Lore subcategory; not a substitute for another ordinary skill.
 * Topic breadth is adjudicated by the GM. The chosen string is persisted on
 * the ancestry acquisition so advancement does not need a transient draft. */
export function normalizeObsessionLore(choice?:string):string|undefined{
 if(typeof choice!=='string')return undefined;
 const topic=choice.trim().replace(/\s+/g,' ').replace(/\s+Lore$/i,'').trim();
 if(!topic||topic.length>60||/^lore$/i.test(topic)||ALL_SKILLS.some(s=>normalizeRulesName(s.label)===normalizeRulesName(topic)||s.key===normalizeRulesName(topic)))return undefined;
 return topic+' Lore';
}
export function resolveGnomeObsession(feats:readonly ImportedFeat[],choice:string|undefined,existingLore:readonly string[]):string|undefined{
 if(!hasNativeAncestryFeat(feats,'Gnome Obsession'))return undefined;
 const name=normalizeObsessionLore(choice);
 return name&&!existingLore.some(l=>normalizeRulesName(l)===normalizeRulesName(name))?name:undefined;
}
/** Explicit opt-in Assurance result, excluding ability and other modifiers.
 * A live Lore check caller must choose this instead of rolling; it is not a
 * global minimum or a bonus to ordinary skill checks. */
export function gnomeObsessionAssurance(feats:readonly ImportedFeat[],lores:readonly {name:string;profRank:ProficiencyRank}[],level:number,topic:string):number|undefined{
 const name=normalizeObsessionLore(topic);
 const root=feats.find(f=>f.category==='Ancestry'&&!!f.slot&&normalizeRulesName(f.name)==='gnome obsession');
 const key=normalizeRulesName(name??'');
 if(!name||!root||normalizeRulesName(root.extra??'')!==key||!Number.isSafeInteger(level)||level<1||level>20)return undefined;
 if(!feats.some(f=>f.slot==='Gnome Obsession grant'&&normalizeRulesName(f.name)==='assurance'&&normalizeRulesName(f.extra??'')===key))return undefined;
 const lore=lores.find(l=>normalizeRulesName(l.name)===key);
 return lore&&[2,4,6,8].includes(lore.profRank)?10+level+lore.profRank:undefined;
}
const loreRows:readonly {feat:string;name:string;skills:readonly SkillKey[]}[]=[
  {feat:'Dwarven Lore',name:'Dwarf Lore',skills:['crafting','religion']},
  {feat:'Elven Lore',name:'Elf Lore',skills:['arcana','nature']},
  {feat:'Goblin Lore',name:'Goblin Lore',skills:['nature','stealth']},
  {feat:'Halfling Lore',name:'Halfling Lore',skills:['acrobatics','stealth']},
  {feat:'Orc Lore',name:'Orc Lore',skills:['athletics','survival']},
  {feat:'Catfolk Lore',name:'Catfolk Lore',skills:['acrobatics','survival']},
  {feat:'Kobold Lore',name:'Kobold Lore',skills:['stealth','thievery']},
  {feat:'Leshy Lore',name:'Leshy Lore',skills:['nature','stealth']},
  {feat:'Changeling Lore',name:'Hag Lore',skills:['deception','occultism']},
  {feat:'Vampire Lore',name:'Vampire Lore',skills:['religion','society']},
  {feat:'Dragon Lore',name:'Dragon Lore',skills:['diplomacy','intimidation']},
  {feat:'Duskwalker Lore',name:'Boneyard Lore',skills:['medicine','religion']},
];
/** Source-reviewed fixed acquisitions. The character builder has already
 * validated ancestry/heritage eligibility and assigned the ancestry slot.
 * Exact identity, rather than an arbitrary matching display name, owns the grant. */
export function ownedFixedAncestrySource(feats:readonly ImportedFeat[],level:number,row:{feat:string;sourceId:string},revision:string){
 if(!Array.isArray(feats)||!Number.isSafeInteger(level)||level<1||isDniFeat(row.feat,row.sourceId))return undefined;
 return feats.find(f=>f.category==='Ancestry'&&!!f.slot&&f.name===row.feat&&
   Number.isSafeInteger(f.level)&&f.level>=1&&f.level<=level&&
   (f.sourceLink?f.sourceLink.documentId===row.sourceId&&f.sourceLink.revision===revision&&
     (!f.publishedFeatSourceId||f.publishedFeatSourceId===row.sourceId):f.publishedFeatSourceId===row.sourceId));
}
export function ownedFixedAncestryLore(feats:readonly ImportedFeat[],level:number){
 return fixedLoreCatalog.records.flatMap(row=>{
   const root=ownedFixedAncestrySource(feats,level,row,fixedLoreCatalog.revision);
   return root?[{...row,skills:row.skills as SkillKey[],root}]:[];
 });
}
const elementalPlaneLoreByHeritage:Readonly<Record<string,string>>={
 ardande:'Plane of Wood Lore',
 naari:'Plane of Fire Lore',
 oread:'Plane of Earth Lore',
 sylph:'Plane of Air Lore',
 talos:'Plane of Metal Lore',
 undine:'Plane of Water Lore',
 suli:'Elemental Plane Lore',
};
export const HOLD_MARK_EMBLEMS:Readonly<Record<'burning-sun'|'deaths-head'|'defiled-corpse'|'empty-hand',{skill:SkillKey;tradition:'arcane'|'primal'|'divine'|'occult'}>>={
 'burning-sun':{skill:'diplomacy',tradition:'arcane'},
 'deaths-head':{skill:'survival',tradition:'primal'},
 'defiled-corpse':{skill:'religion',tradition:'divine'},
 'empty-hand':{skill:'intimidation',tradition:'occult'},
};
/** Orc Warmask: the source of the mask's power sets its skill and its tradition. */
export const WARMASK_SOURCES:Readonly<Record<'the-gods'|'the-land'|'magic'|'the-unknown',{skill:SkillKey;tradition:'arcane'|'primal'|'divine'|'occult'}>>={
 'the-gods':{skill:'religion',tradition:'divine'},
 'the-land':{skill:'nature',tradition:'primal'},
 magic:{skill:'arcana',tradition:'arcane'},
 'the-unknown':{skill:'occultism',tradition:'occult'},
};
export const ORC_WARMASK={feat:'Orc Warmask',sourceId:'feats:1HsH8hE79MDsi8kK'};
export const DWARF_CLAN_LORE_TABLE={
  aringeld:{name:'Clan Aringeld',skills:['diplomacy','society'] as readonly [SkillKey,SkillKey],lore:'Mercantile Lore'},
  breakiron:{name:'Clan Breakiron',skills:['crafting','survival'] as readonly [SkillKey,SkillKey],lore:'Alchemy Lore'},
  firecask:{name:'Clan Firecask',skills:['crafting','nature'] as readonly [SkillKey,SkillKey],lore:'Alcohol Lore'},
  gelderon:{name:'Clan Gelderon',skills:['athletics','nature'] as readonly [SkillKey,SkillKey],lore:'Farming Lore'},
  grimmark:{name:'Clan Grimmark',skills:['crafting','society'] as readonly [SkillKey,SkillKey],lore:'Architecture Lore'},
  ironfist:{name:'Clan Ironfist',skills:['crafting','medicine'] as readonly [SkillKey,SkillKey],lore:'Smelting Lore'},
  molgrade:{name:'Clan Molgrade',skills:['crafting','thievery'] as readonly [SkillKey,SkillKey],lore:'Smithing Lore'},
  oriddus:{name:'Clan Oriddus',skills:['religion','society'] as readonly [SkillKey,SkillKey],lore:'Dwarven Pantheon Lore'},
  runebinder:{name:'Clan Runebinder',skills:['arcana','occultism'] as readonly [SkillKey,SkillKey],lore:'Academia Lore'},
  stonefist:{name:'Clan Stonefist',skills:['athletics','intimidation'] as readonly [SkillKey,SkillKey],lore:'Warfare Lore'},
  tolorr:{name:'Clan Tolorr',skills:['diplomacy','society'] as readonly [SkillKey,SkillKey],lore:'Library Lore'},
  vanderholl:{name:'Clan Vanderholl',skills:['athletics','crafting'] as readonly [SkillKey,SkillKey],lore:'Labor Lore'},
} as const;
export type DwarfClanKey=keyof typeof DWARF_CLAN_LORE_TABLE;
export function clanLoreGrant(feats:readonly ImportedFeat[],level:number,clan?:DwarfClanKey){
  if(!clan||!(clan in DWARF_CLAN_LORE_TABLE))return undefined;
  const root=ownedFixedAncestrySource(feats,level,{feat:'Clan Lore',sourceId:'feats:AJHMnoK9Xp1DTj4g'},fixedLoreCatalog.revision);
  return root?DWARF_CLAN_LORE_TABLE[clan]:undefined;
}
export function resolveFreeHeartBackground(feats:readonly ImportedFeat[],level:number,bgName?:string){
  if(!bgName?.trim())return undefined;
  const root=ownedFixedAncestrySource(feats,level,{feat:'Free Heart',sourceId:'feats:hTdf9tpuImptkZLM'},fixedLoreCatalog.revision);
  if(!root)return undefined;
  const bg=BUILDER_BACKGROUNDS.find(b=>b.name.toLowerCase()===bgName.trim().toLowerCase());
  if(!bg||bg.rarity)return undefined;
  const {name,trainedSkills,loreName,bonusFeat}=resolveBuilderBackground({backgroundName:bg.name});
  return {name,trainedSkill:trainedSkills[0],loreName,bonusFeat};
}
export function ancestralLinguisticsLanguage(feats:readonly ImportedFeat[],level:number,language?:string):string|undefined{
  const clean=language?.trim();
  if(!clean||clean.length>60)return undefined;
  return ownedFixedAncestrySource(feats,level,{feat:'Ancestral Linguistics',sourceId:'feats:eCWQU16hRLfN1KaX'},fixedLoreCatalog.revision)?clean:undefined;
}
export const CONSULT_THE_STARS_SKILLS:readonly SkillKey[]=['arcana','crafting','deception','diplomacy','intimidation','medicine','nature','occultism','performance','religion','society','survival'];
export function consultTheStarsGrant(feats:readonly ImportedFeat[],level:number,skill?:SkillKey):SkillKey|undefined{
  if(!skill||!CONSULT_THE_STARS_SKILLS.includes(skill))return undefined;
  return ownedFixedAncestrySource(feats,level,{feat:'Consult the Stars',sourceId:'feats:NySPRgD0FjZY2QGs'},fixedLoreCatalog.revision)?skill:undefined;
}
export const NATURAL_MUTAGENS={
  bestial:{label:'Bestial Mutagen',levels:[1,3,11,17]},
  cognitive:{label:'Cognitive Mutagen',levels:[1,3,11,17]},
  energy:{label:'Energy Mutagen',levels:[1,3,11,17]},
  juggernaut:{label:'Juggernaut Mutagen',levels:[1,3,11,17]},
  quicksilver:{label:'Quicksilver Mutagen',levels:[1,3,11,17]},
  serene:{label:'Serene Mutagen',levels:[1,3,11,17]},
  silvertongue:{label:'Silvertongue Mutagen',levels:[1,3,11,17]},
} as const;
export type NaturalMutagenKey=keyof typeof NATURAL_MUTAGENS;
export function naturalMutagenDailyGrant(feats:readonly ImportedFeat[],level:number,choice?:NaturalMutagenKey):ConsumableItem|undefined{
  if(!choice||!(choice in NATURAL_MUTAGENS))return undefined;
  if(!ownedFixedAncestrySource(feats,level,{feat:'Natural Mutagen',sourceId:'feats:UBAARc8Zo3Gzfhul'},fixedLoreCatalog.revision))return undefined;
  const spec=NATURAL_MUTAGENS[choice];
  const tier=level>=17?'Major':level>=11?'Greater':level>=3?'Moderate':'Lesser';
  return {
    id:`natural-mutagen-${choice}`,
    name:`${spec.label} (${tier})`,
    quantity:1,
    usedThisSession:0,
    category:'elixir',
    effectNote:`Temporary daily mutagen created during daily preparations (${tier}); dissipates at next daily preparations.`,
  };
}
export function ancestryLoreGrants(feats:readonly ImportedFeat[],level:number,int:number,heritage?:string,dongunLores?:readonly string[],clanLore?:DwarfClanKey,freeHeartBg?:string){
  const profRank:ProficiencyRank=level>=15?8:level>=7?6:level>=3?4:2;
  const rows=loreRows.filter(r=>hasNativeAncestryFeat(feats,r.feat)).map(r=>({...r,profRank,modifier:int+level+profRank}));
  for(const row of ownedFixedAncestryLore(feats,level)){
    const rank:ProficiencyRank=row.additional?profRank:2;
    rows.push({feat:row.feat,name:row.name,skills:row.skills,profRank:rank,modifier:int+level+rank});
  }
  const insight=ownedFixedAncestrySource(feats,level,{feat:'Ancestral Insight',sourceId:'feats:n7JXquVGxQOfrCsf'},fixedLoreCatalog.revision);
  if(insight)for(const name of ['Alghollthu Lore','Azlanti Lore'])
    rows.push({feat:'Ancestral Insight',name,skills:[],profRank:2,modifier:int+level+2});
  const elemLore=ownedFixedAncestrySource(feats,level,{feat:'Elemental Lore',sourceId:'feats:RJClD7YYsAFutxNs'},fixedLoreCatalog.revision);
  if(elemLore){
    const planeKey=(heritage??'').trim().toLowerCase();
    const planeLore=elementalPlaneLoreByHeritage[planeKey]??'Elemental Plane Lore';
    rows.push({feat:'Elemental Lore',name:planeLore,skills:[],profRank:2,modifier:int+level+2});
  }
  const dongun=ownedFixedAncestrySource(feats,level,{feat:'Dongun Education',sourceId:'feats:qvxHGcOUYVG7Tqt4'},fixedLoreCatalog.revision);
  if(dongun&&dongunLores?.length){
    const allowed=new Set(['Engineering Lore','Explosive Lore','Firearm Lore']);
    const picks=[...new Set(dongunLores)].filter(l=>allowed.has(l)).slice(0,2);
    const dongunRank:ProficiencyRank=level>=15?8:level>=7?6:level>=2?4:2;
    for(const name of picks)rows.push({feat:'Dongun Education',name,skills:[],profRank:dongunRank,modifier:int+level+dongunRank});
  }
  const clan=clanLoreGrant(feats,level,clanLore);
  if(clan)rows.push({feat:'Clan Lore',name:clan.lore,skills:clan.skills,profRank:2,modifier:int+level+2});
  const freeHeart=resolveFreeHeartBackground(feats,level,freeHeartBg);
  if(freeHeart)rows.push({feat:'Free Heart',name:freeHeart.loreName,skills:[freeHeart.trainedSkill],profRank:2,modifier:int+level+2});
  const obsession=feats.find(f=>f.category==='Ancestry'&&!!f.slot&&normalizeRulesName(f.name)==='gnome obsession');
  const name=normalizeObsessionLore(obsession?.extra);
  if(name)rows.push({feat:'Gnome Obsession',name,skills:[],profRank,modifier:int+level+profRank});
  return rows;
}
export function mergeAncestryLores(base:readonly {name:string;modifier:number;profRank:ProficiencyRank}[],feats:readonly ImportedFeat[],level:number,int:number,heritage?:string,dongunLores?:readonly string[],clanLore?:DwarfClanKey,freeHeartBg?:string){
 const out=base.map(l=>({...l}));
 if(hasNativeAncestryFeat(feats,'Hellspawn')&&!out.some(l=>normalizeRulesName(l.name)==='legal lore'))out.push({name:'Legal Lore',profRank:2,modifier:int+level+2});
 for(const grant of ancestryLoreGrants(feats,level,int,heritage,dongunLores,clanLore,freeHeartBg)){
   const previous=out.find(l=>normalizeRulesName(l.name)===normalizeRulesName(grant.name));
   if(previous){if(previous.profRank<grant.profRank){previous.profRank=grant.profRank;previous.modifier=grant.modifier;}}
   else out.push({name:grant.name,profRank:grant.profRank,modifier:grant.modifier});
 }
 return out;
}

/** Fixed trained skill plus fixed bonus skill feat, reviewed against the
 * pinned source. All use the existing native builder training/slot contract. */
const skillGrantRevision='7d3884d3ef447afbb4434ec4d0802cceaa615ac7';
export const fixedAncestrySkillGrants:readonly {feat:string;sourceId:string;skill:SkillKey;grant:string;extra?:string;secondExtra?:string;replaceDuplicate?:boolean}[]=[
 {feat:'Expressive Face',sourceId:'feats:EMHqmGu7ySkMrSoI',skill:'diplomacy',grant:'Glad-Hand'},
 {feat:'Miresoul',sourceId:'feats:xruboxaTF6nw8l7M',skill:'acrobatics',grant:'Quick Squeeze'},
 {feat:'Tangle of Limbs',sourceId:'feats:lXa8w9W4BIFkuagU',skill:'athletics',grant:'Titan Wrestler'},
 {feat:'Gemsoul',sourceId:'feats:o6MXyjSgavTzU5AS',skill:'performance',grant:'Impressive Performance'},
 {feat:'Shrouded Mien',sourceId:'feats:qxQf0HiYBh26mCMT',skill:'deception',grant:'Lengthy Diversion'},
 {feat:'Jotunborn Grappler',sourceId:'feats:uPatc0BGdbn5M0Hl',skill:'athletics',grant:'Titan Wrestler'},
 {feat:'Catch the Details',sourceId:'feats:9eDA2RLnrBBlCvce',skill:'society',grant:'Eye for Numbers'},
 {feat:'Suli-jann',sourceId:'feats:GPsYtPdkAkk710F3',skill:'survival',grant:'Forager'},
 {feat:'Startling Appearance (Fleshwarp)',sourceId:'feats:Iqa96LHn3Bs2xEJA',skill:'intimidation',grant:'Intimidating Glare'},
 {feat:'Woodworker',sourceId:'feats:uofXCv2t8C2IRsr0',skill:'crafting',grant:'Specialty Crafting',extra:'Woodworking'},
 {feat:'Elemental Trade',sourceId:'feats:QsPvKvt4S1PR7kr7',skill:'crafting',grant:'Specialty Crafting',extra:'Stonemasonry',secondExtra:'Blacksmithing'},
 {feat:'Seasong',sourceId:'feats:dwleUePjjZAFRxRg',skill:'performance',grant:'Virtuosic Performer',extra:'Singing'},
 {feat:'Skull Creeper',sourceId:'feats:VV7vbDzcO8vdD3OO',skill:'intimidation',grant:'Intimidating Glare'},
 {feat:'Story Crooner',sourceId:'feats:Lug2p9E065L05Rhi',skill:'performance',grant:'Impressive Performance'},
 {feat:'Sinister Appearance',sourceId:'feats:Hy8SPadSjukKq078',skill:'intimidation',grant:'Intimidating Glare'},
 {feat:'You\'re So Cute!',sourceId:'feats:z5meCd4ZidBAPtUt',skill:'performance',grant:'Impressive Performance',replaceDuplicate:false},
 {"feat":"Creative Prodigy","sourceId":"feats:3J0NxeHcA1h9eToK","skill":"performance","grant":"Impressive Performance"},
 {"feat":"Scholar's Inheritance","sourceId":"feats:KRMdfPcNCE7AVsEo","skill":"crafting","grant":"Alchemical Crafting"},
];
export function ownedFixedAncestrySkillGrants(feats:readonly ImportedFeat[]){
 return fixedAncestrySkillGrants.filter(row=>ownedFixedAncestrySource(feats,20,row,skillGrantRevision)&&!isDniFeat(row.grant));
}

/** Fixed bonus feats that do not confer skill training. */
export const fixedAncestryBonusGrants:readonly {feat:string;sourceId:string;grant:string;category:'Skill'|'General';extra?:string;minimumLevel?:number}[]=[
 {feat:'Viking Shieldbearer',sourceId:'feats:BoqMvGy1jXpsaBbo',grant:'Shield Block',category:'General'},
 {feat:'Orc Warmask',sourceId:'feats:1HsH8hE79MDsi8kK',grant:'Dubious Knowledge',category:'Skill'},
 {feat:'Meticulous Restorer',sourceId:'feats:kw1N7RxV1TYywkuV',grant:'Quick Repair',category:'Skill'},
 {feat:'Appraiser’s Eye',sourceId:'feats:NgPNbMSlcuYOXZRW',grant:'Quick Identification',category:'Skill'},
 {"feat":"Covet Hoard","sourceId":"feats:zoZRiXMyAuULzChA","grant":"Hefty Hauler","category":"Skill"},
 {"feat":"Climbing Tail","sourceId":"feats:1XuytsxHDUMgyVH1","grant":"Combat Climber","category":"Skill"},
 {"feat":"Whitecape","sourceId":"feats:lLO0WSxE3tO3Ovsq","grant":"Steady Balance","category":"Skill"},
 {"feat":"Uncanny Agility","sourceId":"feats:qpVB9F9DURW4Lti1","grant":"Steady Balance","category":"Skill"},
 {"feat":"Seven Changes Performance","sourceId":"feats:sleWJp0dtIuZ3DPq","grant":"Quick Disguise","category":"Skill"},
 {"feat":"Reptile Rider","sourceId":"feats:k31sg0xBIwvkfWyg","grant":"Ride","category":"General"},
 {"feat":"Water Nagaji","sourceId":"feats:U09VfgU7alL0acWv","grant":"Breath Control","category":"General"},
 {"feat":"Eidetic Ear","sourceId":"feats:5lZBacKOZOgIx4Pi","grant":"Assurance","category":"Skill","extra":"Performance"},
 {feat:"Web Weaver",sourceId:"feats:CUrxG9CzT1hSfuhP",grant:"Specialty Crafting",category:"Skill",extra:"Weaving"},
 {feat:'Wind Pillow',sourceId:'feats:0198lXWmDdrVWolN',grant:'Powerful Leap',category:'Skill'},
 {feat:'Slither',sourceId:'feats:TW5TY7kSf50uaX71',grant:'Quick Squeeze',category:'Skill'},
 {feat:'Laughing Kholo',sourceId:'feats:QNgnwkKZmJR5jT7K',grant:'Battle Cry',category:'Skill',minimumLevel:9},
 {feat:"Gecko's Grip",sourceId:'feats:kGed3uQbZ7x5SBB8',grant:'Combat Climber',category:'Skill',minimumLevel:5},
 {feat:'Anchoring Roots',sourceId:'feats:1miLVRtvsnZU6TTk',grant:'Steady Balance',category:'Skill',minimumLevel:5},
 {feat:'Healing Flame',sourceId:'feats:L5CFLpFYR5DfaZFG',grant:'Natural Medicine',category:'Skill',minimumLevel:5},
 {feat:'Plan the Hunt',sourceId:'feats:YLSkjQB0o4o3Gs1N',grant:'Prescient Planner',category:'General',minimumLevel:5},
 {feat:'Shiny Button Eyes',sourceId:'feats:eZsMl6rx8Bv6Ccnp',grant:'Canny Acumen',category:'General',extra:'Perception'},
 {feat:'Skilled Herbalist',sourceId:'feats:zR2jp5tcb8GjnR3v',grant:'Alchemical Crafting',category:'Skill'},
 {feat:'Remnants of the Past',sourceId:'feats:XphnZlPp7jEqeyeo',grant:'Adopted Ancestry',category:'General'},
 {feat:'As in Life, So in Death',sourceId:'feats:HTy9bQsVkKnS8bLT',grant:'Adopted Ancestry',category:'General'},
 {feat:'Alchemical Scholar',sourceId:'feats:nyNsIePvpovlDAws',grant:'Alchemical Crafting',category:'Skill'},
 {feat:'Wisdom from Another Life',sourceId:'feats:2HkagmqG9rsQfyfR',grant:'Additional Lore',category:'Skill'},
 {feat:'Elver Pet',sourceId:'feats:aBa7dGY2TuDE4R7A',grant:'Pet',category:'General'},
 {feat:"Hero's Wings",sourceId:'feats:ZOlwVqWa4hfv44xX',grant:'Glad-Hand',category:'Skill',minimumLevel:9},
 {feat:'I Will Return',sourceId:'feats:9GScusN2WjEh0afk',grant:'Diehard',category:'General',minimumLevel:9},
 {feat:'Friend of the Sea',sourceId:'feats:EzI59y5268cLH3Fe',grant:'Pet',category:'General'},
];
export function ownedFixedAncestryBonusGrants(feats:readonly ImportedFeat[]){
 return fixedAncestryBonusGrants.filter(row=>(ownedFixedAncestrySource(feats,20,row,skillGrantRevision)?.level??0)>=(row.minimumLevel??1)&&!isDniFeat(row.grant));
}

/** Fixed heritage branches of Morphic Strike. The item and elemental branches
 * require recorded choices and must not select a damage type by default. */
export function fixedMorphicStrike(feats:readonly ImportedFeat[],level:number,heritage:string,damage?:string){
 if(!ownedFixedAncestrySource(feats,level,{feat:'Morphic Strike',sourceId:'feats:6lMKIvO6McMW0FBJ'},skillGrantRevision))return undefined;
 const rows:Record<string,{id:string;name:string;die:number;type:string;traits:string[];reach?:number}>={
  'born of animal':{id:'6lMKIvO6McMW0FBJ-claw',name:'Claw',die:6,type:'slashing',traits:['unarmed','agile','finesse']},
  'born of celestial':{id:'6lMKIvO6McMW0FBJ-spirit-touch',name:'Spirit Touch',die:4,type:'spirit',traits:['unarmed','magical','sanctified','spirit']},
  'born of vegetation':{id:'6lMKIvO6McMW0FBJ-root',name:'Root',die:6,type:'bludgeoning',traits:['unarmed','reach'],reach:10},
 };
 if(heritage==='born of item'&&(damage==='bludgeoning'||damage==='slashing'))return {id:'6lMKIvO6McMW0FBJ-surface',name:'Striking Surface',die:8,type:damage,traits:['unarmed','sweep'],reach:5};
 return rows[heritage];
}

/** Published, single-acquisition natural attack choices. The existing builder
 * stores the selected label, never a synthesized default or arbitrary weapon. */
export type NaturalChoiceKey='automatonArmament'|'ceremonyOfTheEvenedHand'|'firstWorldArmaments'|'iruxiArmaments'|'livingWeapon'|'madeForCombat'|'toothAndClaw';
const claw={name:'Claw',die:4,type:'slashing',traits:['agile','finesse','unarmed']};
const attack=(name:string,die:number,type:string,traits:string[],group:WeaponGroup='brawling')=>({name,die,type,traits,group});
export const naturalAttackChoices:readonly {key:NaturalChoiceKey;feat:string;sourceId:string;ancestry:string;heritage?:string;options:readonly (Omit<ReturnType<typeof attack>,'group'>&{group?:WeaponGroup})[]}[]=[
 {key:'automatonArmament',feat:'Automaton Armament',sourceId:'feats:0DSCucjk9WZAw4xT',ancestry:'automaton',options:[claw,attack('Pincer',6,'piercing',['grapple','unarmed'])]},
 {key:'ceremonyOfTheEvenedHand',feat:'Ceremony of the Evened Hand',sourceId:'feats:Cb44J1g1nO43DEBd',ancestry:'conrasu',options:[claw,attack('Branch',6,'bludgeoning',['backswing','unarmed'])]},
 {key:'firstWorldArmaments',feat:'First World Armaments',sourceId:'feats:qkxXfUDn5MSQoibU',ancestry:'fadrim',options:[claw,attack('Hoof',6,'bludgeoning',['finesse','unarmed']),attack('Horn',6,'piercing',['finesse','unarmed']),attack('Jaws',6,'piercing',['finesse','unarmed'])]},
 {key:'iruxiArmaments',feat:'Iruxi Armaments',sourceId:'feats:VatkAzfBYjA6z6OP',ancestry:'lizardfolk',options:[attack('Claw',6,'slashing',['agile','finesse','unarmed','versatile p']),attack('Fangs',8,'piercing',['unarmed']),attack('Tail',6,'bludgeoning',['sweep','unarmed'])]},
 // First acquisition. Repeatable feat slots need separate acquisition IDs.
 {key:'livingWeapon',feat:'Living Weapon',sourceId:'feats:zi84Xt4dTsLeJ3uD',ancestry:'fleshwarp',options:[claw,...['Horn','Jaws','Tusk'].map(n=>attack(n,6,'piercing',['versatile s','unarmed'])),attack('Tail',6,'bludgeoning',['backswing','unarmed'])]},
 {key:'madeForCombat',feat:'Made for Combat',sourceId:'feats:jcxbTUl0gaPMkmPv',ancestry:'poppet',heritage:'tsukumogami poppet',options:[attack('Blade',6,'slashing',['versatile p','unarmed'],'sword'),attack('Spoke',4,'piercing',['agile','finesse','unarmed'],'knife'),attack('Wrap',4,'bludgeoning',['grapple','nonlethal','trip','unarmed'],'flail')]},
 {key:'toothAndClaw',feat:'Tooth and Claw',sourceId:'feats:hLJgvbq1uJwMMl0C',ancestry:'awakened animal',options:[claw,attack('Beak',6,'piercing',['finesse','unarmed']),attack('Hoof',6,'bludgeoning',['finesse','unarmed']),attack('Horn',6,'piercing',['finesse','unarmed']),attack('Jaws',6,'piercing',['finesse','unarmed']),attack('Talon',4,'slashing',['agile','finesse','unarmed']),attack('Tail',6,'bludgeoning',['finesse','unarmed']),attack('Tentacle',4,'bludgeoning',['agile','finesse','unarmed']),attack('Wing',4,'bludgeoning',['agile','finesse','unarmed'])]},
];
export const ownedNaturalAttackChoices=(feats:readonly ImportedFeat[],level:number)=>naturalAttackChoices.filter(r=>ownedFixedAncestrySource(feats,level,r,skillGrantRevision));
const strengthenedHand={feat:'Ceremony of Strengthened Hand',sourceId:'feats:bpNpqxtsBJIPYSX9'};
export function chosenNaturalStrikes(feats:readonly ImportedFeat[],level:number,ancestry:string,choices?:Partial<Record<NaturalChoiceKey,string>>,heritage=''){
 return ownedNaturalAttackChoices(feats,level).flatMap(row=>{
  const pick=row.ancestry===ancestry&&(!row.heritage||row.heritage===heritage)&&row.options.find(o=>o.name===choices?.[row.key]);
  if(!pick||row.key==='iruxiArmaments'&&pick.name==='Claw')return [];
  const grown=row.key==='ceremonyOfTheEvenedHand'&&ownedFixedAncestrySource(feats,level,strengthenedHand,skillGrantRevision)?pick.name==='Claw'?['deadly d8']:['shove','trip']:[];
  return [{strike:{...pick,traits:[...pick.traits,...grown],id:row.sourceId.slice(6)+'-'+pick.name.toLowerCase()}}];
 });
}
export function iruxiClawUpgrade(feats:readonly ImportedFeat[],level:number,ancestry:string,choice?:string){
 return ancestry==='lizardfolk'&&choice==='Claw'&&ownedNaturalAttackChoices(feats,level).some(r=>r.key==='iruxiArmaments');
}

export {loreRows as legacyAncestryLoreRows};

export const ancestryTrainingRows:readonly {feat:string;skill:SkillKey;sourceId?:string;replaceDuplicate?:boolean}[]=[
 {feat:"Fascinated by Society",sourceId:'feats:NB8AiwWXLbOsKhOE',skill:'society'},
 {feat:"Knowledge of the Realm Before",sourceId:'feats:O8ZMCPp7jgDCN71m',skill:'nature'},
 {feat:"Knowledge of the Realm Before",sourceId:'feats:O8ZMCPp7jgDCN71m',skill:'stealth'},
 {feat:"Nagaji Lore",sourceId:'feats:E5TRKeB63rC910PC',skill:'crafting'},
 {feat:"Nagaji Lore",sourceId:'feats:E5TRKeB63rC910PC',skill:'occultism'},
 {feat:"Folk Healer",sourceId:'feats:ua0O6tQ3D5099mmH',skill:'medicine'},
 {feat:"Folk Healer",sourceId:'feats:ua0O6tQ3D5099mmH',skill:'occultism'},
 {feat:"Traveler's Counsel",sourceId:'feats:9Mmp4Pc2iBRsAbUl',skill:'diplomacy'},
 {feat:"Progenitor Lore",sourceId:'feats:NYcgVwO4xLerJ9lO',skill:'deception'},
 {feat:"Progenitor Lore",sourceId:'feats:NYcgVwO4xLerJ9lO',skill:'occultism'},
 {feat:"Lizardfolk Lore",sourceId:'feats:FhCsnHjdIUyKteCM',skill:'survival'},
 {feat:'Warren Navigator',sourceId:'feats:9Orkgjgfx8AILuqD',skill:'survival'},
 {feat:'Silent Stone',sourceId:'feats:1Doigqr1vBzg0tWU',skill:'stealth'},
 {feat:'Artisanal Crafter',sourceId:'feats:5myj1WCLzifR2ev6',skill:'crafting'},
 {feat:'Innocuous',sourceId:'feats:E1sjYRb4zsZVrzrN',skill:'deception'},
 {feat:'Harmless Doll',sourceId:'feats:IAXWdFXwjFChojeb',skill:'deception'},
 {feat:'Beast Trainer',sourceId:'feats:wtTye8OrC9cuK7YP',skill:'nature',replaceDuplicate:false},
 {feat:'Pitborn',sourceId:'feats:gxQheZ4xuDWwyzy4',skill:'athletics'},
 {feat:'Surface Culture',sourceId:'feats:hkMQGiTJCLVAWHy0',skill:'society'},
 {feat:'Natural Performer',sourceId:'feats:ojp39fVYqFBGAw38',skill:'performance',replaceDuplicate:false},
 {feat:'Flexible Form',sourceId:'feats:u7FPgOjbSOmCTSD9',skill:'acrobatics'},
 {feat:'Intuitive Crafting',sourceId:'feats:XKDFgBEtFdEzCz8X',skill:'crafting',replaceDuplicate:false},
 {feat:'Tinkering Fingers',sourceId:'feats:wTT8ieLvfWsZZaWT',skill:'crafting'},
 {feat:'Dustsoul',sourceId:'feats:yEbXxbD317IZgtsN',skill:'survival'},
 {feat:'Elemental Embellish',sourceId:'feats:VZDJgGm5LGb1Pdck',skill:'intimidation'},
 {feat:'Adroit Manipulation',sourceId:'feats:Ugw1zZStQhg6iz8h',skill:'thievery'},
 {feat:"Caretaker's Intuition",sourceId:'feats:ZFDb4EsYReQUdBPG',skill:'nature'},
 {feat:'Quicksoul',sourceId:'feats:2piYyNIoMJAZeOOW',skill:'acrobatics'},
 {feat:'Pelagic Aptitude',sourceId:'feats:Y8c8hAyjNAiqgxAO',skill:'survival',replaceDuplicate:false},
 {feat:'Well-Met Traveler',skill:'diplomacy'},
 {feat:'Snare Setter',skill:'crafting'},
 {feat:"Stonemason's Eye",skill:'crafting'},
 {feat:'Childlike Plant',skill:'deception'},
 {feat:'Prairie Rider',skill:'nature'},
 {feat:'Bouncy Goblin',skill:'acrobatics'},
 {feat:'Extra Squishy',sourceId:'feats:2bNd89jYmEO8wSay',skill:'acrobatics'},
 {feat:'Eye for Treasure',skill:'crafting'},
 {feat:'Earned Glory',skill:'performance'},
 {feat:'Round Ears',skill:'deception'},
 {feat:'Sociable',skill:'diplomacy'},
 {feat:'Overlooked Mastermind',sourceId:'feats:KuD4Yplwcdolhjsu',skill:'deception'},
 {feat:'Ru-shi',skill:'society'},
 {feat:'Svetocher',skill:'diplomacy'},
 {feat:'Angelkin',skill:'society'},
 {feat:'Battleblooded',skill:'intimidation'},
 {feat:'Beastbrood',skill:'society'},
 {feat:'Hellspawn',skill:'deception'},
 {feat:'Idyllkin',skill:'nature'},
 {feat:'Riftmarked',skill:'occultism'},
 {feat:'Arcane Dragonblood',skill:'arcana'},
 {feat:'Divine Dragonblood',skill:'religion'},
 {feat:'Occult Dragonblood',skill:'occultism'},
 {feat:'Primal Dragonblood',skill:'nature'},
 {feat:"Nosoi's Mask",skill:'intimidation'},
 {feat:'Elemental Lore',sourceId:'feats:RJClD7YYsAFutxNs',skill:'survival'},
 {feat:'Nephilim Lore',sourceId:'feats:sKDCoxMz2yKWLGRJ',skill:'religion'},
];

/** Reviewed acquisition choices. The selection is recorded on the feat,
 * never inferred from the character's other trained skills. */
const skillLabel=(key:SkillKey)=>ALL_SKILLS.find(s=>s.key===key)?.label??key;
export type ChosenAncestrySkillGrant={feat:string;sourceId:string;trait:string;traits?:readonly string[];minimumLevel:number;options?:readonly SkillKey[];choiceFlag?:string;primarySkill?:SkillKey;fallbackAll?:boolean;bonusFeat?:(choice:SkillKey,lockedBefore:ReadonlySet<SkillKey>)=>{name:string;category:'Skill'|'General';extra?:string}|undefined};
export const chosenAncestrySkillGrants:readonly ChosenAncestrySkillGrant[]=[
 {feat:'Learn by Watching',sourceId:'feats:Z3zahFC7SzzkX6Cs',trait:'awakened-animal',minimumLevel:1,choiceFlag:'skill'},
 {feat:'Elemental Lore',sourceId:'feats:RJClD7YYsAFutxNs',trait:'ardande',traits:['ardande','naari','oread','suli','sylph','talos','undine'],minimumLevel:1,choiceFlag:'elementalLore',fallbackAll:true},
 {feat:'Nephilim Lore',sourceId:'feats:sKDCoxMz2yKWLGRJ',trait:'nephilim',minimumLevel:1,choiceFlag:'skill',fallbackAll:true,bonusFeat:()=>({name:'Additional Lore',category:'Skill',extra:'Planar Lore'})},
 {feat:'Gildedsoul',sourceId:'feats:VeTrBvxupaS4uo1B',trait:'talos',minimumLevel:1,choiceFlag:'gildedsoul',fallbackAll:true,bonusFeat:(choice,lockedBefore)=>(choice==='society'||lockedBefore.has('society'))?{name:'Courtly Graces',category:'Skill'}:undefined},
 {feat:'Molten Wit',sourceId:'feats:OqGNcUTqaZTp2YND',trait:'naari',minimumLevel:1,choiceFlag:'skill',fallbackAll:true,bonusFeat:(choice)=>choice==='deception'?{name:'Charming Liar',category:'Skill'}:{name:'Group Impression',category:'Skill'}},
 {feat:'Quah Bond',sourceId:'feats:liqDAd5xk2b3xzeE',trait:'human',minimumLevel:1,options:['religion','athletics','nature','diplomacy','intimidation','medicine','acrobatics'],fallbackAll:true,bonusFeat:(choice)=>({name:'Assurance',category:'Skill',extra:skillLabel(choice)})},
 {feat:'Weight of Experience',sourceId:'feats:rGU4nKAPCkC0lK4Z',trait:'reincarnated',minimumLevel:1,options:ALL_SKILLS.map(s=>s.key),bonusFeat:(choice)=>({name:'Assurance',category:'Skill',extra:skillLabel(choice)})},
 {feat:'Wisdom from Another Life',sourceId:'feats:2HkagmqG9rsQfyfR',trait:'reincarnated',minimumLevel:1,choiceFlag:'skill'},
 {feat:'Vandal',sourceId:'feats:7ZwXUlnqjj9zEYbO',trait:'goblin',minimumLevel:5,options:ALL_SKILLS.map(s=>s.key),primarySkill:'thievery'},
 {feat:'Transposable Compliance',sourceId:'feats:PdIN91xKsZ4z7p17',trait:'fleshwarp',minimumLevel:5,options:ALL_SKILLS.map(s=>s.key),primarySkill:'medicine'},
 {feat:"Shoki's Argument",sourceId:'feats:B4e8V5nExlScjojY',trait:'duskwalker',minimumLevel:5,options:ALL_SKILLS.map(s=>s.key),primarySkill:'diplomacy'},
];
export function chosenAncestrySkillGrant(feat:{n:string;sourceId?:string;l:number}){
 return chosenAncestrySkillGrants.find(r=>r.feat===feat.n&&r.sourceId===feat.sourceId&&r.minimumLevel===feat.l&&!isDniFeat(r.feat,r.sourceId));
}

/** Fixed training with a replacement only when the primary skill is already
 * trained. The same choice contract is used by both creation and advancement. */
export function ancestrySkillGrantOptions(row:ChosenAncestrySkillGrant,isTrained:(skill:SkillKey)=>boolean):readonly SkillKey[]{
 const allSkills=ALL_SKILLS.map(s=>s.key);
 const options=row.choiceFlag?publishedSkillValueChoices(row.sourceId,row.choiceFlag,allSkills,isTrained):row.options;
 // An unsupported source shape is not the same as a valid choice with no
 // remaining eligible skills. Only the latter may invoke the prose fallback.
 if(options===undefined||isDniFeat(row.feat,row.sourceId))return [];
 if(row.primarySkill)return isTrained(row.primarySkill)?options.filter(skill=>!isTrained(skill)):[row.primarySkill];
 const untrained=options.filter(skill=>!isTrained(skill));
 if(untrained.length>0||!row.fallbackAll)return row.fallbackAll?untrained:options;
 return allSkills.filter(skill=>!isTrained(skill));
}
