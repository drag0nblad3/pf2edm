import {classProficiencyFloor,classSourceFacts,characterSourceRevision} from './characterSourceFacts';
import staticRanks from '../data/compendium/class-static-ranks.json';
import {classLevelFeatureRequirements} from './characterSourceFacts';
import type {ImportedFeat,ProficiencyRank} from '../types/pf2e';
import type {ClassProgressionProfile} from './pf2eClassProgression';
import {publishedRankFloor,publishedSubfeatureRankFloor} from './rules/imports/ownedRankUpgrades';

const reaperSource='class-features:u9U4ySRgjX77gwsq';
/** The selected class feature grants trained ranks from its subfeatures;
 * level-dependent upgrades must come from its published rule elements. */
function reaperRanks(level:number):Partial<Record<string,ProficiencyRank>>{
 const ranks:Partial<Record<string,ProficiencyRank>>={};
 for(const [category,path] of [['martial','system.proficiencies.attacks.martial.rank'],['medium','system.proficiencies.defenses.medium.rank']]){
  const base=publishedSubfeatureRankFloor(reaperSource,path),upgrade=publishedRankFloor(reaperSource,path,level);
  if(base===undefined||upgrade===undefined)return {};
  ranks[category]=Math.max(base,upgrade) as ProficiencyRank;
 }
 return ranks;
}

export function sourceClassRankFloor(className:string,level:number,subclass?:string){
 const source=classSourceFacts(className),floor=classProficiencyFloor(className,level,subclass);
 if(!source||!floor||staticRanks.revision!==characterSourceRevision)return;
 for(const r of staticRanks.records)if(r.classId===source.id&&r.level<=level)
  floor[r.selector]=Math.max(floor[r.selector]??0,r.rank);
 // Reaper's Edge grants martial weapons and medium armor from the selected fatal method.
 if(source.name==='Necromancer'&&['Bone','Blood','Flesh','Spirit'].some(f=>subclass==='Reaper — '+f)){
  for(const [key,rank] of Object.entries(reaperRanks(level)))floor[key]=Math.max(floor[key]??0,rank??0);
 }
 // Class DC is separate from spellcasting; direct class DC subfeatures use the class slug.
 floor.classDC=Math.max(2,floor[source.name.toLowerCase().replace(/\s+/g,'-')]??0);
 return floor;
}

export function sourceClassRankDeltas(className:string,from:number,to:number,subclass?:string){
 const before=sourceClassRankFloor(className,from,subclass),after=sourceClassRankFloor(className,to,subclass);
 if(!before||!after||to!==from+1)return;
 return Object.fromEntries(Object.keys(after).map(k=>[k,Math.max(0,after[k]-(before[k]??0))]));
}

/** Only the ordinary weapon-specialization grants; eidolon, spirit and rune
 * effects have different mechanics and must not be synthesized here. */
export function sourceWeaponSpecializationLevels(className:string):number[]|undefined{
 const source=classSourceFacts(className);
 if(!source)return;
 return source.grants.filter(g=>g.acquisition&&/^(?:Greater |Psychic )?Weapon Specialization(?: \(.+\))?$/i.test(g.name))
  .map(g=>g.level).sort((a,b)=>a-b);
}

/** Direct baseline profile for classes without a legacy profile. Aggregate
 * weapon and armor schedules describe simple weapons and unarmored defense;
 * individual categories must use sourceClassRankFloor instead. */
export function sourceClassProfile(className:string):ClassProgressionProfile|undefined{
 const source=classSourceFacts(className);
 if(!source)return;
 const floors=Array.from({length:20},(_,i)=>sourceClassRankFloor(className,i+1));
 if(floors.some(f=>!f))return;
 const first=floors[0]!;
 const start=(key:string)=>first[key] as ProficiencyRank;
 const bumps=(key:string)=>floors.flatMap((f,i)=>i>0&&f![key]>floors[i-1]![key]?[i+1]:[]);
 return {weaponBumpLevels:bumps('simple'),armorBumpLevels:bumps('unarmored'),spellBumpLevels:bumps('spellcasting'),
  fortBumpLevels:bumps('fortitude'),refBumpLevels:bumps('reflex'),willBumpLevels:bumps('will'),perceptionBumpLevels:bumps('perception'),
  classDcBumpLevels:bumps('classDC'),weaponSpecLevels:sourceWeaponSpecializationLevels(className)??[],
  startProf:{weapon:start('simple'),armor:start('unarmored'),spell:start('spellcasting'),fort:start('fortitude'),ref:start('reflex'),will:start('will'),perception:start('perception'),classDc:start('classDC')},
  isFullCaster:source.spellcasting>0,isBoundedCaster:false,extraSlotsPerRank:source.spellcasting>0?-1:0,skillIncreaseEveryLevel:source.advancement.skillIncreaseLevels.includes(2)};
}

export function sourceNoncasterProfile(className:string):ClassProgressionProfile|undefined{
 return classSourceFacts(className)?.spellcasting===0?sourceClassProfile(className):undefined;
}

/** Additional rank floors from exact acquired mandatory class choices, not
 * from the subclass display string. The Reaper's starting ranks are stated
 * in the source prose; its later upgrades are declarative. */
export function acquiredClassChoiceRanks(className:string,level:number,feats:readonly ImportedFeat[]):Partial<Record<string,ProficiencyRank>>{
 if(characterSourceRevision!=='7d3884d3ef447afbb4434ec4d0802cceaa615ac7'||className!=='Necromancer'||level<1)return {};
 const parent=classLevelFeatureRequirements(className,1)?.find(g=>g.sourceId==='class-features:lM2qUPIKrxDGp5HQ');
 const id=reaperSource;
 if(!parent||!feats.some(f=>f.id==='class-edge:'+parent.classId+':'+parent.edge+':grant:'+id&&f.level===1&&f.publishedFeatSourceId===id&&(!f.sourceLink||f.sourceLink.documentId===id&&f.sourceLink.revision===characterSourceRevision)))return {};
 return reaperRanks(level);
}
