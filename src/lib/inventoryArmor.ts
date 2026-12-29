import {wardenBenefit} from './heritageChoices';
import {ownsBeastOfBurden} from './ancestryCombatPassives';
import {ownsReviewedClassFeat} from './rules/imports/reviewedClassFeatOwnership';
import {ownedArchetypeGrant} from './rules/imports/archetypeGrants';
import {composeArmorClass,verifiedArmorClassBasis,type ArmorClassBasis} from './rules/resolution/armorClass';
import { explicitRuneTier, importedArmorRunes, importedArmorRuneTiers } from './rules/imports/equipmentProvenance';
import { reviewedClassArmorRanks,archetypeArmorRanks } from './reviewedArmorRanks';
import { classArmorCategories } from './archetypeDedications';
import { getClassProgressionProfile } from './pf2eClassProgression';
import {acquiredClassChoiceRanks,sourceClassRankFloor} from './sourceClassProgression';
import {classProficiencyFloor} from './characterSourceFacts';
import type { CharacterSheet, InventoryItemEntry, ProficiencyRank } from '../types/pf2e';
import { ARMOR_CATALOG } from '../data/characterBuilder/equipment';
import { normItemName, stripItemRunes, ensureCharacterInventory } from './inventorySynthesis';
import { resolveEquipmentReference,mundaneArmorRecord,specificArmorRecord } from './equipmentCompendium';
import { parseArmorPropertyRuneToken } from './rules/integration/propertyRuneCatalog';

type ArmorCategory = 'unarmored'|'light'|'medium'|'heavy';
const worn = (items: readonly InventoryItemEntry[]) => items.filter(i => i.category==='armor' && i.carryState==='worn' && i.quantity>0);
function catalogArmor(item: InventoryItemEntry|undefined) {
  if (!item) return ARMOR_CATALOG.find(a=>a.id==='unarmored');
  if (item.quantity!==1 || normItemName(item.name)!==normItemName(stripItemRunes(item.name))) return undefined;
  if(item.equipmentSourceId){
    const record=resolveEquipmentReference(item.equipmentSourceId,[],'armor'),source=mundaneArmorRecord(record)??specificArmorRecord(record)?.armor;
    return source&&normItemName(source.name)===normItemName(item.name)?source:undefined;
  }
  // Compatibility for older source-less inventory; do not infer a new ID.
  return ARMOR_CATALOG.find(a=>normItemName(a.name)===normItemName(item.name));
}
function defensiveProfile(pc:CharacterSheet,armor:ReturnType<typeof catalogArmor>){
 return armor?.category==='unarmored'&&ownedArchetypeGrant({...pc,side:'pc'},'scales')?{...armor,acBonus:2,dexCap:3}:armor;
}
function knownArmorAC(pc:CharacterSheet, item:InventoryItemEntry|undefined):number|undefined {
  const armor=defensiveProfile(pc,catalogArmor(item));
  if (!armor) return;
  let rank=pc.sheetDetails?.proficiencies?.armor?.[armor.category];
  if (rank===undefined || ![0,2,4,6,8].includes(rank)) return;
  if (item?.equipmentSourceId && pc.feats?.some(f=>f.publishedFeatSourceId==='feats:h1TgAE6YeoiJnmex'&&f.level<=pc.level)) {
    const src=item.equipmentSourceId;
    const trainedBreastplate=src==='equipment:LF7HSNnlGxLJyDZS';
    const trainedHeavy=(src==='equipment:U6XqhSFUUowHnnkk'||src==='equipment:lCgXeV52eYYl5cUX')&&pc.specials?.some(s=>s==="Armiger's Protection: Hellknight Half Plate"||s==="Armiger's Protection: Hellknight Plate");
    if (trainedBreastplate||trainedHeavy) {
      const floor=classProficiencyFloor(pc.className,pc.level,pc.subclass);
      const armiger=Math.max(2,floor?.light??0,floor?.medium??0,floor?.heavy??0,pc.level>=13&&(floor?.unarmored??0)>=4?4:0) as ProficiencyRank;
      rank=Math.max(rank,armiger) as ProficiencyRank;
    }
  }
  return composeArmorClass({ownerId:pc.id,level:pc.level,rank,dexterity:pc.attributes.dex,armorSource:item?.equipmentSourceId??'armor:ordinary',armorItemBonus:armor.acBonus,potency:0,dexterityCap:armor.dexCap})?.ac;
}

/** AC worked out from the worn suit, its runes, proficiency and Dexterity.
 * Undefined when the sheet does not say enough to work it out. */
export function calculatedArmorClass(pc:CharacterSheet):number|undefined{
 const items=worn(ensureCharacterInventory(pc)),runes=itemRunes(items[0]);
 if(items.length>1||!runes||runes.potency!==(pc.armorPotency??0)||runes.resilient!==(pc.armorResilient??0))return;
 const base=knownArmorAC(pc,items[0]);
 return base===undefined?undefined:base+runes.potency;
}

/** Source-owned defensive profile change without changing the worn item or runes. */
export function reprojectVerifiedDefensiveProfile(before:CharacterSheet,after:CharacterSheet):CharacterSheet|undefined{
 const oldItems=worn(ensureCharacterInventory(before)),newItems=worn(ensureCharacterInventory(after));
 if(oldItems.length>1||newItems.length!==oldItems.length||oldItems.some((item,i)=>item.id!==newItems[i].id))return;
 const runes=itemRunes(oldItems[0]),oldAC=knownArmorAC(before,oldItems[0]),nextAC=knownArmorAC(after,newItems[0]);
 if(!runes||runes.potency!==before.armorPotency||runes.resilient!==before.armorResilient||
    oldAC===undefined||nextAC===undefined||before.ac!==oldAC+runes.potency)return;
 return {...after,ac:nextAC+runes.potency};
}

/** Recalculate the same worn item's AC after a source-owned proficiency
 * grant. No equipment replacement, rune mutation or opaque-total guessing. */
export function reprojectVerifiedArmorRanks(pc:CharacterSheet,ranks:Partial<Record<ArmorCategory,ProficiencyRank>>):CharacterSheet|undefined{
 const items=worn(ensureCharacterInventory(pc)),prior=pc.sheetDetails?.proficiencies?.armor;
 if(!prior||items.length>1)return;
 const merged={...prior};
 for(const category of categories){
  const grant=ranks[category];
  if(grant===undefined)continue;
  const old=prior[category];
  if(old===undefined||![0,2,4,6,8].includes(old))return;
  merged[category]=Math.max(old,grant) as ProficiencyRank;
 }
 if(categories.every(c=>merged[c]===prior[c]))return pc;
 const runes=itemRunes(items[0]),base=knownArmorAC(pc,items[0]);
 if(!runes||runes.potency!==pc.armorPotency||runes.resilient!==pc.armorResilient||base===undefined||base+runes.potency!==pc.ac)return;
 const next={...pc,sheetDetails:{...pc.sheetDetails,proficiencies:{...pc.sheetDetails?.proficiencies,armor:merged}}};
 const ac=knownArmorAC(next,items[0]);
 return ac===undefined?undefined:{...next,ac:ac+runes.potency};
}

type ArmorRunes=NonNullable<InventoryItemEntry['armorRunes']>;
const emptyRunes:ArmorRunes={potency:0,resilient:0};
function itemRunes(item:InventoryItemEntry|undefined):ArmorRunes|undefined {
 if(!item)return emptyRunes;
 const r=item.armorRunes;
 if(!r||explicitRuneTier(r.potency)===undefined||explicitRuneTier(r.resilient)===undefined)return;
 return r;
}
/** Complete source-owned AC decomposition for effects that compete with
 * worn armor or constrain Dexterity. A known total alone is insufficient. */
export function verifiedWornArmorClassBasis(pc:CharacterSheet):ArmorClassBasis|undefined{
 const items=worn(ensureCharacterInventory(pc)),item=items[0];
 if(items.length>1)return;
 const armor=defensiveProfile(pc,catalogArmor(item)),runes=itemRunes(item);
 if(!armor||!runes||runes.potency!==pc.armorPotency||runes.resilient!==pc.armorResilient)return;
 const known=(category:ArmorCategory)=>{const r=pc.sheetDetails?.proficiencies?.armor?.[category];return r!==undefined&&[0,2,4,6,8].includes(r)?r:undefined;};
 const rank=known(armor.category),unarmoredRank=known('unarmored');
 if(rank===undefined)return;
 return verifiedArmorClassBasis({ownerId:pc.id,level:pc.level,rank,dexterity:pc.attributes.dex,armorSource:item?.equipmentSourceId??'armor:'+armor.id,armorItemBonus:armor.acBonus,potency:runes.potency,dexterityCap:armor.dexCap,...(unarmoredRank===undefined?{}:{unarmoredRank}),resilient:explicitRuneTier(runes.resilient)},pc.ac);
}
export function verifiedWornRuneCarrier(pc:CharacterSheet):InventoryItemEntry|undefined {
 const entries=worn(ensureCharacterInventory(pc));
 if(entries.length!==1||!catalogArmor(entries[0]))return;
 const item=entries[0],r=itemRunes(item);
 if(!r||r.potency!==pc.armorPotency||r.resilient!==pc.armorResilient)return;
 return item;
}
/** Verified property rune tokens etched on the character's single worn armor carrier. */
export function wornArmorPropertyRunes(pc:CharacterSheet):string[] {
 if(!Array.isArray(pc.inventory)||!pc.inventory.some(i=>i.armorRunes?.property?.length)||!Array.isArray(pc.equipment))return [];
 const carrier=verifiedWornRuneCarrier(pc);
 const raw=carrier?.armorRunes?.property;
 const potency=explicitRuneTier(carrier?.armorRunes?.potency)??0;
 if(!carrier||!Array.isArray(raw)||!raw.length||potency<1||raw.length>potency)return [];
 const out:string[]=[];
 const seen=new Set<string>();
 for(const entry of raw){
  if(typeof entry!=='string')return [];
  const parsed=parseArmorPropertyRuneToken(entry);
  if(!parsed||seen.has(parsed.token))return [];
  seen.add(parsed.token);
  out.push(parsed.token);
 }
 return out;
}
/** Record a successful existing transfer on its exact worn instance. */
export function bindTransferredArmorRunes(previous:CharacterSheet,next:CharacterSheet):CharacterSheet {
 const carrier=verifiedWornRuneCarrier(previous),potency=explicitRuneTier(next.armorPotency),resilient=explicitRuneTier(next.armorResilient);
 if(!carrier||potency===undefined||resilient===undefined)return previous;
 const existingProps=carrier.armorRunes?.property?.length?carrier.armorRunes.property:undefined;
 return {...next,inventory:ensureCharacterInventory(previous).map(i=>i.id===carrier.id?{...i,armorRunes:{potency,resilient,...(existingProps?{property:[...existingProps]}:{})},investable:!!(potency||resilient||existingProps)||i.investable}:i)};
}
/** Reproject armor only from verified item-owned tiers and a known AC baseline. */
export function reconcileWornArmor(previous:CharacterSheet,next:CharacterSheet):{ok:true;sheet:CharacterSheet}|{ok:false;reason:string} {
 const before=worn(ensureCharacterInventory(previous)),after=worn(ensureCharacterInventory(next));
 if(before.length===after.length&&before.every((item,i)=>item.id===after[i].id&&item.name===after[i].name&&item.quantity===after[i].quantity))return {ok:true,sheet:next};
 if(before.length>1||after.length>1)return {ok:false,reason:'Resolve multiple worn armor records before changing armor.'};
 const oldRunes=itemRunes(before[0]),newRunes=itemRunes(after[0]);
 if(!oldRunes||!newRunes||oldRunes.potency!==previous.armorPotency||oldRunes.resilient!==previous.armorResilient)return {ok:false,reason:'Armor rune ownership is not verified for this change.'};
 const oldAC=knownArmorAC(previous,before[0]),newAC=knownArmorAC(next,after[0]);
 if(oldAC===undefined||newAC===undefined||previous.ac!==oldAC+oldRunes.potency)return {ok:false,reason:'Armor or proficiency baseline is not verified for this change.'};
 const delta=newRunes.resilient-oldRunes.resilient;
 return {ok:true,sheet:{...next,ac:newAC+newRunes.potency,armorPotency:newRunes.potency,armorResilient:newRunes.resilient,saves:{fortitude:next.saves.fortitude+delta,reflex:next.saves.reflex+delta,will:next.saves.will+delta}}};
}

/** Explicit carry state outranks legacy ownership labels for armor-dependent rules. */
export function wornArmorCategories(pc:CharacterSheet):ArmorCategory[] {
  const categories:ArmorCategory[]=[];
  for(const item of worn(ensureCharacterInventory(pc))){
    const name=stripItemRunes(item.name);
    const catalog=ARMOR_CATALOG.find(a=>normItemName(a.name)===normItemName(name));
    const category=catalog?.category??resolveEquipmentReference(item.equipmentSourceId,[name],'armor')?.category;
    if(category==='unarmored'||category==='light'||category==='medium'||category==='heavy')categories.push(category);
  }
  return categories;
}

const regimentTraining={source:'feats:sebJQz7jABxL0pQS',name:'Armored Regiment Training',className:'commander',level:1};
export function ownsArmoredRegimentTraining(pc:Pick<CharacterSheet,'className'|'level'|'feats'>):boolean{
 return ownsReviewedClassFeat({...pc,side:'pc'},regimentTraining,true);
}
/** Treat verified heavy armor as one Bulk lighter for this owner, without
 * mutating the item or its physical source Bulk. */
export function regimentArmorBulk(pc:Pick<CharacterSheet,'className'|'level'|'feats'>,item:InventoryItemEntry):number|undefined{
 if(!ownsArmoredRegimentTraining(pc)||item.category!=='armor'||item.bulk===undefined||item.bulk<1)return;
 const source=resolveEquipmentReference(item.equipmentSourceId,[stripItemRunes(item.name)],'armor');
 if(source?.category==='heavy'&&normItemName(source.n)===normItemName(stripItemRunes(item.name)))return Math.max(0,item.bulk-1);
}
/** Sleeping in armor is an explicit rest choice, not inferred from the
 * normal daytime equipment loadout. Only one identifiable worn suit can
 * authorize it; Comfort and Steel Skin waive this cause of fatigue. */
export function nightlyArmorOption(pc:CharacterSheet):{name:string;causesFatigue:boolean}|undefined{
 const items=worn(ensureCharacterInventory(pc));
 if(items.length!==1||items[0].quantity!==1)return;
 const item=items[0],name=stripItemRunes(item.name);
 const source=resolveEquipmentReference(item.equipmentSourceId,[name],'armor');
 if(!source||normItemName(source.n)!==normItemName(name)||!['light','medium','heavy'].includes(source.category??''))return;
 const steelSkin=(pc.skills.survival?.profRank??0)>=2&&!!ownedArchetypeGrant({...pc,side:'pc'},'steelSkin');
 const beastMedium=source.category==='medium'&&ownsBeastOfBurden(pc);
 return {name:item.name,causesFatigue:!source.t.includes('comfort')&&!steelSkin&&!ownsArmoredRegimentTraining(pc)&&!beastMedium};
}

const categories:readonly ArmorCategory[]=['unarmored','light','medium','heavy'];
function nativeArmorRank(pc:CharacterSheet,category:ArmorCategory,level:number,sourceProjection=false):ProficiencyRank|undefined {
 const rank=classArmorRank(pc,category,level,sourceProjection);
 return category==='medium'&&wardenBenefit(pc.ancestry,pc.heritage,pc.versatileChoices?.heritage)==='armor'?Math.max(rank??0,2) as ProficiencyRank:rank;
}
function classArmorRank(pc:CharacterSheet,category:ArmorCategory,level:number,sourceProjection=false):ProficiencyRank|undefined {
 const archetype=pc.source==='builder'?archetypeArmorRanks(pc.className,pc.subclass,level,pc.feats)?.[category]:undefined;
 if(archetype!==undefined)return archetype;
 const trained=classArmorCategories(pc.className);
 const reviewed=reviewedClassArmorRanks(pc.className,pc.subclass,level,pc.feats);
 if(reviewed)return reviewed[category];
 if(sourceProjection||['Commander','Guardian','Exemplar','Runesmith'].includes(pc.className)){
  const rank=sourceClassRankFloor(pc.className,level,pc.subclass)?.[category];
  if(rank!==undefined&&[0,2,4,6,8].includes(rank))return Math.max(rank,acquiredClassChoiceRanks(pc.className,level,pc.feats)[category]??0) as ProficiencyRank;
 }
 if(!trained||category!=='unarmored'&&!trained.includes(category))return;
 const profile=getClassProgressionProfile(pc.className);
 return Math.min(8,profile.startProf.armor+2*profile.armorBumpLevels.filter(l=>l<=level).length) as ProficiencyRank;
}
/** At the fresh level-one iconic acquisition boundary, record the class's
 * pinned armor ranks and the owned mundane suit's explicit zero rune tiers.
 * The authored AC must already agree; never repair an opaque total by guessing
 * proficiency, and never rebind a saved character's worn equipment. */
export function bindInitialIconicArmor(pc:CharacterSheet):CharacterSheet {
 if(pc.source!=='iconic'||pc.level!==1||pc.inventory!==undefined||
    (pc.armorPotency??0)!==0||(pc.armorResilient??0)!==0)return pc;
 const inventory=ensureCharacterInventory(pc),items=worn(inventory);
 if(items.length>1)return pc;
 const item=items[0],armor=catalogArmor(item);
 if(!armor)return pc;
 if(item){
  const id=pc.equipmentSourceIds?.[item.name];
  const source=resolveEquipmentReference(id,[],'armor');
  if(!id||item.equipmentSourceId!==id||!source||source.l!==0||source.category!==armor.category||
     normItemName(source.n)!==normItemName(item.name)||!['ORC','OGL'].includes(source.license)||
     source.t.some(t=>['magical','invested','artifact','rune'].includes(t)))return pc;
 }
 const floor=sourceClassRankFloor(pc.className,1,pc.subclass);
 if(!floor)return pc;
 // Slotted Armor Proficiency feats train the next untrained category.
 const feat=reviewedClassArmorRanks(pc.className,pc.subclass,1,pc.feats);
 const ranks={} as Record<ArmorCategory,ProficiencyRank>;
 for(const category of categories){
  const rank=feat?.[category]!==undefined&&floor[category]!==undefined?Math.max(floor[category]!,feat[category]!):floor[category];
  if(rank===undefined||![0,2,4,6,8].includes(rank))return pc;
  ranks[category]=rank as ProficiencyRank;
 }
 // Any source-projected class ranks must also fit the actual published build.
 const candidate:CharacterSheet={...pc,armorPotency:0,armorResilient:0,
  sheetDetails:{...pc.sheetDetails,proficiencies:{...pc.sheetDetails?.proficiencies,armor:ranks}},
  inventory:inventory.map(i=>i.id===item?.id?{...i,armorRunes:{...emptyRunes}}:i)};
 return knownArmorAC(candidate,item)===pc.ac?candidate:pc;
}

/** Advance verified mundane AC using the actual worn armor's cap and rank. */
export function advanceVerifiedArmor(pc:CharacterSheet,level:number,attributes:CharacterSheet['attributes'],rankBump:number,sourceProjection=false){
 const items=worn(ensureCharacterInventory(pc)),prior=pc.sheetDetails?.proficiencies?.armor;
 const runes=itemRunes(items[0]),base=knownArmorAC(pc,items[0]);
 if(!prior||items.length>1||!runes||runes.potency!==pc.armorPotency||runes.resilient!==pc.armorResilient||base===undefined||base+runes.potency!==pc.ac)return;
 const ranks={...prior};
 if(sourceProjection||rankBump!==0||reviewedClassArmorRanks(pc.className,pc.subclass,level,pc.feats)||pc.source==='builder'&&archetypeArmorRanks(pc.className,pc.subclass,pc.level,pc.feats)){
  for(const category of categories){
   const oldRank=nativeArmorRank(pc,category,pc.level,sourceProjection),newRank=nativeArmorRank(pc,category,level,sourceProjection);
   if(oldRank!==undefined&&prior[category]===oldRank)ranks[category]=newRank;
   else if(sourceProjection&&prior[category]!==undefined&&newRank!==undefined&&oldRank!==undefined&&prior[category]!>=oldRank)ranks[category]=Math.max(prior[category]!,newRank) as ProficiencyRank;
   else if(rankBump!==0&&prior[category]!==0)delete ranks[category];
  }
 }
 const next={...pc,level,attributes,sheetDetails:{...pc.sheetDetails,proficiencies:{...pc.sheetDetails?.proficiencies,armor:ranks}}};
 const ac=knownArmorAC(next,items[0]);
 if(ac===undefined)return;
 return {ac:ac+runes.potency,ranks};
}

/** For an opaque total, preserve the existing residual and advance only
 * independently established level, class rank and actual armor-cap deltas. */
export function advanceOpaqueArmor(pc:CharacterSheet,level:number,attributes:CharacterSheet['attributes'],rankBump:number,sourceProjection=false):number|undefined {
 const items=worn(ensureCharacterInventory(pc));
 if(items.length>1)return;
 const armor=defensiveProfile(pc,items.length===0?catalogArmor(undefined):catalogArmor({...items[0],name:stripItemRunes(items[0].name)}));
 if(!armor)return;
 const category=armor.category,prior=pc.sheetDetails?.proficiencies?.armor?.[category];
 const classBefore=nativeArmorRank(pc,category,pc.level,sourceProjection),classAfter=nativeArmorRank(pc,category,level,sourceProjection);
 const rank=prior??classBefore;
 if(rank===undefined||rankBump!==0&&rank>0&&(rank!==classBefore||classAfter===undefined)&&!(sourceProjection&&classBefore!==undefined&&classAfter!==undefined&&rank>=classBefore))return;
 const nextRank=sourceProjection&&classBefore!==undefined&&classAfter!==undefined&&rank>=classBefore?Math.max(rank,classAfter):rank>0&&classBefore===rank&&classAfter!==undefined?classAfter:rank;
 const deltaDex=Math.min(attributes.dex,armor.dexCap)-Math.min(pc.attributes.dex,armor.dexCap);
 return pc.ac+(nextRank>0?level+nextRank:0)-(rank>0?pc.level+rank:0)+deltaDex;
}

/** Bind unsliced armor export records only through a complete, unique
 * one-to-one match to existing physical items. Explicitly stowed suits must
 * not contribute AC or receive the equipped suit's runes. No new ownership
 * is inferred from an incomplete export or from an ambiguous duplicate. */
export function bindImportedArmorRunes(pc:CharacterSheet,raw:Record<string,unknown>):CharacterSheet {
 if(pc.source!=='pathbuilder'||pc.startingWealthStipendGp!==undefined||raw.level!==pc.level)return pc;
 const source=importedArmorRunes(raw.armor);
 if(!source.records.length||source.ambiguous||source.invalid||source.potency!==pc.armorPotency||source.resilient!==pc.armorResilient)return pc;
 const items=ensureCharacterInventory(pc);
 const armor=items.filter(i=>i.category==='armor'&&i.quantity>0);
 if(armor.length!==source.records.length)return pc;
 const matched=new Map<string,{equipped:boolean;runes:ArmorRunes}>();
 for(const record of source.records){
  if(typeof record.name!=='string'||!record.name.trim())return pc;
  const name=normItemName(stripItemRunes(record.name));
  const matches=armor.filter(i=>i.quantity===1&&normItemName(stripItemRunes(i.name))===name);
  if(matches.length!==1||matched.has(matches[0].id))return pc;
  const tiers=importedArmorRuneTiers(record);
  if(tiers.invalid)return pc;
  matched.set(matches[0].id,{equipped:record===source.worn,runes:{potency:tiers.potency,resilient:tiers.resilient}});
 }
 return {...pc,inventory:items.map(i=>{
  const match=matched.get(i.id);
  if(!match)return i;
  return {...i,carryState:match.equipped?'worn':'stowed',invested:match.equipped&&!!i.invested,containerId:undefined,
   armorRunes:match.runes,investable:!!(match.runes.potency||match.runes.resilient)||i.investable};
 })};
}


/** At initial import only, the separate armor list is evidence of ownership
 * even if Pathbuilder omitted the corresponding general equipment label.
 * Add only uniquely identified, supported physical suits; commit additions
 * and exact carry/rune state atomically. Never refill a campaign inventory. */
export function restoreImportedArmorInventory(pc:CharacterSheet,raw:Record<string,unknown>):CharacterSheet {
 const existing={...pc,inventory:ensureCharacterInventory(pc)};
 if(pc.source!=='pathbuilder'||pc.startingWealthStipendGp!==undefined||raw.level!==pc.level)return existing;
 const source=importedArmorRunes(raw.armor);
 if(!source.records.length||source.ambiguous||source.invalid)return existing;
 const additions:string[]=[];
 const names=new Set<string>();
 for(const record of source.records){
  if(typeof record.name!=='string'||!record.name.trim()||importedArmorRuneTiers(record).invalid)return existing;
  const name=normItemName(stripItemRunes(record.name));
  if(names.has(name))return existing;
  names.add(name);
  const matches=existing.inventory.filter(i=>normItemName(stripItemRunes(i.name))===name&&i.quantity>0);
  if(matches.length>1||matches.some(i=>i.quantity!==1||i.category!=='armor'))return existing;
  if(matches.length)continue;
  const catalog=ARMOR_CATALOG.find(item=>item.id!=='unarmored'&&normItemName(item.name)===name);
  const sourceItem=resolveEquipmentReference(record.equipmentSourceId,[catalog?.name],'armor');
  if(!catalog||!sourceItem||normItemName(sourceItem.n)!==name)return existing;
  // Do not synthesize special or property-rune armor as mundane gear.
  if(Array.isArray(record.runes)&&record.runes.length)return existing;
  if(typeof record.mat==='string'&&!['','none','null'].includes(record.mat.trim().toLowerCase()))return existing;
  additions.push(catalog.name);
 }
 const candidate=additions.length?{...existing,equipment:[...existing.equipment,...additions]}:existing;
 const bound=bindImportedArmorRunes(candidate,raw);
 return bound===candidate?existing:bound;
}


/** When a refreshed build wears a different suit, its AC is not a valid
 * baseline for the campaign-owned suit. Preserve the prior opaque residual,
 * applying only the known change in the retained item's mundane baseline.
 * A missing rank cannot authorize a different suit's AC. */
export function projectReimportWornArmor(previous:CharacterSheet,next:CharacterSheet){
 if(!Array.isArray(previous.equipment)||!Array.isArray(next.equipment)||!Array.isArray(previous.consumables)||!Array.isArray(next.consumables))return;
 const inventory=ensureCharacterInventory(previous);
 const before=worn(inventory),planned=worn(ensureCharacterInventory(next));
 if(before.length>1||planned.length>1)return;
 // A downsliced blueprint lists no physical armor (restoreImportedArmorInventory
 // only restores at the source level), but its AC already uses the blueprint's
 // worn armor. When that is the armor the campaign still wears, nothing changed.
 const blueprintWorn=importedArmorRunes(next.pathbuilderBlueprint?.rawBuild?.armor).worn;
 if(!planned.length&&before.length===1&&typeof blueprintWorn?.name==='string'&&
    normItemName(stripItemRunes(blueprintWorn.name))===normItemName(stripItemRunes(before[0].name)))return;
 const priorArmor=catalogArmor(before[0]),plannedArmor=catalogArmor(planned[0]);
 if(!priorArmor||!plannedArmor||priorArmor.id===plannedArmor.id)return;
 const oldBase=knownArmorAC(previous,before[0]),retainedBase=knownArmorAC(next,before[0]);
 if(oldBase===undefined||retainedBase===undefined||!Number.isSafeInteger(previous.ac))return {ok:false as const};
 return {ok:true as const,ac:previous.ac+retainedBase-oldBase,inventory};
}
